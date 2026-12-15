using Microsoft.EntityFrameworkCore;
using Salmandyar.Domain.Entities.Alerting;
using Salmandyar.Domain.Enums;

namespace Salmandyar.Infrastructure.Persistence;

/// <summary>
/// بذر idempotent محتوای پیش‌فرض سراسری ماژول «مرکز مدیریت هشدار و ارتباطات بیمار»:
/// الگوهای قواعد هشدار (عمومی/سالمند/دیابت/فشار خون/تنفسی/پس از عمل) و بانک الگوهای پیام.
/// ایمن برای اجرای مکرر است: هر الگو تنها بر اساس <c>Code</c> در سطح سراسری (OrganizationId=null) یک‌بار ساخته می‌شود.
/// </summary>
public static class AlertingContentSeeder
{
    private sealed record ItemSeed(
        AlertMetric Metric,
        AlertComparisonOperator Operator,
        double? Low,
        double? High,
        string Unit,
        AlertSeverity Severity,
        bool Critical = false,
        int Cooldown = 30,
        int Sort = 0,
        string? Instruction = null);

    private sealed record TemplateSeed(
        string Code,
        string Name,
        string Description,
        AlertRuleTemplateCategory Category,
        string? DiseaseTag,
        ItemSeed[] Items);

    private sealed record MessageSeed(
        string Code,
        string Name,
        AlertMessageCategory Category,
        AlertEventSourceType SourceType,
        AlertSeverity? Severity,
        NotificationDeliveryChannel? Channel,
        string Title,
        string Body);

    public static async Task SeedAsync(ApplicationDbContext context)
    {
        await SeedRuleTemplatesAsync(context);
        await SeedMessageTemplatesAsync(context);
    }

    // ======================= الگوهای قواعد هشدار =======================

    private static async Task SeedRuleTemplatesAsync(ApplicationDbContext context)
    {
        var existingCodes = await context.AlertRuleTemplates
            .Where(t => t.OrganizationId == null && t.IsGlobal)
            .Select(t => t.Code)
            .ToListAsync();
        var existing = existingCodes.ToHashSet(StringComparer.OrdinalIgnoreCase);

        var toAdd = new List<AlertRuleTemplate>();

        foreach (var seed in RuleTemplates)
        {
            if (existing.Contains(seed.Code)) continue;

            var template = new AlertRuleTemplate
            {
                Code = seed.Code,
                Name = seed.Name,
                Description = seed.Description,
                Category = seed.Category,
                DiseaseTag = seed.DiseaseTag,
                OrganizationId = null,
                IsGlobal = true,
                IsActive = true,
                Version = 1,
                IsLatest = true,
                ApprovalStatus = AlertApprovalStatus.Approved,
                CreatedAtUtc = DateTime.UtcNow
            };

            foreach (var item in seed.Items)
            {
                template.Items.Add(new AlertRuleTemplateItem
                {
                    SourceType = AlertEventSourceType.VitalSign,
                    Metric = item.Metric,
                    ComparisonOperator = item.Operator,
                    ThresholdLow = item.Low,
                    ThresholdHigh = item.High,
                    Unit = item.Unit,
                    Severity = item.Severity,
                    SustainedMinutes = 0,
                    ConfirmationCount = 1,
                    CooldownMinutes = item.Cooldown,
                    IsCriticalSafety = item.Critical,
                    AlertInstruction = item.Instruction,
                    SortOrder = item.Sort,
                    CreatedAtUtc = DateTime.UtcNow
                });
            }

            toAdd.Add(template);
        }

        if (toAdd.Count > 0)
        {
            context.AlertRuleTemplates.AddRange(toAdd);
            await context.SaveChangesAsync();
        }
    }

    // ======================= بانک الگوهای پیام =======================

    private static async Task SeedMessageTemplatesAsync(ApplicationDbContext context)
    {
        var existingCodes = await context.NotificationMessageTemplates
            .Where(t => t.OrganizationId == null)
            .Select(t => t.Code)
            .ToListAsync();
        var existing = existingCodes.ToHashSet(StringComparer.OrdinalIgnoreCase);

        var toAdd = new List<NotificationMessageTemplate>();

        foreach (var seed in MessageTemplates)
        {
            if (existing.Contains(seed.Code)) continue;

            toAdd.Add(new NotificationMessageTemplate
            {
                Code = seed.Code,
                Name = seed.Name,
                Category = seed.Category,
                SourceType = seed.SourceType,
                EventKey = "vital_sign_danger",
                Severity = seed.Severity,
                Channel = seed.Channel,
                OrganizationId = null,
                Title = seed.Title,
                Body = seed.Body,
                Version = 1,
                IsLatest = true,
                IsActive = true,
                ApprovalStatus = AlertApprovalStatus.Approved,
                CreatedAtUtc = DateTime.UtcNow
            });
        }

        if (toAdd.Count > 0)
        {
            context.NotificationMessageTemplates.AddRange(toAdd);
            await context.SaveChangesAsync();
        }
    }

    // ======================= دادهٔ بذر =======================

    private static readonly TemplateSeed[] RuleTemplates =
    [
        new("alert_tpl_general_critical", "حدود بحرانی ایمنی عمومی",
            "آستانه‌های بحرانی ایمنی علائم حیاتی که مستقل از تنظیمات عادی بیمار همیشه ارزیابی می‌شوند.",
            AlertRuleTemplateCategory.General, "general",
            [
                new(AlertMetric.SystolicBloodPressure, AlertComparisonOperator.GreaterOrEqual, null, 180, "mmHg", AlertSeverity.Critical, true, 15, 1, "فشار سیستول بحرانی بالا؛ ارزیابی فوری."),
                new(AlertMetric.SystolicBloodPressure, AlertComparisonOperator.LessOrEqual, 80, null, "mmHg", AlertSeverity.Critical, true, 15, 2, "افت شدید فشار سیستول؛ خطر شوک."),
                new(AlertMetric.DiastolicBloodPressure, AlertComparisonOperator.GreaterOrEqual, null, 110, "mmHg", AlertSeverity.Critical, true, 15, 3),
                new(AlertMetric.DiastolicBloodPressure, AlertComparisonOperator.LessOrEqual, 50, null, "mmHg", AlertSeverity.Critical, true, 15, 4),
                new(AlertMetric.OxygenSaturation, AlertComparisonOperator.LessThan, 88, null, "%", AlertSeverity.Critical, true, 10, 5, "هیپوکسی شدید؛ اکسیژن‌رسانی فوری."),
                new(AlertMetric.BodyTemperature, AlertComparisonOperator.GreaterOrEqual, null, 39.5, "°C", AlertSeverity.Critical, true, 30, 6),
                new(AlertMetric.RespiratoryRate, AlertComparisonOperator.GreaterOrEqual, null, 30, "breaths/min", AlertSeverity.Critical, true, 15, 7),
                new(AlertMetric.RespiratoryRate, AlertComparisonOperator.LessOrEqual, 8, null, "breaths/min", AlertSeverity.Critical, true, 15, 8),
                new(AlertMetric.BloodSugar, AlertComparisonOperator.GreaterOrEqual, null, 300, "mg/dL", AlertSeverity.Critical, true, 30, 9, "قند خون بسیار بالا؛ خطر هیپرگلیسمی."),
                new(AlertMetric.BloodSugar, AlertComparisonOperator.LessOrEqual, 54, null, "mg/dL", AlertSeverity.Critical, true, 15, 10, "افت شدید قند خون؛ خطر هیپوگلیسمی."),
            ]),

        new("alert_tpl_elderly", "پایش سالمند",
            "آستانه‌های هشدار متناسب با سالمندان: افت فشار وضعیتی، تب، تاکی‌پنه و افت هوشیاری.",
            AlertRuleTemplateCategory.Elderly, "elderly",
            [
                new(AlertMetric.SystolicBloodPressure, AlertComparisonOperator.LessOrEqual, 90, null, "mmHg", AlertSeverity.High, false, 30, 1),
                new(AlertMetric.BodyTemperature, AlertComparisonOperator.GreaterOrEqual, null, 38.5, "°C", AlertSeverity.High, false, 60, 2),
                new(AlertMetric.PulseRate, AlertComparisonOperator.GreaterOrEqual, null, 110, "bpm", AlertSeverity.High, false, 30, 3),
                new(AlertMetric.RespiratoryRate, AlertComparisonOperator.GreaterOrEqual, null, 24, "breaths/min", AlertSeverity.High, false, 30, 4),
                new(AlertMetric.OxygenSaturation, AlertComparisonOperator.LessThan, 92, null, "%", AlertSeverity.High, false, 30, 5),
                new(AlertMetric.GlasgowComaScale, AlertComparisonOperator.LessOrEqual, 13, null, "score", AlertSeverity.Critical, true, 15, 6, "کاهش سطح هوشیاری."),
            ]),

        new("alert_tpl_diabetes", "پایش قند خون دیابت",
            "آستانه‌های هشدار قند خون برای بیماران دیابتی (ناشتا/تصادفی).",
            AlertRuleTemplateCategory.Diabetes, "diabetes",
            [
                new(AlertMetric.BloodSugar, AlertComparisonOperator.GreaterOrEqual, null, 250, "mg/dL", AlertSeverity.High, false, 60, 1),
                new(AlertMetric.BloodSugar, AlertComparisonOperator.GreaterOrEqual, null, 300, "mg/dL", AlertSeverity.Critical, true, 30, 2),
                new(AlertMetric.BloodSugar, AlertComparisonOperator.LessOrEqual, 70, null, "mg/dL", AlertSeverity.High, false, 30, 3),
                new(AlertMetric.BloodSugar, AlertComparisonOperator.LessOrEqual, 54, null, "mg/dL", AlertSeverity.Critical, true, 15, 4),
            ]),

        new("alert_tpl_hypertension", "پایش فشار خون",
            "آستانه‌های هشدار فشار خون برای بیماران مبتلا به پرفشاری خون.",
            AlertRuleTemplateCategory.Hypertension, "hypertension",
            [
                new(AlertMetric.SystolicBloodPressure, AlertComparisonOperator.GreaterOrEqual, null, 160, "mmHg", AlertSeverity.High, false, 60, 1),
                new(AlertMetric.SystolicBloodPressure, AlertComparisonOperator.GreaterOrEqual, null, 180, "mmHg", AlertSeverity.Critical, true, 15, 2),
                new(AlertMetric.DiastolicBloodPressure, AlertComparisonOperator.GreaterOrEqual, null, 100, "mmHg", AlertSeverity.High, false, 60, 3),
                new(AlertMetric.DiastolicBloodPressure, AlertComparisonOperator.GreaterOrEqual, null, 110, "mmHg", AlertSeverity.Critical, true, 15, 4),
                new(AlertMetric.SystolicBloodPressure, AlertComparisonOperator.LessOrEqual, 90, null, "mmHg", AlertSeverity.Medium, false, 60, 5),
            ]),

        new("alert_tpl_respiratory", "پایش تنفسی",
            "آستانه‌های هشدار اکسیژن و تعداد تنفس برای بیماران تنفسی.",
            AlertRuleTemplateCategory.Respiratory, "respiratory",
            [
                new(AlertMetric.OxygenSaturation, AlertComparisonOperator.LessThan, 92, null, "%", AlertSeverity.High, false, 30, 1),
                new(AlertMetric.OxygenSaturation, AlertComparisonOperator.LessThan, 88, null, "%", AlertSeverity.Critical, true, 10, 2),
                new(AlertMetric.RespiratoryRate, AlertComparisonOperator.GreaterOrEqual, null, 24, "breaths/min", AlertSeverity.High, false, 30, 3),
                new(AlertMetric.RespiratoryRate, AlertComparisonOperator.GreaterOrEqual, null, 30, "breaths/min", AlertSeverity.Critical, true, 15, 4),
                new(AlertMetric.RespiratoryRate, AlertComparisonOperator.LessOrEqual, 10, null, "breaths/min", AlertSeverity.Medium, false, 30, 5),
                new(AlertMetric.RespiratoryRate, AlertComparisonOperator.LessOrEqual, 8, null, "breaths/min", AlertSeverity.Critical, true, 15, 6),
            ]),

        new("alert_tpl_post_op", "پایش پس از عمل",
            "آستانه‌های هشدار برای بیماران پس از جراحی: تب، تاکی‌کاردی، افت فشار و افت اکسیژن.",
            AlertRuleTemplateCategory.PostOperative, "post_op",
            [
                new(AlertMetric.BodyTemperature, AlertComparisonOperator.GreaterOrEqual, null, 38.5, "°C", AlertSeverity.High, false, 60, 1),
                new(AlertMetric.PulseRate, AlertComparisonOperator.GreaterOrEqual, null, 120, "bpm", AlertSeverity.High, false, 30, 2),
                new(AlertMetric.SystolicBloodPressure, AlertComparisonOperator.LessOrEqual, 90, null, "mmHg", AlertSeverity.High, false, 30, 3),
                new(AlertMetric.OxygenSaturation, AlertComparisonOperator.LessThan, 92, null, "%", AlertSeverity.High, false, 30, 4),
                new(AlertMetric.RespiratoryRate, AlertComparisonOperator.GreaterOrEqual, null, 24, "breaths/min", AlertSeverity.High, false, 30, 5),
            ]),
    ];

    private static readonly MessageSeed[] MessageTemplates =
    [
        new("msg_vital_danger_family", "هشدار بحرانی علائم حیاتی (خانواده)",
            AlertMessageCategory.VitalSignAlert, AlertEventSourceType.VitalSign, AlertSeverity.Critical,
            NotificationDeliveryChannel.InApp,
            "هشدار بحرانی برای {{PatientName}}",
            "{{PatientName}} عزیز، مقدار {{MetricName}} برابر {{MeasuredValue}} {{Unit}} ثبت شد که در محدودهٔ بحرانی است. زمان ثبت: {{EventTime}}. لطفاً فوراً وضعیت بیمار را بررسی کنید."),

        new("msg_vital_high_inapp", "هشدار علائم حیاتی (کارکنان)",
            AlertMessageCategory.VitalSignAlert, AlertEventSourceType.VitalSign, AlertSeverity.High,
            NotificationDeliveryChannel.InApp,
            "هشدار {{Severity}} — {{MetricName}}",
            "برای بیمار {{PatientName}} مقدار {{MetricName}} برابر {{MeasuredValue}} {{Unit}} ثبت شد (شدت: {{Severity}}). زمان: {{EventTime}}. برای مشاهده جزئیات وارد سامانه شوید: {{ActionLink}}"),

        new("msg_vital_danger_sms", "پیامک هشدار علائم حیاتی",
            AlertMessageCategory.VitalSignAlert, AlertEventSourceType.VitalSign, AlertSeverity.Critical,
            NotificationDeliveryChannel.Sms,
            "هشدار علائم حیاتی",
            "هشدار علائم حیاتی برای {{PatientName}}. برای مشاهده جزئیات وارد سامانه شوید: {{ActionLink}}"),
    ];
}
