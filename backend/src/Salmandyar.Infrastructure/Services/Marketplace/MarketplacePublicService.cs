using System.Linq.Expressions;
using Microsoft.EntityFrameworkCore;
using Salmandyar.Application.DTOs.Common;
using Salmandyar.Application.DTOs.Marketplace;
using Salmandyar.Application.Services.Marketplace;
using Salmandyar.Domain.Entities.Marketplace;
using Salmandyar.Domain.Enums;
using Salmandyar.Infrastructure.Persistence;

namespace Salmandyar.Infrastructure.Services.Marketplace;

/// <summary>نمایش عمومی بازار (صفحهٔ اصلی، جست‌وجو، صفحات SEO و Sitemap).</summary>
public class MarketplacePublicService : IMarketplacePublicService
{
    private readonly ApplicationDbContext _context;
    private readonly IMarketplaceCategoryService _categoryService;

    public MarketplacePublicService(ApplicationDbContext context, IMarketplaceCategoryService categoryService)
    {
        _context = context;
        _categoryService = categoryService;
    }

    private static readonly Expression<Func<ServiceListing, ServiceListingPublicDto>> PublicProjection = l =>
        new ServiceListingPublicDto
        {
            Id = l.Id,
            Slug = l.Slug,
            Title = l.Title,
            Summary = l.Summary,
            Description = l.Description,
            CategoryId = l.CategoryId,
            CategoryTitle = l.Category.Title,
            ProviderProfileId = l.ProviderProfileId,
            ProviderDisplayName = l.ProviderProfile.DisplayName,
            ProviderSlug = l.ProviderProfile.Slug,
            ProviderKind = l.ProviderProfile.Kind,
            ProviderVerified = l.ProviderProfile.Status == MarketplaceProviderStatus.Verified,
            ProviderRatingAverage = l.ProviderProfile.RatingAverage,
            ProviderRatingCount = l.ProviderProfile.RatingCount,
            PricingModel = l.PricingModel,
            BaseAmount = l.BaseAmount,
            PriceUnit = l.PriceUnit,
            City = l.ProviderProfile.City,
            Province = l.ProviderProfile.Province,
            IsFeatured = l.IsFeatured,
            PublishedAt = l.PublishedAt
        };

    public async Task<MarketplaceHomeDto> GetHomeAsync()
    {
        var categories = await _categoryService.GetTreeAsync(false);

        var featured = await PublishedQuery()
            .Where(l => l.IsFeatured)
            .OrderByDescending(l => l.PublishedAt)
            .Take(8)
            .Select(PublicProjection)
            .ToListAsync();

        var latest = await PublishedQuery()
            .OrderByDescending(l => l.PublishedAt)
            .Take(8)
            .Select(PublicProjection)
            .ToListAsync();

        var verifiedProviders = await _context.MarketplaceProviderProfiles
            .AsNoTracking()
            .CountAsync(p => p.Status == MarketplaceProviderStatus.Verified);

        var citiesCount = await _context.MarketplaceProviderProfiles
            .AsNoTracking()
            .Where(p => p.Status == MarketplaceProviderStatus.Verified && p.City != null)
            .Select(p => p.City)
            .Distinct()
            .CountAsync();

        return new MarketplaceHomeDto
        {
            Categories = categories,
            FeaturedListings = featured.Count > 0 ? featured : latest,
            LatestListings = latest,
            Stats = new MarketplaceStatsDto
            {
                PublishedListingsCount = await PublishedQuery().CountAsync(),
                VerifiedProvidersCount = verifiedProviders,
                CategoriesCount = categories.Count,
                CitiesCount = citiesCount
            }
        };
    }

    public Task<List<MarketplaceCategoryDto>> GetPublicCategoriesAsync() =>
        _categoryService.GetTreeAsync(false);

    public Task<List<MarketplaceCategoryOptionDto>> GetPublicCategoryOptionsAsync() =>
        _categoryService.GetOptionsAsync();

    public async Task<PagedResponse<ServiceListingPublicDto>> SearchListingsAsync(MarketplacePublicQueryDto query)
    {
        var pageNumber = query.PageNumber < 1 ? 1 : query.PageNumber;
        var pageSize = query.PageSize is < 1 or > 100 ? 20 : query.PageSize;

        var q = PublishedQuery();

        if (!string.IsNullOrWhiteSpace(query.Search))
        {
            var term = query.Search.Trim();
            q = q.Where(l => l.Title.Contains(term) ||
                             (l.Summary != null && l.Summary.Contains(term)) ||
                             (l.Description != null && l.Description.Contains(term)));
        }

        if (query.CategoryId.HasValue)
        {
            q = q.Where(l => l.CategoryId == query.CategoryId.Value);
        }
        else if (!string.IsNullOrWhiteSpace(query.CategorySlug))
        {
            q = q.Where(l => l.Category.Slug == query.CategorySlug);
        }

        if (!string.IsNullOrWhiteSpace(query.City)) q = q.Where(l => l.ProviderProfile.City == query.City);
        if (!string.IsNullOrWhiteSpace(query.Province)) q = q.Where(l => l.ProviderProfile.Province == query.Province);
        if (query.ProviderKind.HasValue) q = q.Where(l => l.ProviderProfile.Kind == query.ProviderKind.Value);
        if (query.PricingModel.HasValue) q = q.Where(l => l.PricingModel == query.PricingModel.Value);
        if (query.MinAmount.HasValue) q = q.Where(l => l.BaseAmount != null && l.BaseAmount >= query.MinAmount.Value);
        if (query.MaxAmount.HasValue) q = q.Where(l => l.BaseAmount != null && l.BaseAmount <= query.MaxAmount.Value);

        q = ApplySorting(q, query.Sort);

        var totalCount = await q.CountAsync();

        var items = await q
            .Skip((pageNumber - 1) * pageSize)
            .Take(pageSize)
            .Select(PublicProjection)
            .ToListAsync();

        return new PagedResponse<ServiceListingPublicDto>
        {
            Items = items,
            TotalCount = totalCount,
            PageNumber = pageNumber,
            PageSize = pageSize
        };
    }

    public async Task<ServiceListingPublicDetailDto?> GetListingBySlugAsync(string slug)
    {
        if (string.IsNullOrWhiteSpace(slug))
        {
            return null;
        }

        var listing = await PublishedQuery()
            .Include(l => l.ProviderProfile)
            .Include(l => l.Category)
            .FirstOrDefaultAsync(l => l.Slug == slug);

        if (listing == null)
        {
            return null;
        }

        var detail = new ServiceListingPublicDetailDto
        {
            Id = listing.Id,
            Slug = listing.Slug,
            Title = listing.Title,
            Summary = listing.Summary,
            Description = listing.Description,
            CategoryId = listing.CategoryId,
            CategoryTitle = listing.Category?.Title ?? string.Empty,
            ProviderProfileId = listing.ProviderProfileId,
            ProviderDisplayName = listing.ProviderProfile?.DisplayName ?? string.Empty,
            ProviderSlug = listing.ProviderProfile?.Slug,
            ProviderKind = listing.ProviderProfile?.Kind ?? MarketplaceProviderKind.Individual,
            ProviderVerified = listing.ProviderProfile?.Status == MarketplaceProviderStatus.Verified,
            ProviderRatingAverage = listing.ProviderProfile?.RatingAverage ?? 0,
            ProviderRatingCount = listing.ProviderProfile?.RatingCount ?? 0,
            PricingModel = listing.PricingModel,
            BaseAmount = listing.BaseAmount,
            PriceUnit = listing.PriceUnit,
            City = listing.ProviderProfile?.City,
            Province = listing.ProviderProfile?.Province,
            IsFeatured = listing.IsFeatured,
            PublishedAt = listing.PublishedAt,
            ProviderBio = listing.ProviderProfile?.Bio,
            ProviderIdentityVerified = listing.ProviderProfile?.IdentityVerified ?? false,
            ProviderProfessionalVerified = listing.ProviderProfile?.ProfessionalVerified ?? false,
            CoverageAreas = MarketplaceHelpers.DeserializeStringList(listing.CoverageAreasJson),
            RequiredQualifications = MarketplaceHelpers.DeserializeStringList(listing.RequiredQualificationsJson),
            StandardDurationMinutes = listing.StandardDurationMinutes,
            CancellationPolicy = listing.CancellationPolicy
        };

        detail.RelatedListings = await PublishedQuery()
            .Where(l => l.CategoryId == listing.CategoryId && l.Id != listing.Id)
            .OrderByDescending(l => l.IsFeatured)
            .ThenByDescending(l => l.PublishedAt)
            .Take(4)
            .Select(PublicProjection)
            .ToListAsync();

        return detail;
    }

    public async Task<MarketplaceProviderPublicDto?> GetProviderBySlugAsync(string slug)
    {
        if (string.IsNullOrWhiteSpace(slug))
        {
            return null;
        }

        var provider = await _context.MarketplaceProviderProfiles
            .AsNoTracking()
            .FirstOrDefaultAsync(p => p.Slug == slug && p.Status == MarketplaceProviderStatus.Verified);

        if (provider == null)
        {
            return null;
        }

        var listings = await PublishedQuery()
            .Where(l => l.ProviderProfileId == provider.Id)
            .OrderByDescending(l => l.IsFeatured)
            .ThenByDescending(l => l.PublishedAt)
            .Select(PublicProjection)
            .ToListAsync();

        return new MarketplaceProviderPublicDto
        {
            Id = provider.Id,
            Kind = provider.Kind,
            DisplayName = provider.DisplayName,
            Slug = provider.Slug,
            Bio = provider.Bio,
            Province = provider.Province,
            City = provider.City,
            IdentityVerified = provider.IdentityVerified,
            ProfessionalVerified = provider.ProfessionalVerified,
            RatingAverage = provider.RatingAverage,
            RatingCount = provider.RatingCount,
            CompletedBookingsCount = provider.CompletedBookingsCount,
            AvatarUrl = provider.AvatarUrl,
            PublishedListingCount = listings.Count,
            Listings = listings
        };
    }

    public Task<bool> CategorySlugExistsAsync(string slug) =>
        _context.MarketplaceCategories.AsNoTracking().AnyAsync(c => c.Slug == slug && c.IsActive);

    public async Task<List<MarketplaceSitemapItemDto>> GetSitemapItemsAsync(int maxItems)
    {
        var limit = maxItems is < 1 or > 5000 ? 1000 : maxItems;

        var items = new List<MarketplaceSitemapItemDto>();

        var listings = await PublishedQuery()
            .OrderByDescending(l => l.PublishedAt)
            .Take(limit)
            .Select(l => new { l.Slug, l.PublishedAt, l.UpdatedAt })
            .ToListAsync();

        foreach (var listing in listings)
        {
            items.Add(new MarketplaceSitemapItemDto
            {
                Url = $"/marketplace/services/{listing.Slug}",
                LastModified = listing.PublishedAt ?? listing.UpdatedAt
            });
        }

        var categories = await _context.MarketplaceCategories
            .AsNoTracking()
            .Where(c => c.IsActive)
            .Select(c => new { c.Slug, c.UpdatedAt })
            .ToListAsync();

        foreach (var category in categories)
        {
            items.Add(new MarketplaceSitemapItemDto
            {
                Url = $"/marketplace/categories/{category.Slug}",
                LastModified = category.UpdatedAt
            });
        }

        var providers = await _context.MarketplaceProviderProfiles
            .AsNoTracking()
            .Where(p => p.Status == MarketplaceProviderStatus.Verified && p.Slug != null)
            .Select(p => new { p.Slug, p.UpdatedAt })
            .ToListAsync();

        foreach (var provider in providers)
        {
            items.Add(new MarketplaceSitemapItemDto
            {
                Url = $"/marketplace/providers/{provider.Slug}",
                LastModified = provider.UpdatedAt
            });
        }

        return items;
    }

    public async Task RegisterListingViewAsync(Guid listingId)
    {
        var listing = await _context.ServiceListings.FirstOrDefaultAsync(l => l.Id == listingId);
        if (listing == null)
        {
            return;
        }

        listing.ViewCount += 1;
        await _context.SaveChangesAsync();
    }

    // ================= Helpers =================

    private IQueryable<ServiceListing> PublishedQuery() =>
        _context.ServiceListings
            .AsNoTracking()
            .Where(l => !l.IsDeleted && l.Status == ServiceListingStatus.Published);

    private static IQueryable<ServiceListing> ApplySorting(IQueryable<ServiceListing> query, string? sort)
    {
        return sort?.ToLowerInvariant() switch
        {
            "price_asc" => query.OrderBy(l => l.BaseAmount == null).ThenBy(l => l.BaseAmount),
            "price_desc" => query.OrderByDescending(l => l.BaseAmount),
            "rating" => query.OrderByDescending(l => l.ProviderProfile.RatingAverage),
            "popular" => query.OrderByDescending(l => l.ViewCount),
            _ => query.OrderByDescending(l => l.IsFeatured).ThenByDescending(l => l.PublishedAt)
        };
    }
}
