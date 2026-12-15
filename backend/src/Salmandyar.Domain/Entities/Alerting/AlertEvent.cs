using Salmandyar.Domain.Enums;

namespace Salmandyar.Domain.Entities.Alerting;

/// <summary>
/// رویداد هشدار ارزیابی‌شده. موتور قواعد آن را تولید می‌کند و سپس به گیرندگان
/// مجاز در صف Outbox تحویل داده می‌شود.
/// </summary>
public class AlertEvent
{
    public long Id { get; set; }

    public int CareRecipientId { get; set; }
    public virtual CareRecipient CareRecipient { get; set; } = null!;

    /// <summary>سازمان مرتبط برای ایزوله‌سازی پردازش پس‌زمینه.</summary>
    public int? OrganizationId { get; set; }

    /// <summary>قاعدهٔ فعال‌شده (در صورت وجود).</summary>
    public int? RuleId { get; set; }

    /// <summary>قاعدهٔ الگو که منشأ (fallback) بوده است.</summary>
    public int? TemplateItemId { get; set; }

    public AlertEventSourceType SourceType { get; set; }
    public string EventKey { get; set; } = string.Empty;

    public AlertMetric? Metric { get; set; }
    public double? MeasuredValue { get; set; }
    public string? Unit { get; set; }

    public AlertSeverity Severity { get; set; }

    public string Title { get; set; } = string.Empty;
    public string Message { get; set; } = string.Empty;

    public AlertEventStatus Status { get; set; } = AlertEventStatus.Open;

    /// <summary>سطح تشدید فعلی (۰ = بدون تشدید).</summary>
    public int EscalationLevel { get; set; }

    public DateTime TriggeredAtUtc { get; set; } = DateTime.UtcNow;
    public DateTime? AcknowledgedAtUtc { get; set; }
    public string? AcknowledgedByUserId { get; set; }
    public DateTime? EscalatedAtUtc { get; set; }
    public DateTime? ResolvedAtUtc { get; set; }

    public string? ReferenceId { get; set; }
    public string? Link { get; set; }

    /// <summary>کلید یکتا برای جلوگیری از تولید هشدار تکراری.</summary>
    public string? IdempotencyKey { get; set; }

    public DateTime CreatedAtUtc { get; set; } = DateTime.UtcNow;

    public virtual ICollection<NotificationDelivery> Deliveries { get; set; } =
        new List<NotificationDelivery>();

    public virtual ICollection<AlertAcknowledgement> Acknowledgements { get; set; } =
        new List<AlertAcknowledgement>();
}

/// <summary>ثبت تأیید مشاهدهٔ هشدار توسط یک کاربر.</summary>
public class AlertAcknowledgement
{
    public long Id { get; set; }

    public long AlertEventId { get; set; }
    public virtual AlertEvent AlertEvent { get; set; } = null!;

    public string UserId { get; set; } = string.Empty;
    public string? UserName { get; set; }

    /// <summary>سطح تشدید در زمان تأیید.</summary>
    public int Level { get; set; }

    public string? Note { get; set; }

    public DateTime AcknowledgedAtUtc { get; set; } = DateTime.UtcNow;
}
