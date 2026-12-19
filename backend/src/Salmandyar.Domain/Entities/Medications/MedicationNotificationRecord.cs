using Salmandyar.Domain.Entities;

namespace Salmandyar.Domain.Entities.Medications;

/// <summary>
/// A single deliverable medication notification (one channel for one recipient),
/// derived from the advanced notification definitions stored on the medication.
/// Used for both immediate delivery and advanced (scheduled) delivery, and kept
/// as an auditable delivery history.
/// </summary>
public class MedicationNotificationRecord
{
    public int Id { get; set; }

    public int PatientMedicationId { get; set; }
    public virtual PatientMedication PatientMedication { get; set; } = null!;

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
    /// Reminder offset in minutes before the medication start time. When set, the
    /// scheduled send time is recomputed automatically if the medication is rescheduled.
    /// </summary>
    public int? ReminderOffsetMinutes { get; set; }

    /// <summary>Client/derived key that guarantees the same notification is never delivered twice.</summary>
    public string? IdempotencyKey { get; set; }

    /// <summary>Number of delivery attempts already performed.</summary>
    public int AttemptCount { get; set; }

    /// <summary>Timestamp of the most recent delivery attempt.</summary>
    public DateTime? LastAttemptAtUtc { get; set; }

    public DateTime? ScheduledSendAt { get; set; }
    public DateTime? SentAt { get; set; }
    public DateTime? DeliveredAt { get; set; }
    public DateTime? FailedAt { get; set; }

    public string? ErrorMessage { get; set; }

    public string? CreatedById { get; set; }
    public virtual User? CreatedBy { get; set; }

    /// <summary>
    /// در صورت ارسال در قالب یک پیامک تجمیعی، شناسهٔ تجمیع مرتبط. تاریخچهٔ اختصاصی هر
    /// دارو مستقل باقی می‌ماند و از طریق این کلید به پیامک تجمیعی متصل می‌شود.
    /// </summary>
    public int? BatchId { get; set; }
    public virtual MedicationNotificationBatch? Batch { get; set; }

    /// <summary>
    /// آیا این اعلان از «قاعدهٔ عمومی اعلان دارو» (بدون قاعدهٔ اختصاصی دارو) سرچشمه گرفته است؟
    /// تنها همین اعلان‌ها واجد شرایط تجمیع هستند؛ اعلان‌های اختصاصی دارو مستقل ارسال می‌شوند.
    /// </summary>
    public bool IsGlobalRule { get; set; }

    public DateTime CreatedAtUtc { get; set; } = DateTime.UtcNow;
}
