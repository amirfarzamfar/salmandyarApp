using Salmandyar.Domain.Enums;

namespace Salmandyar.Domain.Entities.Ads;

/// <summary>
/// دسته‌بندی چندسطحی آگهی‌های نیازمندی. پنج دسته اصلی (IsPrimary) و زیردسته‌های آن‌ها در همین جدول نگهداری می‌شوند.
/// </summary>
public class AdCategory
{
    public int Id { get; set; }

    public string Title { get; set; } = string.Empty;

    public string Slug { get; set; } = string.Empty;

    public string? Description { get; set; }

    public string? IconName { get; set; }

    public int? ParentId { get; set; }
    public virtual AdCategory? Parent { get; set; }
    public virtual ICollection<AdCategory> Children { get; set; } = new List<AdCategory>();

    /// <summary>
    /// نوع آگهی متناظر با این دسته. برای دسته‌های اصلی مقدار دارد و برای زیردسته‌ها از والد به ارث می‌رسد.
    /// </summary>
    public AdType? AdType { get; set; }

    /// <summary>آیا این رکورد یکی از پنج دسته اصلی است؟</summary>
    public bool IsPrimary { get; set; }

    public bool IsActive { get; set; } = true;

    public int DisplayOrder { get; set; }

    public string? MetaTitle { get; set; }

    public string? MetaDescription { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime? UpdatedAt { get; set; }

    public virtual ICollection<AdListing> Listings { get; set; } = new List<AdListing>();
}
