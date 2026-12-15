using Salmandyar.Domain.Enums;

namespace Salmandyar.Domain.Entities.Alerting;

/// <summary>
/// گیرندهٔ هشدار برای یک بیمار، همراه با رابطه، کانال مجاز، رضایت و سیاست تشدید.
/// </summary>
public class PatientAlertRecipient
{
    public int Id { get; set; }

    public int ProfileId { get; set; }
    public virtual PatientNotificationProfile Profile { get; set; } = null!;

    public int CareRecipientId { get; set; }

    public AlertRecipientRelationship Relationship { get; set; } = AlertRecipientRelationship.FamilyMember;

    /// <summary>شناسهٔ کاربر معتبر سیستم (در صورت وجود).</summary>
    public string? UserId { get; set; }
    public virtual User? User { get; set; }

    public string DisplayName { get; set; } = string.Empty;
    public string? PhoneNumber { get; set; }
    public string? Email { get; set; }

    /// <summary>اولویت نمایشی (کمتر = بالاتر).</summary>
    public int Priority { get; set; }

    /// <summary>ترتیب در مسیر تشدید (Escalation)؛ صفر یعنی خارج از مسیر تشدید.</summary>
    public int EscalationOrder { get; set; }

    /// <summary>مهلت تأیید پیش از تشدید (دقیقه).</summary>
    public int? EscalationTimeoutMinutes { get; set; }

    /// <summary>کانال‌های مجاز این گیرنده (مقادیر <see cref="NotificationDeliveryChannel"/>) با کاما.</summary>
    public string? AllowedChannelsCsv { get; set; }

    /// <summary>شدت‌های مجاز این گیرنده (مقادیر <see cref="AlertSeverity"/>) با کاما.</summary>
    public string? AllowedSeveritiesCsv { get; set; }

    public AlertConsentStatus ConsentStatus { get; set; } = AlertConsentStatus.Unknown;

    public bool IsActive { get; set; } = true;

    public string? Notes { get; set; }

    public DateTime CreatedAtUtc { get; set; } = DateTime.UtcNow;
    public DateTime? UpdatedAtUtc { get; set; }
}
