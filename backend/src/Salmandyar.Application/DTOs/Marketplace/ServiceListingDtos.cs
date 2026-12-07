using System.ComponentModel.DataAnnotations;
using Salmandyar.Domain.Enums;

namespace Salmandyar.Application.DTOs.Marketplace;

/// <summary>نمایش خدمت بازار برای پنل‌ها.</summary>
public class ServiceListingDto
{
    public Guid Id { get; set; }
    public string Code { get; set; } = string.Empty;
    public string Slug { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public string? Summary { get; set; }
    public string Description { get; set; } = string.Empty;

    public Guid ProviderProfileId { get; set; }
    public string ProviderDisplayName { get; set; } = string.Empty;
    public MarketplaceProviderKind ProviderKind { get; set; }
    public bool ProviderVerified { get; set; }

    public int CategoryId { get; set; }
    public string CategoryTitle { get; set; } = string.Empty;

    public int? ServiceDefinitionId { get; set; }
    public ServiceListingStatus Status { get; set; }

    public MarketplacePricingModel PricingModel { get; set; }
    public decimal? BaseAmount { get; set; }
    public string? PriceUnit { get; set; }
    public int? StandardDurationMinutes { get; set; }
    public decimal? OvertimeRate { get; set; }
    public decimal? TravelFee { get; set; }
    public decimal? HolidayFee { get; set; }
    public int? MinBookingDurationMinutes { get; set; }
    public string? CancellationPolicy { get; set; }
    public DateTime? TariffValidUntil { get; set; }

    public List<string> CoverageAreas { get; set; } = new();
    public List<string> RequiredQualifications { get; set; } = new();

    public bool IsFeatured { get; set; }
    public int ViewCount { get; set; }
    public string? RejectionReason { get; set; }
    public DateTime? PublishedAt { get; set; }
    public DateTime CreatedAt { get; set; }
}

/// <summary>نمایش عمومی یک خدمت در سایت.</summary>
public class ServiceListingPublicDto
{
    public Guid Id { get; set; }
    public string Slug { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public string? Summary { get; set; }
    public string? Description { get; set; }
    public int CategoryId { get; set; }
    public string CategoryTitle { get; set; } = string.Empty;
    public Guid ProviderProfileId { get; set; }
    public string ProviderDisplayName { get; set; } = string.Empty;
    public string? ProviderSlug { get; set; }
    public MarketplaceProviderKind ProviderKind { get; set; }
    public bool ProviderVerified { get; set; }
    public int ProviderRatingAverage { get; set; }
    public int ProviderRatingCount { get; set; }
    public MarketplacePricingModel PricingModel { get; set; }
    public decimal? BaseAmount { get; set; }
    public string? PriceUnit { get; set; }
    public string? City { get; set; }
    public string? Province { get; set; }
    public bool IsFeatured { get; set; }
    public DateTime? PublishedAt { get; set; }
}

/// <summary>ثبت خدمت جدید در بازار توسط ارائه‌دهنده.</summary>
public class CreateServiceListingDto
{
    [Required]
    [MaxLength(256)]
    public string Title { get; set; } = string.Empty;

    [MaxLength(512)]
    public string? Summary { get; set; }

    [Required]
    public string Description { get; set; } = string.Empty;

    [Required]
    public int CategoryId { get; set; }

    public int? ServiceDefinitionId { get; set; }

    [Required]
    public MarketplacePricingModel PricingModel { get; set; }

    public decimal? BaseAmount { get; set; }

    [MaxLength(64)]
    public string? PriceUnit { get; set; }

    public int? StandardDurationMinutes { get; set; }
    public decimal? OvertimeRate { get; set; }
    public decimal? TravelFee { get; set; }
    public decimal? HolidayFee { get; set; }
    public int? MinBookingDurationMinutes { get; set; }

    [MaxLength(1024)]
    public string? CancellationPolicy { get; set; }

    public DateTime? TariffValidUntil { get; set; }

    public List<string> CoverageAreas { get; set; } = new();
    public List<string> RequiredQualifications { get; set; } = new();
}

public class UpdateServiceListingDto : CreateServiceListingDto
{
}

public class ServiceListingQueryDto
{
    public string? Search { get; set; }
    public int? CategoryId { get; set; }
    public string? City { get; set; }
    public Guid? ProviderProfileId { get; set; }
    public ServiceListingStatus? Status { get; set; }
    public MarketplacePricingModel? PricingModel { get; set; }
    public decimal? MinAmount { get; set; }
    public decimal? MaxAmount { get; set; }
    public int PageNumber { get; set; } = 1;
    public int PageSize { get; set; } = 20;
}

/// <summary>پرس‌وجوی عمومی بازار (جست‌وجو و فیلتر روی خدمات منتشرشده).</summary>
public class MarketplacePublicQueryDto
{
    public string? Search { get; set; }
    public string? CategorySlug { get; set; }
    public int? CategoryId { get; set; }
    public string? City { get; set; }
    public string? Province { get; set; }
    public MarketplaceProviderKind? ProviderKind { get; set; }
    public MarketplacePricingModel? PricingModel { get; set; }
    public decimal? MinAmount { get; set; }
    public decimal? MaxAmount { get; set; }
    public string? Sort { get; set; }
    public int PageNumber { get; set; } = 1;
    public int PageSize { get; set; } = 20;
}
