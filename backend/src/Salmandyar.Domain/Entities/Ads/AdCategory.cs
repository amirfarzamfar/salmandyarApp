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

    /// <summary>عنوان H1 اختصاصی صفحه فرود دسته (در صورت خالی‌بودن، از عنوان استفاده می‌شود).</summary>
    public string? H1 { get; set; }

    /// <summary>نام انگلیسی دسته؛ برای ساخت نامک و متادیتاهای لاتین کاربرد دارد.</summary>
    public string? NameEn { get; set; }

    public string? CoverImageUrl { get; set; }

    public string? CoverImageAlt { get; set; }

    /// <summary>آدرس کانونیکال دستی؛ در صورت خالی‌بودن به‌صورت خودکار ساخته می‌شود.</summary>
    public string? CanonicalUrl { get; set; }

    public string? PrimaryKeyword { get; set; }

    /// <summary>کلیدواژه‌های فرعی به‌صورت JSON (آرایهٔ رشته‌ها).</summary>
    public string? SecondaryKeywordsJson { get; set; }

    /// <summary>نوع Schema.org برای صفحه فرود (مثلاً CollectionPage یا JobPosting).</summary>
    public string? SchemaType { get; set; }

    /// <summary>آیا صفحه دسته مجاز به ایندکس‌شدن توسط موتورهای جست‌وجو است؟</summary>
    public bool IsIndexable { get; set; } = true;

    /// <summary>آیا صفحه فرود دسته منتشر شده است؟</summary>
    public bool IsPublished { get; set; } = true;

    public DateTime? PublishedAt { get; set; }

    /// <summary>نام بازنگر محتوا (برای اعتبار E-E-A-T).</summary>
    public string? ReviewerName { get; set; }

    public DateTime? LastReviewedAt { get; set; }

    /// <summary>آیا صفحه دسته در نقشهٔ سایت درج شود؟</summary>
    public bool ShowInSitemap { get; set; } = true;

    /// <summary>تنظیمات چیدمان/بلوک‌های صفحه فرود به‌صورت JSON.</summary>
    public string? LandingLayoutJson { get; set; }

    /// <summary>متن معرفی بالای فهرست آگهی‌ها (HTML امن‌سازی‌شده از ویرایشگر محتوا).</summary>
    public string? IntroHtml { get; set; }

    /// <summary>محتوای اصلی صفحه دسته (HTML امن‌سازی‌شده از ویرایشگر محتوا).</summary>
    public string? ContentHtml { get; set; }

    /// <summary>محتوای تکمیلی پایین فهرست آگهی‌ها (HTML امن‌سازی‌شده از ویرایشگر محتوا).</summary>
    public string? OutroHtml { get; set; }

    /// <summary>عنوان سفارشی بخش سؤالات متداول صفحه.</summary>
    public string? FaqSectionTitle { get; set; }

    public string? OgTitle { get; set; }
    public string? OgDescription { get; set; }
    public string? OgImageUrl { get; set; }

    /// <summary>رنگ اختصاصی دسته (کد هگز مانند #0d9488).</summary>
    public string? ColorHex { get; set; }

    /// <summary>دسته ویژه/برجسته در منو و فهرست‌ها.</summary>
    public bool IsFeatured { get; set; }

    /// <summary>نمایش این دسته در منوهای سایت.</summary>
    public bool ShowInMenu { get; set; } = true;

    /// <summary>نمایش کارت زیردسته‌ها در صفحه دسته.</summary>
    public bool ShowSubCategories { get; set; } = true;

    /// <summary>نمایش تعداد آگهی هر دسته در کارت‌ها.</summary>
    public bool ShowListingCount { get; set; } = true;

    /// <summary>نمایش فیلترهای صفحه دسته.</summary>
    public bool ShowFilters { get; set; } = true;

    /// <summary>قالب نمایش صفحه دسته (پیش‌فرض: standard).</summary>
    public string? PageTemplate { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime? UpdatedAt { get; set; }

    public virtual ICollection<AdListing> Listings { get; set; } = new List<AdListing>();

    /// <summary>شهرهای هدف این دسته (برای صفحات فرود «دسته در شهر»).</summary>
    public virtual ICollection<AdCategoryCity> Cities { get; set; } = new List<AdCategoryCity>();
}
