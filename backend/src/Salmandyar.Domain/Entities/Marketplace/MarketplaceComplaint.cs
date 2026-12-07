using Salmandyar.Domain.Enums;

namespace Salmandyar.Domain.Entities.Marketplace;

/// <summary>شکایت یا اختلاف ثبت‌شده در یار بازار.</summary>
public class MarketplaceComplaint
{
    public Guid Id { get; set; } = Guid.NewGuid();

    /// <summary>کد نمایشی خودکار و یکتا.</summary>
    public string Code { get; set; } = string.Empty;

    public string ComplainantUserId { get; set; } = string.Empty;
    public string? ComplainantName { get; set; }

    public Guid? BookingId { get; set; }
    public virtual ServiceBooking? Booking { get; set; }

    public Guid? ServiceRequestId { get; set; }
    public Guid? AgainstProviderProfileId { get; set; }
    public virtual MarketplaceProviderProfile? AgainstProviderProfile { get; set; }

    public MarketplaceComplaintType Type { get; set; }
    public string Title { get; set; } = string.Empty;
    public string? Description { get; set; }

    /// <summary>مسیر فایل‌های پیوست به‌صورت JSON.</summary>
    public string? AttachmentPathsJson { get; set; }

    public MarketplaceComplaintStatus Status { get; set; } = MarketplaceComplaintStatus.Open;
    public string? ProviderResponse { get; set; }
    public DateTime? ProviderRespondedAt { get; set; }
    public string? ResolutionNote { get; set; }
    public string? ResolvedByUserId { get; set; }
    public DateTime? ResolvedAt { get; set; }

    public bool IsDeleted { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
}
