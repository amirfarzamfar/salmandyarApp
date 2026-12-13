using Salmandyar.Domain.Enums;

namespace Salmandyar.Application.DTOs.Ads;

public class AdCategoryDto
{
    public int Id { get; set; }
    public string Title { get; set; } = string.Empty;
    public string Slug { get; set; } = string.Empty;
    public string? Description { get; set; }
    public string? IconName { get; set; }
    public int? ParentId { get; set; }
    public AdType? AdType { get; set; }
    public bool IsPrimary { get; set; }
    public bool IsActive { get; set; }
    public int DisplayOrder { get; set; }
    public string? MetaTitle { get; set; }
    public string? MetaDescription { get; set; }
    public string? H1 { get; set; }
    public string? NameEn { get; set; }
    public string? CoverImageUrl { get; set; }
    public string? CoverImageAlt { get; set; }
    public string? CanonicalUrl { get; set; }
    public string? PrimaryKeyword { get; set; }
    public List<string> SecondaryKeywords { get; set; } = new();
    public string? SchemaType { get; set; }
    public bool IsIndexable { get; set; }
    public bool IsPublished { get; set; }
    public DateTime? PublishedAt { get; set; }
    public string? ReviewerName { get; set; }
    public DateTime? LastReviewedAt { get; set; }
    public bool ShowInSitemap { get; set; }
    public int ActiveListingCount { get; set; }
    public List<AdCategoryCityDto> Cities { get; set; } = new();
    public List<AdCategoryDto> Children { get; set; } = new();

    /// <summary>متن معرفی بالای فهرست آگهی‌ها (HTML امن‌سازی‌شده).</summary>
    public string? IntroHtml { get; set; }

    /// <summary>محتوای اصلی صفحه دسته (HTML امن‌سازی‌شده).</summary>
    public string? ContentHtml { get; set; }

    /// <summary>محتوای تکمیلی پایین فهرست آگهی‌ها (HTML امن‌سازی‌شده).</summary>
    public string? OutroHtml { get; set; }

    /// <summary>عنوان سفارشی بخش سؤالات متداول صفحه.</summary>
    public string? FaqSectionTitle { get; set; }

    public string? OgTitle { get; set; }
    public string? OgDescription { get; set; }
    public string? OgImageUrl { get; set; }

    /// <summary>رنگ اختصاصی دسته (کد هگز).</summary>
    public string? ColorHex { get; set; }

    /// <summary>دسته ویژه/برجسته.</summary>
    public bool IsFeatured { get; set; }

    public bool ShowInMenu { get; set; } = true;
    public bool ShowSubCategories { get; set; } = true;
    public bool ShowListingCount { get; set; } = true;
    public bool ShowFilters { get; set; } = true;

    /// <summary>قالب نمایش صفحه دسته.</summary>
    public string? PageTemplate { get; set; }

    /// <summary>بلوک‌های محتوایی صفحهٔ فرود که از پنل ادمین مدیریت می‌شوند (ترتیب همان ترتیب نمایش است).</summary>
    public List<AdLandingBlockDto> LandingBlocks { get; set; } = new();
}

/// <summary>
/// یک بلوک محتوایی صفحهٔ فرود دسته. فیلدهای هر بلوک بسته به مقدار <see cref="Type"/> معنا دارند:
/// text | heading | list | table | image | callout | cta
/// </summary>
public class AdLandingBlockDto
{
    /// <summary>نوع بلوک: text، heading، list، table، image، callout یا cta.</summary>
    public string Type { get; set; } = "text";

    /// <summary>عنوان بلوک (متن تیتر برای heading، عنوان برای callout و cta).</summary>
    public string? Title { get; set; }

    /// <summary>متن بلوک (پاراگراف، متن باکس نکات یا توضیح CTA).</summary>
    public string? Text { get; set; }

    /// <summary>سطح تیتر (۲ یا ۳)؛ فقط برای heading.</summary>
    public int? Level { get; set; }

    /// <summary>آیتم‌های لیست؛ فقط برای list.</summary>
    public List<string>? Items { get; set; }

    /// <summary>لیست شماره‌دار؟ فقط برای list.</summary>
    public bool? Ordered { get; set; }

    /// <summary>سرستون‌های جدول؛ فقط برای table.</summary>
    public List<string>? TableHeaders { get; set; }

    /// <summary>سطرهای جدول؛ فقط برای table.</summary>
    public List<List<string>>? TableRows { get; set; }

    /// <summary>آدرس تصویر؛ فقط برای image (مسیر نسبی یا http/https مجاز است).</summary>
    public string? ImageUrl { get; set; }

    /// <summary>متن جایگزین تصویر؛ فقط برای image.</summary>
    public string? ImageAlt { get; set; }

    /// <summary>کپشن تصویر؛ فقط برای image.</summary>
    public string? Caption { get; set; }

    /// <summary>لحن باکس نکات: info | warning | success؛ فقط برای callout.</summary>
    public string? Tone { get; set; }

    /// <summary>برچسب دکمه؛ فقط برای cta.</summary>
    public string? ButtonLabel { get; set; }

    /// <summary>مقصد دکمه؛ فقط برای cta (مسیر نسبی یا http/https مجاز است).</summary>
    public string? ButtonHref { get; set; }
}

public class AdCategoryCityDto
{
    public int CityId { get; set; }
    public string CityName { get; set; } = string.Empty;
    public string CitySlug { get; set; } = string.Empty;
    public bool IsActive { get; set; }
    public int DisplayOrder { get; set; }
}

public class AdCategoryOptionDto
{
    public int Id { get; set; }
    public string Title { get; set; } = string.Empty;
    public string Slug { get; set; } = string.Empty;
    public int? ParentId { get; set; }
    public AdType? AdType { get; set; }
}

public class CreateAdCategoryDto
{
    public string Title { get; set; } = string.Empty;
    public string Slug { get; set; } = string.Empty;
    public string? Description { get; set; }
    public string? IconName { get; set; }
    public int? ParentId { get; set; }
    public AdType? AdType { get; set; }
    public bool IsPrimary { get; set; }
    public bool IsActive { get; set; } = true;
    public int DisplayOrder { get; set; }
    public string? MetaTitle { get; set; }
    public string? MetaDescription { get; set; }
    public string? H1 { get; set; }
    public string? NameEn { get; set; }
    public string? CoverImageUrl { get; set; }
    public string? CoverImageAlt { get; set; }
    public string? CanonicalUrl { get; set; }
    public string? PrimaryKeyword { get; set; }
    public List<string>? SecondaryKeywords { get; set; }
    public string? SchemaType { get; set; }
    public bool IsIndexable { get; set; } = true;
    public bool IsPublished { get; set; } = true;
    public string? ReviewerName { get; set; }
    public DateTime? LastReviewedAt { get; set; }
    public bool ShowInSitemap { get; set; } = true;
    /// <summary>شناسهٔ شهرهای هدف این دسته.</summary>
    public List<int>? CityIds { get; set; }

    /// <summary>متن معرفی بالای فهرست آگهی‌ها (HTML امن‌سازی‌شده).</summary>
    public string? IntroHtml { get; set; }

    /// <summary>محتوای اصلی صفحه دسته (HTML امن‌سازی‌شده).</summary>
    public string? ContentHtml { get; set; }

    /// <summary>محتوای تکمیلی پایین فهرست آگهی‌ها (HTML امن‌سازی‌شده).</summary>
    public string? OutroHtml { get; set; }

    /// <summary>عنوان سفارشی بخش سؤالات متداول صفحه.</summary>
    public string? FaqSectionTitle { get; set; }

    public string? OgTitle { get; set; }
    public string? OgDescription { get; set; }
    public string? OgImageUrl { get; set; }

    /// <summary>رنگ اختصاصی دسته (کد هگز مانند #0d9488).</summary>
    public string? ColorHex { get; set; }

    /// <summary>دسته ویژه/برجسته.</summary>
    public bool IsFeatured { get; set; }

    public bool ShowInMenu { get; set; } = true;
    public bool ShowSubCategories { get; set; } = true;
    public bool ShowListingCount { get; set; } = true;
    public bool ShowFilters { get; set; } = true;

    /// <summary>قالب نمایش صفحه دسته (پیش‌فرض: standard).</summary>
    public string? PageTemplate { get; set; }

    /// <summary>بلوک‌های محتوایی صفحهٔ فرود (ترتیب همان ترتیب نمایش است).</summary>
    public List<AdLandingBlockDto>? LandingBlocks { get; set; }
}

public class UpdateAdCategoryDto : CreateAdCategoryDto
{
}

public class ReorderAdCategoryDto
{
    public int Id { get; set; }
    public int DisplayOrder { get; set; }
    public int? ParentId { get; set; }
}
