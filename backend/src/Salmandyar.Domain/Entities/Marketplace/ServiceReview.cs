using Salmandyar.Domain.Enums;

namespace Salmandyar.Domain.Entities.Marketplace;

/// <summary>
/// نظر و امتیاز متقاضی برای یک رزرو تکمیل‌شده.
/// ثبت نظر فقط پس از رزرو معتبر و خدمت انجام‌شده مجاز است.
/// </summary>
public class ServiceReview
{
    public Guid Id { get; set; } = Guid.NewGuid();

    public Guid BookingId { get; set; }
    public virtual ServiceBooking Booking { get; set; } = null!;

    public Guid ProviderProfileId { get; set; }
    public virtual MarketplaceProviderProfile ProviderProfile { get; set; } = null!;

    public string ReviewerUserId { get; set; } = string.Empty;
    public string? ReviewerName { get; set; }

    public int PunctualityRating { get; set; }
    public int ProfessionalismRating { get; set; }
    public int QualityRating { get; set; }
    public int CommitmentRating { get; set; }
    public int CommunicationRating { get; set; }

    /// <summary>امتیاز کلی (۱ تا ۵).</summary>
    public int OverallRating { get; set; }

    public string? Comment { get; set; }
    public string? ProviderReply { get; set; }
    public DateTime? ProviderRepliedAt { get; set; }

    public MarketplaceReviewStatus Status { get; set; } = MarketplaceReviewStatus.Published;
    public bool IsReported { get; set; }
    public string? ModerationNote { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
}
