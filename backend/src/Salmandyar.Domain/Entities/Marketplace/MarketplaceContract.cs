using Salmandyar.Domain.Enums;

namespace Salmandyar.Domain.Entities.Marketplace;

/// <summary>
/// قرارداد خدمت بازار بین متقاضی و ارائه‌دهنده برای یک رزرو.
/// با امضای هر دو طرف فعال می‌شود و مبنای تسویهٔ مالی قرار می‌گیرد.
/// </summary>
public class MarketplaceContract
{
    public Guid Id { get; set; } = Guid.NewGuid();

    public string Code { get; set; } = string.Empty;

    public Guid BookingId { get; set; }
    public virtual ServiceBooking Booking { get; set; } = null!;

    public Guid ProviderProfileId { get; set; }
    public virtual MarketplaceProviderProfile ProviderProfile { get; set; } = null!;

    public string SeekerUserId { get; set; } = string.Empty;

    public string Title { get; set; } = string.Empty;

    /// <summary>متن کامل شرایط قرارداد.</summary>
    public string Terms { get; set; } = string.Empty;

    public decimal Amount { get; set; }
    public string Currency { get; set; } = "IRT";

    public MarketplaceContractStatus Status { get; set; } = MarketplaceContractStatus.Draft;

    public DateTime? SeekerSignedAt { get; set; }
    public string? SeekerSignatureName { get; set; }

    public DateTime? ProviderSignedAt { get; set; }
    public string? ProviderSignatureName { get; set; }

    public DateTime? CancelledAt { get; set; }
    public string? CancelReason { get; set; }

    public string? CreatedByUserId { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
}
