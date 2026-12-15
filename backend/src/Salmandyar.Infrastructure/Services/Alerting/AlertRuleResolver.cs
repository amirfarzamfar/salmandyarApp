using Microsoft.EntityFrameworkCore;
using Salmandyar.Application.Services.Alerting;
using Salmandyar.Domain.Entities.Alerting;
using Salmandyar.Domain.Enums;
using Salmandyar.Infrastructure.Persistence;

namespace Salmandyar.Infrastructure.Services.Alerting;

/// <summary>
/// حل‌کنندهٔ قواعد مؤثر یک بیمار. زنجیرهٔ وراثت: overrides بیمار (بالاترین اولویت) →
/// آیتم‌های الگوهای فعال تخصیص‌یافته (مرتب بر اساس Priority) → محدوده‌های بحرانی ایمنی بیمار.
/// تعارض‌ها هرگز بی‌سروصدا حذف نمی‌شوند و برای نمایش در UI بازگردانده می‌شوند.
/// </summary>
public class AlertRuleResolver : IAlertRuleResolver
{
    private readonly ApplicationDbContext _db;

    public AlertRuleResolver(ApplicationDbContext db) => _db = db;

    public async Task<ResolvedAlertRules> ResolveAsync(int careRecipientId, CancellationToken ct = default)
    {
        var profile = await _db.PatientNotificationProfiles.AsNoTracking()
            .FirstOrDefaultAsync(p => p.CareRecipientId == careRecipientId, ct);

        if (profile is null)
        {
            return new ResolvedAlertRules();
        }

        var rules = new List<EffectiveAlertRule>();

        // ۱) overrides بیمار (بالاترین اولویت)
        var overrides = await _db.PatientAlertRules.AsNoTracking()
            .Where(r => r.ProfileId == profile.Id && r.CareRecipientId == careRecipientId && r.IsActive
                        && r.ApprovalStatus != AlertApprovalStatus.Retired)
            .ToListAsync(ct);

        foreach (var r in overrides)
        {
            rules.Add(new EffectiveAlertRule
            {
                Origin = "PatientOverride",
                RuleId = r.Id,
                Title = r.Title,
                SourceType = r.SourceType,
                EventKey = r.EventKey,
                Metric = r.Metric,
                MeasurementType = r.MeasurementType,
                ComparisonOperator = r.ComparisonOperator,
                ThresholdLow = r.ThresholdLow,
                ThresholdHigh = r.ThresholdHigh,
                BaselineValue = r.BaselineValue,
                Unit = string.IsNullOrWhiteSpace(r.Unit) ? DefaultUnit(r.Metric) : r.Unit,
                Severity = r.Severity,
                SustainedMinutes = r.SustainedMinutes,
                ConfirmationCount = Math.Max(1, r.ConfirmationCount),
                CooldownMinutes = Math.Max(1, r.CooldownMinutes),
                RepeatIntervalMinutes = r.RepeatIntervalMinutes,
                Channels = AlertingHelpers.ParseChannels(r.ChannelsCsv),
                IsCriticalSafety = r.IsCriticalSafety,
                MessageTemplateId = r.MessageTemplateId
            });
        }

        // ۲) آیتم‌های الگوهای فعال تخصیص‌یافته
        var assignments = await _db.PatientAlertTemplateAssignments.AsNoTracking()
            .Where(a => a.ProfileId == profile.Id && a.IsActive)
            .OrderBy(a => a.Priority).ThenBy(a => a.Id)
            .Select(a => new
            {
                a.Priority,
                a.TemplateId,
                TemplateName = a.Template.Name,
                a.Template.IsActive,
                a.Template.IsLatest
            })
            .ToListAsync(ct);

        var activeAssignments = assignments.Where(a => a.IsActive && a.IsLatest).ToList();
        var templateIds = activeAssignments.Select(a => a.TemplateId).Distinct().ToList();

        if (templateIds.Count > 0)
        {
            var items = await _db.AlertRuleTemplateItems.AsNoTracking()
                .Where(i => templateIds.Contains(i.TemplateId))
                .OrderBy(i => i.SortOrder).ThenBy(i => i.Id)
                .ToListAsync(ct);

            var itemsByTemplate = items.GroupBy(i => i.TemplateId)
                .ToDictionary(g => g.Key, g => g.OrderBy(i => i.SortOrder).ThenBy(i => i.Id).ToList());

            foreach (var assignment in activeAssignments)
            {
                if (!itemsByTemplate.TryGetValue(assignment.TemplateId, out var templateItems)) continue;

                foreach (var item in templateItems)
                {
                    var channels = AlertingHelpers.DefaultChannels(item.Severity, item.IsCriticalSafety);
                    rules.Add(new EffectiveAlertRule
                    {
                        Origin = "Template",
                        TemplateItemId = item.Id,
                        TemplateName = assignment.TemplateName,
                        Title = BuildTemplateTitle(assignment.TemplateName, item),
                        SourceType = item.SourceType,
                        EventKey = item.EventKey,
                        Metric = item.Metric,
                        MeasurementType = item.MeasurementType,
                        ComparisonOperator = item.ComparisonOperator,
                        ThresholdLow = item.ThresholdLow,
                        ThresholdHigh = item.ThresholdHigh,
                        BaselineValue = item.BaselineValue,
                        Unit = string.IsNullOrWhiteSpace(item.Unit) ? DefaultUnit(item.Metric) : item.Unit,
                        Severity = item.Severity,
                        SustainedMinutes = item.SustainedMinutes,
                        ConfirmationCount = Math.Max(1, item.ConfirmationCount),
                        CooldownMinutes = Math.Max(1, item.CooldownMinutes),
                        RepeatIntervalMinutes = item.RepeatIntervalMinutes,
                        Channels = channels,
                        IsCriticalSafety = item.IsCriticalSafety,
                        Instruction = item.AlertInstruction
                    });
                }
            }
        }

        // ۳) محدوده‌های بحرانی ایمنی بیمار (همیشه ارزیابی می‌شوند، مستقل از فعال بودن پروفایل)
        var baselines = await _db.PatientBaselineRanges.AsNoTracking()
            .Where(b => b.ProfileId == profile.Id)
            .ToListAsync(ct);

        foreach (var range in baselines)
        {
            // غنی‌سازی: اگر قاعدهٔ فعال بر پایه‌خطا (ChangeFromBaseline) بدون مقدار پایه بود، از پایهٔ بیمار پر می‌شود.
            if (range.BaselineValue is double baseline)
            {
                foreach (var rule in rules.Where(r =>
                             r.SourceType == AlertEventSourceType.VitalSign
                             && r.Metric == range.Metric
                             && r.ComparisonOperator == AlertComparisonOperator.ChangeFromBaseline
                             && r.BaselineValue is null))
                {
                    rule.BaselineValue = baseline;
                }
            }

            if (range.CriticalLower is null && range.CriticalUpper is null)
            {
                continue;
            }

            rules.Add(new EffectiveAlertRule
            {
                Origin = "PatientOverride",
                Title = $"حد بحرانی ایمنی: {AlertingHelpers.MetricDisplayName(range.Metric)}",
                SourceType = AlertEventSourceType.VitalSign,
                Metric = range.Metric,
                MeasurementType = range.MeasurementType,
                ComparisonOperator = RangeOperator(range.CriticalLower, range.CriticalUpper),
                ThresholdLow = range.CriticalLower,
                ThresholdHigh = range.CriticalUpper,
                Unit = string.IsNullOrWhiteSpace(range.Unit) ? DefaultUnit(range.Metric) : range.Unit,
                Severity = AlertSeverity.Critical,
                SustainedMinutes = 0,
                ConfirmationCount = 1,
                CooldownMinutes = 15,
                Channels = AlertingHelpers.DefaultChannels(AlertSeverity.Critical, isCriticalSafety: true),
                IsCriticalSafety = true
            });
        }

        var conflicts = DetectConflicts(rules);
        return new ResolvedAlertRules { Rules = rules, Conflicts = conflicts };
    }

    private static AlertComparisonOperator RangeOperator(double? lower, double? upper) =>
        lower.HasValue && upper.HasValue
            ? AlertComparisonOperator.OutsideRange
            : upper.HasValue
                ? AlertComparisonOperator.GreaterOrEqual
                : AlertComparisonOperator.LessOrEqual;

    private static string BuildTemplateTitle(string? templateName, AlertRuleTemplateItem item)
    {
        var metricName = item.SourceType == AlertEventSourceType.VitalSign
            ? AlertingHelpers.MetricDisplayName(item.Metric)
            : item.EventKey ?? "رویداد";
        return string.IsNullOrWhiteSpace(templateName) ? metricName : $"{templateName}: {metricName}";
    }

    private static string DefaultUnit(AlertMetric? metric) =>
        metric.HasValue ? AlertingHelpers.DefaultUnit(metric.Value) : string.Empty;

    private static IReadOnlyList<AlertRuleConflict> DetectConflicts(List<EffectiveAlertRule> rules)
    {
        var conflicts = new List<AlertRuleConflict>();

        foreach (var group in rules.GroupBy(r => (r.SourceType, Key: KeyOf(r))))
        {
            if (group.Count() < 2) continue;

            var signatures = group
                .Select(r => Signature(r))
                .Distinct(StringComparer.Ordinal)
                .ToList();

            if (signatures.Count < 2) continue;

            conflicts.Add(new AlertRuleConflict
            {
                SourceType = group.Key.SourceType,
                MetricOrEventKey = group.Key.Key,
                Message = "چند قاعده با آستانه/شدت متفاوت یک شاخص یکسان را هدف گرفته‌اند؛ لطفاً تعارض را برطرف کنید.",
                Candidates = group.Select(r => new AlertRuleConflictCandidate
                {
                    Origin = r.Origin,
                    Value = Describe(r),
                    Severity = r.Severity
                }).ToList()
            });
        }

        return conflicts;
    }

    private static string KeyOf(EffectiveAlertRule rule) =>
        rule.SourceType == AlertEventSourceType.VitalSign
            ? rule.Metric?.ToString() ?? "unknown"
            : rule.EventKey ?? "unknown";

    private static string Signature(EffectiveAlertRule rule) =>
        $"{rule.ComparisonOperator}|{rule.ThresholdLow}|{rule.ThresholdHigh}|{(int)rule.Severity}";

    private static string Describe(EffectiveAlertRule rule)
    {
        var op = rule.ComparisonOperator switch
        {
            AlertComparisonOperator.GreaterThan => ">",
            AlertComparisonOperator.LessThan => "<",
            AlertComparisonOperator.GreaterOrEqual => ">=",
            AlertComparisonOperator.LessOrEqual => "<=",
            AlertComparisonOperator.OutsideRange => "خارج از",
            AlertComparisonOperator.InsideRange => "داخل",
            AlertComparisonOperator.ChangeFromBaseline => "تغییر از پایه",
            AlertComparisonOperator.TrendChange => "روند",
            _ => "?"
        };

        var bounds = (rule.ThresholdLow, rule.ThresholdHigh) switch
        {
            (double l, double h) => $"{l}–{h}",
            (double l, null) => l.ToString(),
            (null, double h) => h.ToString(),
            _ => rule.BaselineValue?.ToString() ?? "-"
        };

        return $"{op} {bounds} {rule.Unit}".Trim();
    }
}
