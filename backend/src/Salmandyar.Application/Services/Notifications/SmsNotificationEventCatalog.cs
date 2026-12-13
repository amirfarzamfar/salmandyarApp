using Salmandyar.Application.DTOs.Notifications;
using Salmandyar.Domain.Constants;

namespace Salmandyar.Application.Services.Notifications;

/// <summary>تعریف یک رویداد قابل مدیریت در ماژول اعلان‌های پیامکی.</summary>
public sealed record SmsNotificationEventDefinition(
    string EventKey,
    string DisplayName,
    string Description,
    string DefaultTemplate,
    bool SupportsTriggerRoles,
    IReadOnlyList<SmsTemplateVariableDto> Variables);

/// <summary>
/// فهرست رویدادهای پشتیبانی‌شده در ماژول «مدیریت اعلان‌های پیامکی» و نقش‌های مرتبط.
/// برای افزودن رویداد جدید در آینده کافی است یک تعریف به این کاتالوگ اضافه شود.
/// </summary>
public static class SmsNotificationEventCatalog
{
    /// <summary>نقش‌های مدیریتی که می‌توانند گیرنده اعلان باشند (مدیر ارشد، مدیر، سوپروایزر).</summary>
    public static IReadOnlyList<string> RecipientRoleKeys { get; } = new[]
    {
        Roles.SuperAdmin,
        Roles.Admin,
        Roles.Supervisor
    };

    /// <summary>نقش‌هایی که ثبت‌نام آن‌ها می‌تواند محرک ارسال اعلان باشد.</summary>
    public static IReadOnlyList<string> RegistrationRoleKeys { get; } = new[]
    {
        Roles.Patient,
        Roles.Elderly,
        Roles.Nurse,
        Roles.AssistantNurse,
        Roles.ElderlyCareAssistant,
        Roles.Physiotherapist,
        Roles.PatientFamily
    };

    public static IReadOnlyList<SmsNotificationEventDefinition> Definitions { get; } = new[]
    {
        new SmsNotificationEventDefinition(
            NotificationEventKeys.GuestServiceRequestAdminAlert,
            "اعلان ثبت درخواست فوری",
            "ارسال پیامک به مدیران هنگام ثبت درخواست فوری خدمات پرستاری (بدون نیاز به ثبت‌نام).",
            "درخواست فوری جدید در سالمندیار ثبت شد.\nنام: {FullName}\nشماره تماس: {PhoneNumber}\nخدمت: {ServiceTitle}\nشهر: {City}\nشناسه: {RequestId}",
            SupportsTriggerRoles: false,
            new[]
            {
                new SmsTemplateVariableDto { Key = "FullName", Description = "نام درخواست‌کننده", SampleValue = "مریم احمدی" },
                new SmsTemplateVariableDto { Key = "PhoneNumber", Description = "شماره تماس درخواست‌کننده", SampleValue = "09121234567" },
                new SmsTemplateVariableDto { Key = "ServiceTitle", Description = "نوع خدمت درخواستی", SampleValue = "پرستاری در منزل" },
                new SmsTemplateVariableDto { Key = "City", Description = "شهر", SampleValue = "تهران" },
                new SmsTemplateVariableDto { Key = "Address", Description = "آدرس یا محدوده (در صورت ثبت)", SampleValue = "تهران، سعادت‌آباد" },
                new SmsTemplateVariableDto { Key = "RequestDate", Description = "تاریخ و ساعت ثبت درخواست", SampleValue = "1405/01/15 14:30" },
                new SmsTemplateVariableDto { Key = "RequestId", Description = "شناسه پیگیری درخواست", SampleValue = "GR-14050115-1234" }
            }),

        new SmsNotificationEventDefinition(
            NotificationEventKeys.AdContactRequestAdminAlert,
            "اعلان درخواست ارتباط آگهی",
            "ارسال پیامک به مدیران هنگام ثبت درخواست ارتباط جدید روی آگهی‌های نیازمندی‌ها.",
            "درخواست ارتباط جدید در نیازمندی‌های سالمندیار\nآگهی: {AdTitle}\nکد آگهی: {AdCode}\nنام: {FullName}\nشماره تماس: {PhoneNumber}\nپیام: {Message}\nزمان: {RequestDate}\nشناسه: {RequestId}",
            SupportsTriggerRoles: false,
            new[]
            {
                new SmsTemplateVariableDto { Key = "FullName", Description = "نام متقاضی", SampleValue = "مریم احمدی" },
                new SmsTemplateVariableDto { Key = "PhoneNumber", Description = "شماره تماس متقاضی", SampleValue = "09121234567" },
                new SmsTemplateVariableDto { Key = "AdTitle", Description = "عنوان آگهی", SampleValue = "پرستار خانم برای مراقبت از سالمند" },
                new SmsTemplateVariableDto { Key = "AdCode", Description = "کد آگهی", SampleValue = "AD-1024" },
                new SmsTemplateVariableDto { Key = "Message", Description = "پیام متقاضی (در صورت ثبت)", SampleValue = "سلام، برای مراقبت روزانه نیاز دارم." },
                new SmsTemplateVariableDto { Key = "RequestDate", Description = "تاریخ و ساعت ثبت درخواست", SampleValue = "1405/01/15 14:30" },
                new SmsTemplateVariableDto { Key = "RequestId", Description = "کد پیگیری درخواست ارتباط", SampleValue = "AR-1A2B3C4D5E" }
            }),

        new SmsNotificationEventDefinition(
            NotificationEventKeys.UserRegistered,
            "اعلان ثبت‌نام کاربر جدید",
            "ارسال پیامک به مدیران هنگام ثبت‌نام کاربر جدید در سیستم (بر اساس نقش‌های انتخابی).",
            "ثبت‌نام کاربر جدید در سالمندیار\nنام: {FullName}\nشماره: {PhoneNumber}\nنقش: {Role}\nزمان: {RegisterDate}",
            SupportsTriggerRoles: true,
            new[]
            {
                new SmsTemplateVariableDto { Key = "FullName", Description = "نام و نام خانوادگی کاربر", SampleValue = "علی رضایی" },
                new SmsTemplateVariableDto { Key = "PhoneNumber", Description = "شماره موبایل کاربر", SampleValue = "09351112233" },
                new SmsTemplateVariableDto { Key = "Role", Description = "نقش کاربر", SampleValue = "پرستار" },
                new SmsTemplateVariableDto { Key = "RegisterDate", Description = "تاریخ و ساعت ثبت‌نام", SampleValue = "1405/01/15 09:12" }
            }),

        new SmsNotificationEventDefinition(
            NotificationEventKeys.CarePlanTaskReminder,
            "یادآور وظیفه برنامه مراقبتی",
            "ارسال یادآور پیش از زمان اجرای وظیفه مراقبتی به مسئول اجرا.",
            "یادآور وظیفه مراقبتی\nبیمار: {PatientName}\nوظیفه: {TaskTitle}\nزمان: {Time}",
            SupportsTriggerRoles: true,
            new[]
            {
                new SmsTemplateVariableDto { Key = "PatientName", Description = "نام بیمار/سالمند", SampleValue = "زهرا محمدی" },
                new SmsTemplateVariableDto { Key = "TaskTitle", Description = "عنوان وظیفه", SampleValue = "کنترل فشار خون" },
                new SmsTemplateVariableDto { Key = "Time", Description = "زمان برنامه‌ریزی‌شده", SampleValue = "1405/01/15 08:00" }
            }),

        new SmsNotificationEventDefinition(
            NotificationEventKeys.CarePlanTaskOverdue,
            "وظیفه عقب‌افتاده برنامه مراقبتی",
            "اطلاع‌رسانی عبور از پنجره اجرای وظیفه به مسئول اجرا و سوپروایزر.",
            "وظیفه عقب‌افتاده\nبیمار: {PatientName}\nوظیفه: {TaskTitle}\nزمان برنامه‌ریزی: {Time}",
            SupportsTriggerRoles: true,
            new[]
            {
                new SmsTemplateVariableDto { Key = "PatientName", Description = "نام بیمار/سالمند", SampleValue = "زهرا محمدی" },
                new SmsTemplateVariableDto { Key = "TaskTitle", Description = "عنوان وظیفه", SampleValue = "کنترل قند خون" },
                new SmsTemplateVariableDto { Key = "Time", Description = "زمان برنامه‌ریزی‌شده", SampleValue = "1405/01/15 08:00" }
            }),

        new SmsNotificationEventDefinition(
            NotificationEventKeys.CarePlanApprovalRequired,
            "نیاز به تأیید وظیفه برنامه مراقبتی",
            "اطلاع‌رسانی به سوپروایزر برای تأیید اجرای وظیفه نیازمند تأیید.",
            "نیاز به تأیید اجرای وظیفه\nبیمار: {PatientName}\nوظیفه: {TaskTitle}\nاجراکننده: {CaregiverName}",
            SupportsTriggerRoles: true,
            new[]
            {
                new SmsTemplateVariableDto { Key = "PatientName", Description = "نام بیمار/سالمند", SampleValue = "زهرا محمدی" },
                new SmsTemplateVariableDto { Key = "TaskTitle", Description = "عنوان وظیفه", SampleValue = "تزریق انسولین" },
                new SmsTemplateVariableDto { Key = "CaregiverName", Description = "نام اجراکننده", SampleValue = "مریم احمدی" }
            }),

        new SmsNotificationEventDefinition(
            NotificationEventKeys.CarePlanChanged,
            "تغییر برنامه مراقبتی",
            "اطلاع‌رسانی انتشار/ویرایش/توقف برنامه مراقبتی به پرستار و خانواده.",
            "برنامه مراقبتی به‌روزرسانی شد.\nبیمار: {PatientName}\nبرنامه: {PlanTitle}\nوضعیت: {Status}",
            SupportsTriggerRoles: true,
            new[]
            {
                new SmsTemplateVariableDto { Key = "PatientName", Description = "نام بیمار/سالمند", SampleValue = "زهرا محمدی" },
                new SmsTemplateVariableDto { Key = "PlanTitle", Description = "عنوان برنامه", SampleValue = "برنامه مراقبت از زخم بستر" },
                new SmsTemplateVariableDto { Key = "Status", Description = "وضعیت جدید برنامه", SampleValue = "فعال" }
            }),

        new SmsNotificationEventDefinition(
            NotificationEventKeys.CarePlanDailyReport,
            "گزارش روزانه برنامه مراقبتی",
            "ارسال خلاصه پایان‌روز اجرای وظایف به سوپروایزر و خانواده.",
            "گزارش روزانه برنامه مراقبتی\nبیمار: {PatientName}\nانجام‌شده: {CompletedCount}\nباقی‌مانده: {RemainingCount}\nتاریخ: {ReportDate}",
            SupportsTriggerRoles: true,
            new[]
            {
                new SmsTemplateVariableDto { Key = "PatientName", Description = "نام بیمار/سالمند", SampleValue = "زهرا محمدی" },
                new SmsTemplateVariableDto { Key = "CompletedCount", Description = "تعداد وظایف انجام‌شده", SampleValue = "8" },
                new SmsTemplateVariableDto { Key = "RemainingCount", Description = "تعداد وظایف باقی‌مانده", SampleValue = "2" },
                new SmsTemplateVariableDto { Key = "ReportDate", Description = "تاریخ گزارش", SampleValue = "1405/01/15" }
            })
    };

    public static SmsNotificationEventDefinition? Find(string? eventKey)
    {
        if (string.IsNullOrWhiteSpace(eventKey)) return null;
        return Definitions.FirstOrDefault(d => d.EventKey.Equals(eventKey, StringComparison.OrdinalIgnoreCase));
    }

    public static List<SmsRoleOptionDto> BuildRecipientRoleOptions() =>
        RecipientRoleKeys.Select(ToRoleOption).ToList();

    public static List<SmsRoleOptionDto> BuildRegistrationRoleOptions() =>
        RegistrationRoleKeys.Select(ToRoleOption).ToList();

    private static SmsRoleOptionDto ToRoleOption(string key) => new()
    {
        Key = key,
        Label = ServiceNotificationFormatting.GetRoleLabel(key)
    };
}
