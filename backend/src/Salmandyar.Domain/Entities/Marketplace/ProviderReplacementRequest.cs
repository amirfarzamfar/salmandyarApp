using Salmandyar.Domain.Enums;

namespace Salmandyar.Domain.Entities.Marketplace;

/// <summary>درخواست جایگزینی نیرو یا ارائه‌دهنده برای یک رزرو.</summary>
public class ProviderReplacementRequest
{
    public Guid Id { get; set; } = Guid.NewGuid();

    public Guid BookingId { get; set; }
    public virtual ServiceBooking Booking { get; set; } = null!;

    public string RequestedByUserId { get; set; } = string.Empty;
    public string? Reason { get; set; }

    public MarketplaceReplacementStatus Status { get; set; } = MarketplaceReplacementStatus.Requested;

    public Guid? ProposedProviderProfileId { get; set; }
    public virtual MarketplaceProviderProfile? ProposedProviderProfile { get; set; }

    public string? DecisionNote { get; set; }
    public string? DecidedByUserId { get; set; }
    public DateTime? DecidedAt { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
}
