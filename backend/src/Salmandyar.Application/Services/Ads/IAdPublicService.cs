using Salmandyar.Application.DTOs.Ads;
using Salmandyar.Application.DTOs.Common;
using Salmandyar.Domain.Enums;

namespace Salmandyar.Application.Services.Ads;

/// <summary>سرویس عمومی نمایش آگهی‌های منتشرشده برای همه کاربران.</summary>
public interface IAdPublicService
{
    Task<PagedResponse<AdListingListItemDto>> GetPublishedPagedAsync(AdPublicQueryDto query);
    Task<AdPublicListingDetailDto?> GetBySlugAsync(string slug);
    Task<AdPublicListingDetailDto?> GetByIdAsync(Guid id);
    Task<List<AdCategoryDto>> GetPublicCategoriesAsync();
    Task RegisterViewAsync(Guid id);

    /// <summary>
    /// آیا آگهی با این نامک وجود دارد ولی منقضی شده است؟ (نه حذف‌شده و نه هرگز موجود نبوده)
    /// برای بازگرداندن وضعیت HTTP 410 Gone استفاده می‌شود تا گوگل صفحه‌های منقضی را
    /// به‌صورت دائمی از ایندکس حذف کند؛ در حالی که آگهی «حذف‌شده/ناموجود» باید 404 بماند.
    /// </summary>
    Task<bool> IsSlugExpiredAsync(string slug);

    /// <summary>لیست آگهی‌های منتشرشده برای Sitemap/SEO.</summary>
    Task<List<AdSitemapItemDto>> GetSitemapItemsAsync(int maxItems = 5000);
}

public class AdSitemapItemDto
{
    public string Slug { get; set; } = string.Empty;
    public string? CityEnglishSlug { get; set; }
    public DateTime? UpdatedAt { get; set; }
    public DateTime? PublishedAt { get; set; }
    public bool IsFeatured { get; set; }
    public AdType Type { get; set; }
}
