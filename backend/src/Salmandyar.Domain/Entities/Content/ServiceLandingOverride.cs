using System.ComponentModel.DataAnnotations;

namespace Salmandyar.Domain.Entities.Content;

/// <summary>
/// بازنویسی (Override) محتوای مقالات لندینگ خدمات.
/// محتوای پایهٔ این مقالات در فایل content-data.ts فرانت‌اند نگهداری می‌شود و این موجودیت
/// صرفاً مقادیر ویرایش‌شده توسط ادمین را بر اساس «نامک» (Slug) ذخیره می‌کند.
/// این موجودیت به ServiceDefinition وابسته نیست و کاملاً مستقل از مدیریت خدمات عمل می‌کند.
/// </summary>
public class ServiceLandingOverride
{
    public int Id { get; set; }

    /// <summary>نامک یکتای مقالهٔ لندینگ (مثلاً iv-infusion-at-home)</summary>
    [MaxLength(120)]
    public string Slug { get; set; } = string.Empty;

    // ---- متن مقاله ----
    public string? LongDescription { get; set; }

    // ---- تصاویر ----
    [MaxLength(1000)]
    public string? HeroImageUrl { get; set; }

    [MaxLength(1000)]
    public string? OgImageUrl { get; set; }

    [MaxLength(1000)]
    public string? TwitterImageUrl { get; set; }

    // ---- سئو ----
    [MaxLength(200)]
    public string? MetaTitle { get; set; }

    [MaxLength(1000)]
    public string? MetaDescription { get; set; }

    [MaxLength(300)]
    public string? PrimaryKeyword { get; set; }

    /// <summary>آرایهٔ کلیدواژه‌های فرعی به صورت JSON</summary>
    public string? SecondaryKeywordsJson { get; set; }

    [MaxLength(500)]
    public string? CanonicalUrl { get; set; }

    public string? VideoPresentationUrl { get; set; }

    // ---- فراخوان (CTA) ----
    [MaxLength(200)]
    public string? PrimaryCtaText { get; set; }

    [MaxLength(500)]
    public string? PrimaryCtaLink { get; set; }

    // ---- قیمت ----
    public decimal? StartingPrice { get; set; }

    [MaxLength(300)]
    public string? PriceRangeText { get; set; }

    // ---- نمایش ----
    public bool? IsFeatured { get; set; }

    public bool? ShowInHomePage { get; set; }

    public bool? IsActive { get; set; }

    public int? DisplayOrder { get; set; }

    // ---- مجموعه‌های محتوایی (به صورت JSON) ----
    public string? BenefitsJson { get; set; }

    public string? TargetPatientsJson { get; set; }

    public string? CoverageAreasJson { get; set; }

    public string? TestimonialsJson { get; set; }

    public string? SeoSectionsJson { get; set; }

    public string? FaqsJson { get; set; }

    public string? RelatedServicesSlugsJson { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    public DateTime? UpdatedAt { get; set; }
}
