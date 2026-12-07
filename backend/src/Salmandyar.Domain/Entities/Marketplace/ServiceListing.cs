using Salmandyar.Domain.Enums;

namespace Salmandyar.Domain.Entities.Marketplace;

/// <summary>
/// خدمت منتشرشده توسط یک ارائه‌دهنده در بازار، همراه با مدل قیمت‌گذاری.
/// نهاد مستقل از ServiceDefinition است (بدون قیمت‌گذاری در ServiceDefinition).
/// </summary>
public class ServiceListing
{
    public Guid Id { get; set; } = Guid.NewGuid();

    /// <summary>کد نمایشی خودکار و یکتا.</summary>
    public string Code { get; set; } = string.Empty;

    /// <summary>اسلاگ یکتا برای URL خدمت.</summary>
    public string Slug { get; set; } = string.Empty;

    public string Title { get; set; } = string.Empty;
    public string? Summary { get; set; }
    public string Description { get; set; } = string.Empty;

    public Guid ProviderProfileId { get; set; }
    public virtual MarketplaceProviderProfile ProviderProfile { get; set; } = null!;

    public int CategoryId { get; set; }
    public virtual MarketplaceCategory Category { get; set; } = null!;

    /// <summary>اتصال اختیاری به خدمت پایه سالمندیار.</summary>
    public int? ServiceDefinitionId { get; set; }
    public virtual ServiceDefinition? ServiceDefinition { get; set; }

    public ServiceListingStatus Status { get; set; } = ServiceListingStatus.Draft;

    // قیمت‌گذاری
    public MarketplacePricingModel PricingModel { get; set; } = MarketplacePricingModel.Negotiable;
    public decimal? BaseAmount { get; set; }
    public string? PriceUnit { get; set; }
    public int? StandardDurationMinutes { get; set; }
    public decimal? OvertimeRate { get; set; }
    public decimal? TravelFee { get; set; }
    public decimal? HolidayFee { get; set; }
    public int? MinBookingDurationMinutes { get; set; }
    public string? CancellationPolicy { get; set; }
    public DateTime? TariffValidUntil { get; set; }

    public string? CoverageAreasJson { get; set; }
    public string? RequiredQualificationsJson { get; set; }

    public bool IsFeatured { get; set; }
    public int ViewCount { get; set; }

    public string? RejectionReason { get; set; }
    public string? ReviewedByUserId { get; set; }
    public DateTime? ReviewedAt { get; set; }
    public DateTime? PublishedAt { get; set; }

    public bool IsDeleted { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;

    public virtual ICollection<ServiceListingDocument> Documents { get; set; } = new List<ServiceListingDocument>();
}
