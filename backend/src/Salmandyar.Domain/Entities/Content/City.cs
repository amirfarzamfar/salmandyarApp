using System.ComponentModel.DataAnnotations;
using Salmandyar.Domain.Enums;

namespace Salmandyar.Domain.Entities.Content;

public class City
{
    public int Id { get; set; }

    [MaxLength(100)]
    public string Name { get; set; } = string.Empty;

    [MaxLength(100)]
    public string Slug { get; set; } = string.Empty;

    /// <summary>نامک انگلیسی شهر برای ساختار URL آگهی‌ها (مثل /ads/tehran/{slug}).</summary>
    [MaxLength(100)]
    public string? EnglishSlug { get; set; }

    [MaxLength(50)]
    public string? Province { get; set; }

    [MaxLength(1000)]
    public string? ShortDescription { get; set; }

    public string? AboutRegion { get; set; }

    public string? CoveredAreas { get; set; }

    public string? LocalFAQs { get; set; }

    [MaxLength(20)]
    public string? PhoneNumber { get; set; }

    [MaxLength(1000)]
    public string? CoverImageUrl { get; set; }

    [MaxLength(1000)]
    public string? OgImageUrl { get; set; }

    [MaxLength(100)]
    public string? MetaTitle { get; set; }

    [MaxLength(500)]
    public string? MetaDescription { get; set; }

    [MaxLength(200)]
    public string? PrimaryKeyword { get; set; }

    public string? SecondaryKeywordsJson { get; set; }

    [MaxLength(500)]
    public string? CanonicalUrl { get; set; }

    [Range(-90, 90)]
    public double? Latitude { get; set; }

    [Range(-180, 180)]
    public double? Longitude { get; set; }

    public bool IsActive { get; set; } = true;

    public int DisplayOrder { get; set; }

    public int? Population { get; set; }

    public int? ViewCount { get; set; } = 0;

    // ==================== وضعیت بازار محلی ====================
    // این بخش کاملاً مستقل از وضعیت انتشار صفحه و وضعیت سئو است.

    /// <summary>وضعیت بازار محلی شهر (برنامه‌ریزی/جذب نیرو/آماده/محدود/کامل/غیرفعال).</summary>
    public CityMarketStatus MarketStatus { get; set; } = CityMarketStatus.Planning;

    /// <summary>آیا ثبت درخواست خدمات در این شهر فعال است؟</summary>
    public bool AcceptsServiceRequests { get; set; } = true;

    /// <summary>آیا ثبت آگهی در این شهر فعال است؟</summary>
    public bool AcceptsAdListings { get; set; } = true;

    /// <summary>آیا جذب پرستار/مراقب در این شهر فعال است؟</summary>
    public bool AcceptsNurseRecruitment { get; set; } = true;

    /// <summary>آیا سالمندیار در این شهر خدمات اعزامی (نیروی مستقیم) ارائه می‌دهد؟</summary>
    public bool ProvidesDispatchedServices { get; set; }

    /// <summary>آیا این شهر تنها بازار آگهی است (بدون ادعای ارائهٔ خدمات مستقیم)؟</summary>
    public bool AdOnlyMarket { get; set; }

    /// <summary>آیا شهر در فهرست عمومی شهرها نمایش داده شود؟</summary>
    public bool ShowInPublicList { get; set; } = true;

    // ==================== وضعیت انتشار و ایندکس ====================

    public CityPublishStatus PublishStatus { get; set; } = CityPublishStatus.Draft;

    /// <summary>Noindex: صفحه در موتورهای جست‌وجو ایندکس نشود.</summary>
    public bool IsNoIndex { get; set; }

    /// <summary>Nofollow: لینک‌های صفحه دنبال نشوند.</summary>
    public bool IsNoFollow { get; set; }

    public DateTime? PublishedAt { get; set; }

    // ==================== Hero Section ====================

    [MaxLength(300)]
    public string? HeroTitle { get; set; }

    [MaxLength(500)]
    public string? HeroSubtitle { get; set; }

    [MaxLength(1000)]
    public string? HeroDescription { get; set; }

    [MaxLength(100)]
    public string? HeroPrimaryButtonText { get; set; }

    [MaxLength(500)]
    public string? HeroPrimaryButtonUrl { get; set; }

    [MaxLength(100)]
    public string? HeroSecondaryButtonText { get; set; }

    [MaxLength(500)]
    public string? HeroSecondaryButtonUrl { get; set; }

    public bool ShowHeroPrimaryButton { get; set; } = true;

    public bool ShowHeroSecondaryButton { get; set; } = true;

    public bool ShowHeroStats { get; set; } = true;

    public bool ShowCityServices { get; set; } = true;

    public bool ShowCityAds { get; set; } = true;

    // ==================== بخش‌های ساخت‌یافته (JSON) ====================

    /// <summary>دکمه‌های فراخوان (CTA) اختصاصی شهر - آرایه JSON.</summary>
    public string? CtaButtonsJson { get; set; }

    /// <summary>ترتیب و فعال/غیرفعال بودن بخش‌های صفحهٔ عمومی - آرایه JSON.</summary>
    public string? PageSectionsJson { get; set; }

    /// <summary>تنظیمات نمایش آگهی‌ها و ارائه‌دهندگان (خودکار/دستی/تعداد/ترتیب) - شیء JSON.</summary>
    public string? SectionSettingsJson { get; set; }

    /// <summary>بخش اعتماد و اعتبار محلی - شیء JSON.</summary>
    public string? TrustSectionJson { get; set; }

    /// <summary>تنظیمات رشد و اشتراک‌گذاری - شیء JSON.</summary>
    public string? GrowthSettingsJson { get; set; }

    // ==================== Open Graph / Twitter ====================

    [MaxLength(200)]
    public string? OgTitle { get; set; }

    [MaxLength(500)]
    public string? OgDescription { get; set; }

    [MaxLength(1000)]
    public string? TwitterImageUrl { get; set; }

    [MaxLength(50)]
    public string? TwitterCardType { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    public DateTime? UpdatedAt { get; set; }

    public virtual ICollection<CityService> CityServices { get; set; } = new List<CityService>();

    /// <summary>مناطق و محله‌های تحت پوشش شهر.</summary>
    public virtual ICollection<CityArea> Areas { get; set; } = new List<CityArea>();
}
