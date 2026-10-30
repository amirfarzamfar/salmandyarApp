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
