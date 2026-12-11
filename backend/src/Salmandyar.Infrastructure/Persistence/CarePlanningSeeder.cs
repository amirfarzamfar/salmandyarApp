using System.Globalization;
using Microsoft.EntityFrameworkCore;
using Salmandyar.Domain.Constants;
using Salmandyar.Domain.Entities;
using Salmandyar.Domain.Entities.CarePlan;
using Salmandyar.Domain.Enums;

namespace Salmandyar.Infrastructure.Persistence;

/// <summary>
/// بذر «دادهٔ محصول» برای سیستم برنامه‌ریزی هوشمند مراقبت:
/// بانک اقدامات مراقبتی و کتابخانه تمپلیت‌ها. کاملاً idempotent و مستقل از دادهٔ نمونه؛
/// در همهٔ محیط‌ها (از جمله Production) اجرا می‌شود.
/// </summary>
internal static class CarePlanningSeeder
{
    // =======================================================================
    // تعریف رکوردهای بذر
    // =======================================================================

    private sealed record ActionSeed(
        string Code,
        string CategoryCode,
        string Title,
        string? Description = null,
        string? Goal = null,
        string? Time = null,
        int? FreqPerDay = null,
        CareTaskPriority Priority = CareTaskPriority.Normal,
        string? Role = null,
        string? RecordingCriteria = null,
        string? AlertCondition = null,
        CareTaskOutputType Output = CareTaskOutputType.None,
        bool RequiresEvidence = false,
        bool VisibleToPatient = true,
        CareTaskRecurrenceType Recurrence = CareTaskRecurrenceType.Daily);

    private sealed record TemplateItemSeed(
        string CategoryCode,
        string Title,
        string? Instructions = null,
        string? ActionCode = null,
        string? Time = null,
        CareTaskPriority Priority = CareTaskPriority.Normal,
        string? Role = null,
        CareTaskOutputType Output = CareTaskOutputType.None,
        bool RequiresEvidence = false,
        bool VisibleToPatient = true);

    private sealed record TemplateSeed(
        string Code,
        string Title,
        string Description,
        string[] Tags,
        int? AgeMin,
        int? AgeMax,
        CareLevel? CareLevel,
        TemplateItemSeed[] Items);

    // =======================================================================
    // اجرای بذر
    // =======================================================================

    public static async Task SeedAsync(ApplicationDbContext context)
    {
        var categoryIds = await context.CareActionCategories
            .Where(c => c.IsSystem)
            .ToDictionaryAsync(c => c.Code, c => c.Id);

        await SeedActionBankAsync(context, categoryIds);
        await SeedTemplatesAsync(context, categoryIds);
    }

    // =======================================================================
    // بانک اقدامات
    // =======================================================================

    private static async Task SeedActionBankAsync(ApplicationDbContext context, Dictionary<string, int> categoryIds)
    {
        var newCodes = Actions
            .Select(a => a.Code)
            .Where(code => !string.IsNullOrWhiteSpace(code))
            .Distinct()
            .ToList();

        var existing = await context.CareActionDefinitions
            .Where(d => newCodes.Contains(d.Code))
            .Select(d => d.Code)
            .ToListAsync();
        var existingSet = existing.ToHashSet(StringComparer.OrdinalIgnoreCase);

        var sort = await context.CareActionDefinitions.MaxAsync(d => (int?)d.SortOrder) ?? 0;
        var toAdd = new List<CareActionDefinition>();

        foreach (var a in Actions)
        {
            if (!categoryIds.TryGetValue(a.CategoryCode, out var categoryId)) continue;
            if (existingSet.Contains(a.Code)) continue;

            sort++;
            toAdd.Add(new CareActionDefinition
            {
                Code = a.Code,
                CategoryId = categoryId,
                Title = a.Title,
                Description = a.Description,
                Goal = a.Goal,
                DefaultScheduledTime = ParseTime(a.Time),
                DefaultFrequencyPerDay = a.FreqPerDay,
                DefaultRecurrenceType = a.Recurrence,
                DefaultPriority = a.Priority,
                DefaultAssignedRole = a.Role,
                RecordingCriteria = a.RecordingCriteria,
                AlertCondition = a.AlertCondition,
                RecommendedOutputType = a.Output,
                RequiresEvidence = a.RequiresEvidence,
                IsVisibleToPatient = a.VisibleToPatient,
                IsSystem = true,
                IsActive = true,
                SortOrder = sort,
                CreatedAtUtc = DateTime.UtcNow
            });
        }

        if (toAdd.Count > 0)
        {
            context.CareActionDefinitions.AddRange(toAdd);
            await context.SaveChangesAsync();
        }
    }

    // =======================================================================
    // کتابخانه تمپلیت‌ها
    // =======================================================================

    private static async Task SeedTemplatesAsync(ApplicationDbContext context, Dictionary<string, int> categoryIds)
    {
        var actionIdByCode = await context.CareActionDefinitions
            .ToDictionaryAsync(d => d.Code, d => d.Id);

        var existingCodes = await context.CarePlanTemplates
            .Where(t => t.IsSystem)
            .Select(t => t.Code)
            .ToListAsync();
        var existingSet = existingCodes.ToHashSet(StringComparer.OrdinalIgnoreCase);

        var sort = await context.CarePlanTemplates.MaxAsync(t => (int?)t.SortOrder) ?? 0;
        var newTemplates = new List<CarePlanTemplate>();

        foreach (var t in Templates)
        {
            if (existingSet.Contains(t.Code)) continue;
            sort++;

            var template = new CarePlanTemplate
            {
                Code = t.Code,
                Title = t.Title,
                Description = t.Description,
                ConditionTagsJson = System.Text.Json.JsonSerializer.Serialize(t.Tags),
                TargetAgeMin = t.AgeMin,
                TargetAgeMax = t.AgeMax,
                TargetCareLevel = t.CareLevel,
                IsSystem = true,
                IsActive = true,
                Version = 1,
                SortOrder = sort,
                CreatedAtUtc = DateTime.UtcNow
            };

            var order = 0;
            foreach (var item in t.Items)
            {
                if (!categoryIds.TryGetValue(item.CategoryCode, out var categoryId)) continue;
                actionIdByCode.TryGetValue(item.ActionCode ?? string.Empty, out var actionId);

                template.Items.Add(new CarePlanTemplateItem
                {
                    CategoryId = categoryId,
                    ActionDefinitionId = actionId == 0 ? null : actionId,
                    Title = item.Title,
                    Instructions = item.Instructions,
                    DefaultScheduledTime = ParseTime(item.Time),
                    DefaultRecurrenceType = CareTaskRecurrenceType.Daily,
                    DefaultPriority = item.Priority,
                    DefaultAssignedRole = item.Role,
                    OutputType = item.Output,
                    RequiresEvidence = item.RequiresEvidence,
                    IsVisibleToPatient = item.VisibleToPatient,
                    OrderIndex = order++
                });
            }

            newTemplates.Add(template);
        }

        if (newTemplates.Count > 0)
        {
            context.CarePlanTemplates.AddRange(newTemplates);
            await context.SaveChangesAsync();
        }
    }

    private static TimeSpan? ParseTime(string? value)
    {
        if (string.IsNullOrWhiteSpace(value)) return null;
        return TimeSpan.TryParseExact(value.Trim(), @"hh\:mm", CultureInfo.InvariantCulture, out var ts)
            ? ts
            : null;
    }

    // =======================================================================
    // دادهٔ بانک اقدامات
    // =======================================================================

    private const string Nurse = Roles.Nurse;
    private const string Assistant = Roles.AssistantNurse;
    private const string Physio = Roles.Physiotherapist;
    private const string ElderlyAide = Roles.ElderlyCareAssistant;

    private static readonly ActionSeed[] Actions =
    [
        // ---- علائم حیاتی ----
        new("VIT_BP", "VITAL_SIGNS", "اندازه‌گیری فشار خون", "اندازه‌گیری فشار خون در وضعیت نشسته/خوابیده با بازوی مناسب", "پایش همودینامیک و تشخیص تغییرات فشار خون",
            "08:00", 2, CareTaskPriority.Normal, Nurse, "ثبت مقادیر سیستول/دیاستول و واحد mmHg", "فشار سیستول ≥۱۸۰ یا ≤۹۰ یا دیاستول ≥۱۱۰", CareTaskOutputType.Number),
        new("VIT_PR", "VITAL_SIGNS", "اندازه‌گیری ضربان قلب", "شمارش ضربان در یک دقیقه", "پایش وضعیت قلبی", "08:00", 2, CareTaskPriority.Normal, Assistant, "ثبت تعداد ضربان در دقیقه (bpm)", null, CareTaskOutputType.Number),
        new("VIT_TEMP", "VITAL_SIGNS", "اندازه‌گیری دمای بدن", "اندازه‌گیری دمای بدن (ترجیحاً زیربغل/دهانی)", "پایش تب و وضعیت عفونی", "08:00", 2, CareTaskPriority.Normal, Assistant, "ثبت دما بر حسب سلسیوس", "دمای ≥۳۸ یا ≤۳۵ درجه", CareTaskOutputType.Number),
        new("VIT_RR", "VITAL_SIGNS", "شمارش تعداد تنفس", "شمارش تنفس در یک دقیقه بدون اطلاع بیمار", "پایش وضعیت تنفسی", "08:00", 2, CareTaskPriority.Normal, Nurse, "ثبت تعداد تنفس در دقیقه", "تعداد تنفس >۲۴ یا <۱۰", CareTaskOutputType.Number),
        new("VIT_SPO2", "VITAL_SIGNS", "اندازه‌گیری SpO2", "پالس اکسیمتری در حالت استراحت", "پایش اشباع اکسیژن خون", "08:00", 3, CareTaskPriority.High, Nurse, "ثبت درصد اشباع اکسیژن", "SpO2 <۹۲٪", CareTaskOutputType.Number),
        new("VIT_WEIGHT", "VITAL_SIGNS", "وزن‌گیری", "وزن‌گیری با ترازوی کالیبره در ساعت ثابت", "پایش تغییرات وزن و تعادل مایعات", "07:00", 1, CareTaskPriority.Low, Assistant, "ثبت وزن بر حسب کیلوگرم", null, CareTaskOutputType.Number),
        new("VIT_INTAKE_OUTPUT", "VITAL_SIGNS", "ثبت تعادل مایعات (I/O)", "محاسبه مجموع مایعات دریافتی و دفعی در ۲۴ ساعت", "پایش تعادل آب و الکترولیت", "20:00", 1, CareTaskPriority.Normal, Nurse, "ثبت حجم مایعات ورودی/خروجی (میلی‌لیتر)", "تعادل منفی بیش از ۱۰۰۰ میلی‌لیتر در روز", CareTaskOutputType.Number),

        // ---- مراقبت دیابت و قند خون ----
        new("BS_FASTING", "BLOOD_SUGAR", "کنترل قند خون ناشتا", "اندازه‌گیری قند خون ناشتا با گلوکومتر", "پایش کنترل قند خون", "07:00", 1, CareTaskPriority.Normal, Nurse, "ثبت قند ناشتا mg/dL", "قند ناشتا <۷۰ یا >۲۵۰ mg/dL", CareTaskOutputType.Number),
        new("BS_POST", "BLOOD_SUGAR", "کنترل قند خون ۲ ساعت پس از غذا", "اندازه‌گیری قند خون دو ساعت بعد از وعده اصلی", "ارزیابی پاسخ به درمان", "10:00", 1, CareTaskPriority.Normal, Nurse, "ثبت قند خون mg/dL", "قند >۳۰۰ mg/dL", CareTaskOutputType.Number),
        new("BS_HYPO_CHECK", "BLOOD_SUGAR", "کنترل علائم افت قند خون", "بررسی علائم هیپوگلیسمی (تعریق، لرزش، گیجی)", "پیشگیری از افت قند", "14:00", 1, CareTaskPriority.High, Nurse, "ثبت وضعیت و در صورت وجود قند عدد", "وجود علائم افت قند", CareTaskOutputType.Text),

        // ---- مراقبت دارویی ----
        new("MED_ADMIN", "MEDICATION", "اجرای برنامه دارویی", "تحویل دارو طبق کاردکس و ثبت اجرا", "اجرای صحیح دستور دارویی", "08:00", 1, CareTaskPriority.High, Nurse, "ثبت اقلام دارویی اجراشده و ساعت", "عدم تأیید بیمار در بازه تعیین‌شده", CareTaskOutputType.None),
        new("MED_STOCK", "MEDICATION", "کنترل موجودی دارو", "بررسی موجودی و تاریخ انقضای داروها", "پیشگیری از کمبود دارو", "18:00", 1, CareTaskPriority.Low, Assistant, "ثبت موجودی و موارد نیازمند خرید", null, CareTaskOutputType.Text),
        new("MED_SIDE_EFFECT", "MEDICATION", "پایش عوارض دارویی", "بررسی علائم عوارض جانبی داروها", "تشخیص زودهنگام عوارض", "20:00", 1, CareTaskPriority.Normal, Nurse, "ثبت عوارض مشاهده‌شده", "بروز واکنش حساسیتی", CareTaskOutputType.Text),

        // ---- تزریقات ----
        new("INJ_INSULIN", "INJECTION", "تزریق انسولین", "تزریق انسولین طبق دوز دستور پزشک", "کنترل قند خون", "07:30", 1, CareTaskPriority.High, Nurse, "ثبت محل تزریق و دوز", "تزریق دوز نامناسب", CareTaskOutputType.None),
        new("INJ_SC", "INJECTION", "تزریق زیرجلدی دارو", "تزریق دارو طبق دستور با رعایت اصول استریل", "اجرای دستور درمانی", "09:00", 1, CareTaskPriority.High, Nurse, "ثبت نام دارو، دوز و محل تزریق", null, CareTaskOutputType.None),

        // ---- مراقبت پوست و زخم ----
        new("WOUND_DRESSING", "WOUND_CARE", "تعویض پانسمان زخم", "شست‌وشو و پانسمان زخم با محلول مناسب", "پیشگیری از عفونت و تسریع بهبود", "10:00", 1, CareTaskPriority.High, Nurse, "ثبت وضعیت زخم و نوع پانسمان", "ترشح چرکی، بوی بد یا تب همراه", CareTaskOutputType.Image, true),
        new("WOUND_ASSESS", "WOUND_CARE", "ارزیابی زخم فشاری", "بررسی اندازه، عمق، رنگ و مرحله زخم فشاری", "پایش روند بهبود زخم", "10:00", 1, CareTaskPriority.High, Nurse, "ثبت مرحله زخم و اندازه", "گسترش زخم یا ایجاد مرحله بدتر", CareTaskOutputType.Image, true),
        new("WOUND_SKIN_CHECK", "WOUND_CARE", "بررسی یکپارچگی پوست", "بررسی نقاط مستعد زخم فشاری (خاجی، پاشنه، آرنج)", "پیشگیری از زخم فشاری", "14:00", 1, CareTaskPriority.Normal, Assistant, "ثبت وضعیت پوست و قرمزی‌ها", "قرمزی غیرقابل سفیدشدن", CareTaskOutputType.Image),

        // ---- مراقبت تنفسی ----
        new("RESP_O2", "RESPIRATORY_CARE", "پایش اکسیژن‌درمانی", "بررسی جریان و نحوه صحیح اکسیژن‌درمانی", "تأمین اکسیژن کافی", "09:00", 2, CareTaskPriority.High, Nurse, "ثبت جریان اکسیژن (L/min) و SpO2", "SpO2 <۹۲٪ با اکسیژن", CareTaskOutputType.Number),
        new("RESP_SUCTION", "RESPIRATORY_CARE", "ساکشن ترشحات تنفسی", "ساکشن ترشحات در صورت وجود نشانه", "حفظ باز بودن راه هوایی", "10:00", 1, CareTaskPriority.High, Nurse, "ثبت میزان و ویژگی ترشحات", "ترشح خونی یا افت SpO2 حین ساکشن", CareTaskOutputType.Text),
        new("RESP_POSITION", "RESPIRATORY_CARE", "تغییر وضعیت تنفسی", "تغییر وضعیت بیمار برای بهبود تنفس", "بهبود تبادل گازی", "12:00", 1, CareTaskPriority.Normal, Assistant, "ثبت وضعیت انجام‌شده", null, CareTaskOutputType.None),
        new("RESP_BREATH_SOUND", "RESPIRATORY_CARE", "سمع صدای تنفسی", "سمع قفسه سینه با گوشی پزشکی", "پایش وضعیت ریوی", "09:00", 1, CareTaskPriority.Normal, Nurse, "ثبت یافته‌های سمع (خس‌خس، کراکل، ویز)", "صدای غیرطبیعی جدید", CareTaskOutputType.Text),

        // ---- مراقبت قلبی و عروقی ----
        new("CARDIO_EDEMA", "CARDIO_CARE", "بررسی ادم اندام‌ها", "بررسی و اندازه‌گیری ادم پا و مچ پا", "پایش نارسایی قلبی", "09:00", 1, CareTaskPriority.Normal, Nurse, "ثبت درجه ادم (۱+ تا ۴+)", "افزایش درجه ادم", CareTaskOutputType.Text),
        new("CARDIO_PULSE", "CARDIO_CARE", "بررسی نبض‌های محیطی", "بررسی نبض رادیال و پدال", "پایش گردش خون محیطی", "09:00", 1, CareTaskPriority.Normal, Nurse, "ثبت کیفیت نبض‌ها", null, CareTaskOutputType.Text),
        new("CARDIO_CP", "CARDIO_CARE", "پایش درد قفسه سینه", "بررسی بروز درد قفسه سینه و ویژگی‌های آن", "تشخیص زودهنگام مشکلات قلبی", "09:00", 1, CareTaskPriority.Urgent, Nurse, "ثبت وجود/عدم وجود درد و ویژگی‌ها", "بروز درد قفسه سینه جدید", CareTaskOutputType.Text),

        // ---- مراقبت عصبی ----
        new("NEURO_CONSCIOUS", "NEURO_CARE", "بررسی سطح هوشیاری", "ارزیابی سطح هوشیاری و پاسخ‌دهی بیمار", "پایش وضعیت عصبی", "08:00", 3, CareTaskPriority.High, Nurse, "ثبت سطح هوشیاری (GCS/توصیفی)", "کاهش سطح هوشیاری", CareTaskOutputType.Text),
        new("NEURO_PUPIL", "NEURO_CARE", "بررسی مردمک‌ها", "بررسی اندازه و واکنش مردمک به نور", "پایش وضعیت عصبی", "08:00", 2, CareTaskPriority.High, Nurse, "ثبت اندازه و تقارن مردمک‌ها", "عدم تقارن یا عدم واکنش به نور", CareTaskOutputType.Text),
        new("NEURO_MOVE_STRENGTH", "NEURO_CARE", "ارزیابی قدرت حرکتی اندام‌ها", "بررسی قدرت حرکتی چهار اندام", "پایش عوارض نورولوژیک", "10:00", 1, CareTaskPriority.Normal, Physio, "ثبت قدرت حرکتی هر اندام", "افت ناگهانی قدرت حرکتی", CareTaskOutputType.Text),

        // ---- مراقبت تغذیه‌ای ----
        new("NUTRI_MEAL", "NUTRITION", "همراهی در تغذیه", "کمک و نظارت بر مصرف وعده غذایی متناسب با رژیم", "تأمین نیاز تغذیه‌ای", "08:00", 3, CareTaskPriority.Normal, ElderlyAide, "ثبت میزان مصرف غذا", "امتناع کامل از غذا خوردن", CareTaskOutputType.Text),
        new("NUTRI_SWALLOW", "NUTRITION", "ارزیابی توانایی بلع", "بررسی علائم اختلال بلع (سرفه، خفگی) حین تغذیه", "پیشگیری از آسپیراسیون", "08:00", 1, CareTaskPriority.High, Nurse, "ثبت وضعیت بلع و علائم", "بروز سرفه/خفگی هنگام بلع", CareTaskOutputType.Text),
        new("NUTRI_TUBE_FEED", "NUTRITION", "تغذیه با لوله (گاواژ)", "اجرای تغذیه لوله‌ای طبق دستور", "تأمین تغذیه بیمار ناتوان در بلع", "06:00", 4, CareTaskPriority.High, Nurse, "ثبت حجم و تحمل تغذیه", "برگشت حجم یا اتساع شکمی", CareTaskOutputType.Number),
        new("NUTRI_DIET", "NUTRITION", "رعایت رژیم غذایی", "نظارت بر رعایت رژیم تعیین‌شده (کم‌نمک/دیابتی/کم‌چرب)", "کنترل بیماری زمینه‌ای با تغذیه", "12:00", 1, CareTaskPriority.Low, ElderlyAide, "ثبت میزان رعایت رژیم", null, CareTaskOutputType.None),

        // ---- مراقبت گوارشی ----
        new("GI_BOWEL", "GI_CARE", "پایش دفع و اجابت مزاج", "بررسی تعداد و ویژگی اجابت مزاج", "پایش وضعیت گوارشی", "20:00", 1, CareTaskPriority.Normal, Nurse, "ثبت تعداد و قوام دفع", "یبوست بیش از ۳ روز یا اسهال", CareTaskOutputType.Text),
        new("GI_ABDOMEN", "GI_CARE", "بررسی شکم و اتساع", "لمس و سمع شکم برای بررسی اتساع و صداهای روده", "پایش وضعیت گوارشی", "10:00", 1, CareTaskPriority.Normal, Nurse, "ثبت یافته‌های معاینه شکم", "اتساع شکمی یا فقدان صدای روده", CareTaskOutputType.Text),
        new("GI_NAUSEA", "GI_CARE", "پایش تهوع و استفراغ", "بررسی بروز تهوع یا استفراغ", "پیشگیری از دهیدراتاسیون", "14:00", 1, CareTaskPriority.Normal, Nurse, "ثبت تعداد و ویژگی استفراغ", "استفراغ مکرر یا خونی", CareTaskOutputType.Text),

        // ---- مراقبت کلیوی و ادراری ----
        new("RENAL_URINE", "RENAL_URINARY_CARE", "پایش مشخصات ادرار", "بررسی رنگ، شفافیت و بوی ادرار", "پایش وضعیت کلیوی و ادراری", "10:00", 2, CareTaskPriority.Normal, Nurse, "ثبت مشخصات ادرار", "تغییر رنگ یا بوی نامطبوع ادرار", CareTaskOutputType.Text),
        new("RENAL_CATHETER", "RENAL_URINARY_CARE", "مراقبت از سوند ادراری", "بررسی باز بودن سوند، کیسه و محل ورود", "پیشگیری از عفونت ادراری", "10:00", 1, CareTaskPriority.High, Nurse, "ثبت وضعیت سوند و حجم ادرار", "کاهش برون‌ده ادرار یا تب", CareTaskOutputType.Number),

        // ---- مراقبت از سوند و درن ----
        new("CATH_CARE", "CATHETER_DRAIN", "مراقبت از سوند/درن", "بررسی محل، باز بودن و ثابت بودن سوند یا درن", "پیشگیری از عفونت و عوارض", "10:00", 1, CareTaskPriority.High, Nurse, "ثبت مشخصات ترشح و وضعیت لوله", "خون‌ریزی، تغییر ترشح یا خارج شدن لوله", CareTaskOutputType.Text),

        // ---- پیشگیری از سقوط ----
        new("FALL_RISK_ASSESS", "MOBILITY_FALL", "ارزیابی خطر سقوط", "ارزیابی عوامل خطر سقوط (دارو، تحرک، محیط)", "پیشگیری از سقوط", "09:00", 1, CareTaskPriority.Normal, Nurse, "ثبت سطح خطر سقوط", "افزایش سطح خطر سقوط", CareTaskOutputType.Text),
        new("FALL_ENV", "MOBILITY_FALL", "ایمن‌سازی محیط", "بررسی رفع موانع و ثابت‌سازی محیط برای پیشگیری از سقوط", "پیشگیری از سقوط", "09:00", 1, CareTaskPriority.Normal, ElderlyAide, "ثبت موارد ایمن‌سازی‌شده", null, CareTaskOutputType.None),
        new("FALL_ASSIST", "MOBILITY_FALL", "همراهی در جابه‌جایی", "همراهی و کمک به بیمار در راه رفتن و جابه‌جایی", "پیشگیری از سقوط", "08:00", 3, CareTaskPriority.Normal, ElderlyAide, "ثبت نحوه و میزان همراهی", null, CareTaskOutputType.None),

        // ---- تحرک و توانبخشی ----
        new("PHYSIO_EXERCISE", "PHYSIOTHERAPY", "تمرینات حرکتی", "اجرای تمرینات حرکتی طبق برنامه فیزیوتراپیست", "بهبود تحرک و قدرت عضلانی", "10:00", 2, CareTaskPriority.Normal, Physio, "ثبت نوع و تعداد تمرینات", "بروز درد حین تمرین", CareTaskOutputType.Text),
        new("PHYSIO_ROM", "PHYSIOTHERAPY", "تمرین دامنه حرکتی (ROM)", "حرکات غیرفعال دامنه حرکتی برای مفاصل", "پیشگیری از خشکی مفاصل", "10:00", 2, CareTaskPriority.Normal, Physio, "ثبت مفاصل تمرین‌شده", null, CareTaskOutputType.None),
        new("PHYSIO_TRANSFER", "PHYSIOTHERAPY", "آموزش جابه‌جایی صحیح", "آموزش روش صحیح جابه‌جایی از تخت به ویلچر", "توانمندسازی بیمار و پیشگیری از آسیب", "10:00", 1, CareTaskPriority.Normal, Physio, "ثبت میزان همکاری بیمار", null, CareTaskOutputType.None),

        // ---- مراقبت از بیمار کم‌تحرک و بستری ----
        new("IMMOBILE_REPOSITION", "IMMOBILE_BEDSORE", "تغییر وضعیت بیمار کم‌تحرک", "تغییر وضعیت بیمار هر دو ساعت برای پیشگیری از زخم فشاری", "پیشگیری از زخم فشاری", "08:00", 6, CareTaskPriority.High, Assistant, "ثبت وضعیت‌های انجام‌شده و ساعت", "عدم امکان تغییر وضعیت", CareTaskOutputType.None),
        new("IMMOBILE_MASSAGE", "IMMOBILE_BEDSORE", "ماساژ نقاط مستعد زخم", "ماساژ ملایم نقاط فشار برای بهبود گردش خون", "پیشگیری از زخم فشاری", "10:00", 2, CareTaskPriority.Normal, Assistant, "ثبت نواحی ماساژ داده‌شده", null, CareTaskOutputType.None),
        new("IMMOBILE_DVT", "IMMOBILE_BEDSORE", "پیشگیری از ترومبوز وریدی", "انجام تمرینات پا و بررسی علائم DVT", "پیشگیری از ترومبوز بیمار بستری", "09:00", 2, CareTaskPriority.Normal, Nurse, "ثبت وجود درد/تورم ساق", "درد یا تورم یک‌طرفه ساق", CareTaskOutputType.Text),

        // ---- مراقبت از سالمندان ----
        new("ELDER_ADL", "ELDERLY_CARE", "کمک در فعالیت‌های روزمره", "کمک در انجام فعالیت‌های روزمره متناسب با سطح وابستگی", "حفظ استقلال و کیفیت زندگی", "08:00", 3, CareTaskPriority.Normal, ElderlyAide, "ثبت فعالیت‌های انجام‌شده", null, CareTaskOutputType.None),
        new("ELDER_COMPANION", "ELDERLY_CARE", "همراهی و هم‌صحبتی", "همراهی سالمند و گفتگوی اجتماعی", "کاهش تنهایی و بهبود سلامت روان", "16:00", 1, CareTaskPriority.Low, ElderlyAide, "ثبت مدت و کیفیت همراهی", null, CareTaskOutputType.None),
        new("ELDER_COGNITION", "MENTAL_COGNITIVE", "فعالیت شناختی", "اجرای فعالیت‌های تقویت حافظه و تمرکز", "کاهش افت شناختی", "16:00", 1, CareTaskPriority.Low, ElderlyAide, "ثبت نوع و میزان مشارکت", null, CareTaskOutputType.None),

        // ---- بهداشت فردی ----
        new("HYG_BATH", "PERSONAL_HYGIENE", "کمک در حمام و بهداشت", "کمک به استحمام و رعایت بهداشت فردی", "حفظ بهداشت و پیشگیری از عفونت", "10:00", 1, CareTaskPriority.Normal, ElderlyAide, "ثبت نوع کمک ارائه‌شده", "افت فشار یا لغزش حین حمام", CareTaskOutputType.None),
        new("HYG_ORAL", "PERSONAL_HYGIENE", "بهداشت دهان و دندان", "شست‌وشوی دهان و مراقبت از دندان‌ها/دنچر", "پیشگیری از عفونت دهان", "08:00", 2, CareTaskPriority.Low, Assistant, "ثبت انجام مراقبت دهان", null, CareTaskOutputType.None),
        new("HYG_DRESSING_HYGIENE", "PERSONAL_HYGIENE", "نظافت و تعویض ملحفه", "نظافت محیط و تعویض ملحفه", "پیشگیری از عفونت", "10:00", 1, CareTaskPriority.Low, Assistant, "ثبت انجام نظافت", null, CareTaskOutputType.None),

        // ---- مراقبت از دفع ----
        new("ELIM_INCONTINENCE", "ELIMINATION_CARE", "مراقبت از بی‌اختیاری ادرار/مدفوع", "تعویض پوشک و مراقبت پوستی برای پیشگیری از آسیب پوست", "حفظ بهداشت و سلامت پوست", "08:00", 4, CareTaskPriority.Normal, Assistant, "ثبت تعداد تعویض و وضعیت پوست", "قرمزی یا زخم پوستی", CareTaskOutputType.None),

        // ---- تراکئوستومی ----
        new("TRACH_CARE", "TRACHEOSTOMY_CARE", "مراقبت از تراکئوستومی", "شست‌وشو، ساکشن و تعویض پانسمان محل تراکئوستومی", "حفظ باز بودن راه هوایی و پیشگیری از عفونت", "08:00", 3, CareTaskPriority.High, Nurse, "ثبت وضعیت محل و مشخصات ترشح", "خونریزی، عفونت یا انسداد لوله", CareTaskOutputType.Text),
        new("TRACH_INNER_CANNULA", "TRACHEOSTOMY_CARE", "تعویض کانول داخلی تراکئوستومی", "تعویض و تمیز کردن کانول داخلی", "حفظ باز بودن راه هوایی", "08:00", 2, CareTaskPriority.High, Nurse, "ثبت زمان تعویض و وضعیت ترشح", "انسداد کانول", CareTaskOutputType.None),

        // ---- تهویه مکانیکی ----
        new("VENT_SETTINGS", "MECHANICAL_VENTILATION", "پایش تنظیمات ونتیلاتور", "ثبت و بررسی پارامترهای دستگاه تهویه مکانیکی", "پایش تهویه مکانیکی", "08:00", 4, CareTaskPriority.Urgent, Nurse, "ثبت پارامترهای ونتیلاتور", "هشدار دستگاه یا تغییر ناگهانی پارامترها", CareTaskOutputType.Text),
        new("VENT_AIRWAY", "MECHANICAL_VENTILATION", "مراقبت از راه هوایی بیمار اینتوبه", "بررسی ثابت بودن لوله، فشار کاف و ساکشن", "حفظ راه هوایی بیمار اینتوبه", "08:00", 4, CareTaskPriority.Urgent, Nurse, "ثبت وضعیت لوله و فشار کاف", "جابه‌جایی لوله یا افت SpO2", CareTaskOutputType.Text),

        // ---- مراقبت تسکینی ----
        new("PALL_PAIN", "PALLIATIVE_CARE", "ارزیابی و مدیریت درد", "ارزیابی شدت درد با مقیاس و اجرای دستور تسکینی", "کنترل درد و افزایش راحتی", "09:00", 2, CareTaskPriority.High, Nurse, "ثبت شدت درد (مقیاس ۰-۱۰)", "درد شدید کنترل‌نشده", CareTaskOutputType.Number),
        new("PALL_COMFORT", "PALLIATIVE_CARE", "مراقبت راحتی‌بخش", "اقدامات راحتی‌بخش شامل تغییر وضعیت، دهان‌مرطوب‌کن و آرام‌سازی", "افزایش کیفیت زندگی", "10:00", 2, CareTaskPriority.Normal, Nurse, "ثبت اقدامات انجام‌شده", null, CareTaskOutputType.None),
        new("PALL_FAMILY_SUPPORT", "PALLIATIVE_CARE", "حمایت از خانواده بیمار", "آموزش و حمایت روانی از خانواده بیمار", "حمایت از خانواده در مراقبت تسکینی", "16:00", 1, CareTaskPriority.Normal, Nurse, "ثبت موضوع آموزش/حمایت", null, CareTaskOutputType.None),

        // ---- مراقبت پس از عمل ----
        new("POSTOP_WOUND", "POST_OP_CARE", "بررسی محل عمل جراحی", "بررسی زخم عمل از نظر ترشح، خونریزی و عفونت", "پایش بهبود زخم پس از عمل", "09:00", 1, CareTaskPriority.High, Nurse, "ثبت وضعیت زخم عمل", "ترشح چرکی یا تب", CareTaskOutputType.Image, true),
        new("POSTOP_VITAL", "POST_OP_CARE", "پایش علائم پس از عمل", "پایش منظم علائم حیاتی و هوشیاری پس از عمل", "تشخیص زودهنگام عوارض پس از عمل", "08:00", 4, CareTaskPriority.High, Nurse, "ثبت علائم حیاتی", "تغییرات غیرطبیعی علائم", CareTaskOutputType.Number),
        new("POSTOP_MOBILITY", "POST_OP_CARE", "تحرک تدریجی پس از عمل", "آموزش و کمک به تحرک تدریجی طبق نظر پزشک", "پیشگیری از عوارض بی‌تحرکی", "10:00", 1, CareTaskPriority.Normal, Physio, "ثبت میزان تحرک", "درد یا عدم تحمل تحرک", CareTaskOutputType.None),

        // ---- آموزش بیمار و خانواده ----
        new("EDU_MEDICATION", "FAMILY_EDUCATION", "آموزش دارو به بیمار/خانواده", "آموزش نحوه مصرف و عوارض داروها", "افزایش پایبندی دارویی", "16:00", 1, CareTaskPriority.Normal, Nurse, "ثبت موضوع آموزش و میزان درک", null, CareTaskOutputType.None),
        new("EDU_CARE_SKILL", "FAMILY_EDUCATION", "آموزش مهارت مراقبتی به خانواده", "آموزش مهارت‌های پایه مراقبت به خانواده", "توانمندسازی خانواده", "16:00", 1, CareTaskPriority.Normal, Nurse, "ثبت مهارت آموزش‌داده‌شده", null, CareTaskOutputType.None),
        new("EDU_EMERGENCY", "FAMILY_EDUCATION", "آموزش علائم هشدار و تماس اضطراری", "آموزش علائم هشدار و نحوه تماس در شرایط اضطراری", "واکنش مناسب در شرایط اضطراری", "16:00", 1, CareTaskPriority.Normal, Nurse, "ثبت موضوع آموزش", null, CareTaskOutputType.None),
    ];

    // =======================================================================
    // دادهٔ کتابخانه تمپلیت‌ها
    // =======================================================================

    private static readonly TemplateSeed[] Templates =
    [
        new("TPL_INDEPENDENT_ELDER", "سالمند مستقل با نیاز به پایش عمومی",
            "برنامه پایه برای سالمند مستقل شامل پایش علائم حیاتی، دارو و پیشگیری از سقوط.",
            ["elderly", "independent", "general_monitoring"], 65, null, CareLevel.Level1,
            [
                new("VITAL_SIGNS", "اندازه‌گیری فشار خون", "صبح و عصر در حالت استراحت", "VIT_BP", "08:00", CareTaskPriority.Normal, Nurse, CareTaskOutputType.Number),
                new("VITAL_SIGNS", "اندازه‌گیری ضربان و دما", "بررسی روزانه", "VIT_PR", "08:00", CareTaskPriority.Normal, Assistant, CareTaskOutputType.Number),
                new("MEDICATION", "اجرای برنامه دارویی", "طبق کاردکس", "MED_ADMIN", "08:00", CareTaskPriority.High, Nurse),
                new("MOBILITY_FALL", "ارزیابی خطر سقوط", "ارزیابی دوره‌ای", "FALL_RISK_ASSESS", "09:00", CareTaskPriority.Normal, Nurse, CareTaskOutputType.Text),
                new("ELDERLY_CARE", "همراهی و هم‌صحبتی", "روزانه", "ELDER_COMPANION", "16:00", CareTaskPriority.Low, ElderlyAide),
            ]),

        new("TPL_IMMOBILE_ELDER", "سالمند کم‌تحرک",
            "شامل تغییر وضعیت مکرر، پیشگیری از زخم فشاری و تمرینات حرکتی برای سالمند کم‌تحرک.",
            ["elderly", "immobile", "pressure_ulcer_risk"], 65, null, CareLevel.Level3,
            [
                new("IMMOBILE_BEDSORE", "تغییر وضعیت بیمار", "هر دو ساعت", "IMMOBILE_REPOSITION", "08:00", CareTaskPriority.High, Assistant),
                new("WOUND_CARE", "بررسی یکپارچگی پوست", "روزانه بررسی نقاط فشار", "WOUND_SKIN_CHECK", "14:00", CareTaskPriority.Normal, Assistant, CareTaskOutputType.Image),
                new("PHYSIOTHERAPY", "تمرین دامنه حرکتی (ROM)", "دو نوبت در روز", "PHYSIO_ROM", "10:00", CareTaskPriority.Normal, Physio),
                new("VITAL_SIGNS", "کنترل علائم حیاتی", "روزانه", "VIT_BP", "08:00", CareTaskPriority.Normal, Nurse, CareTaskOutputType.Number),
                new("MOBILITY_FALL", "همراهی در جابه‌جایی", "در هر جابه‌جایی", "FALL_ASSIST", "08:00", CareTaskPriority.Normal, ElderlyAide),
                new("IMMOBILE_BEDSORE", "ماساژ نقاط مستعد زخم", "دو نوبت در روز", "IMMOBILE_MASSAGE", "10:00", CareTaskPriority.Normal, Assistant),
            ]),

        new("TPL_DEPENDENT_ELDER", "سالمند وابسته در فعالیت‌های روزمره",
            "مراقبت جامع برای سالمند وابسته شامل کمک در ADL، تغذیه، بهداشت و پایش عمومی.",
            ["elderly", "dependent_adl"], 65, null, CareLevel.Level4,
            [
                new("ELDERLY_CARE", "کمک در فعالیت‌های روزمره", "طبق سطح وابستگی", "ELDER_ADL", "08:00", CareTaskPriority.Normal, ElderlyAide),
                new("NUTRITION", "همراهی در تغذیه", "سه وعده اصلی", "NUTRI_MEAL", "08:00", CareTaskPriority.Normal, ElderlyAide, CareTaskOutputType.Text),
                new("PERSONAL_HYGIENE", "کمک در حمام و بهداشت", "طبق برنامه", "HYG_BATH", "10:00", CareTaskPriority.Normal, ElderlyAide),
                new("ELIMINATION_CARE", "مراقبت از بی‌اختیاری", "در صورت نیاز", "ELIM_INCONTINENCE", "08:00", CareTaskPriority.Normal, Assistant),
                new("VITAL_SIGNS", "کنترل علائم حیاتی", "روزانه", "VIT_BP", "08:00", CareTaskPriority.Normal, Nurse, CareTaskOutputType.Number),
                new("MOBILITY_FALL", "همراهی در جابه‌جایی", "در هر جابه‌جایی", "FALL_ASSIST", "08:00", CareTaskPriority.Normal, ElderlyAide),
            ]),

        new("TPL_DIABETES", "بیمار مبتلا به دیابت",
            "شامل کنترل قند خون، مراقبت تغذیه‌ای و پایش عوارض دیابت.",
            ["diabetes", "blood_sugar"], null, null, null,
            [
                new("BLOOD_SUGAR", "کنترل قند خون ناشتا", "هر روز صبح", "BS_FASTING", "07:00", CareTaskPriority.Normal, Nurse, CareTaskOutputType.Number),
                new("BLOOD_SUGAR", "کنترل قند ۲ ساعت پس از غذا", "روزانه", "BS_POST", "10:00", CareTaskPriority.Normal, Nurse, CareTaskOutputType.Number),
                new("INJECTION", "تزریق انسولین", "طبق دستور", "INJ_INSULIN", "07:30", CareTaskPriority.High, Nurse),
                new("NUTRITION", "رعایت رژیم غذایی دیابتی", "روزانه", "NUTRI_DIET", "12:00", CareTaskPriority.Normal, ElderlyAide),
                new("BLOOD_SUGAR", "کنترل علائم افت قند", "روزانه", "BS_HYPO_CHECK", "14:00", CareTaskPriority.High, Nurse, CareTaskOutputType.Text),
                new("WOUND_CARE", "بررسی سلامت پا و زخم", "روزانه", "WOUND_SKIN_CHECK", "14:00", CareTaskPriority.Normal, Nurse, CareTaskOutputType.Image),
            ]),

        new("TPL_HYPERTENSION", "بیمار مبتلا به فشار خون",
            "پایش منظم فشار خون، آموزش و پیشگیری از عوارض.",
            ["hypertension", "blood_pressure"], null, null, null,
            [
                new("VITAL_SIGNS", "اندازه‌گیری فشار خون", "دو نوبت در روز", "VIT_BP", "08:00", CareTaskPriority.Normal, Nurse, CareTaskOutputType.Number),
                new("CARDIO_CARE", "بررسی ادم اندام‌ها", "روزانه", "CARDIO_EDEMA", "09:00", CareTaskPriority.Normal, Nurse, CareTaskOutputType.Text),
                new("MEDICATION", "اجرای برنامه دارویی", "طبق کاردکس", "MED_ADMIN", "08:00", CareTaskPriority.High, Nurse),
                new("NUTRITION", "رعایت رژیم کم‌نمک", "روزانه", "NUTRI_DIET", "12:00", CareTaskPriority.Normal, ElderlyAide),
                new("FAMILY_EDUCATION", "آموزش پایش فشار خون به خانواده", "هفتگی", "EDU_CARE_SKILL", "16:00", CareTaskPriority.Normal, Nurse),
            ]),

        new("TPL_HEART_FAILURE", "بیمار مبتلا به نارسایی قلبی",
            "پایش تعادل مایعات، ادم، تنفس و علائم نارسایی قلبی.",
            ["heart_failure", "cardiac"], null, null, CareLevel.Level3,
            [
                new("VITAL_SIGNS", "ثبت تعادل مایعات (I/O)", "روزانه", "VIT_INTAKE_OUTPUT", "20:00", CareTaskPriority.High, Nurse, CareTaskOutputType.Number),
                new("CARDIO_CARE", "بررسی ادم اندام‌ها", "روزانه", "CARDIO_EDEMA", "09:00", CareTaskPriority.High, Nurse, CareTaskOutputType.Text),
                new("VITAL_SIGNS", "اندازه‌گیری وزن", "روزانه صبح", "VIT_WEIGHT", "07:00", CareTaskPriority.Normal, Assistant, CareTaskOutputType.Number),
                new("VITAL_SIGNS", "پایش SpO2", "سه نوبت در روز", "VIT_SPO2", "08:00", CareTaskPriority.High, Nurse, CareTaskOutputType.Number),
                new("CARDIO_CARE", "پایش درد قفسه سینه", "روزانه", "CARDIO_CP", "09:00", CareTaskPriority.Urgent, Nurse, CareTaskOutputType.Text),
            ]),

        new("TPL_RENAL_FAILURE", "بیمار مبتلا به نارسایی کلیه",
            "پایش تعادل مایعات، مشخصات ادرار و وضعیت کلیوی.",
            ["renal_failure", "kidney"], null, null, null,
            [
                new("RENAL_URINARY_CARE", "پایش مشخصات ادرار", "دو نوبت در روز", "RENAL_URINE", "10:00", CareTaskPriority.Normal, Nurse, CareTaskOutputType.Text),
                new("VITAL_SIGNS", "ثبت تعادل مایعات (I/O)", "روزانه", "VIT_INTAKE_OUTPUT", "20:00", CareTaskPriority.High, Nurse, CareTaskOutputType.Number),
                new("VITAL_SIGNS", "اندازه‌گیری فشار خون", "روزانه", "VIT_BP", "08:00", CareTaskPriority.Normal, Nurse, CareTaskOutputType.Number),
                new("VITAL_SIGNS", "وزن‌گیری", "روزانه", "VIT_WEIGHT", "07:00", CareTaskPriority.Normal, Assistant, CareTaskOutputType.Number),
                new("GI_CARE", "پایش تهوع و استفراغ", "روزانه", "GI_NAUSEA", "14:00", CareTaskPriority.Normal, Nurse, CareTaskOutputType.Text),
            ]),

        new("TPL_RESPIRATORY", "بیمار مبتلا به بیماری‌های تنفسی",
            "شامل پایش تنفس، اکسیژن‌درمانی و مراقبت تنفسی.",
            ["respiratory", "oxygen_therapy"], null, null, null,
            [
                new("RESPIRATORY_CARE", "پایش اکسیژن‌درمانی", "دو نوبت در روز", "RESP_O2", "09:00", CareTaskPriority.High, Nurse, CareTaskOutputType.Number),
                new("VITAL_SIGNS", "شمارش تعداد تنفس", "دو نوبت در روز", "VIT_RR", "08:00", CareTaskPriority.Normal, Nurse, CareTaskOutputType.Number),
                new("RESPIRATORY_CARE", "سمع صدای تنفسی", "روزانه", "RESP_BREATH_SOUND", "09:00", CareTaskPriority.Normal, Nurse, CareTaskOutputType.Text),
                new("RESPIRATORY_CARE", "تغییر وضعیت تنفسی", "روزانه", "RESP_POSITION", "12:00", CareTaskPriority.Normal, Assistant),
                new("VITAL_SIGNS", "اندازه‌گیری SpO2", "سه نوبت", "VIT_SPO2", "08:00", CareTaskPriority.High, Nurse, CareTaskOutputType.Number),
            ]),

        new("TPL_COPD", "بیمار دارای COPD",
            "پایش تنفس، ساکشن، تمرینات تنفسی و پیشگیری از تشدید بیماری.",
            ["copd", "respiratory"], 55, null, null,
            [
                new("RESPIRATORY_CARE", "پایش اکسیژن‌درمانی", "طبق دستور", "RESP_O2", "09:00", CareTaskPriority.High, Nurse, CareTaskOutputType.Number),
                new("RESPIRATORY_CARE", "ساکشن ترشحات", "در صورت وجود نشانه", "RESP_SUCTION", "10:00", CareTaskPriority.High, Nurse, CareTaskOutputType.Text),
                new("RESPIRATORY_CARE", "سمع صدای تنفسی", "روزانه", "RESP_BREATH_SOUND", "09:00", CareTaskPriority.Normal, Nurse, CareTaskOutputType.Text),
                new("VITAL_SIGNS", "پایش SpO2", "سه نوبت", "VIT_SPO2", "08:00", CareTaskPriority.High, Nurse, CareTaskOutputType.Number),
                new("FAMILY_EDUCATION", "آموزش علائم هشدار تنفسی", "هفتگی", "EDU_EMERGENCY", "16:00", CareTaskPriority.Normal, Nurse),
            ]),

        new("TPL_TRACHEOSTOMY", "بیمار دارای تراکئوستومی",
            "مراقبت تخصصی از تراکئوستومی، ساکشن و پیشگیری از عفونت.",
            ["tracheostomy", "airway"], null, null, CareLevel.Level4,
            [
                new("TRACHEOSTOMY_CARE", "مراقبت از تراکئوستومی", "سه نوبت در روز", "TRACH_CARE", "08:00", CareTaskPriority.High, Nurse, CareTaskOutputType.Text),
                new("TRACHEOSTOMY_CARE", "تعویض کانول داخلی", "دو نوبت در روز", "TRACH_INNER_CANNULA", "08:00", CareTaskPriority.High, Nurse),
                new("RESPIRATORY_CARE", "ساکشن ترشحات", "در صورت نیاز", "RESP_SUCTION", "10:00", CareTaskPriority.High, Nurse, CareTaskOutputType.Text),
                new("VITAL_SIGNS", "پایش SpO2", "چهار نوبت", "VIT_SPO2", "08:00", CareTaskPriority.High, Nurse, CareTaskOutputType.Number),
                new("NEURO_CARE", "بررسی سطح هوشیاری", "سه نوبت", "NEURO_CONSCIOUS", "08:00", CareTaskPriority.High, Nurse, CareTaskOutputType.Text),
            ]),

        new("TPL_VENTILATED", "بیمار اینتوبه و وابسته به ونتیلاتور",
            "پایش تهویه مکانیکی، راه هوایی و علائم حیاتی بیمار اینتوبه.",
            ["intubated", "mechanical_ventilation", "critical"], null, null, CareLevel.Level5,
            [
                new("MECHANICAL_VENTILATION", "پایش تنظیمات ونتیلاتور", "هر ۶ ساعت", "VENT_SETTINGS", "08:00", CareTaskPriority.Urgent, Nurse, CareTaskOutputType.Text),
                new("MECHANICAL_VENTILATION", "مراقبت از راه هوایی", "هر ۶ ساعت", "VENT_AIRWAY", "08:00", CareTaskPriority.Urgent, Nurse, CareTaskOutputType.Text),
                new("VITAL_SIGNS", "پایش علائم حیاتی", "هر ۴ ساعت", "VIT_BP", "08:00", CareTaskPriority.High, Nurse, CareTaskOutputType.Number),
                new("VITAL_SIGNS", "پایش SpO2", "مستمر", "VIT_SPO2", "08:00", CareTaskPriority.Urgent, Nurse, CareTaskOutputType.Number),
                new("NUTRITION", "تغذیه با لوله (گاواژ)", "چهار نوبت", "NUTRI_TUBE_FEED", "06:00", CareTaskPriority.High, Nurse, CareTaskOutputType.Number),
                new("CATHETER_DRAIN", "مراقبت از سوند/درن", "روزانه", "CATH_CARE", "10:00", CareTaskPriority.High, Nurse, CareTaskOutputType.Text),
            ]),

        new("TPL_PRESSURE_ULCER", "بیمار دارای زخم فشاری",
            "شامل ارزیابی و پانسمان زخم فشاری و تغییر وضعیت منظم.",
            ["pressure_ulcer", "wound", "immobile"], null, null, CareLevel.Level4,
            [
                new("WOUND_CARE", "ارزیابی زخم فشاری", "روزانه", "WOUND_ASSESS", "10:00", CareTaskPriority.High, Nurse, CareTaskOutputType.Image, true),
                new("WOUND_CARE", "تعویض پانسمان زخم", "طبق دستور", "WOUND_DRESSING", "10:00", CareTaskPriority.High, Nurse, CareTaskOutputType.Image, true),
                new("IMMOBILE_BEDSORE", "تغییر وضعیت بیمار", "هر دو ساعت", "IMMOBILE_REPOSITION", "08:00", CareTaskPriority.High, Assistant),
                new("NUTRITION", "رعایت رژیم پرپروتئین", "روزانه", "NUTRI_DIET", "12:00", CareTaskPriority.Normal, ElderlyAide),
            ]),

        new("TPL_DIABETIC_ULCER", "بیمار دارای زخم دیابتی",
            "مراقبت از زخم پا در بیمار دیابتی همراه با کنترل قند و بررسی گردش خون.",
            ["diabetes", "diabetic_ulcer", "wound"], null, null, null,
            [
                new("WOUND_CARE", "تعویض پانسمان زخم پا", "روزانه", "WOUND_DRESSING", "10:00", CareTaskPriority.High, Nurse, CareTaskOutputType.Image, true),
                new("BLOOD_SUGAR", "کنترل قند خون", "روزانه", "BS_FASTING", "07:00", CareTaskPriority.High, Nurse, CareTaskOutputType.Number),
                new("CARDIO_CARE", "بررسی نبض‌های محیطی پا", "روزانه", "CARDIO_PULSE", "09:00", CareTaskPriority.Normal, Nurse, CareTaskOutputType.Text),
                new("WOUND_CARE", "بررسی سلامت پوست پا", "روزانه", "WOUND_SKIN_CHECK", "14:00", CareTaskPriority.Normal, Nurse, CareTaskOutputType.Image),
                new("NUTRITION", "رعایت رژیم دیابتی", "روزانه", "NUTRI_DIET", "12:00", CareTaskPriority.Normal, ElderlyAide),
            ]),

        new("TPL_URINARY_CATHETER", "بیمار دارای سوند ادراری",
            "مراقبت روزانه از سوند ادراری و پیشگیری از عفونت.",
            ["urinary_catheter"], null, null, null,
            [
                new("RENAL_URINARY_CARE", "مراقبت از سوند ادراری", "روزانه", "RENAL_CATHETER", "10:00", CareTaskPriority.High, Nurse, CareTaskOutputType.Number),
                new("RENAL_URINARY_CARE", "پایش مشخصات ادرار", "دو نوبت", "RENAL_URINE", "10:00", CareTaskPriority.Normal, Nurse, CareTaskOutputType.Text),
                new("VITAL_SIGNS", "پایش دمای بدن", "روزانه", "VIT_TEMP", "08:00", CareTaskPriority.Normal, Assistant, CareTaskOutputType.Number),
                new("PERSONAL_HYGIENE", "رعایت بهداشت ناحیه تناسلی", "روزانه", "HYG_DRESSING_HYGIENE", "10:00", CareTaskPriority.Normal, Assistant),
            ]),

        new("TPL_FEEDING_TUBE", "بیمار دارای لوله تغذیه",
            "تغذیه لوله‌ای و مراقبت از لوله تغذیه.",
            ["feeding_tube", "nutrient"], null, null, null,
            [
                new("NUTRITION", "تغذیه با لوله (گاواژ)", "طبق دستور", "NUTRI_TUBE_FEED", "06:00", CareTaskPriority.High, Nurse, CareTaskOutputType.Number),
                new("NUTRITION", "بررسی تحمل تغذیه", "پس از هر تغذیه", "NUTRI_SWALLOW", "08:00", CareTaskPriority.High, Nurse, CareTaskOutputType.Text),
                new("GI_CARE", "بررسی شکم و اتساع", "روزانه", "GI_ABDOMEN", "10:00", CareTaskPriority.Normal, Nurse, CareTaskOutputType.Text),
                new("VITAL_SIGNS", "وزن‌گیری", "هفتگی", "VIT_WEIGHT", "07:00", CareTaskPriority.Low, Assistant, CareTaskOutputType.Number),
            ]),

        new("TPL_POST_OP", "بیمار پس از جراحی",
            "مراقبت پس از عمل شامل پایش علائم، زخم و تحرک تدریجی.",
            ["post_op", "surgery"], null, null, CareLevel.Level3,
            [
                new("POST_OP_CARE", "پایش علائم پس از عمل", "چهار نوبت", "POSTOP_VITAL", "08:00", CareTaskPriority.High, Nurse, CareTaskOutputType.Number),
                new("POST_OP_CARE", "بررسی محل عمل جراحی", "روزانه", "POSTOP_WOUND", "09:00", CareTaskPriority.High, Nurse, CareTaskOutputType.Image, true),
                new("PALLIATIVE_CARE", "ارزیابی و مدیریت درد", "دو نوبت", "PALL_PAIN", "09:00", CareTaskPriority.High, Nurse, CareTaskOutputType.Number),
                new("POST_OP_CARE", "تحرک تدریجی پس از عمل", "روزانه", "POSTOP_MOBILITY", "10:00", CareTaskPriority.Normal, Physio),
                new("MOBILITY_FALL", "پیشگیری از سقوط پس از عمل", "روزانه", "FALL_ASSIST", "08:00", CareTaskPriority.Normal, ElderlyAide),
            ]),

        new("TPL_STROKE", "بیمار سکته مغزی",
            "مراقبت جامع از بیمار سکته مغزی شامل پایش عصبی، بلع و توانبخشی.",
            ["stroke", "neuro", "immobile"], null, null, CareLevel.Level3,
            [
                new("NEURO_CARE", "بررسی سطح هوشیاری", "سه نوبت", "NEURO_CONSCIOUS", "08:00", CareTaskPriority.High, Nurse, CareTaskOutputType.Text),
                new("NEURO_CARE", "ارزیابی قدرت حرکتی", "روزانه", "NEURO_MOVE_STRENGTH", "10:00", CareTaskPriority.Normal, Physio, CareTaskOutputType.Text),
                new("NUTRITION", "ارزیابی توانایی بلع", "روزانه", "NUTRI_SWALLOW", "08:00", CareTaskPriority.High, Nurse, CareTaskOutputType.Text),
                new("PHYSIOTHERAPY", "تمرینات حرکتی", "دو نوبت", "PHYSIO_EXERCISE", "10:00", CareTaskPriority.Normal, Physio, CareTaskOutputType.Text),
                new("IMMOBILE_BEDSORE", "تغییر وضعیت بیمار", "هر دو ساعت", "IMMOBILE_REPOSITION", "08:00", CareTaskPriority.High, Assistant),
            ]),

        new("TPL_MOTOR_DISORDER", "بیمار دارای اختلالات حرکتی",
            "توانبخشی و پیشگیری از عوارض بی‌تحرکی در بیماران دارای اختلال حرکتی.",
            ["motor_disorder", "rehabilitation"], null, null, null,
            [
                new("PHYSIOTHERAPY", "تمرینات حرکتی", "دو نوبت", "PHYSIO_EXERCISE", "10:00", CareTaskPriority.Normal, Physio, CareTaskOutputType.Text),
                new("PHYSIOTHERAPY", "تمرین دامنه حرکتی (ROM)", "دو نوبت", "PHYSIO_ROM", "10:00", CareTaskPriority.Normal, Physio),
                new("PHYSIOTHERAPY", "آموزش جابه‌جایی صحیح", "طبق برنامه", "PHYSIO_TRANSFER", "10:00", CareTaskPriority.Normal, Physio),
                new("MOBILITY_FALL", "پیشگیری از سقوط", "روزانه", "FALL_ASSIST", "08:00", CareTaskPriority.Normal, ElderlyAide),
            ]),

        new("TPL_DEMENTIA", "بیمار مبتلا به اختلالات شناختی و دمانس",
            "مراقبت از بیمار دمانس شامل ایمنی، فعالیت شناختی و پیشگیری از سقوط.",
            ["dementia", "cognitive", "elderly"], 65, null, CareLevel.Level3,
            [
                new("MENTAL_COGNITIVE", "فعالیت شناختی", "روزانه", "ELDER_COGNITION", "16:00", CareTaskPriority.Low, ElderlyAide),
                new("MOBILITY_FALL", "ایمن‌سازی محیط", "روزانه", "FALL_ENV", "09:00", CareTaskPriority.High, ElderlyAide),
                new("MOBILITY_FALL", "همراهی در جابه‌جایی", "در هر جابه‌جایی", "FALL_ASSIST", "08:00", CareTaskPriority.Normal, ElderlyAide),
                new("NUTRITION", "همراهی در تغذیه", "سه وعده", "NUTRI_MEAL", "08:00", CareTaskPriority.Normal, ElderlyAide, CareTaskOutputType.Text),
                new("MEDICATION", "اجرای برنامه دارویی زیر نظر", "طبق کاردکس", "MED_ADMIN", "08:00", CareTaskPriority.High, Nurse),
            ]),

        new("TPL_PALLIATIVE", "بیمار نیازمند مراقبت تسکینی",
            "کنترل درد، مراقبت راحتی‌بخش و حمایت از خانواده.",
            ["palliative", "comfort_care"], null, null, CareLevel.Level4,
            [
                new("PALLIATIVE_CARE", "ارزیابی و مدیریت درد", "دو نوبت", "PALL_PAIN", "09:00", CareTaskPriority.High, Nurse, CareTaskOutputType.Number),
                new("PALLIATIVE_CARE", "مراقبت راحتی‌بخش", "دو نوبت", "PALL_COMFORT", "10:00", CareTaskPriority.Normal, Nurse),
                new("PALLIATIVE_CARE", "حمایت از خانواده بیمار", "روزانه", "PALL_FAMILY_SUPPORT", "16:00", CareTaskPriority.Normal, Nurse),
                new("PERSONAL_HYGIENE", "بهداشت دهان و دندان", "دو نوبت", "HYG_ORAL", "08:00", CareTaskPriority.Low, Assistant),
            ]),

        new("TPL_MULTIMORBID", "بیمار دارای چند بیماری هم‌زمان",
            "برنامه ترکیبی برای بیمار با چند بیماری زمینه‌ای و پایش جامع.",
            ["multimorbidity", "elderly", "complex"], 65, null, CareLevel.Level4,
            [
                new("VITAL_SIGNS", "پایش علائم حیاتی", "روزانه", "VIT_BP", "08:00", CareTaskPriority.High, Nurse, CareTaskOutputType.Number),
                new("BLOOD_SUGAR", "کنترل قند خون", "روزانه", "BS_FASTING", "07:00", CareTaskPriority.High, Nurse, CareTaskOutputType.Number),
                new("MEDICATION", "اجرای برنامه دارویی", "طبق کاردکس", "MED_ADMIN", "08:00", CareTaskPriority.High, Nurse),
                new("CARDIO_CARE", "بررسی ادم اندام‌ها", "روزانه", "CARDIO_EDEMA", "09:00", CareTaskPriority.Normal, Nurse, CareTaskOutputType.Text),
                new("WOUND_CARE", "بررسی یکپارچگی پوست", "روزانه", "WOUND_SKIN_CHECK", "14:00", CareTaskPriority.Normal, Nurse, CareTaskOutputType.Image),
                new("MOBILITY_FALL", "ارزیابی خطر سقوط", "هفتگی", "FALL_RISK_ASSESS", "09:00", CareTaskPriority.Normal, Nurse, CareTaskOutputType.Text),
            ]),

        new("TPL_ROUND_THE_CLOCK", "بیمار نیازمند مراقبت شبانه‌روزی",
            "برنامه فشرده شبانه‌روزی با پایش مکرر و مراقبت مستمر.",
            ["round_the_clock", "critical", "dependent"], null, null, CareLevel.Level5,
            [
                new("VITAL_SIGNS", "پایش علائم حیاتی", "هر ۴ ساعت", "VIT_BP", "08:00", CareTaskPriority.High, Nurse, CareTaskOutputType.Number),
                new("NEURO_CARE", "بررسی سطح هوشیاری", "سه نوبت", "NEURO_CONSCIOUS", "08:00", CareTaskPriority.High, Nurse, CareTaskOutputType.Text),
                new("VITAL_SIGNS", "پایش SpO2", "چهار نوبت", "VIT_SPO2", "08:00", CareTaskPriority.High, Nurse, CareTaskOutputType.Number),
                new("IMMOBILE_BEDSORE", "تغییر وضعیت بیمار", "هر دو ساعت", "IMMOBILE_REPOSITION", "08:00", CareTaskPriority.High, Assistant),
                new("MEDICATION", "اجرای برنامه دارویی", "طبق کاردکس", "MED_ADMIN", "08:00", CareTaskPriority.High, Nurse),
                new("CATHETER_DRAIN", "مراقبت از سوند/درن", "روزانه", "CATH_CARE", "10:00", CareTaskPriority.High, Nurse, CareTaskOutputType.Text),
                new("ELIMINATION_CARE", "مراقبت از بی‌اختیاری", "در صورت نیاز", "ELIM_INCONTINENCE", "08:00", CareTaskPriority.Normal, Assistant),
            ]),
    ];
}
