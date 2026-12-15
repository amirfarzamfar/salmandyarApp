using Salmandyar.Domain.Enums;

namespace Salmandyar.Domain.Entities.Alerting;

/// <summary>
/// پیام اختصاصی تیم درمان به خانوادهٔ بیمار. جدا از هشدارهای خودکار مدیریت می‌شود
/// اما از همان سرویس مرکزی اعلان عبور می‌کند.
/// </summary>
public class PatientFamilyMessage
{
    public long Id { get; set; }

    public int CareRecipientId { get; set; }
    public virtual CareRecipient CareRecipient { get; set; } = null!;

    /// <summary>سازمان مرتبط برای ایزوله‌سازی پردازش پس‌زمینه.</summary>
    public int? OrganizationId { get; set; }

    public string SenderUserId { get; set; } = string.Empty;
    public string SenderName { get; set; } = string.Empty;

    public NotificationDeliveryChannel Channel { get; set; }

    public string? Subject { get; set; }
    public string Body { get; set; } = string.Empty;

    /// <summary>الگوی پیام استفاده‌شده (در صورت استفاده از متن آماده).</summary>
    public int? MessageTemplateId { get; set; }

    public AlertDeliveryStatus Status { get; set; } = AlertDeliveryStatus.Pending;

    public DateTime? ScheduledAtUtc { get; set; }
    public DateTime? SentAtUtc { get; set; }
    public string? ErrorMessage { get; set; }

    public DateTime CreatedAtUtc { get; set; } = DateTime.UtcNow;

    public virtual ICollection<PatientFamilyMessageRecipient> Recipients { get; set; } =
        new List<PatientFamilyMessageRecipient>();
}

/// <summary>گیرندهٔ یک پیام خانواده؛ نتیجهٔ ارسال per-recipient.</summary>
public class PatientFamilyMessageRecipient
{
    public long Id { get; set; }

    public long FamilyMessageId { get; set; }
    public virtual PatientFamilyMessage FamilyMessage { get; set; } = null!;

    public string? UserId { get; set; }
    public string DisplayName { get; set; } = string.Empty;
    public string? PhoneNumber { get; set; }
    public string? Email { get; set; }

    public AlertDeliveryStatus Status { get; set; } = AlertDeliveryStatus.Pending;
    public DateTime? SentAtUtc { get; set; }
    public string? ProviderMessageId { get; set; }
    public string? ErrorMessage { get; set; }
    public string? IdempotencyKey { get; set; }
}
