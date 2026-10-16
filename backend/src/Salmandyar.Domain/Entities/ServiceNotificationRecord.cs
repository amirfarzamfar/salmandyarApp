namespace Salmandyar.Domain.Entities;

public class ServiceNotificationRecord
{
    public int Id { get; set; }

    public int CareServiceId { get; set; }
    public virtual CareService CareService { get; set; } = null!;

    public string Title { get; set; } = string.Empty;
    public string Message { get; set; } = string.Empty;

    public ServiceNotificationRecipientType RecipientType { get; set; }
    public string? RecipientUserId { get; set; }
    public virtual User? RecipientUser { get; set; }
    public string RecipientDisplayName { get; set; } = string.Empty;
    public string? RecipientPhoneNumber { get; set; }
    public string? RecipientEmail { get; set; }
    public string? RecipientRole { get; set; }

    public ServiceNotificationChannel Channel { get; set; }
    public string? EmailSubject { get; set; }
    public ServiceNotificationStatus Status { get; set; } = ServiceNotificationStatus.Draft;

    /// <summary>Notification event (rules) key used for template fallback.</summary>
    public string? EventKey { get; set; }

    /// <summary>Optional reference to the reusable notification template used.</summary>
    public int? TemplateId { get; set; }

    /// <summary>
    /// Reminder offset in minutes before the service start time. When set, the
    /// scheduled send time is automatically recomputed if the service is rescheduled.
    /// </summary>
    public int? ReminderOffsetMinutes { get; set; }

    /// <summary>
    /// Client/derived key that guarantees the same notification is never delivered twice.
    /// </summary>
    public string? IdempotencyKey { get; set; }

    /// <summary>Number of delivery attempts already performed.</summary>
    public int AttemptCount { get; set; }

    /// <summary>Timestamp of the most recent delivery attempt.</summary>
    public DateTime? LastAttemptAtUtc { get; set; }

    public DateTime? ScheduledSendAt { get; set; }
    public DateTime? SentAt { get; set; }
    public DateTime? DeliveredAt { get; set; }
    public DateTime? ReadAt { get; set; }
    public DateTime? FailedAt { get; set; }

    public string? ErrorMessage { get; set; }

    public string? CreatedById { get; set; }
    public virtual User? CreatedBy { get; set; }

    public DateTime CreatedAtUtc { get; set; } = DateTime.UtcNow;
}
