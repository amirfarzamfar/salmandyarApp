using Salmandyar.Domain.Enums;

namespace Salmandyar.Domain.Entities.Marketplace;

/// <summary>
/// پیشنهاد قیمت ارائه‌دهنده برای یک درخواست خدمت.
/// قیمت پیشنهادی از قیمت توافق‌شده (Booking) و مبلغ پرداخت‌شده (Phase 4) جدا است.
/// </summary>
public class ServiceProposal
{
    public Guid Id { get; set; } = Guid.NewGuid();

    /// <summary>کد نمایشی خودکار و یکتا.</summary>
    public string Code { get; set; } = string.Empty;

    public Guid ServiceRequestId { get; set; }
    public virtual MarketplaceServiceRequest ServiceRequest { get; set; } = null!;

    public Guid? ServiceListingId { get; set; }
    public virtual ServiceListing? ServiceListing { get; set; }

    public Guid ProviderProfileId { get; set; }
    public virtual MarketplaceProviderProfile ProviderProfile { get; set; } = null!;

    /// <summary>کاربر ارائه‌دهنده (برای کنترل دسترسی سریع).</summary>
    public string? ProviderUserId { get; set; }

    public decimal Amount { get; set; }
    public string Currency { get; set; } = "IRT";
    public int? DurationMinutes { get; set; }
    public DateTime? ProposedStartAt { get; set; }
    public string? Terms { get; set; }
    public string? Description { get; set; }

    /// <summary>لیست خدمات/هزینه‌های شامل‌شده به‌صورت JSON.</summary>
    public string? IncludedServicesJson { get; set; }

    public decimal? AdditionalFees { get; set; }
    public DateTime? ExpiresAt { get; set; }

    public MarketplaceProposalStatus Status { get; set; } = MarketplaceProposalStatus.Submitted;
    public string? RejectionReason { get; set; }
    public DateTime? DecidedAt { get; set; }

    public bool IsDeleted { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
}
