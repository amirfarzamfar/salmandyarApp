using Salmandyar.Domain.Enums;

namespace Salmandyar.Domain.Entities.Ads;

/// <summary>
/// رکورد انتشار آگهی در پیام‌رسان بله (Outbox Pattern).
/// برای هر مقصد (کانال یا گروه) یک رکورد مستقل ایجاد می‌شود تا شکست یکی، دیگری را متوقف نکند.
/// </summary>
public class AdPublication
{
    public Guid Id { get; set; } = Guid.NewGuid();

    public Guid AdListingId { get; set; }
    public virtual AdListing AdListing { get; set; } = null!;

    public AdPublicationDestination Destination { get; set; }

    public AdBaleDeliveryStatus Status { get; set; } = AdBaleDeliveryStatus.None;

    /// <summary>شناسه مقصد (ChannelId یا GroupId) در زمان ایجاد رکورد ثبت می‌شود.</summary>
    public string? TargetChatId { get; set; }

    /// <summary>متن نهایی پیام که در دیتابیس نگهداری می‌شود.</summary>
    public string? MessageText { get; set; }

    public DateTime? ScheduledAtUtc { get; set; }
    public DateTime? SentAtUtc { get; set; }
    public DateTime? NextAttemptAtUtc { get; set; }

    public int AttemptCount { get; set; }
    public int MaxAttempts { get; set; } = 3;

    public string? LastError { get; set; }

    public string? ExternalMessageId { get; set; }

    /// <summary>کلید یکتای عملیات برای جلوگیری از ارسال تکراری.</summary>
    public string IdempotencyKey { get; set; } = string.Empty;

    public string? CreatedByUserId { get; set; }
    public virtual User? CreatedByUser { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
}
