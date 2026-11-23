using Salmandyar.Domain.Enums;

namespace Salmandyar.Domain.Entities.CarePlan;

/// <summary>ثبت ارسال اعلان برای جلوگیری از ارسال تکراری (idempotency)</summary>
public class CareTaskNotificationRecord
{
    public int Id { get; set; }

    public long OccurrenceId { get; set; }
    public int CarePlanId { get; set; }

    public string EventKey { get; set; } = string.Empty;
    public CareNotificationChannel Channel { get; set; } = CareNotificationChannel.InApp;

    public string? RecipientUserId { get; set; }

    /// <summary>کلید یکتا: (OccurrenceId + EventKey + Recipient + Channel)</summary>
    public string IdempotencyKey { get; set; } = string.Empty;

    public CareNotificationStatus Status { get; set; } = CareNotificationStatus.Pending;
    public int AttemptCount { get; set; }
    public DateTime? SentAtUtc { get; set; }
    public string? ErrorMessage { get; set; }

    public DateTime CreatedAtUtc { get; set; } = DateTime.UtcNow;
}
