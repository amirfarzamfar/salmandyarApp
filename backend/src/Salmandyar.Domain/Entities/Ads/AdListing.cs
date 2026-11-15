using Salmandyar.Domain.Entities.Content;
using Salmandyar.Domain.Enums;

namespace Salmandyar.Domain.Entities.Ads;

/// <summary>
/// آگهی نیازمندی. فقط از پنل ادمین ثبت می‌شود.
/// وضعیت سایت (Status) و وضعیت انتشار بله در جدول AdPublication به صورت کاملاً مستقل نگهداری می‌شوند.
/// </summary>
public class AdListing
{
    public Guid Id { get; set; } = Guid.NewGuid();

    /// <summary>کد آگهی خودکار و یکتا (نمایشی به کاربر).</summary>
    public string Code { get; set; } = string.Empty;

    /// <summary>اسلاگ یکتا برای URL آگهی.</summary>
    public string Slug { get; set; } = string.Empty;

    public string Title { get; set; } = string.Empty;

    public int CategoryId { get; set; }
    public virtual AdCategory Category { get; set; } = null!;

    public int? SubCategoryId { get; set; }
    public virtual AdCategory? SubCategory { get; set; }

    public AdType Type { get; set; }

    /// <summary>ارتباط اختیاری با خدمت موجود سالمندیار (بدون جدول تکراری).</summary>
    public int? ServiceDefinitionId { get; set; }
    public virtual ServiceDefinition? ServiceDefinition { get; set; }

    public string? Summary { get; set; }

    public string Description { get; set; } = string.Empty;

    public string? FeaturedImageUrl { get; set; }

    public AdStatus Status { get; set; } = AdStatus.Draft;

    public bool IsFeatured { get; set; }

    /// <summary>آیا شماره تماس عمومی در سایت نمایش داده شود؟</summary>
    public bool IsContactPhonePublic { get; set; } = true;

    public string? RejectionReason { get; set; }

    public DateTime? ValidFrom { get; set; }
    public DateTime? ExpiresAt { get; set; }
    public DateTime? ApprovedAt { get; set; }
    public DateTime? PublishedAt { get; set; }
    public DateTime? LastRenewedAt { get; set; }
    public int RenewCount { get; set; }

    // موقعیت مکانی
    public string? Province { get; set; }
    public int? CityId { get; set; }
    public virtual City? City { get; set; }
    public string? Region { get; set; }
    public string? Neighborhood { get; set; }
    public string? ApproximateAddress { get; set; }

    // اطلاعات تماس عمومی (قابل نمایش)
    public string? AdvertiserName { get; set; }
    public string? PublicPhone { get; set; }

    /// <summary>نام کاربری بله برای ارتباط مستقیم با ثبت‌کننده (بدون @). در صورت مقدار داشتن، دکمه گفت‌وگو در بله نمایش داده می‌شود.</summary>
    public string? BaleUsername { get; set; }

    // اطلاعات تماس داخلی (هرگز در API عمومی یا صفحه آگهی نمایش داده نمی‌شود)
    public string? InternalContactName { get; set; }
    public string? InternalPhone { get; set; }
    public string? InternalFollowUpName { get; set; }
    public string? InternalExtension { get; set; }
    public string? InternalNotes { get; set; }

    // آمار
    public int ViewCount { get; set; }
    public int ContactRequestCount { get; set; }

    public bool IsDeleted { get; set; }

    public string? CreatedByUserId { get; set; }
    public virtual User? CreatedByUser { get; set; }
    public string? UpdatedByUserId { get; set; }
    public virtual User? UpdatedByUser { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;

    public virtual AdEmploymentDetail? EmploymentDetail { get; set; }
    public virtual AdCareRecipientDetail? CareRecipientDetail { get; set; }
    public virtual AdServiceDetail? ServiceDetail { get; set; }
    public virtual AdEquipmentDetail? EquipmentDetail { get; set; }
    public virtual AdCooperationDetail? CooperationDetail { get; set; }

    public virtual ICollection<AdDuty> Duties { get; set; } = new List<AdDuty>();
    public virtual ICollection<AdImage> Images { get; set; } = new List<AdImage>();
    public virtual ICollection<AdStatusHistory> StatusHistory { get; set; } = new List<AdStatusHistory>();
    public virtual ICollection<AdContactRequest> ContactRequests { get; set; } = new List<AdContactRequest>();
    public virtual ICollection<AdPublication> Publications { get; set; } = new List<AdPublication>();
}
