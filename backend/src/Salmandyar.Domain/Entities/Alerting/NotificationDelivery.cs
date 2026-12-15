using Salmandyar.Domain.Enums;

namespace Salmandyar.Domain.Entities.Alerting;

/// <summary>
/// یک تحویل اعلان در صف Outbox (الگوی Outbox نازک روی سرویس مرکزی اعلان).
/// هر ردیف یک کانال برای یک گیرنده است و به‌صورت idempotent ارسال می‌شود.
/// </summary>
public class NotificationDelivery
{
    public long Id { get; set; }

    /// <summary>رویداد هشدار مبدأ (در صورت وجود).</summary>
    public long? AlertEventId { get; set; }
    public virtual AlertEvent? AlertEvent { get; set; }

    public int? CareRecipientId { get; set; }

    /// <summary>سازمان مرتبط برای ایزوله‌سازی پردازش پس‌زمینه.</summary>
    public int? OrganizationId { get; set; }

    public string EventKey { get; set; } = string.Empty;

    public NotificationDeliveryChannel Channel { get; set; }

    public AlertDeliveryStatus Status { get; set; } = AlertDeliveryStatus.Pending;

    public string Recipient { get; set; } = string.Empty;
    public string? RecipientName { get; set; }
    public string? RecipientUserId { get; set; }
    public string? Subject { get; set; }
    public string Message { get; set; } = string.Empty;
    public string? Severity { get; set; }
    public string? Link { get; set; }
    public string? ReferenceId { get; set; }

    public int AttemptCount { get; set; }
    public int MaxAttempts { get; set; } = 3;

    public DateTime? ScheduledAtUtc { get; set; }
    public DateTime? NextAttemptAtUtc { get; set; }
    public DateTime? SentAtUtc { get; set; }
    public DateTime? DeliveredAtUtc { get; set; }
    public DateTime? FailedAtUtc { get; set; }

    public string? Provider { get; set; }
    public string? ProviderMessageId { get; set; }
    public string? ErrorMessage { get; set; }

    /// <summary>کلید یکتا برای جلوگیری از ارسال تکراری.</summary>
    public string IdempotencyKey { get; set; } = string.Empty;

    public DateTime CreatedAtUtc { get; set; } = DateTime.UtcNow;

    public virtual ICollection<NotificationDeliveryAttempt> Attempts { get; set; } =
        new List<NotificationDeliveryAttempt>();
}

/// <summary>سابقهٔ تلاش‌های ارسال یک تحویل اعلان.</summary>
public class NotificationDeliveryAttempt
{
    public long Id { get; set; }

    public long DeliveryId { get; set; }
    public virtual NotificationDelivery Delivery { get; set; } = null!;

    public int AttemptNumber { get; set; }
    public AlertDeliveryStatus Status { get; set; }
    public string? Provider { get; set; }
    public string? ProviderMessageId { get; set; }
    public string? ErrorMessage { get; set; }

    public DateTime AttemptedAtUtc { get; set; } = DateTime.UtcNow;
}
