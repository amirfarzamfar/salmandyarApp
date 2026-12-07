using Salmandyar.Domain.Enums;

namespace Salmandyar.Application.DTOs.Marketplace;

/// <summary>دادهٔ صفحهٔ اصلی عمومی بازار.</summary>
public class MarketplaceHomeDto
{
    public List<MarketplaceCategoryDto> Categories { get; set; } = new();
    public List<ServiceListingPublicDto> FeaturedListings { get; set; } = new();
    public List<ServiceListingPublicDto> LatestListings { get; set; } = new();
    public MarketplaceStatsDto Stats { get; set; } = new();
}

/// <summary>آمار خلاصهٔ بازار برای نمایش عمومی.</summary>
public class MarketplaceStatsDto
{
    public int PublishedListingsCount { get; set; }
    public int VerifiedProvidersCount { get; set; }
    public int CategoriesCount { get; set; }
    public int CitiesCount { get; set; }
}

/// <summary>جزئیات کامل یک خدمت عمومی برای صفحهٔ SEO.</summary>
public class ServiceListingPublicDetailDto : ServiceListingPublicDto
{
    public string? ProviderBio { get; set; }
    public bool ProviderIdentityVerified { get; set; }
    public bool ProviderProfessionalVerified { get; set; }
    public List<string> CoverageAreas { get; set; } = new();
    public List<string> RequiredQualifications { get; set; } = new();
    public int? StandardDurationMinutes { get; set; }
    public string? CancellationPolicy { get; set; }
    public List<ServiceListingPublicDto> RelatedListings { get; set; } = new();
}

/// <summary>آیتم Sitemap برای صفحات عمومی بازار.</summary>
public class MarketplaceSitemapItemDto
{
    public string Url { get; set; } = string.Empty;
    public DateTime? LastModified { get; set; }
}
