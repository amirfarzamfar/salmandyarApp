using Salmandyar.Application.DTOs.Common;
using Salmandyar.Application.DTOs.Marketplace;
using Salmandyar.Domain.Enums;

namespace Salmandyar.Application.Services.Marketplace;

/// <summary>مدیریت دسته‌بندی خدمات بازار.</summary>
public interface IMarketplaceCategoryService
{
    Task<List<MarketplaceCategoryDto>> GetTreeAsync(bool includeInactive);
    Task<List<MarketplaceCategoryOptionDto>> GetOptionsAsync();
    Task<MarketplaceCategoryDto?> GetByIdAsync(int id);
    Task<MarketplaceCategoryDto> CreateAsync(CreateMarketplaceCategoryDto dto);
    Task<MarketplaceCategoryDto> UpdateAsync(int id, UpdateMarketplaceCategoryDto dto);
    Task DeleteAsync(int id);
}

/// <summary>مدیریت پروفایل و اعتبارسنجی ارائه‌دهندگان بازار.</summary>
public interface IMarketplaceProviderService
{
    Task<MarketplaceProviderDetailDto?> GetMyProviderAsync(string userId);
    Task<MarketplaceProviderDetailDto> UpsertMyProviderAsync(string userId, UpsertMarketplaceProviderDto dto);
    Task<MarketplaceProviderDetailDto> SubmitMyProviderAsync(string userId);

    Task<ProviderVerificationDocumentDto> AddVerificationDocumentAsync(
        string userId,
        SubmitVerificationDocumentDto meta,
        string fileName,
        string? contentType,
        long sizeBytes,
        Stream content);

    Task<PagedResponse<MarketplaceProviderDto>> GetPagedAsync(MarketplaceProviderQueryDto query);
    Task<MarketplaceProviderDetailDto?> GetByIdAsync(Guid id);
    Task<MarketplaceProviderDetailDto?> GetDetailForAdminAsync(Guid id);
    Task<MarketplaceProviderDto> UpdateStatusAsync(Guid id, UpdateProviderStatusDto dto, string actorUserId);
    Task<ProviderVerificationDto> ReviewVerificationAsync(Guid providerId, ProviderVerificationLevel level, ReviewVerificationDto dto, string actorUserId);
    Task<MarketplaceProviderDto> SyncFromOrganizationAsync(int organizationId);
    Task<MarketplaceProviderDetailDto?> GetByOrganizationAsync(int organizationId);
}

/// <summary>مدیریت خدمات منتشرشده در بازار.</summary>
public interface IServiceListingService
{
    Task<PagedResponse<ServiceListingDto>> GetPagedAsync(ServiceListingQueryDto query, string? ownerUserId);
    Task<ServiceListingDto?> GetByIdAsync(Guid id);
    Task<List<ServiceListingDto>> GetMyListingsAsync(string userId);
    Task<ServiceListingDto> CreateAsync(string userId, CreateServiceListingDto dto);
    Task<ServiceListingDto> UpdateAsync(string userId, Guid id, UpdateServiceListingDto dto);
    Task<ServiceListingDto> SubmitForReviewAsync(string userId, Guid id);
    Task<ServiceListingDto> ReviewAsync(Guid id, bool approve, string? reason, string actorUserId);
    Task DeleteAsync(string userId, Guid id);
}

/// <summary>مدیریت درخواست‌های خدمت در بازار.</summary>
public interface IMarketplaceRequestService
{
    Task<PagedResponse<ServiceRequestDto>> GetPagedAsync(ServiceRequestQueryDto query);
    Task<ServiceRequestDto?> GetByIdAsync(Guid id);
    Task<List<ServiceRequestDto>> GetMyRequestsAsync(string userId);
    Task<ServiceRequestDto> CreateAsync(string userId, CreateServiceRequestDto dto);
    Task<ServiceRequestDto> UpdateAsync(string userId, Guid id, UpdateServiceRequestDto dto);
    Task<ServiceRequestDto> SubmitAsync(string userId, Guid id);
    Task<ServiceRequestDto> CancelAsync(string userId, Guid id);
    Task<ServiceRequestDto> UpdateStatusAsync(Guid id, UpdateServiceRequestStatusDto dto, string actorUserId);
}

/// <summary>موتور تطبیق اولیهٔ درخواست خدمت با خدمات منتشرشده.</summary>
public interface IMarketplaceMatchingService
{
    Task<List<MarketplaceMatchDto>> RecommendForRequestAsync(Guid requestId, int max = 10);
    Task<List<MarketplaceMatchDto>> RecommendForMyRequestAsync(string userId, Guid requestId, int max = 10);
}

/// <summary>نمایش عمومی بازار (صفحه اصلی، جست‌وجو، صفحات SEO).</summary>
public interface IMarketplacePublicService
{
    Task<MarketplaceHomeDto> GetHomeAsync();
    Task<List<MarketplaceCategoryDto>> GetPublicCategoriesAsync();
    Task<List<MarketplaceCategoryOptionDto>> GetPublicCategoryOptionsAsync();
    Task<PagedResponse<ServiceListingPublicDto>> SearchListingsAsync(MarketplacePublicQueryDto query);
    Task<ServiceListingPublicDetailDto?> GetListingBySlugAsync(string slug);
    Task<MarketplaceProviderPublicDto?> GetProviderBySlugAsync(string slug);
    Task<bool> CategorySlugExistsAsync(string slug);
    Task<List<MarketplaceSitemapItemDto>> GetSitemapItemsAsync(int maxItems);
    Task RegisterListingViewAsync(Guid listingId);
}
