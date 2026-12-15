using Microsoft.EntityFrameworkCore;
using Salmandyar.Domain.Constants;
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
        string? EventKey,
        AlertRecipientRelationship? Target,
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
                EventKey = seed.EventKey,
                Severity = seed.Severity,
                Channel = seed.Channel,
                TargetRelationship = seed.Target,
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
        // ======================= علائم حیاتی (VitalSign) =======================
        // برای هر شدت، متن کارکنان (درون‌برنامه) و متن کوتاه خانواده/پیامک جداگانه.

        new("msg_vital_info_inapp", "اطلاعیهٔ علائم حیاتی (کارکنان)",
            AlertMessageCategory.VitalSignAlert, AlertEventSourceType.VitalSign, AlertSeverity.Info,
            NotificationDeliveryChannel.InApp, NotificationEventKeys.VitalSignDanger, AlertRecipientRelationship.ResponsibleNurse,
            "اطلاعیه \u2014 {{MetricName}}",
            "برای بیمار {{PatientName}} مقدار {{MetricName}} برابر {{MeasuredValue}} {{Unit}} ثبت شد (شدت: {{Severity}}). زمان: {{EventTime}}. جهت مشاهدهٔ جزئیات: {{ActionLink}}"),

        new("msg_vital_low_inapp", "هشدار خفیف علائم حیاتی (کارکنان)",
            AlertMessageCategory.VitalSignAlert, AlertEventSourceType.VitalSign, AlertSeverity.Low,
            NotificationDeliveryChannel.InApp, NotificationEventKeys.VitalSignDanger, AlertRecipientRelationship.ResponsibleNurse,
            "هشدار کم \u2014 {{MetricName}}",
            "برای بیمار {{PatientName}} مقدار {{MetricName}} برابر {{MeasuredValue}} {{Unit}} ثبت شد (شدت: {{Severity}}). زمان: {{EventTime}}. جهت مشاهدهٔ جزئیات: {{ActionLink}}"),

        new("msg_vital_medium_inapp", "هشدار متوسط علائم حیاتی (کارکنان)",
            AlertMessageCategory.VitalSignAlert, AlertEventSourceType.VitalSign, AlertSeverity.Medium,
            NotificationDeliveryChannel.InApp, NotificationEventKeys.VitalSignDanger, AlertRecipientRelationship.ResponsibleNurse,
            "هشدار متوسط \u2014 {{MetricName}}",
            "مقدار {{MetricName}} بیمار {{PatientName}} برابر {{MeasuredValue}} {{Unit}} و خارج از محدودهٔ هشدار است. زمان: {{EventTime}}. لطفاً پیگیری شود: {{ActionLink}}"),

        new("msg_vital_high_inapp", "هشدار علائم حیاتی (کارکنان)",
            AlertMessageCategory.VitalSignAlert, AlertEventSourceType.VitalSign, AlertSeverity.High,
            NotificationDeliveryChannel.InApp, NotificationEventKeys.VitalSignDanger, AlertRecipientRelationship.ResponsibleNurse,
            "هشدار {{Severity}} — {{MetricName}}",
            "برای بیمار {{PatientName}} مقدار {{MetricName}} برابر {{MeasuredValue}} {{Unit}} ثبت شد (شدت: {{Severity}}). زمان: {{EventTime}}. برای مشاهده جزئیات وارد سامانه شوید: {{ActionLink}}"),

        new("msg_vital_critical_inapp", "هشدار بحرانی علائم حیاتی (کارکنان)",
            AlertMessageCategory.VitalSignAlert, AlertEventSourceType.VitalSign, AlertSeverity.Critical,
            NotificationDeliveryChannel.InApp, NotificationEventKeys.VitalSignDanger, AlertRecipientRelationship.ResponsibleNurse,
            "هشدار بحرانی \u2014 {{MetricName}}",
            "مقدار {{MetricName}} بیمار {{PatientName}} برابر {{MeasuredValue}} {{Unit}} و در محدودهٔ بحرانی است. زمان: {{EventTime}}. ارزیابی فوری لازم است: {{ActionLink}}"),

        new("msg_vital_info_patient_inapp", "اطلاعیهٔ علائم حیاتی (بیمار)",
            AlertMessageCategory.VitalSignAlert, AlertEventSourceType.VitalSign, AlertSeverity.Info,
            NotificationDeliveryChannel.InApp, NotificationEventKeys.VitalSignDanger, AlertRecipientRelationship.Patient,
            "ثبت {{MetricName}}",
            "{{PatientName}} عزیز، مقدار {{MetricName}} شما {{MeasuredValue}} {{Unit}} ثبت شد. زمان: {{EventTime}}."),

        new("msg_vital_high_patient_inapp", "هشدار علائم حیاتی (بیمار)",
            AlertMessageCategory.VitalSignAlert, AlertEventSourceType.VitalSign, AlertSeverity.High,
            NotificationDeliveryChannel.InApp, NotificationEventKeys.VitalSignDanger, AlertRecipientRelationship.Patient,
            "توجه به {{MetricName}}",
            "{{PatientName}} عزیز، مقدار {{MetricName}} شما {{MeasuredValue}} {{Unit}} ثبت شد که خارج از محدودهٔ مطلوب است. لطفاً وضعیت خود را به تیم مراقبت اطلاع دهید."),

        new("msg_vital_high_sms", "پیامک هشدار علائم حیاتی (خانواده)",
            AlertMessageCategory.VitalSignAlert, AlertEventSourceType.VitalSign, AlertSeverity.High,
            NotificationDeliveryChannel.Sms, NotificationEventKeys.VitalSignDanger, AlertRecipientRelationship.FamilyMember,
            "هشدار علائم حیاتی",
            "وضعیت {{PatientName}} نیازمند توجه است. لطفاً برای پیگیری وارد سامانه شوید: {{ActionLink}}"),

        new("msg_vital_danger_family", "هشدار بحرانی علائم حیاتی (خانواده)",
            AlertMessageCategory.VitalSignAlert, AlertEventSourceType.VitalSign, AlertSeverity.Critical,
            NotificationDeliveryChannel.InApp, NotificationEventKeys.VitalSignDanger, AlertRecipientRelationship.FamilyMember,
            "هشدار بحرانی برای {{PatientName}}",
            "{{PatientName}} عزیز، مقدار {{MetricName}} برابر {{MeasuredValue}} {{Unit}} ثبت شد که در محدودهٔ بحرانی است. زمان ثبت: {{EventTime}}. لطفاً فوراً وضعیت بیمار را بررسی کنید."),

        new("msg_vital_danger_sms", "پیامک هشدار علائم حیاتی",
            AlertMessageCategory.VitalSignAlert, AlertEventSourceType.VitalSign, AlertSeverity.Critical,
            NotificationDeliveryChannel.Sms, NotificationEventKeys.VitalSignDanger, AlertRecipientRelationship.FamilyMember,
            "هشدار علائم حیاتی",
            "هشدار علائم حیاتی برای {{PatientName}}. برای مشاهده جزئیات وارد سامانه شوید: {{ActionLink}}"),

        // ======================= دارو (Medication) =======================

        new("msg_med_near_time_patient", "یادآوری نزدیک شدن زمان مصرف دارو (بیمار)",
            AlertMessageCategory.MedicationAlert, AlertEventSourceType.Medication, AlertSeverity.Low,
            NotificationDeliveryChannel.InApp, NotificationEventKeys.MedicationNotification, AlertRecipientRelationship.Patient,
            "یادآوری مصرف {{MedicationName}}",
            "{{PatientName}} عزیز، زمان مصرف داروی {{MedicationName}} نزدیک است ({{MedicationTime}})."),

        new("msg_med_due_patient", "یادآوری زمان مصرف دارو (بیمار)",
            AlertMessageCategory.MedicationAlert, AlertEventSourceType.Medication, AlertSeverity.Medium,
            NotificationDeliveryChannel.InApp, NotificationEventKeys.MedicationNotification, AlertRecipientRelationship.Patient,
            "زمان مصرف {{MedicationName}}",
            "{{PatientName}} عزیز، اکنون زمان مصرف داروی {{MedicationName}} است ({{MedicationTime}}). پس از مصرف، آن را ثبت کنید."),

        new("msg_med_missed_dose_patient", "عدم مصرف دارو توسط بیمار",
            AlertMessageCategory.MedicationAlert, AlertEventSourceType.Medication, AlertSeverity.High,
            NotificationDeliveryChannel.InApp, NotificationEventKeys.MedicationMissedDose, AlertRecipientRelationship.Patient,
            "مصرف داروی {{MedicationName}} ثبت نشد",
            "{{PatientName}} عزیز، مصرف داروی {{MedicationName}} در زمان مقرر ({{MedicationTime}}) ثبت نشده است. در صورت مصرف، آن را ثبت کنید."),

        new("msg_med_missed_dose_nurse", "عدم ثبت مصرف دارو توسط پرستار",
            AlertMessageCategory.MedicationAlert, AlertEventSourceType.Medication, AlertSeverity.High,
            NotificationDeliveryChannel.InApp, NotificationEventKeys.MedicationMissedDose, AlertRecipientRelationship.ResponsibleNurse,
            "ثبت مصرف داروی {{MedicationName}} انجام نشد",
            "برای بیمار {{PatientName}} مصرف داروی {{MedicationName}} در زمان مقرر ({{MedicationTime}}) ثبت نشده است. لطفاً بررسی و ثبت کنید: {{ActionLink}}"),

        new("msg_med_delayed_nurse", "تأخیر در مصرف/ثبت دارو",
            AlertMessageCategory.MedicationAlert, AlertEventSourceType.Medication, AlertSeverity.Medium,
            NotificationDeliveryChannel.InApp, NotificationEventKeys.MedicationMissedDose, AlertRecipientRelationship.ResponsibleNurse,
            "تأخیر در ثبت داروی {{MedicationName}}",
            "ثبت مصرف داروی {{MedicationName}} برای بیمار {{PatientName}} با تأخیر انجام شده است (زمان مقرر: {{MedicationTime}}). لطفاً پیگیری کنید."),

        new("msg_med_refused_nurse", "رد دارو توسط بیمار",
            AlertMessageCategory.MedicationAlert, AlertEventSourceType.Medication, AlertSeverity.High,
            NotificationDeliveryChannel.InApp, NotificationEventKeys.MedicationMissedDose, AlertRecipientRelationship.ResponsibleNurse,
            "رد داروی {{MedicationName}}",
            "بیمار {{PatientName}} داروی {{MedicationName}} را رد کرده است. لطفاً بررسی و تصمیم لازم را اتخاذ کنید: {{ActionLink}}"),

        new("msg_med_low_stock_staff", "هشدار کمبود موجودی دارو (کارکنان)",
            AlertMessageCategory.MedicationAlert, AlertEventSourceType.Medication, AlertSeverity.Medium,
            NotificationDeliveryChannel.InApp, NotificationEventKeys.MedicationLowStock, AlertRecipientRelationship.HeadNurse,
            "کمبود موجودی {{MedicationName}}",
            "موجودی داروی {{MedicationName}} بیمار {{PatientName}} به حد آستانه رسیده است. لطفاً نسبت به تأمین اقدام کنید."),

        new("msg_med_schedule_change_family", "اطلاع تغییر برنامه دارویی (خانواده)",
            AlertMessageCategory.MedicationAlert, AlertEventSourceType.Medication, AlertSeverity.Info,
            NotificationDeliveryChannel.Sms, NotificationEventKeys.MedicationNotification, AlertRecipientRelationship.FamilyMember,
            "تغییر برنامهٔ دارویی",
            "برنامهٔ دارویی {{PatientName}} به‌روزرسانی شد. برای مشاهدهٔ جزئیات وارد سامانه شوید: {{ActionLink}}"),

        // ======================= برنامه مراقبتی (CarePlan) =======================

        new("msg_care_task_reminder_patient", "یادآوری وظیفهٔ مراقبتی (بیمار)",
            AlertMessageCategory.CarePlanAlert, AlertEventSourceType.CarePlan, AlertSeverity.Low,
            NotificationDeliveryChannel.InApp, NotificationEventKeys.CarePlanTaskReminder, AlertRecipientRelationship.Patient,
            "یادآوری {{CareTaskName}}",
            "{{PatientName}} عزیز، زمان انجام «{{CareTaskName}}» نزدیک است ({{CareTaskDueTime}})."),

        new("msg_care_task_due_caregiver", "یادآوری موعد وظیفهٔ مراقبتی (مراقب)",
            AlertMessageCategory.CarePlanAlert, AlertEventSourceType.CarePlan, AlertSeverity.Medium,
            NotificationDeliveryChannel.InApp, NotificationEventKeys.CarePlanTaskReminder, AlertRecipientRelationship.Caregiver,
            "موعد انجام {{CareTaskName}}",
            "زمان انجام «{{CareTaskName}}» برای بیمار {{PatientName}} فرا رسیده است ({{CareTaskDueTime}}). پس از انجام، نتیجه را ثبت کنید."),

        new("msg_care_task_overdue_nurse", "تأخیر در انجام وظیفهٔ مراقبتی",
            AlertMessageCategory.CarePlanAlert, AlertEventSourceType.CarePlan, AlertSeverity.High,
            NotificationDeliveryChannel.InApp, NotificationEventKeys.CarePlanTaskOverdue, AlertRecipientRelationship.ResponsibleNurse,
            "تأخیر وظیفهٔ {{CareTaskName}}",
            "وظیفهٔ «{{CareTaskName}}» بیمار {{PatientName}} از موعد مقرر ({{CareTaskDueTime}}) گذشته و انجام نشده است. لطفاً پیگیری کنید: {{ActionLink}}"),

        new("msg_care_task_skipped_nurse", "انجام‌نشدن/رد وظیفهٔ مراقبتی",
            AlertMessageCategory.CarePlanAlert, AlertEventSourceType.CarePlan, AlertSeverity.High,
            NotificationDeliveryChannel.InApp, NotificationEventKeys.CarePlanTaskSkipped, AlertRecipientRelationship.ResponsibleNurse,
            "انجام‌نشدن وظیفهٔ {{CareTaskName}}",
            "وظیفهٔ «{{CareTaskName}}» بیمار {{PatientName}} نادیده گرفته یا رد شده است. لطفاً بررسی کنید: {{ActionLink}}"),

        new("msg_care_result_missing_nurse", "ثبت نشدن نتیجهٔ وظیفهٔ مراقبتی",
            AlertMessageCategory.CarePlanAlert, AlertEventSourceType.CarePlan, AlertSeverity.Medium,
            NotificationDeliveryChannel.InApp, NotificationEventKeys.CarePlanTaskOverdue, AlertRecipientRelationship.ResponsibleNurse,
            "ثبت نشدن نتیجهٔ {{CareTaskName}}",
            "نتیجهٔ وظیفهٔ «{{CareTaskName}}» بیمار {{PatientName}} ثبت نشده است. لطفاً نتیجه را تکمیل کنید: {{ActionLink}}"),

        new("msg_care_abnormal_result_nurse", "نتیجهٔ غیرعادی وظیفهٔ مراقبتی",
            AlertMessageCategory.CarePlanAlert, AlertEventSourceType.CarePlan, AlertSeverity.High,
            NotificationDeliveryChannel.InApp, NotificationEventKeys.CarePlanTaskOverdue, AlertRecipientRelationship.ResponsibleNurse,
            "نتیجهٔ غیرعادی {{CareTaskName}}",
            "نتیجهٔ وظیفهٔ «{{CareTaskName}}» بیمار {{PatientName}} غیرعادی ثبت شده است. لطفاً بررسی کنید: {{ActionLink}}"),

        new("msg_care_plan_changed_family", "اطلاع تغییر برنامهٔ مراقبتی (خانواده)",
            AlertMessageCategory.CarePlanAlert, AlertEventSourceType.CarePlan, AlertSeverity.Info,
            NotificationDeliveryChannel.Sms, NotificationEventKeys.CarePlanChanged, AlertRecipientRelationship.FamilyMember,
            "تغییر برنامهٔ مراقبتی",
            "برنامهٔ مراقبتی {{PatientName}} به‌روزرسانی شد. برای مشاهدهٔ جزئیات وارد سامانه شوید: {{ActionLink}}"),

        // ======================= اطلاع‌رسانی و خانواده =======================

        new("msg_family_status_update", "اطلاع‌رسانی وضعیت بیمار (خانواده)",
            AlertMessageCategory.FamilyMessage, AlertEventSourceType.Custom, AlertSeverity.Info,
            NotificationDeliveryChannel.Sms, "custom_message", AlertRecipientRelationship.FamilyMember,
            "اطلاع‌رسانی وضعیت {{PatientName}}",
            "وضعیت {{PatientName}} به‌روزرسانی شد. برای مشاهدهٔ جزئیات وارد سامانه شوید: {{ActionLink}}"),

        new("msg_family_visit_reminder", "یادآوری مراجعه (خانواده)",
            AlertMessageCategory.Reminder, AlertEventSourceType.Custom, AlertSeverity.Info,
            NotificationDeliveryChannel.Sms, NotificationEventKeys.ServiceReminder, AlertRecipientRelationship.FamilyMember,
            "یادآوری مراجعه",
            "یادآوری: زمان مراجعهٔ {{PatientName}} فرا رسیده است. برای هماهنگی وارد سامانه شوید: {{ActionLink}}"),

        new("msg_family_care_followup", "پیگیری مراقبت (خانواده)",
            AlertMessageCategory.CareTeamNotice, AlertEventSourceType.Custom, AlertSeverity.Info,
            NotificationDeliveryChannel.InApp, "custom_message", AlertRecipientRelationship.FamilyMember,
            "پیگیری مراقبت {{PatientName}}",
            "تیم مراقبت پیام جدیدی دربارهٔ {{PatientName}} ثبت کرده است. جهت مشاهدهٔ جزئیات: {{ActionLink}}"),

        new("msg_family_custom", "پیام اختصاصی تیم درمان (خانواده)",
            AlertMessageCategory.FamilyMessage, AlertEventSourceType.Custom, AlertSeverity.Info,
            NotificationDeliveryChannel.InApp, "custom_message", AlertRecipientRelationship.FamilyMember,
            "پیام از تیم مراقبت",
            "پیام جدیدی دربارهٔ {{PatientName}} از سوی {{CaregiverName}} ثبت شده است: {{ActionLink}}"),
    ];
}
