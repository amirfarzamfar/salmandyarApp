using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using Salmandyar.Application.Common.Interfaces;
using Salmandyar.Application.Services.Alerting;
using Salmandyar.Application.Services.Notifications;
using Salmandyar.Application.Services.Settings;
using Salmandyar.Domain.Constants;
using Salmandyar.Domain.Entities;
using Salmandyar.Domain.Entities.Alerting;
using Salmandyar.Domain.Enums;
using Salmandyar.Infrastructure.Persistence;

namespace Salmandyar.Infrastructure.Services.Alerting;

/// <summary>
/// موتور ارزیابی قواعد هشدار. برای هر قاعدهٔ مؤثرِ منطبق بر ورودی:
/// ارزیابی مقایسه، بررسی تأیید/تداوم، ساخت <see cref="AlertEvent"/> با کلید یکتای
/// ضدتکرار (cooldown) و صف‌بندی تحویل‌ها به‌ازای هر (گیرنده × کانال).
/// </summary>
public class AlertEvaluationService : IAlertEvaluationService
{
    private readonly ApplicationDbContext _db;
    private readonly IAlertRuleResolver _resolver;
    private readonly IAlertMessageRenderer _renderer;
    private readonly INotificationSettingsService _notificationSettings;
    private readonly AlertNotificationQueue _queue;
    private readonly ITenantContext _tenant;
    private readonly ILogger<AlertEvaluationService> _logger;

    public AlertEvaluationService(
        ApplicationDbContext db,
        IAlertRuleResolver resolver,
        IAlertMessageRenderer renderer,
        INotificationSettingsService notificationSettings,
        AlertNotificationQueue queue,
        ITenantContext tenant,
        ILogger<AlertEvaluationService> logger)
    {
        _db = db;
        _resolver = resolver;
        _renderer = renderer;
        _notificationSettings = notificationSettings;
        _queue = queue;
        _tenant = tenant;
        _logger = logger;
    }

    public async Task<IReadOnlyList<AlertEvent>> EvaluateAsync(AlertEvaluationInput input, CancellationToken ct = default)
    {
        var created = new List<AlertEvent>();

        ResolvedAlertRules resolved;
        try
        {
            resolved = await _resolver.ResolveAsync(input.CareRecipientId, ct);
        }
        catch (Exception ex)
        {
            _logger.LogWarning(ex, "Alert rule resolution failed for care recipient {CareRecipientId}.", input.CareRecipientId);
            return created;
        }

        if (resolved.Rules.Count == 0)
        {
            return created;
        }

        var profile = await _db.PatientNotificationProfiles.AsNoTracking()
            .FirstOrDefaultAsync(p => p.CareRecipientId == input.CareRecipientId, ct);
        var profileEnabled = profile?.IsEnabled ?? false;

        var recipients = profile is null
            ? new List<PatientAlertRecipient>()
            : await _db.PatientAlertRecipients.AsNoTracking()
                .Where(r => r.ProfileId == profile.Id && r.IsActive)
                .OrderBy(r => r.Priority).ThenBy(r => r.Id)
                .ToListAsync(ct);

        var patientName = await _db.CareRecipients.AsNoTracking()
            .Where(cr => cr.Id == input.CareRecipientId)
            .Select(cr => (cr.FirstName + " " + cr.LastName).Trim())
            .FirstOrDefaultAsync(ct) ?? input.CareRecipientId.ToString();

        var messageTemplates = new Dictionary<int, NotificationMessageTemplate>();
        var link = $"/dashboard/patients/{input.CareRecipientId}?tab=alerts";

        foreach (var rule in resolved.Rules)
        {
            try
            {
                if (!Matches(rule, input)) continue;
                if (!UnitMatches(rule, input)) continue;

                // قاعدهٔ غیربحرانی زمانی ارزیابی می‌شود که پروفایل بیمار فعال باشد؛
                // اما قواعد ایمنی بحرانی همیشه و مستقل از تنظیمات عادی ارزیابی می‌شوند.
                if (!rule.IsCriticalSafety && !profileEnabled) continue;

                var measured = ResolveValue(rule, input);

                // قاعدهٔ «وقوع رویداد»: منابع غیرعلائم حیاتی (دارو/برنامه مراقبتی/سفارشی) که آستانهٔ عددی
                // ندارند با صرفِ تطبیق رویداد فعال می‌شوند. قواعد علائم حیاتی همیشه به مقدار عددی نیاز دارند.
                var isOccurrenceRule = measured is null
                    && rule.SourceType != AlertEventSourceType.VitalSign
                    && rule.ThresholdLow is null && rule.ThresholdHigh is null && rule.BaselineValue is null;

                if (measured is null && !isOccurrenceRule) continue;

                var value = measured ?? 0d;

                if (measured is not null && !await ViolatesAsync(rule, input, value, ct)) continue;
                if (!await IsConfirmedAsync(rule, input, ct)) continue;

                var key = BuildIdempotencyKey(rule, input);
                var exists = await _db.AlertEvents.AsNoTracking()
                    .AnyAsync(e => e.IdempotencyKey == key, ct);
                if (exists) continue;

                var template = await LoadMessageTemplateAsync(rule.MessageTemplateId, messageTemplates, ct);
                var variables = BuildVariables(patientName, rule, value, input, link);

                var detailedMessage = !string.IsNullOrWhiteSpace(template?.Body)
                    ? _renderer.Render(template!.Body, variables)
                    : BuildDefaultDetailedMessage(rule, value, variables);
                var title = !string.IsNullOrWhiteSpace(template?.Title)
                    ? _renderer.Render(template!.Title, variables)
                    : rule.Title;

                var alertEvent = new AlertEvent
                {
                    CareRecipientId = input.CareRecipientId,
                    OrganizationId = _tenant.OrganizationId,
                    RuleId = rule.RuleId,
                    TemplateItemId = rule.TemplateItemId,
                    SourceType = input.SourceType,
                    EventKey = ResolveEventKey(rule, input),
                    Metric = rule.Metric,
                    MeasuredValue = measured,
                    Unit = rule.Unit,
                    Severity = rule.Severity,
                    Title = Truncate(title, 300) ?? "هشدار علائم حیاتی",
                    Message = Truncate(detailedMessage, 2000) ?? string.Empty,
                    Status = AlertEventStatus.Open,
                    TriggeredAtUtc = input.OccurredAtUtc,
                    ReferenceId = Truncate(input.ReferenceId, 100),
                    Link = link,
                    IdempotencyKey = key,
                    CreatedAtUtc = DateTime.UtcNow
                };

                _db.AlertEvents.Add(alertEvent);
                await _db.SaveChangesAsync(ct);

                var enqueued = await EnqueueRecipientDeliveriesAsync(alertEvent, rule, input, title, detailedMessage, variables, recipients, ct);

                if (enqueued == 0 && rule.Severity >= AlertSeverity.High)
                {
                    await EnqueueStaffFallbackAsync(alertEvent, rule, title, detailedMessage, ct);
                }

                await _db.SaveChangesAsync(ct);
                created.Add(alertEvent);
            }
            catch (Exception ex)
            {
                _logger.LogWarning(ex,
                    "Alert evaluation failed for rule {Rule} (recipient {CareRecipientId}).",
                    rule.RuleKey, input.CareRecipientId);
            }
        }

        return created;
    }

    // ======================= تطبیق قاعده با ورودی =======================

    private static bool Matches(EffectiveAlertRule rule, AlertEvaluationInput input)
    {
        if (rule.SourceType != input.SourceType) return false;

        if (rule.SourceType == AlertEventSourceType.VitalSign)
        {
            if (rule.Metric is null || input.Metric is null || rule.Metric != input.Metric) return false;
            if (!string.IsNullOrWhiteSpace(rule.MeasurementType) &&
                !string.IsNullOrWhiteSpace(input.MeasurementType) &&
                !string.Equals(rule.MeasurementType, input.MeasurementType, StringComparison.OrdinalIgnoreCase))
            {
                return false;
            }
            return true;
        }

        if (string.IsNullOrWhiteSpace(rule.EventKey) || string.IsNullOrWhiteSpace(input.EventKey)) return false;
        return string.Equals(rule.EventKey, input.EventKey, StringComparison.OrdinalIgnoreCase);
    }

    private static bool UnitMatches(EffectiveAlertRule rule, AlertEvaluationInput input) =>
        string.IsNullOrWhiteSpace(rule.Unit) ||
        string.IsNullOrWhiteSpace(input.Unit) ||
        string.Equals(rule.Unit, input.Unit, StringComparison.OrdinalIgnoreCase);

    private static double? ResolveValue(EffectiveAlertRule rule, AlertEvaluationInput input)
    {
        if (rule.SourceType == AlertEventSourceType.VitalSign && rule.Metric is AlertMetric metric)
        {
            if (input.MetricValues is { } map && map.TryGetValue(metric, out var v)) return v;
            if (input.Metric == metric) return input.MeasuredValue;
            return null;
        }

        return input.MeasuredValue;
    }

    private static string ResolveEventKey(EffectiveAlertRule rule, AlertEvaluationInput input)
    {
        if (!string.IsNullOrWhiteSpace(input.EventKey)) return input.EventKey;
        if (!string.IsNullOrWhiteSpace(rule.EventKey)) return rule.EventKey!;
        return rule.SourceType == AlertEventSourceType.VitalSign
            ? NotificationEventKeys.VitalSignDanger
            : NotificationEventKeys.Generic;
    }

    // ======================= ارزیابی شرط =======================

    private async Task<bool> ViolatesAsync(EffectiveAlertRule rule, AlertEvaluationInput input, double value, CancellationToken ct)
    {
        if (rule.ComparisonOperator == AlertComparisonOperator.TrendChange)
        {
            var previous = await GetPreviousValueAsync(input, rule.Metric, ct);
            if (previous is null) return false;
            var threshold = rule.ThresholdHigh ?? rule.ThresholdLow;
            if (threshold is null) return false;
            return Math.Abs(value - previous.Value) >= threshold.Value;
        }

        return Violates(rule, value);
    }

    private static bool Violates(EffectiveAlertRule rule, double value)
    {
        switch (rule.ComparisonOperator)
        {
            case AlertComparisonOperator.GreaterThan:
            {
                var threshold = rule.ThresholdHigh ?? rule.ThresholdLow;
                return threshold is double t && value > t;
            }
            case AlertComparisonOperator.GreaterOrEqual:
            {
                var threshold = rule.ThresholdHigh ?? rule.ThresholdLow;
                return threshold is double t && value >= t;
            }
            case AlertComparisonOperator.LessThan:
            {
                var threshold = rule.ThresholdLow ?? rule.ThresholdHigh;
                return threshold is double t && value < t;
            }
            case AlertComparisonOperator.LessOrEqual:
            {
                var threshold = rule.ThresholdLow ?? rule.ThresholdHigh;
                return threshold is double t && value <= t;
            }
            case AlertComparisonOperator.OutsideRange:
            {
                if (rule.ThresholdLow is not double low && rule.ThresholdHigh is not double high) return false;
                var below = rule.ThresholdLow is double l && value < l;
                var above = rule.ThresholdHigh is double h && value > h;
                return below || above;
            }
            case AlertComparisonOperator.InsideRange:
            {
                if (rule.ThresholdLow is null && rule.ThresholdHigh is null) return false;
                var inside = (rule.ThresholdLow is not double l || value >= l) &&
                             (rule.ThresholdHigh is not double h || value <= h);
                return inside;
            }
            case AlertComparisonOperator.ChangeFromBaseline:
            {
                if (rule.BaselineValue is not double baseline) return false;
                var threshold = rule.ThresholdHigh ?? rule.ThresholdLow;
                if (threshold is null) return false;
                return Math.Abs(value - baseline) >= threshold.Value;
            }
            default:
                return false;
        }
    }

    private async Task<double?> GetPreviousValueAsync(AlertEvaluationInput input, AlertMetric? metric, CancellationToken ct)
    {
        if (metric is not AlertMetric m) return null;

        var recent = await _db.VitalSigns.AsNoTracking()
            .Where(v => v.CareRecipientId == input.CareRecipientId)
            .OrderByDescending(v => v.MeasuredAt).ThenByDescending(v => v.Id)
            .Take(2)
            .ToListAsync(ct);

        var values = recent
            .Select(v => AlertingHelpers.GetMetricValue(v, m))
            .Where(x => x.HasValue)
            .Select(x => x!.Value)
            .ToList();

        return values.Count >= 2 ? values[1] : null;
    }

    // ======================= تأیید/تداوم =======================

    private async Task<bool> IsConfirmedAsync(EffectiveAlertRule rule, AlertEvaluationInput input, CancellationToken ct)
    {
        if (rule.SourceType != AlertEventSourceType.VitalSign || rule.Metric is not AlertMetric metric)
        {
            return true; // منابع غیر علائم حیاتی با یک رویداد تأیید می‌شوند
        }

        if (rule.ConfirmationCount <= 1 && rule.SustainedMinutes <= 0)
        {
            return true;
        }

        if (rule.ComparisonOperator == AlertComparisonOperator.TrendChange)
        {
            return true;
        }

        var take = Math.Max(rule.ConfirmationCount, 3);
        var recent = await _db.VitalSigns.AsNoTracking()
            .Where(v => v.CareRecipientId == input.CareRecipientId)
            .OrderByDescending(v => v.MeasuredAt).ThenByDescending(v => v.Id)
            .Take(take)
            .ToListAsync(ct);

        if (recent.Count == 0)
        {
            return true; // بدون تاریخچه، تک‌رویداد کافی است
        }

        var consecutive = 0;
        DateTime? earliest = null;
        foreach (var vital in recent)
        {
            var val = AlertingHelpers.GetMetricValue(vital, metric);
            if (val is double d && Violates(rule, d))
            {
                consecutive++;
                earliest = vital.MeasuredAt;
            }
            else
            {
                break;
            }
        }

        if (consecutive < rule.ConfirmationCount)
        {
            return false;
        }

        if (rule.SustainedMinutes > 0 && earliest.HasValue)
        {
            if (input.OccurredAtUtc - earliest.Value < TimeSpan.FromMinutes(rule.SustainedMinutes))
            {
                return false;
            }
        }

        return true;
    }

    // ======================= صف‌بندی تحویل =======================

    private Task<int> EnqueueRecipientDeliveriesAsync(
        AlertEvent alertEvent,
        EffectiveAlertRule rule,
        AlertEvaluationInput input,
        string title,
        string detailedMessage,
        IReadOnlyDictionary<string, string> variables,
        List<PatientAlertRecipient> recipients,
        CancellationToken ct)
    {
        var count = 0;
        var severityKey = SeverityKey(rule.Severity);
        var genericSms = BuildGenericSms(variables);

        foreach (var recipient in recipients)
        {
            if (!AlertingHelpers.ConsentAllows(recipient.ConsentStatus)) continue;

            var allowedSeverities = AlertingHelpers.ParseSeverities(recipient.AllowedSeveritiesCsv);
            if (allowedSeverities.Count > 0 && !allowedSeverities.Contains(rule.Severity)) continue;

            var allowedChannels = AlertingHelpers.ParseChannels(recipient.AllowedChannelsCsv);
            var channels = rule.Channels.Count > 0 ? rule.Channels : new List<NotificationDeliveryChannel> { NotificationDeliveryChannel.InApp };
            if (allowedChannels.Count > 0)
            {
                channels = channels.Where(allowedChannels.Contains).ToList();
            }

            foreach (var channel in channels)
            {
                var address = AddressFor(channel, recipient.UserId, recipient.PhoneNumber, recipient.Email, recipient.DisplayName);
                if (string.IsNullOrWhiteSpace(address)) continue;

                var message = channel == NotificationDeliveryChannel.Sms ? genericSms : detailedMessage;
                var subject = channel == NotificationDeliveryChannel.Email ? title : null;

                _queue.Enqueue(
                    alertEvent.Id,
                    alertEvent.CareRecipientId,
                    alertEvent.OrganizationId,
                    alertEvent.EventKey,
                    channel,
                    address!,
                    recipient.DisplayName,
                    recipient.UserId,
                    subject,
                    message,
                    severityKey,
                    alertEvent.Link,
                    alertEvent.Id.ToString(),
                    AlertNotificationQueue.BuildIdempotencyKey(alertEvent.Id, $"rec:{recipient.Id}", channel));
                count++;
            }
        }

        return Task.FromResult(count);
    }

    private async Task EnqueueStaffFallbackAsync(
        AlertEvent alertEvent,
        EffectiveAlertRule rule,
        string title,
        string detailedMessage,
        CancellationToken ct)
    {
        var key = alertEvent.SourceType == AlertEventSourceType.VitalSign
            ? NotificationEventKeys.VitalSignDanger
            : NotificationEventKeys.Generic;

        List<Salmandyar.Application.DTOs.Settings.NotificationResolvedRecipientDto> staff;
        try
        {
            staff = await _notificationSettings.GetRoleRecipientsAsync(key);
        }
        catch (Exception ex)
        {
            _logger.LogWarning(ex, "Staff fallback recipients could not be resolved for event {EventId}.", alertEvent.Id);
            return;
        }

        if (staff.Count == 0) return;

        var severityKey = SeverityKey(rule.Severity);
        var genericSms = BuildGenericSms(BuildVariables(alertEvent.Title, rule, alertEvent.MeasuredValue ?? 0, null, alertEvent.Link));

        foreach (var person in staff)
        {
            // InApp
            if (!string.IsNullOrWhiteSpace(person.UserId))
            {
                _queue.Enqueue(alertEvent.Id, alertEvent.CareRecipientId, alertEvent.OrganizationId, key,
                    NotificationDeliveryChannel.InApp, person.UserId!, person.DisplayName, person.UserId,
                    null, detailedMessage, severityKey, alertEvent.Link, alertEvent.Id.ToString(),
                    AlertNotificationQueue.BuildIdempotencyKey(alertEvent.Id, $"staff:{person.UserId}", NotificationDeliveryChannel.InApp));
            }

            // Sms
            if (!string.IsNullOrWhiteSpace(person.PhoneNumber))
            {
                _queue.Enqueue(alertEvent.Id, alertEvent.CareRecipientId, alertEvent.OrganizationId, key,
                    NotificationDeliveryChannel.Sms, person.PhoneNumber!, person.DisplayName, person.UserId,
                    null, genericSms, severityKey, alertEvent.Link, alertEvent.Id.ToString(),
                    AlertNotificationQueue.BuildIdempotencyKey(alertEvent.Id, $"staff:{person.UserId ?? person.PhoneNumber}", NotificationDeliveryChannel.Sms));
            }

            // Email
            if (!string.IsNullOrWhiteSpace(person.Email))
            {
                _queue.Enqueue(alertEvent.Id, alertEvent.CareRecipientId, alertEvent.OrganizationId, key,
                    NotificationDeliveryChannel.Email, person.Email!, person.DisplayName, person.UserId,
                    title, detailedMessage, severityKey, alertEvent.Link, alertEvent.Id.ToString(),
                    AlertNotificationQueue.BuildIdempotencyKey(alertEvent.Id, $"staff:{person.UserId ?? person.Email}", NotificationDeliveryChannel.Email));
            }
        }
    }

    private static string? AddressFor(
        NotificationDeliveryChannel channel, string? userId, string? phone, string? email, string displayName) =>
        channel switch
        {
            NotificationDeliveryChannel.InApp => userId,
            NotificationDeliveryChannel.Sms => phone,
            NotificationDeliveryChannel.Email => email,
            NotificationDeliveryChannel.Bale => phone ?? userId ?? displayName,
            _ => null
        };

    private async Task<NotificationMessageTemplate?> LoadMessageTemplateAsync(
        int? templateId, Dictionary<int, NotificationMessageTemplate> cache, CancellationToken ct)
    {
        if (templateId is not int id) return null;
        if (cache.TryGetValue(id, out var cached)) return cached;

        var template = await _db.NotificationMessageTemplates.AsNoTracking()
            .FirstOrDefaultAsync(t => t.Id == id, ct);
        if (template is not null) cache[id] = template;
        return template;
    }

    // ======================= متن پیام و متغیرها =======================

    private static Dictionary<string, string> BuildVariables(
        string patientName, EffectiveAlertRule rule, double value, AlertEvaluationInput? input, string? link)
    {
        return new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase)
        {
            ["PatientName"] = patientName,
            ["MetricName"] = rule.Metric is AlertMetric m ? AlertingHelpers.MetricDisplayName(m) : rule.EventKey ?? "رویداد",
            ["MeasuredValue"] = FormatNumber(value),
            ["Unit"] = rule.Unit ?? string.Empty,
            ["Severity"] = SeverityLabel(rule.Severity),
            ["EventTime"] = input is null ? string.Empty : ServiceNotificationFormatting.FormatJalaliDateTime(input.OccurredAtUtc),
            ["CaregiverName"] = string.Empty,
            ["ActionLink"] = link ?? string.Empty
        };
    }

    private static string BuildDefaultDetailedMessage(EffectiveAlertRule rule, double value, IReadOnlyDictionary<string, string> variables)
    {
        var metricName = variables.TryGetValue("MetricName", out var m) ? m : "شاخص";
        var unit = rule.Unit ?? string.Empty;
        var instruction = string.IsNullOrWhiteSpace(rule.Instruction) ? string.Empty : $" — {rule.Instruction}";
        return $"{variables["PatientName"]}: مقدار {metricName} برابر {FormatNumber(value)} {unit} ثبت شد که خارج از محدوده است.{instruction}";
    }

    private static string BuildGenericSms(IReadOnlyDictionary<string, string> variables)
    {
        var name = variables.TryGetValue("PatientName", out var n) && !string.IsNullOrWhiteSpace(n) ? n : "بیمار";
        var link = variables.TryGetValue("ActionLink", out var l) ? l : string.Empty;
        return $"هشدار علائم حیاتی برای {name}. برای مشاهده جزئیات وارد سامانه شوید: {link}";
    }

    private static string BuildIdempotencyKey(EffectiveAlertRule rule, AlertEvaluationInput input)
    {
        var cooldown = Math.Max(1, rule.CooldownMinutes);
        var bucket = input.OccurredAtUtc.Ticks / (TimeSpan.TicksPerMinute * cooldown);
        var metricOrEvent = rule.Metric?.ToString() ?? rule.EventKey ?? "event";
        var key = $"{input.CareRecipientId}:{(int)input.SourceType}:{metricOrEvent}:{rule.RuleKey}:{bucket}";
        return key.Length <= 400 ? key : key[..400];
    }

    private static string SeverityKey(AlertSeverity severity) => severity.ToString();

    private static string SeverityLabel(AlertSeverity severity) => severity switch
    {
        AlertSeverity.Info => "اطلاع",
        AlertSeverity.Low => "کم",
        AlertSeverity.Medium => "متوسط",
        AlertSeverity.High => "بالا",
        AlertSeverity.Critical => "بحرانی",
        _ => severity.ToString()
    };

    private static string FormatNumber(double value) =>
        Math.Abs(value - Math.Round(value)) < 0.001
            ? ((long)Math.Round(value)).ToString()
            : value.ToString("0.##");

    private static string? Truncate(string? value, int max) =>
        string.IsNullOrEmpty(value) ? value : (value.Length <= max ? value : value[..max]);
}
