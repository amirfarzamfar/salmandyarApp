using Salmandyar.Domain.Enums;

namespace Salmandyar.Application.DTOs.Notifications;

/// <summary>مخاطب دستی خارج از سیستم.</summary>
public class ManualSmsRecipientDto
{
    public string FirstName { get; set; } = string.Empty;
    public string LastName { get; set; } = string.Empty;
    public string Mobile { get; set; } = string.Empty;

    public string FullName => $"{FirstName} {LastName}".Trim();
}

/// <summary>گزینه نقش برای انتخاب در رابط کاربری.</summary>
public class SmsRoleOptionDto
{
    public string Key { get; set; } = string.Empty;
    public string Label { get; set; } = string.Empty;
}

/// <summary>متغیر قابل استفاده در قالب پیامک.</summary>
public class SmsTemplateVariableDto
{
    public string Key { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public string SampleValue { get; set; } = string.Empty;
}

/// <summary>تنظیمات کامل یک رویداد اعلان پیامکی.</summary>
public class SmsNotificationRuleDto
{
    public string EventKey { get; set; } = string.Empty;
    public string DisplayName { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public bool IsEnabled { get; set; }
    public string SmsTemplate { get; set; } = string.Empty;
    public List<string> RecipientRoles { get; set; } = new();
    public List<string> RecipientUserIds { get; set; } = new();
    public List<ManualSmsRecipientDto> ManualRecipients { get; set; } = new();
    public List<string> TriggerRoles { get; set; } = new();
    public int MaxRecipients { get; set; } = 50;

    /// <summary>آیا این اعلان به گروه‌ها و کانال‌های بله نیز ارسال شود.</summary>
    public bool SendToBale { get; set; }

    /// <summary>آیا این رویداد از انتخاب نقش‌های محرک ثبت‌نام پشتیبانی می‌کند.</summary>
    public bool SupportsTriggerRoles { get; set; }

    /// <summary>متغیرهای قابل استفاده در قالب پیامک برای این رویداد.</summary>
    public List<SmsTemplateVariableDto> Variables { get; set; } = new();

    public DateTime UpdatedAt { get; set; }
    public string? UpdatedByUserId { get; set; }
}

/// <summary>درخواست ذخیره تنظیمات یک رویداد.</summary>
public class UpdateSmsNotificationRuleDto
{
    public bool IsEnabled { get; set; }
    public string SmsTemplate { get; set; } = string.Empty;
    public List<string> RecipientRoles { get; set; } = new();
    public List<string> RecipientUserIds { get; set; } = new();
    public List<ManualSmsRecipientDto> ManualRecipients { get; set; } = new();
    public List<string> TriggerRoles { get; set; } = new();
    public int MaxRecipients { get; set; } = 50;
    public bool SendToBale { get; set; }
}

/// <summary>پاسخ فراداده‌های ماژول (گروه‌های نقش و رویدادها).</summary>
public class SmsNotificationMetadataDto
{
    public List<SmsRoleOptionDto> RecipientRoleOptions { get; set; } = new();
    public List<SmsRoleOptionDto> RegistrationRoleOptions { get; set; } = new();
    public bool SmsConfigured { get; set; }
    public string SmsProvider { get; set; } = string.Empty;
}

/// <summary>نامزد گیرنده برای انتخابگر کاربران.</summary>
public class SmsRecipientCandidateDto
{
    public string UserId { get; set; } = string.Empty;
    public string DisplayName { get; set; } = string.Empty;
    public string? Mobile { get; set; }
    public List<string> Roles { get; set; } = new();
}

/// <summary>گیرنده نهایی پس از تجمیع نقش‌ها، کاربران و مخاطبان دستی.</summary>
public class SmsResolvedRecipientDto
{
    public string Mobile { get; set; } = string.Empty;
    public string? DisplayName { get; set; }
    public string? UserId { get; set; }
    public string Source { get; set; } = string.Empty;
    public bool IsValid { get; set; }
}

/// <summary>فیلتر گزارش ارسال. به‌صورت پیش‌فرض کانال پیامک است و برای گزارش بله روی Bale تنظیم می‌شود.</summary>
public class SmsDeliveryLogFilterDto
{
    public NotificationDeliveryChannel Channel { get; set; } = NotificationDeliveryChannel.Sms;
    public string? EventKey { get; set; }
    public string? Mobile { get; set; }
    public NotificationDeliveryStatus? Status { get; set; }
    public DateTime? From { get; set; }
    public DateTime? To { get; set; }
    public int PageNumber { get; set; } = 1;
    public int PageSize { get; set; } = 20;
}

/// <summary>یک رکورد گزارش ارسال پیامک.</summary>
public class SmsDeliveryLogDto
{
    public long Id { get; set; }
    public DateTime CreatedAtUtc { get; set; }
    public string EventKey { get; set; } = string.Empty;
    public string EventDisplayName { get; set; } = string.Empty;
    public NotificationDeliveryStatus Status { get; set; }
    public string Provider { get; set; } = string.Empty;
    public string Recipient { get; set; } = string.Empty;
    public string? RecipientName { get; set; }
    public string Message { get; set; } = string.Empty;
    public string? ErrorMessage { get; set; }
    public string? ReferenceId { get; set; }
    public string? RecipientUserId { get; set; }
}
