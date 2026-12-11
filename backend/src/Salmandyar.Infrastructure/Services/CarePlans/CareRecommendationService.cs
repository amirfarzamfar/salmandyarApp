using System.Globalization;
using Microsoft.EntityFrameworkCore;
using Salmandyar.Application.DTOs.CarePlan;
using Salmandyar.Application.Services;
using Salmandyar.Application.Services.CarePlans;
using Salmandyar.Application.Services.Patients;
using Salmandyar.Domain.Entities;
using Salmandyar.Domain.Entities.CarePlan;
using Salmandyar.Domain.Enums;
using Salmandyar.Infrastructure.Persistence;

namespace Salmandyar.Infrastructure.Services.CarePlans;

/// <summary>
/// موتور هوشمند تحلیل وضعیت بیمار و پیشنهاد برنامه مراقبتی.
///
/// اصول طراحی:
/// - تمام منطق «قاعده‌محور و قطعی» است و سمت سرور اجرا می‌شود؛ هیچ تصمیم بالینی حساسی به مدل زبانی سپرده نمی‌شود.
/// - هر پیشنهاد یک دلیل، مبنای داده، بازه تحلیل و محدودیت داده دارد (توضیح‌پذیری).
/// - موتور هیچ‌وقت خودکار اقدام انجام نمی‌دهد و دارو/دوز را تغییر نمی‌دهد؛ خروجی صرفاً پیشنهاد برای بررسی پرستار است.
/// - پیشنهادها برای ممیزی قابل ذخیره‌اند و با DedupKey از تکرار جلوگیری می‌شود.
/// </summary>
public class CareRecommendationService : CarePlanServiceBase, ICareRecommendationService
{
    private const int VitalWindowDays = 30;
    private const int LabWindowDays = 90;

    // آستانه‌های بالینی پایه (مبنای قاعده قطعی؛ نه تشخیص).
    private const int SysHigh = 160;
    private const int SysCritical = 180;
    private const int SysLow = 95;
    private const int DiaHigh = 100;
    private const int PulseHigh = 110;
    private const int PulseLow = 50;
    private const int RespHigh = 24;
    private const double TempHigh = 38.0;
    private const double TempCritical = 39.0;
    private const int Spo2Low = 92;
    private const int Spo2Critical = 88;
    private const int GlucoseHigh = 250;
    private const int GlucoseLow = 70;

    public CareRecommendationService(ApplicationDbContext context, IPatientService patientService)
        : base(context, patientService)
    {
    }

    /// <summary>پیشنهاد تولیدشده در حافظه، پیش از تبدیل به DTO یا ذخیره‌سازی.</summary>
    private sealed record GeneratedRecommendation(
        CareRecommendationType Type,
        CareRecommendationSeverity Severity,
        string RuleKey,
        string Title,
        string Reason,
        string? SuggestedAction,
        string? DataLimitation,
        string? RelatedMetric,
        int? RelatedActionDefinitionId,
        int? RelatedTemplateId,
        List<CareRecommendationEvidenceDto> Evidence);

    // ======================= خلاصه وضعیت بیمار =======================

    public async Task<CarePatientSummaryDto> GetSummaryAsync(int careRecipientId, CarePlanActor actor, CancellationToken ct = default)
    {
        await EnsureRecipientVisibleAsync(careRecipientId, actor, ct);

        var recipient = await Context.CareRecipients.AsNoTracking()
            .FirstOrDefaultAsync(r => r.Id == careRecipientId, ct)
            ?? throw CarePlanException.NotFound("بیمار یافت نشد.");

        var activePlan = await Context.CarePlans.AsNoTracking()
            .Where(p => p.CareRecipientId == careRecipientId && p.Status == CarePlanStatus.Active)
            .OrderByDescending(p => p.PublishedAtUtc ?? p.CreatedAtUtc)
            .FirstOrDefaultAsync(ct);

        var activeTasksCount = activePlan is null ? 0
            : await Context.CareTasks.AsNoTracking().CountAsync(t => t.CarePlanId == activePlan.Id && t.IsActive, ct);

        var vitalsFrom = DateTime.UtcNow.AddDays(-7);
        var labsFrom = DateTime.UtcNow.AddDays(-30);

        var lastVital = await Context.VitalSigns.AsNoTracking()
            .Where(v => v.CareRecipientId == careRecipientId)
            .OrderByDescending(v => v.MeasuredAt)
            .Select(v => (DateTime?)v.MeasuredAt)
            .FirstOrDefaultAsync(ct);

        var lastLab = await Context.PatientLabReports.AsNoTracking()
            .Where(r => r.PatientId == careRecipientId && !r.IsDeleted)
            .OrderByDescending(r => r.PerformedAt)
            .Select(r => (DateTime?)r.PerformedAt)
            .FirstOrDefaultAsync(ct);

        var hasRecentVitals = await Context.VitalSigns.AsNoTracking()
            .AnyAsync(v => v.CareRecipientId == careRecipientId && v.MeasuredAt >= vitalsFrom, ct);
        var hasRecentLabs = await Context.PatientLabReports.AsNoTracking()
            .AnyAsync(r => r.PatientId == careRecipientId && !r.IsDeleted && r.PerformedAt >= labsFrom, ct);

        var tags = await DetectConditionTagsAsync(recipient, ct);

        return new CarePatientSummaryDto
        {
            CareRecipientId = careRecipientId,
            Name = $"{recipient.FirstName} {recipient.LastName}".Trim(),
            Age = ComputeAge(recipient.DateOfBirth),
            CareLevel = recipient.CareLevel,
            CurrentStatus = recipient.CurrentStatus,
            PrimaryDiagnosis = string.IsNullOrWhiteSpace(recipient.PrimaryDiagnosis) ? null : recipient.PrimaryDiagnosis,
            MedicalHistory = string.IsNullOrWhiteSpace(recipient.MedicalHistory) ? null : recipient.MedicalHistory,
            Needs = string.IsNullOrWhiteSpace(recipient.Needs) ? null : recipient.Needs,
            ActivePlanId = activePlan?.Id,
            ActivePlanTitle = activePlan?.Title,
            ActiveTasksCount = activeTasksCount,
            HasRecentVitals = hasRecentVitals,
            HasRecentLabs = hasRecentLabs,
            LastVitalAtUtc = lastVital,
            LastLabAtUtc = lastLab,
            DetectedTags = tags
        };
    }

    // ======================= تولید پیشنهادها =======================

    public async Task<CareConsultationResultDto> GenerateAsync(GenerateRecommendationsDto dto, CarePlanActor actor, CancellationToken ct = default)
    {
        await EnsureRecipientVisibleAsync(dto.CareRecipientId, actor, ct);

        var summary = await GetSummaryAsync(dto.CareRecipientId, actor, ct);
        var recipient = await Context.CareRecipients.AsNoTracking()
            .FirstOrDefaultAsync(r => r.Id == dto.CareRecipientId, ct)
            ?? throw CarePlanException.NotFound("بیمار یافت نشد.");

        var tags = summary.DetectedTags;
        var limitations = new List<string>();

        var generated = new List<GeneratedRecommendation>();

        // ۱) پیشنهاد تمپلیت‌های متناسب
        var (templateSuggestions, templateRecommendations, templateLimitation) =
            await SuggestTemplatesAsync(recipient, summary.Age, tags, ct);
        generated.AddRange(templateRecommendations);
        if (templateLimitation is not null) limitations.Add(templateLimitation);

        // ۲) روند علائم حیاتی
        var (vitalRecommendations, vitalLimitations) = await AnalyzeVitalsAsync(dto.CareRecipientId, ct);
        generated.AddRange(vitalRecommendations);
        limitations.AddRange(vitalLimitations);

        // ۳) تغییرات آزمایش‌ها
        var (labRecommendations, labLimitations) = await AnalyzeLabsAsync(dto.CareRecipientId, ct);
        generated.AddRange(labRecommendations);
        limitations.AddRange(labLimitations);

        // ۴) ارزیابی وضعیت عملکردی/پوست/خطر سقوط
        var planId = dto.CarePlanId ?? summary.ActivePlanId;
        var (functionalRecommendations, functionalLimitations) = await AnalyzeFunctionalStatusAsync(dto.CareRecipientId, planId, tags, ct);
        generated.AddRange(functionalRecommendations);
        limitations.AddRange(functionalLimitations);

        // ۵) اقدامات ناقص/ثبت‌نشده و بازبینی برنامه
        var (planRecommendations, planLimitations) = await AnalyzePlanAsync(dto.CareRecipientId, planId, tags, ct);
        generated.AddRange(planRecommendations);
        limitations.AddRange(planLimitations);

        // حذف پیشنهادهای تکراری در همان اجرا (بر اساس RuleKey).
        generated = generated
            .GroupBy(g => g.RuleKey, StringComparer.OrdinalIgnoreCase)
            .Select(g => g.OrderByDescending(x => x.Severity).First())
            .ToList();

        var now = DateTime.UtcNow;

        if (dto.Persist && generated.Count > 0)
        {
            await PersistRecommendationsAsync(dto.CareRecipientId, planId, generated, ct);
        }

        var recommendationDtos = generated
            .OrderByDescending(g => g.Severity)
            .ThenBy(g => g.Type)
            .Select(g => new CareRecommendationDto
            {
                Id = 0,
                Type = g.Type,
                Severity = g.Severity,
                Status = CareRecommendationStatus.New,
                Source = g.RelatedTemplateId.HasValue ? CareRecommendationSource.Template : CareRecommendationSource.Rule,
                RuleKey = g.RuleKey,
                Title = g.Title,
                Reason = g.Reason,
                SuggestedAction = g.SuggestedAction,
                DataLimitation = g.DataLimitation,
                Evidence = g.Evidence,
                RelatedMetric = g.RelatedMetric,
                RelatedActionDefinitionId = g.RelatedActionDefinitionId,
                RelatedTemplateId = g.RelatedTemplateId,
                GeneratedAtUtc = now
            })
            .ToList();

        return new CareConsultationResultDto
        {
            Summary = summary,
            Recommendations = recommendationDtos,
            SuggestedTemplates = templateSuggestions,
            DataLimitations = limitations.Distinct().ToList(),
            GeneratedAtUtc = now
        };
    }

    // ======================= خواندن و رسیدگی =======================

    public async Task<List<CareRecommendationDto>> GetRecommendationsAsync(int careRecipientId, int? carePlanId, CareRecommendationStatus? status, CarePlanActor actor, CancellationToken ct = default)
    {
        await EnsureRecipientVisibleAsync(careRecipientId, actor, ct);

        var q = Context.CareRecommendations.AsNoTracking()
            .Where(r => r.CareRecipientId == careRecipientId);

        if (carePlanId.HasValue) q = q.Where(r => r.CarePlanId == carePlanId.Value);
        if (status.HasValue) q = q.Where(r => r.Status == status.Value);

        var list = await q
            .OrderByDescending(r => r.Severity)
            .ThenByDescending(r => r.GeneratedAtUtc)
            .Take(200)
            .ToListAsync(ct);

        return list.Select(MapRecommendation).ToList();
    }

    public async Task<CareRecommendationDto> HandleRecommendationAsync(long id, HandleRecommendationDto dto, CarePlanActor actor, CancellationToken ct = default)
    {
        var entity = await Context.CareRecommendations.FirstOrDefaultAsync(r => r.Id == id, ct)
            ?? throw CarePlanException.NotFound("پیشنهاد یافت نشد.");

        await EnsureRecipientVisibleAsync(entity.CareRecipientId, actor, ct);

        if (entity.Status != CareRecommendationStatus.New)
            throw CarePlanException.Conflict("این پیشنهاد قبلاً رسیدگی شده است.");

        entity.Status = dto.Status is CareRecommendationStatus.New ? CareRecommendationStatus.Acknowledged : dto.Status;
        entity.HandledById = actor.UserId;
        entity.HandledAtUtc = DateTime.UtcNow;
        entity.HandleNote = dto.Note?.Trim();

        await SaveAsync(ct);
        AddAudit(actor, "HandleRecommendation", nameof(CareRecommendation), entity.Id.ToString(),
            $"{entity.RuleKey} → {entity.Status}");
        await SaveAsync(ct);

        return MapRecommendation(entity);
    }

    // ======================= تحلیل: تمپلیت‌ها =======================

    private async Task<(List<CarePlanningSuggestionDto> Suggestions, List<GeneratedRecommendation> Recommendations, string? Limitation)>
        SuggestTemplatesAsync(CareRecipient recipient, int? age, List<string> tags, CancellationToken ct)
    {
        var templates = await Context.CarePlanTemplates.AsNoTracking()
            .Where(t => t.IsActive)
            .Select(t => new
            {
                t.Id,
                t.Code,
                t.Title,
                t.Description,
                t.ConditionTagsJson,
                t.TargetAgeMin,
                t.TargetAgeMax,
                t.TargetCareLevel,
                ItemsCount = t.Items.Count
            })
            .ToListAsync(ct);

        if (templates.Count == 0)
            return (new(), new(), null);

        var tagSet = tags.ToHashSet(StringComparer.OrdinalIgnoreCase);
        var suggestions = new List<CarePlanningSuggestionDto>();
        var recommendations = new List<GeneratedRecommendation>();

        foreach (var t in templates)
        {
            var templateTags = DeserializeTags(t.ConditionTagsJson);
            if (templateTags.Count == 0) continue;

            var matched = templateTags.Where(tagSet.Contains).ToList();
            if (matched.Count == 0) continue;

            var score = (int)Math.Round(matched.Count * 100.0 / templateTags.Count);

            // تناسب سنی
            if (age.HasValue)
            {
                if (t.TargetAgeMin.HasValue && age.Value < t.TargetAgeMin.Value) score -= 15;
                if (t.TargetAgeMax.HasValue && age.Value > t.TargetAgeMax.Value) score -= 15;
            }
            // تناسب سطح مراقبت
            if (t.TargetCareLevel.HasValue && t.TargetCareLevel.Value == recipient.CareLevel) score += 10;

            if (score < 40) continue;

            var reason = $"این تمپلیت با {matched.Count} شرط ثبت‌شده بیمار هم‌خوانی دارد: {string.Join("، ", matched.Select(TagLabel))}.";
            suggestions.Add(new CarePlanningSuggestionDto
            {
                TemplateId = t.Id,
                Code = t.Code,
                Title = t.Title,
                Description = t.Description,
                MatchScore = Math.Clamp(score, 0, 100),
                MatchedTags = matched,
                Reason = reason,
                ItemsCount = t.ItemsCount
            });

            recommendations.Add(new GeneratedRecommendation(
                CareRecommendationType.TemplateSuggestion,
                ScoreToSeverity(score),
                $"template:{t.Code}",
                $"پیشنهاد تمپلیت: {t.Title}",
                reason,
                "انتخاب تمپلیت، بررسی و شخصی‌سازی آن توسط پرستار و سپس انتشار برنامه.",
                null,
                null,
                null,
                t.Id,
                matched.Select(m => new CareRecommendationEvidenceDto
                {
                    Label = TagLabel(m),
                    Value = "ثبت‌شده در پرونده بیمار",
                    AnalysisWindow = "اطلاعات پایه پرونده"
                }).ToList()));
        }

        var ordered = suggestions.OrderByDescending(s => s.MatchScore).Take(6).ToList();
        var allowedIds = ordered.Select(s => s.TemplateId).ToHashSet();
        recommendations = recommendations.Where(r => r.RelatedTemplateId.HasValue && allowedIds.Contains(r.RelatedTemplateId.Value)).ToList();

        return (ordered, recommendations, null);
    }

    // ======================= تحلیل: علائم حیاتی =======================

    private async Task<(List<GeneratedRecommendation> Recommendations, List<string> Limitations)> AnalyzeVitalsAsync(int careRecipientId, CancellationToken ct)
    {
        var recommendations = new List<GeneratedRecommendation>();
        var limitations = new List<string>();

        var from = DateTime.UtcNow.AddDays(-VitalWindowDays);
        var vitals = await Context.VitalSigns.AsNoTracking()
            .Where(v => v.CareRecipientId == careRecipientId && v.MeasuredAt >= from)
            .OrderBy(v => v.MeasuredAt)
            .ToListAsync(ct);

        if (vitals.Count == 0)
        {
            limitations.Add("هیچ علامت حیاتی در ۳۰ روز اخیر ثبت نشده است؛ تحلیل روند علائم حیاتی انجام نشد.");
            return (recommendations, limitations);
        }

        var now = DateTime.UtcNow;
        var last24 = vitals.Where(v => v.MeasuredAt >= now.AddDays(-1)).ToList();
        var last7 = vitals.Where(v => v.MeasuredAt >= now.AddDays(-7)).ToList();

        // --- فشار خون ---
        var bpWindow = last24.Count > 0 ? last24 : vitals.TakeLast(3).ToList();
        var recentSys = bpWindow.Select(v => v.SystolicBloodPressure).ToList();
        var maxSys = recentSys.Max();
        var minSys = recentSys.Min();
        var maxDia = bpWindow.Max(v => v.DiastolicBloodPressure);

        if (maxSys >= SysCritical || minSys <= SysLow || maxDia >= 120)
        {
            recommendations.Add(new GeneratedRecommendation(
                CareRecommendationType.VitalTrend,
                maxSys >= SysCritical ? CareRecommendationSeverity.Critical : CareRecommendationSeverity.High,
                "vital:bp-critical",
                "فشار خون در محدوده پرخطر",
                $"بیشترین فشار سیستول ثبت‌شده در ۲۴ ساعت اخیر {LabInsights.Fa(maxSys.ToString())} mmHg و کمترین آن {LabInsights.Fa(minSys.ToString())} mmHg بوده است که خارج از محدوده معمول و نیازمند بررسی فوری است.",
                "بررسی سریع وضعیت همودینامیک بیمار، کنترل مجدد فشار خون و ارزیابی علائم بالینی همراه.",
                last24.Count == 0 ? "در ۲۴ ساعت اخیر ثبت فشار خون وجود ندارد؛ از آخرین مقادیر موجود استفاده شد." : null,
                "BloodPressure",
                null, null,
                BuildBpEvidence(last24.Count > 0 ? last24 : vitals.TakeLast(3).ToList())));
        }
        else if (maxSys >= SysHigh || maxDia >= DiaHigh)
        {
            recommendations.Add(new GeneratedRecommendation(
                CareRecommendationType.VitalTrend,
                CareRecommendationSeverity.Medium,
                "vital:bp-high",
                "افزایش فشار خون در بازه اخیر",
                $"فشار خون سیستول تا {LabInsights.Fa(maxSys.ToString())} mmHg ثبت شده که بالاتر از محدوده هدف است.",
                "پایش دقیق‌تر فشار خون و بررسی پاسخ به درمان با هماهنگی تیم درمان.",
                null,
                "BloodPressure",
                null, null,
                BuildBpEvidence((last24.Count > 0 ? last24 : vitals.TakeLast(3)).ToList())));
        }

        // --- SpO2 ---
        var minSpo2 = vitals.Where(v => v.MeasuredAt >= now.AddDays(-2)).Select(v => (int?)v.OxygenSaturation).Min();
        if (minSpo2.HasValue && minSpo2.Value <= Spo2Low)
        {
            recommendations.Add(new GeneratedRecommendation(
                CareRecommendationType.MonitoringNeed,
                minSpo2.Value <= Spo2Critical ? CareRecommendationSeverity.Critical : CareRecommendationSeverity.High,
                "vital:spo2-low",
                "افت اشباع اکسیژن خون (SpO2)",
                $"کمترین SpO2 ثبت‌شده در ۴۸ ساعت اخیر {LabInsights.Fa(minSpo2.Value.ToString())}٪ بوده که پایین‌تر از حد مطلوب است.",
                "پایش مستمر SpO2، بررسی وضعیت تنفسی و راه هوایی و در صورت لزوم اطلاع به پزشک.",
                null, "SpO2", null, null,
                new List<CareRecommendationEvidenceDto> { new() { Label = "کمترین SpO2", Value = $"{LabInsights.Fa(minSpo2.Value.ToString())}٪", AnalysisWindow = "۴۸ ساعت اخیر" } }));
        }

        // --- دمای بدن ---
        var maxTemp = vitals.Where(v => v.MeasuredAt >= now.AddDays(-2)).Select(v => v.BodyTemperature).DefaultIfEmpty(0).Max();
        if (maxTemp >= TempHigh)
        {
            recommendations.Add(new GeneratedRecommendation(
                CareRecommendationType.MonitoringNeed,
                maxTemp >= TempCritical ? CareRecommendationSeverity.High : CareRecommendationSeverity.Medium,
                "vital:temp-high",
                "افزایش دمای بدن",
                $"بیشترین دمای ثبت‌شده در ۴۸ ساعت اخیر {LabInsights.Num((decimal)maxTemp)} درجه سلسیوس بوده است که احتمال تب/عفونت را مطرح می‌کند.",
                "پایش تب، بررسی علائم عفونت (زخم، سوند، تنفسی) و مستندسازی کامل.",
                null, "BodyTemperature", null, null,
                new List<CareRecommendationEvidenceDto> { new() { Label = "بیشترین دما", Value = $"{LabInsights.Num((decimal)maxTemp)}°", AnalysisWindow = "۴۸ ساعت اخیر" } }));
        }

        // --- ضربان قلب ---
        var maxPulse = (last24.Count > 0 ? last24 : vitals.TakeLast(3)).Max(v => v.PulseRate);
        var minPulse = (last24.Count > 0 ? last24 : vitals.TakeLast(3)).Min(v => v.PulseRate);
        if (maxPulse >= PulseHigh || minPulse <= PulseLow)
        {
            recommendations.Add(new GeneratedRecommendation(
                CareRecommendationType.MonitoringNeed,
                CareRecommendationSeverity.Medium,
                "vital:pulse-abnormal",
                "تغییر غیرمعمول ضربان قلب",
                $"ضربان قلب در بازه اخیر بین {LabInsights.Fa(minPulse.ToString())} و {LabInsights.Fa(maxPulse.ToString())} ضربه در دقیقه ثبت شده است.",
                "پایش ضربان قلب همراه با علائم بالینی و بررسی داروهای مؤثر بر ضربان.",
                null, "PulseRate", null, null,
                new List<CareRecommendationEvidenceDto> { new() { Label = "ضربان (بازه)", Value = $"{LabInsights.Fa(minPulse.ToString())}–{LabInsights.Fa(maxPulse.ToString())}", AnalysisWindow = "۲۴ ساعت اخیر" } }));
        }

        // --- تعداد تنفس ---
        var maxResp = vitals.Where(v => v.MeasuredAt >= now.AddDays(-2)).Select(v => v.RespiratoryRate).DefaultIfEmpty(0).Max();
        if (maxResp >= RespHigh)
        {
            recommendations.Add(new GeneratedRecommendation(
                CareRecommendationType.MonitoringNeed,
                CareRecommendationSeverity.Medium,
                "vital:rr-high",
                "افزایش تعداد تنفس",
                $"بیشترین تعداد تنفس ثبت‌شده در ۴۸ ساعت اخیر {LabInsights.Fa(maxResp.ToString())} در دقیقه بوده که بالاتر از حد طبیعی است.",
                "بررسی وضعیت تنفسی و اکسیژن‌رسانی و مستندسازی یافته‌ها.",
                null, "RespiratoryRate", null, null,
                new List<CareRecommendationEvidenceDto> { new() { Label = "بیشترین تعداد تنفس", Value = $"{LabInsights.Fa(maxResp.ToString())} بار/دقیقه", AnalysisWindow = "۴۸ ساعت اخیر" } }));
        }

        // --- قند خون ---
        var sugarValues = vitals.Where(v => v.BloodSugar.HasValue && v.MeasuredAt >= now.AddDays(-3))
            .Select(v => v.BloodSugar!.Value).ToList();
        if (sugarValues.Count > 0)
        {
            var maxSugar = sugarValues.Max();
            var minSugar = sugarValues.Min();
            if (maxSugar >= GlucoseHigh || minSugar <= GlucoseLow)
            {
                recommendations.Add(new GeneratedRecommendation(
                    CareRecommendationType.MonitoringNeed,
                    maxSugar >= 300 || minSugar <= 54 ? CareRecommendationSeverity.High : CareRecommendationSeverity.Medium,
                    "vital:glucose-abnormal",
                    "قند خون خارج از محدوده هدف",
                    $"قند خون ثبت‌شده در ۷۲ ساعت اخیر بین {LabInsights.Fa(minSugar.ToString())} و {LabInsights.Fa(maxSugar.ToString())} mg/dL بوده است.",
                    "پایش قند خون، بررسی علائم افت/افزایش قند و هماهنگی برای بازبینی برنامه دارویی.",
                    null, "BloodSugar", null, null,
                    new List<CareRecommendationEvidenceDto> { new() { Label = "قند خون (بازه)", Value = $"{LabInsights.Fa(minSugar.ToString())}–{LabInsights.Fa(maxSugar.ToString())} mg/dL", AnalysisWindow = "۷۲ ساعت اخیر" } }));
            }
        }

        // --- روند ۷ روزه فشار خون (تفکیک روند از مقدار منفرد) ---
        if (last7.Count >= 3)
        {
            var avg7 = last7.Average(v => (double)v.SystolicBloodPressure);
            if (last24.Count >= 1)
            {
                var avg24 = last24.Average(v => (double)v.SystolicBloodPressure);
                var delta = avg24 - avg7;
                if (Math.Abs(delta) >= 15)
                {
                    var trendLabel = delta > 0 ? "افزایشی" : "کاهشی";
                    recommendations.Add(new GeneratedRecommendation(
                        CareRecommendationType.VitalTrend,
                        CareRecommendationSeverity.Medium,
                        "vital:bp-trend",
                        $"روند {trendLabel} فشار خون",
                        $"میانگین فشار سیستول ۲۴ ساعت اخیر ({LabInsights.Fa(Math.Round(avg24).ToString())} mmHg) نسبت به میانگین ۷ روز اخیر ({LabInsights.Fa(Math.Round(avg7).ToString())} mmHg) به‌صورت {trendLabel} تغییر کرده است.",
                        "بررسی روند فشار خون در چند نوبت و مستندسازی؛ توجه به تأثیر داروها و شرایط بیمار.",
                        null, "BloodPressure", null, null,
                        new List<CareRecommendationEvidenceDto>
                        {
                            new() { Label = "میانگین ۲۴ ساعت", Value = $"{LabInsights.Fa(Math.Round(avg24).ToString())} mmHg", AnalysisWindow = "۲۴ ساعت اخیر" },
                            new() { Label = "میانگین ۷ روز", Value = $"{LabInsights.Fa(Math.Round(avg7).ToString())} mmHg", AnalysisWindow = "۷ روز اخیر" }
                        }));
                }
            }
        }

        return (recommendations, limitations);
    }

    // ======================= تحلیل: آزمایش‌ها =======================

    private async Task<(List<GeneratedRecommendation> Recommendations, List<string> Limitations)> AnalyzeLabsAsync(int careRecipientId, CancellationToken ct)
    {
        var recommendations = new List<GeneratedRecommendation>();
        var limitations = new List<string>();

        var from = DateTime.UtcNow.AddDays(-LabWindowDays);
        var reports = await Context.PatientLabReports.AsNoTracking()
            .Where(r => r.PatientId == careRecipientId && !r.IsDeleted && r.PerformedAt >= from)
            .Include(r => r.Results).ThenInclude(res => res.Definition)
            .OrderByDescending(r => r.PerformedAt)
            .Take(8)
            .ToListAsync(ct);

        if (reports.Count == 0)
        {
            limitations.Add("هیچ آزمایش معتبری در ۹۰ روز اخیر ثبت نشده است؛ تحلیل روند آزمایش‌ها انجام نشد.");
            return (recommendations, limitations);
        }

        var latestReport = reports[0];

        // مقادیر بحرانی در آخرین گزارش
        foreach (var res in latestReport.Results)
        {
            var numeric = ResolveNumeric(res);
            if (numeric is null) continue;

            var (status, label) = ClassifyLabStatus(numeric.Value, res.CriticalMin, res.CriticalMax, res.ReferenceMin, res.ReferenceMax);
            if (status is "critical-high" or "critical-low")
            {
                recommendations.Add(new GeneratedRecommendation(
                    CareRecommendationType.LabChange,
                    CareRecommendationSeverity.Critical,
                    $"lab:critical:{res.Definition?.Code ?? res.Name}",
                    $"مقدار بحرانی آزمایش: {res.Name}",
                    $"در آزمایش مورخ {FormatDate(latestReport.PerformedAt)}، مقدار {res.Name} برابر {FormatValue(numeric.Value, res.Unit)} ثبت شده که در محدوده بحرانی قرار دارد.",
                    "اطلاع فوری به پزشک/تیم درمان و پایش دقیق‌تر وضعیت بیمار؛ ادامه مراقبت روتین جایگزین ارزیابی و اقدام فوری نیست.",
                    null, res.Definition?.Code ?? res.Name, null, null,
                    new List<CareRecommendationEvidenceDto> { new() { Label = res.Name, Value = FormatValue(numeric.Value, res.Unit), AtUtc = latestReport.PerformedAt, AnalysisWindow = "آخرین آزمایش" } }));
            }
            else if (status is "high" or "low")
            {
                recommendations.Add(new GeneratedRecommendation(
                    CareRecommendationType.LabChange,
                    CareRecommendationSeverity.Low,
                    $"lab:abnormal:{res.Definition?.Code ?? res.Name}",
                    $"یافته غیرطبیعی آزمایش: {res.Name}",
                    $"مقدار {res.Name} در آخرین آزمایش ({FormatDate(latestReport.PerformedAt)}) برابر {FormatValue(numeric.Value, res.Unit)} و {label} است.",
                    "پایش مجدد در آزمایش بعدی و توجه به روند تغییرات؛ در صورت ادامه، بررسی توسط تیم درمان.",
                    null, res.Definition?.Code ?? res.Name, null, null,
                    new List<CareRecommendationEvidenceDto> { new() { Label = res.Name, Value = FormatValue(numeric.Value, res.Unit), AtUtc = latestReport.PerformedAt, AnalysisWindow = "آخرین آزمایش" } }));
            }
        }

        // روند تغییرات قابل توجه بین دو گزارش آخر
        if (reports.Count >= 2)
        {
            var previous = reports[1];
            var prevByCode = previous.Results
                .Where(r => ResolveNumeric(r) is not null)
                .GroupBy(r => r.Definition?.Code ?? r.Name, StringComparer.OrdinalIgnoreCase)
                .ToDictionary(g => g.Key, g => ResolveNumeric(g.First())!.Value, StringComparer.OrdinalIgnoreCase);

            foreach (var res in latestReport.Results)
            {
                var code = res.Definition?.Code ?? res.Name;
                var current = ResolveNumeric(res);
                if (current is null || !prevByCode.TryGetValue(code, out var prev)) continue;
                if (prev == 0) continue;

                var changePct = (double)((current.Value - prev) / Math.Abs(prev)) * 100.0;
                if (Math.Abs(changePct) < 25) continue;

                var direction = changePct > 0 ? "افزایش" : "کاهش";
                recommendations.Add(new GeneratedRecommendation(
                    CareRecommendationType.LabChange,
                    CareRecommendationSeverity.Medium,
                    $"lab:trend:{code}",
                    $"تغییر قابل توجه آزمایش: {res.Name}",
                    $"مقدار {res.Name} از {FormatValue(prev, res.Unit)} به {FormatValue(current.Value, res.Unit)} رسیده است؛ {direction} حدود {LabInsights.Fa(Math.Round(Math.Abs(changePct)).ToString())}٪.",
                    "بررسی روند این آزمایش و در صورت ادامه، هماهنگی با تیم درمان.",
                    null, code, null, null,
                    new List<CareRecommendationEvidenceDto>
                    {
                        new() { Label = $"مقدار فعلی {res.Name}", Value = FormatValue(current.Value, res.Unit), AtUtc = latestReport.PerformedAt, AnalysisWindow = "آخرین آزمایش" },
                        new() { Label = $"مقدار قبلی {res.Name}", Value = FormatValue(prev, res.Unit), AtUtc = previous.PerformedAt, AnalysisWindow = "آزمایش پیشین" }
                    }));
            }
        }

        return (recommendations, limitations);
    }

    // ======================= تحلیل: وضعیت عملکردی =======================

    private async Task<(List<GeneratedRecommendation> Recommendations, List<string> Limitations)>
        AnalyzeFunctionalStatusAsync(int careRecipientId, int? planId, List<string> tags, CancellationToken ct)
    {
        var recommendations = new List<GeneratedRecommendation>();
        var limitations = new List<string>();
        var tagSet = tags.ToHashSet(StringComparer.OrdinalIgnoreCase);

        var assessment = planId.HasValue
            ? await Context.CarePlanAssessments.AsNoTracking()
                .Where(a => a.CarePlanId == planId.Value)
                .OrderByDescending(a => a.RecordedAtUtc)
                .FirstOrDefaultAsync(ct)
            : await Context.CarePlanAssessments.AsNoTracking()
                .Where(a => Context.CarePlans.Any(p => p.Id == a.CarePlanId && p.CareRecipientId == careRecipientId))
                .OrderByDescending(a => a.RecordedAtUtc)
                .FirstOrDefaultAsync(ct);

        var activeTaskTitles = planId.HasValue
            ? (await Context.CareTasks.AsNoTracking()
                .Where(t => t.CarePlanId == planId.Value && t.IsActive)
                .Select(t => t.Title).ToListAsync(ct))
            : new List<string>();
        var activeTitleSet = activeTaskTitles.Select(NormalizeTitle).ToHashSet();

        bool HasActive(params string[] keywords) =>
            activeTaskTitles.Any(title => keywords.Any(k => title.Contains(k, StringComparison.OrdinalIgnoreCase)));

        // تحرک
        var immobile = tagSet.Contains("immobile")
                       || (assessment is not null && assessment.Mobility is MobilityStatus.BedBound or MobilityStatus.WheelchairBound);
        if (immobile && !HasActive("تمرین", "تحرک", "ROM", "فیزیوتراپی", "جابه‌جایی"))
        {
            recommendations.Add(new GeneratedRecommendation(
                CareRecommendationType.MobilityReview,
                CareRecommendationSeverity.Medium,
                "functional:mobility-review",
                "بازبینی وضعیت تحرک و توانبخشی",
                "شواهد پرونده (کاهش تحرک یا وابستگی حرکتی) نشان می‌دهد ارزیابی مجدد تحرک و برنامه توانبخشی لازم است؛ در برنامه فعال اقدام تحرکی ثبت نشده است.",
                "ارزیابی مجدد وضعیت تحرک بیمار و در صورت نیاز افزودن اقدامات تحرک/فیزیوتراپی به برنامه.",
                assessment is null ? "ارزیابی عملکردی ثبت‌شده‌ای برای برنامه یافت نشد؛ از اطلاعات پرونده استفاده شد." : null,
                null, null, null,
                new List<CareRecommendationEvidenceDto>
                {
                    new() { Label = "وضعیت تحرک", Value = assessment is null ? "نامشخص" : MobilityLabel(assessment.Mobility), AnalysisWindow = "آخرین ارزیابی" }
                }));
        }

        // خطر سقوط
        var highFallRisk = assessment is not null && assessment.FallRisk == FallRiskLevel.High;
        if (highFallRisk && !HasActive("سقوط"))
        {
            recommendations.Add(new GeneratedRecommendation(
                CareRecommendationType.FallRiskReview,
                CareRecommendationSeverity.High,
                "functional:fall-review",
                "بازبینی خطر سقوط",
                "آخرین ارزیابی، خطر سقوط بیمار را «بالا» ثبت کرده است اما اقدام پیشگیری از سقوط در برنامه فعال وجود ندارد.",
                "ارزیابی مجدد خطر سقوط و افزودن اقدامات پیشگیری (ایمن‌سازی محیط و همراهی در جابه‌جایی).",
                null, null, null, null,
                new List<CareRecommendationEvidenceDto> { new() { Label = "سطح خطر سقوط", Value = "بالا", AnalysisWindow = "آخرین ارزیابی" } }));
        }

        // پوست و زخم
        var skinRisk = tagSet.Contains("pressure_ulcer") || tagSet.Contains("diabetic_ulcer") || tagSet.Contains("wound")
                       || (assessment is not null && assessment.SkinAndBedSore is SkinRiskLevel.High or SkinRiskLevel.HasWound);
        if (skinRisk && !HasActive("پوست", "زخم", "پانسمان", "فشاری"))
        {
            recommendations.Add(new GeneratedRecommendation(
                CareRecommendationType.SkinWoundReview,
                CareRecommendationSeverity.High,
                "functional:skin-review",
                "بررسی وضعیت پوست و زخم",
                "با توجه به سابقه زخم/خطر پوستی و نبود اقدام مراقبت پوست و زخم در برنامه فعال، ارزیابی وضعیت پوست و خطر ایجاد زخم مجدد پیشنهاد می‌شود.",
                "ارزیابی وضعیت پوست و زخم، تعیین مرحله/شدت و در صورت نیاز افزودن اقدامات پانسمان و تغییر وضعیت.",
                null, null, null, null,
                new List<CareRecommendationEvidenceDto>
                {
                    new() { Label = "وضعیت پوست", Value = assessment is null ? "نیازمند ارزیابی" : SkinLabel(assessment.SkinAndBedSore), AnalysisWindow = "آخرین ارزیابی" }
                }));
        }

        // وضعیت شناختی
        if (assessment is not null && assessment.CognitiveAndPsych is CognitiveStatus.ModerateImpairment or CognitiveStatus.SevereImpairment or CognitiveStatus.Delirium
            && !HasActive("شناختی", "حافظه", "ایمنی", "همراهی"))
        {
            recommendations.Add(new GeneratedRecommendation(
                CareRecommendationType.PlanReview,
                CareRecommendationSeverity.Medium,
                "functional:cognitive-review",
                "نیاز به اقدامات مراقبت شناختی و ایمنی",
                "ارزیابی شناختی اخیر، اختلال قابل توجه را نشان می‌دهد؛ افزودن اقدامات ایمنی و فعالیت شناختی در برنامه پیشنهاد می‌شود.",
                "بررسی وضعیت شناختی و افزودن اقدامات مناسب (ایمن‌سازی محیط، فعالیت شناختی، همراهی).",
                null, null, null, null,
                new List<CareRecommendationEvidenceDto> { new() { Label = "وضعیت شناختی", Value = CognitiveLabel(assessment.CognitiveAndPsych), AnalysisWindow = "آخرین ارزیابی" } }));
        }

        return (recommendations, limitations);
    }

    // ======================= تحلیل: برنامه و اقدامات ناقص =======================

    private async Task<(List<GeneratedRecommendation> Recommendations, List<string> Limitations)>
        AnalyzePlanAsync(int careRecipientId, int? planId, List<string> tags, CancellationToken ct)
    {
        var recommendations = new List<GeneratedRecommendation>();
        var limitations = new List<string>();
        var now = DateTime.UtcNow;

        if (!planId.HasValue)
        {
            recommendations.Add(new GeneratedRecommendation(
                CareRecommendationType.PlanReview,
                CareRecommendationSeverity.High,
                "plan:none",
                "بیمار فاقد برنامه مراقبتی فعال است",
                "برای این بیمار هیچ برنامه مراقبتی فعالی ثبت نشده است؛ ایجاد برنامه بر اساس وضعیت و شرایط بیمار پیشنهاد می‌شود.",
                "ایجاد برنامه مراقبتی جدید با استفاده از تمپلیت پیشنهادی مرتبط با وضعیت بیمار.",
                null, null, null, null,
                new List<CareRecommendationEvidenceDto> { new() { Label = "برنامه فعال", Value = "وجود ندارد", AnalysisWindow = "وضعیت فعلی" } }));
            return (recommendations, limitations);
        }

        var plan = await Context.CarePlans.AsNoTracking().FirstOrDefaultAsync(p => p.Id == planId.Value, ct);
        if (plan is null) return (recommendations, limitations);

        // بازبینی برنامه قدیمی
        var lastChange = plan.UpdatedAtUtc ?? plan.PublishedAtUtc ?? plan.CreatedAtUtc;
        var daysSinceChange = (now - lastChange).TotalDays;
        if (daysSinceChange >= 30)
        {
            recommendations.Add(new GeneratedRecommendation(
                CareRecommendationType.PlanReview,
                CareRecommendationSeverity.Low,
                "plan:stale",
                "بازبینی برنامه مراقبتی قبلی",
                $"برنامه فعال این بیمار حدود {LabInsights.Fa(Math.Round(daysSinceChange).ToString())} روز است بازبینی نشده است؛ بازبینی متناسب با وضعیت فعلی پیشنهاد می‌شود.",
                "بازبینی برنامه فعال، به‌روزرسانی اقدامات و تأیید تناسب آن با وضعیت فعلی بیمار.",
                null, null, null, null,
                new List<CareRecommendationEvidenceDto>
                {
                    new() { Label = "آخرین به‌روزرسانی برنامه", Value = FormatDate(lastChange), AtUtc = lastChange, AnalysisWindow = "سابقه برنامه" }
                }));
        }

        // اقدامات با تناوب تعریف‌شده که در ۷ روز اخیر هیچ‌گاه ثبت/تکمیل نشده‌اند.
        var horizonStart = now.AddDays(-7);
        var tasks = await Context.CareTasks.AsNoTracking()
            .Where(t => t.CarePlanId == planId.Value && t.IsActive)
            .Select(t => new { t.Id, t.Title, t.TaskStartDate })
            .ToListAsync(ct);

        var taskIds = tasks.Select(t => t.Id).ToList();
        var completedTaskIds = taskIds.Count == 0 ? new HashSet<int>() : (await Context.CareTaskOccurrences.AsNoTracking()
            .Where(o => taskIds.Contains(o.CareTaskId)
                        && o.Status == CareTaskStatus.Completed
                        && o.CompletedAtUtc != null && o.CompletedAtUtc >= horizonStart)
            .Select(o => o.CareTaskId)
            .Distinct()
            .ToListAsync(ct)).ToHashSet();

        var startedTasks = taskIds.Count == 0 ? new HashSet<int>() : (await Context.CareTaskOccurrences.AsNoTracking()
            .Where(o => taskIds.Contains(o.CareTaskId))
            .Select(o => o.CareTaskId)
            .Distinct()
            .ToListAsync(ct)).ToHashSet();

        foreach (var t in tasks)
        {
            if (t.TaskStartDate > now.AddDays(-2)) continue; // وظایف تازه‌شروع‌شده را نادیده بگیر.
            if (!startedTasks.Contains(t.Id)) continue; // فقط وظایفی که زمان‌بندی داشته‌اند.
            if (completedTaskIds.Contains(t.Id)) continue;
            if (t.Title.Contains("سقوط", StringComparison.OrdinalIgnoreCase)) continue;

            recommendations.Add(new GeneratedRecommendation(
                CareRecommendationType.MissingAction,
                CareRecommendationSeverity.Medium,
                $"plan:missing-task:{t.Id}",
                $"اقدام ثبت‌نشده: {t.Title}",
                $"اقدام «{t.Title}» در ۷ روز اخیر هیچ اجرای تکمیل‌شده‌ای نداشته است؛ احتمال توقف یا ثبت‌نشدن وجود دارد.",
                "بررسی علت عدم اجرا/ثبت اقدام و به‌روزرسانی وضعیت آن در برنامه.",
                null, null, null, null,
                new List<CareRecommendationEvidenceDto> { new() { Label = t.Title, Value = "بدون اجرای تکمیل‌شده در ۷ روز اخیر", AnalysisWindow = "۷ روز اخیر" } }));
        }

        // تناقض: تشخیص دیابت ثبت‌شده اما پایش قند در برنامه نیست.
        var tagSet = tags.ToHashSet(StringComparer.OrdinalIgnoreCase);
        var hasGlucoseTask = tasks.Any(t => t.Title.Contains("قند", StringComparison.OrdinalIgnoreCase));
        if (tagSet.Contains("diabetes") && !hasGlucoseTask)
        {
            recommendations.Add(new GeneratedRecommendation(
                CareRecommendationType.DataConflict,
                CareRecommendationSeverity.Medium,
                "conflict:diabetes-no-glucose",
                "نبود پایش قند خون در برنامه بیمار دیابتی",
                "برای بیمار، تشخیص/سابقه دیابت ثبت شده است اما اقدام کنترل قند خون در برنامه فعال وجود ندارد.",
                "بررسی افزودن اقدام کنترل قند خون متناسب با وضعیت بیمار (پس از تأیید پرستار).",
                null, "BloodSugar", null, null,
                new List<CareRecommendationEvidenceDto> { new() { Label = "سابقه دیابت", Value = "ثبت‌شده در پرونده", AnalysisWindow = "اطلاعات پایه" } }));
        }

        return (recommendations, limitations);
    }

    // ======================= ذخیره پیشنهادها =======================

    private async Task PersistRecommendationsAsync(int careRecipientId, int? planId, List<GeneratedRecommendation> generated, CancellationToken ct)
    {
        var dedupKeys = generated.Select(g => BuildDedupKey(careRecipientId, planId, g.RuleKey)).ToList();

        var existing = await Context.CareRecommendations
            .Where(r => r.CareRecipientId == careRecipientId && dedupKeys.Contains(r.DedupKey))
            .ToListAsync(ct);
        var existingByKey = existing.ToDictionary(r => r.DedupKey, StringComparer.OrdinalIgnoreCase);

        foreach (var g in generated)
        {
            var dedupKey = BuildDedupKey(careRecipientId, planId, g.RuleKey);

            if (existingByKey.TryGetValue(dedupKey, out var entity))
            {
                // اگر رسیدگی شده، دست‌نخورده بماند؛ در غیر این صورت بازتولید شود.
                if (entity.Status != CareRecommendationStatus.New) continue;

                entity.Severity = g.Severity;
                entity.Title = g.Title;
                entity.Reason = g.Reason;
                entity.SuggestedAction = g.SuggestedAction;
                entity.DataLimitation = g.DataLimitation;
                entity.EvidenceJson = System.Text.Json.JsonSerializer.Serialize(g.Evidence, JsonOptions);
                entity.RelatedMetric = g.RelatedMetric;
                entity.RelatedActionDefinitionId = g.RelatedActionDefinitionId;
                entity.RelatedTemplateId = g.RelatedTemplateId;
                entity.GeneratedAtUtc = DateTime.UtcNow;
                continue;
            }

            Context.CareRecommendations.Add(new CareRecommendation
            {
                CareRecipientId = careRecipientId,
                CarePlanId = planId,
                Type = g.Type,
                Severity = g.Severity,
                Status = CareRecommendationStatus.New,
                Source = g.RelatedTemplateId.HasValue ? CareRecommendationSource.Template : CareRecommendationSource.Rule,
                RuleKey = g.RuleKey,
                Title = g.Title,
                Reason = g.Reason,
                EvidenceJson = System.Text.Json.JsonSerializer.Serialize(g.Evidence, JsonOptions),
                SuggestedAction = g.SuggestedAction,
                DataLimitation = g.DataLimitation,
                RelatedMetric = g.RelatedMetric,
                RelatedActionDefinitionId = g.RelatedActionDefinitionId,
                RelatedTemplateId = g.RelatedTemplateId,
                GeneratedAtUtc = DateTime.UtcNow,
                DedupKey = dedupKey
            });
        }

        await SaveAsync(ct);
    }

    // ======================= کمکی‌ها =======================

    private async Task EnsureRecipientVisibleAsync(int careRecipientId, CarePlanActor actor, CancellationToken ct)
    {
        if (actor.IsSupervisorLike) return;

        if (actor.IsPatientLike)
        {
            var owns = await Context.CareRecipients.AsNoTracking()
                .AnyAsync(r => r.Id == careRecipientId && (r.UserId == actor.UserId || r.FamilyMemberId == actor.UserId), ct);
            if (!owns) throw CarePlanException.NotFound("بیمار یافت نشد.");
            return;
        }

        var ok = await HasPatientAccessAsync(actor.UserId, careRecipientId, ct);
        if (!ok) throw CarePlanException.Forbidden("دسترسی به این بیمار مجاز نیست.");
    }

    private async Task<List<string>> DetectConditionTagsAsync(CareRecipient recipient, CancellationToken ct)
    {
        var buffer = new System.Text.StringBuilder();
        buffer.Append(recipient.PrimaryDiagnosis).Append(' ')
              .Append(recipient.MedicalHistory).Append(' ')
              .Append(recipient.Needs);

        var tags = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        var text = buffer.ToString();

        foreach (var (tag, keywords) in TagKeywords)
        {
            if (keywords.Any(k => text.Contains(k, StringComparison.OrdinalIgnoreCase)))
                tags.Add(tag);
        }

        // ایمن‌سازی/تگ‌های مشتق از پرونده
        if (recipient.CareLevel is CareLevel.Level4 or CareLevel.Level5)
            tags.Add("dependent_adl");
        if (recipient.CareLevel is CareLevel.Level5)
            tags.Add("round_the_clock");

        // پرچم‌های مشتق از ارزیابی برنامه فعال (در صورت وجود).
        var assessment = await Context.CarePlanAssessments.AsNoTracking()
            .Where(a => Context.CarePlans.Any(p => p.Id == a.CarePlanId && p.CareRecipientId == recipient.Id))
            .OrderByDescending(a => a.RecordedAtUtc)
            .FirstOrDefaultAsync(ct);
        if (assessment is not null)
        {
            if (assessment.Mobility is MobilityStatus.BedBound or MobilityStatus.WheelchairBound) tags.Add("immobile");
            if (assessment.FallRisk == FallRiskLevel.High) tags.Add("fall_risk");
            if (assessment.SkinAndBedSore is SkinRiskLevel.High or SkinRiskLevel.HasWound) tags.Add("pressure_ulcer");
            if (assessment.CognitiveAndPsych is CognitiveStatus.ModerateImpairment or CognitiveStatus.SevereImpairment) tags.Add("dementia");
            if (assessment.Nutrition is NutritionStatus.AtRisk or NutritionStatus.Malnourished) tags.Add("nutrient");
        }

        // تشخیص دیابت/پرفشاری از علائم حیاتی ثبت‌شده (شاهد عینی پرونده).
        var hasHighSugar = await Context.VitalSigns.AsNoTracking()
            .AnyAsync(v => v.CareRecipientId == recipient.Id && v.BloodSugar != null && v.BloodSugar >= GlucoseHigh, ct);
        if (hasHighSugar) tags.Add("diabetes");

        return tags.ToList();
    }

    private static string BuildDedupKey(int careRecipientId, int? planId, string ruleKey) =>
        $"{careRecipientId}:{planId?.ToString() ?? "0"}:{ruleKey}";

    private static CareRecommendationDto MapRecommendation(CareRecommendation r) => new()
    {
        Id = r.Id,
        Type = r.Type,
        Severity = r.Severity,
        Status = r.Status,
        Source = r.Source,
        RuleKey = r.RuleKey,
        Title = r.Title,
        Reason = r.Reason,
        SuggestedAction = r.SuggestedAction,
        DataLimitation = r.DataLimitation,
        Evidence = DeserializeEvidence(r.EvidenceJson),
        RelatedMetric = r.RelatedMetric,
        RelatedActionDefinitionId = r.RelatedActionDefinitionId,
        RelatedTemplateId = r.RelatedTemplateId,
        GeneratedAtUtc = r.GeneratedAtUtc
    };

    private static List<CareRecommendationEvidenceDto> DeserializeEvidence(string? json)
    {
        if (string.IsNullOrWhiteSpace(json)) return new List<CareRecommendationEvidenceDto>();
        try
        {
            return System.Text.Json.JsonSerializer.Deserialize<List<CareRecommendationEvidenceDto>>(json)
                   ?? new List<CareRecommendationEvidenceDto>();
        }
        catch
        {
            return new List<CareRecommendationEvidenceDto>();
        }
    }

    private static List<string> DeserializeTags(string? json)
    {
        if (string.IsNullOrWhiteSpace(json)) return new List<string>();
        try
        {
            return System.Text.Json.JsonSerializer.Deserialize<List<string>>(json) ?? new List<string>();
        }
        catch
        {
            return new List<string>();
        }
    }

    private static List<CareRecommendationEvidenceDto> BuildBpEvidence(List<VitalSign> vitals)
    {
        return vitals
            .OrderByDescending(v => v.MeasuredAt)
            .Take(5)
            .Select(v => new CareRecommendationEvidenceDto
            {
                Label = "فشار خون",
                Value = $"{LabInsights.Fa(v.SystolicBloodPressure.ToString())}/{LabInsights.Fa(v.DiastolicBloodPressure.ToString())} mmHg",
                AtUtc = v.MeasuredAt,
                AnalysisWindow = "۲۴ ساعت اخیر"
            })
            .ToList();
    }

    private static decimal? ResolveNumeric(PatientLabResult res)
    {
        if (res.NumericValue.HasValue) return res.NumericValue;
        if (res.BooleanValue.HasValue) return res.BooleanValue.Value ? 1 : 0;
        return LabInsights.TryParseNumber(res.TextValue);
    }

    private static (string Status, string Label) ClassifyLabStatus(decimal value, decimal? criticalMin, decimal? criticalMax, decimal? refMin, decimal? refMax)
    {
        if (criticalMax.HasValue && value > criticalMax.Value) return ("critical-high", "بالاتر از حد بحرانی");
        if (criticalMin.HasValue && value < criticalMin.Value) return ("critical-low", "پایین‌تر از حد بحرانی");
        if (refMax.HasValue && value > refMax.Value) return ("high", "بالاتر از محدوده مرجع");
        if (refMin.HasValue && value < refMin.Value) return ("low", "پایین‌تر از محدوده مرجع");
        return ("normal", "طبیعی");
    }

    private static string FormatValue(decimal value, string? unit) =>
        $"{LabInsights.Num(value)} {unit}".Trim();

    private static string FormatDate(DateTime utc) =>
        LabInsights.Fa(ToIran(utc).ToString("yyyy/MM/dd", CultureInfo.InvariantCulture));

    private static DateTime ToIran(DateTime utc)
    {
        try
        {
            var tz = ResolveIranTimeZone();
            return TimeZoneInfo.ConvertTimeFromUtc(DateTime.SpecifyKind(utc, DateTimeKind.Utc), tz);
        }
        catch
        {
            return utc;
        }
    }

    private static TimeZoneInfo ResolveIranTimeZone()
    {
        try { return TimeZoneInfo.FindSystemTimeZoneById("Iran Standard Time"); }
        catch { return TimeZoneInfo.FindSystemTimeZoneById("Asia/Tehran"); }
    }

    private static int? ComputeAge(DateTime dob)
    {
        if (dob == default) return null;
        var today = ToIran(DateTime.UtcNow).Date;
        var age = today.Year - dob.Year;
        if (dob.Date > today.AddYears(-age)) age--;
        return age is >= 0 and <= 130 ? age : null;
    }

    private static CareRecommendationSeverity ScoreToSeverity(int score) => score switch
    {
        >= 80 => CareRecommendationSeverity.High,
        >= 60 => CareRecommendationSeverity.Medium,
        _ => CareRecommendationSeverity.Low
    };

    private static string NormalizeTitle(string title) =>
        title.Trim().Replace("‌", " ").Replace("  ", " ").ToLowerInvariant();

    private static string TagLabel(string tag) => tag switch
    {
        "elderly" => "سالمند",
        "immobile" => "کم‌تحرکی",
        "pressure_ulcer" => "زخم فشاری",
        "pressure_ulcer_risk" => "خطر زخم فشاری",
        "diabetes" => "دیابت",
        "blood_sugar" => "پایش قند خون",
        "hypertension" => "فشار خون بالا",
        "blood_pressure" => "پایش فشار خون",
        "heart_failure" => "نارسایی قلبی",
        "cardiac" => "مشکلات قلبی",
        "renal_failure" => "نارسایی کلیه",
        "kidney" => "مشکلات کلیوی",
        "respiratory" => "مشکلات تنفسی",
        "oxygen_therapy" => "اکسیژن‌درمانی",
        "copd" => "COPD",
        "tracheostomy" => "تراکئوستومی",
        "airway" => "راه هوایی",
        "intubated" => "اینتوبه",
        "mechanical_ventilation" => "تهویه مکانیکی",
        "critical" => "وضعیت بحرانی",
        "wound" => "زخم",
        "diabetic_ulcer" => "زخم دیابتی",
        "urinary_catheter" => "سوند ادراری",
        "feeding_tube" => "لوله تغذیه",
        "nutrient" => "وضعیت تغذیه",
        "post_op" => "پس از عمل جراحی",
        "surgery" => "جراحی",
        "stroke" => "سکته مغزی",
        "neuro" => "مشکلات عصبی",
        "motor_disorder" => "اختلال حرکتی",
        "rehabilitation" => "توانبخشی",
        "dementia" => "اختلال شناختی/دمانس",
        "cognitive" => "شناختی",
        "palliative" => "مراقبت تسکینی",
        "comfort_care" => "مراقبت راحتی‌بخش",
        "dependent_adl" => "وابستگی در فعالیت‌های روزمره",
        "multimorbidity" => "چند بیماری هم‌زمان",
        "complex" => "وضعیت پیچیده",
        "round_the_clock" => "نیاز به مراقبت شبانه‌روزی",
        "independent" => "استقلال نسبی",
        "general_monitoring" => "پایش عمومی",
        "fall_risk" => "خطر سقوط",
        _ => tag
    };

    private static string MobilityLabel(MobilityStatus m) => m switch
    {
        MobilityStatus.Independent => "مستقل",
        MobilityStatus.NeedsAssistance => "نیازمند کمک",
        MobilityStatus.WheelchairBound => "وابسته به ویلچر",
        MobilityStatus.BedBound => "بستری در تخت",
        _ => "نامشخص"
    };

    private static string SkinLabel(SkinRiskLevel s) => s switch
    {
        SkinRiskLevel.Low => "کم‌خطر",
        SkinRiskLevel.Moderate => "خطر متوسط",
        SkinRiskLevel.High => "خطر بالا",
        SkinRiskLevel.HasWound => "دارای زخم",
        _ => "نامشخص"
    };

    private static string CognitiveLabel(CognitiveStatus c) => c switch
    {
        CognitiveStatus.Normal => "طبیعی",
        CognitiveStatus.MildImpairment => "اختلال خفیف",
        CognitiveStatus.ModerateImpairment => "اختلال متوسط",
        CognitiveStatus.SevereImpairment => "اختلال شدید",
        CognitiveStatus.Delirium => "دلیریوم",
        _ => "نامشخص"
    };

    /// <summary>نقشه کلیدواژه تشخیصی (فارسی/انگلیسی) به برچسب شرطی تمپلیت‌ها.</summary>
    private static readonly Dictionary<string, string[]> TagKeywords = new(StringComparer.OrdinalIgnoreCase)
    {
        ["diabetes"] = ["دیابت", "دیابتی", "قند خون", "هیپرگلیسمی", "diabetes", "diabetic", "hyperglycemia", "dm"],
        ["hypertension"] = ["فشار خون", "پرفشاری خون", "هیپرتنشن", "hypertension", "htn"],
        ["heart_failure"] = ["نارسایی قلبی", "نارسایی قلب", "heart failure", "chf", "cardiomyopathy"],
        ["renal_failure"] = ["نارسایی کلیه", "نارسایی کلیوی", "نارسایی مزمن کلیه", "ckd", "renal failure", "kidney"],
        ["respiratory"] = ["تنفسی", "ریوی", "آسم", "asthma", "bronchitis", "pneumonia", "respiratory"],
        ["copd"] = ["copd", "انسداد مزمن", "برونشیت مزمن", "emphysema"],
        ["tracheostomy"] = ["تراکئوستومی", "تراکئوتومی", "tracheostomy", "tracheotomy"],
        ["intubated"] = ["اینتوبه", "اینتوباسیون", "intubat", "لوله‌گذاری", "ونتیلاتور", "ventilator", "تهویه مکانیکی", "mechanical ventilation"],
        ["stroke"] = ["سکته مغزی", "cva", "stroke", "همی‌پلژی", "همیپلژی", "hemiplegia"],
        ["dementia"] = ["دمانس", "آلزایمر", "زوال عقل", "فراموشی", "dementia", "alzheimer", "اختلال شناختی"],
        ["palliative"] = ["تسکینی", "پالیاتیو", "palliative", "سرطان", "cancer", "متاستاز"],
        ["post_op"] = ["پس از عمل", "جراحی", "post op", "postop", "surgery", "laparotomy", "لاپاراتومی"],
        ["motor_disorder"] = ["پارکینسون", "parkinson", "اختلال حرکتی", "فلج", "paralysis", "پاراپلژی", "paraplegia", "weakness"],
        ["immobile"] = ["کم‌تحرک", "کم تحرک", "بستری", "بی‌حرکتی", "immobile", "bedridden", "bed bound"],
        ["dependent_adl"] = ["وابسته", "وابستگی", "dependent", "adl"],
        ["round_the_clock"] = ["شبانه‌روزی", "شبانه روزی", "۲۴ ساعته", "round the clock"],
        ["multimorbidity"] = ["چند بیماری", "بیماری‌های زمینه‌ای", "multimorbidity", "comorbid"],
        ["urinary_catheter"] = ["سوند ادراری", "سوند ادرار", "فولی", "urinary catheter", "foley"],
        ["feeding_tube"] = ["لوله تغذیه", "گاواژ", "ng tube", "feeding tube", "peg"],
        ["pressure_ulcer"] = ["زخم فشاری", "زخم بستر", "بدرسن", "pressure ulcer", "bedsore", "decubitus"],
        ["diabetic_ulcer"] = ["زخم دیابتی", "زخم پای دیابتی", "diabetic foot", "diabetic ulcer"],
        ["wound"] = ["زخم", "wound", "ulcer", "پانسمان"],
    };
}
