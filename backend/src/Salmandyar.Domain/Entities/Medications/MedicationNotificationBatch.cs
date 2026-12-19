using Salmandyar.Domain.Enums;

namespace Salmandyar.Domain.Entities.Medications;

/// <summary>
/// یک «پیامک تجمیعی هشدار دارو» که چند داروی بدون قاعدهٔ اختصاصی را که زمان‌بندی
/// پیامک آن‌ها در یک بازهٔ زمانی مشترک قرار می‌گیرد، در یک پیامک واحد جمع می‌کند.
/// هر دارو تاریخچهٔ مستقل خود را در <see cref="MedicationNotificationRecord"/> نگه
/// می‌دارد و از طریق <see cref="MedicationNotificationRecord.BatchId"/> به این تجمیع متصل می‌شود.
/// </summary>
public class MedicationNotificationBatch
{
    public int Id { get; set; }

    public int CareRecipientId { get; set; }
    public virtual CareRecipient CareRecipient { get; set; } = null!;

    /// <summary>نوع هشدار (کلید رویداد) — برای تفکیک انواع هشدار در تجمیع.</summary>
    public string EventKey { get; set; } = string.Empty;

    public ServiceNotificationChannel Channel { get; set; } = ServiceNotificationChannel.Sms;

    public ServiceNotificationRecipientType RecipientType { get; set; }
    public string? RecipientUserId { get; set; }
    public virtual User? RecipientUser { get; set; }
    public string RecipientDisplayName { get; set; } = string.Empty;
    public string? RecipientPhoneNumber { get; set; }
    public string? RecipientEmail { get; set; }

    /// <summary>متن نهایی پیامک تجمیعی.</summary>
    public string Message { get; set; } = string.Empty;

    /// <summary>شروع بازهٔ تجمیع (UTC) — همان «نوبت مصرف» مشترک.</summary>
    public DateTime SlotStartUtc { get; set; }

    /// <summary>زمان پایان بازه + تأخیر؛ پیش از آن پیامک ارسال نمی‌شود.</summary>
    public DateTime ScheduledSendAt { get; set; }

    /// <summary>تعداد داروهای تجمیع‌شده در این پیامک.</summary>
    public int MedicationCount { get; set; }

    public ServiceNotificationStatus Status { get; set; } = ServiceNotificationStatus.Scheduled;

    /// <summary>کلید یکتای ضدتکرار؛ تضمین می‌کند اجرای مجدد Job یا چند Worker پیامک تکراری نسازد.</summary>
    public string BatchKey { get; set; } = string.Empty;

    public int AttemptCount { get; set; }
    public DateTime? SentAt { get; set; }
    public DateTime? FailedAt { get; set; }
    public string? ErrorMessage { get; set; }

    public DateTime CreatedAtUtc { get; set; } = DateTime.UtcNow;

    public virtual ICollection<MedicationNotificationRecord> Records { get; set; } =
        new List<MedicationNotificationRecord>();
}
