using Salmandyar.Domain.Enums;

namespace Salmandyar.Application.DTOs.Ads;

/// <summary>
/// ورودی محدود ثبت آگهی توسط کاربران عادی (درمانگر یا متقاضی خدمات).
/// فقط فیلدهای مجاز دریافت می‌شوند؛ وضعیت، انتشار، تنظیمات SEO، نامک و «ویژه»
/// کاملاً توسط سرور و منطق موجود ماژول آگهی تعیین می‌شوند.
/// </summary>
public class CreateMyAdListingDto
{
    public string Title { get; set; } = string.Empty;
    public int CategoryId { get; set; }
    public int? SubCategoryId { get; set; }
    public AdType Type { get; set; }
    public string? Summary { get; set; }
    public string? Description { get; set; }

    /// <summary>آیا شماره تماس در سایت عمومی نمایش داده شود؟ پیش‌فرض روشن.</summary>
    public bool IsContactPhonePublic { get; set; } = true;

    public string? Province { get; set; }
    public int? CityId { get; set; }
    public string? Region { get; set; }

    public string? AdvertiserName { get; set; }
    public string? PublicPhone { get; set; }

    /// <summary>نام کاربری بله برای گفت‌وگوی مستقیم (بدون @).</summary>
    public string? BaleUsername { get; set; }

    /* ---- جزئیات اختیاری متناسب با نوع آگهی (همان ساختار فعلی ماژول) ---- */
    public AdEmploymentDetailInputDto? EmploymentDetail { get; set; }
    public AdCareRecipientDetailInputDto? CareRecipientDetail { get; set; }
    public AdServiceDetailInputDto? ServiceDetail { get; set; }
}

/// <summary>فیلترهای فهرست «آگهی‌های من».</summary>
public class AdMyListingQueryDto
{
    public int PageNumber { get; set; } = 1;
    public int PageSize { get; set; } = 20;
    public AdStatus? Status { get; set; }
}

/// <summary>کارت آگهی در بخش «آگهی‌های من» (فقط اطلاعات عمومی و مالکانه).</summary>
public class AdMyListingItemDto
{
    public Guid Id { get; set; }
    public string Code { get; set; } = string.Empty;
    public string Slug { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public AdType Type { get; set; }
    public int CategoryId { get; set; }
    public string CategoryTitle { get; set; } = string.Empty;
    public int? SubCategoryId { get; set; }
    public string? SubCategoryTitle { get; set; }
    public AdStatus Status { get; set; }

    /// <summary>دلیل رد آگهی (در صورت رد شدن توسط ادمین).</summary>
    public string? RejectionReason { get; set; }

    /// <summary>نامک انگلیسی شهر (برای ساخت آدرس عمومی آگهی بدون نیاز به ریدایرکت).</summary>
    public string? CityEnglishSlug { get; set; }

    public DateTime CreatedAt { get; set; }
    public DateTime? PublishedAt { get; set; }
    public DateTime? ExpiresAt { get; set; }
}
