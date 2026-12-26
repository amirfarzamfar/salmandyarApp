using System.ComponentModel.DataAnnotations;

namespace Salmandyar.Domain.Entities.Content;

public class CityService
{
    public int Id { get; set; }

    public int CityId { get; set; }

    public virtual City City { get; set; } = null!;

    public int ServiceDefinitionId { get; set; }

    public virtual ServiceDefinition ServiceDefinition { get; set; } = null!;

    public bool IsActive { get; set; } = true;

    // ==================== اطلاعات اختصاصی شهری ====================

    /// <summary>عنوان اختصاصی خدمت در این شهر (در صورت خالی بودن، عنوان پایه استفاده می‌شود).</summary>
    [MaxLength(200)]
    public string? CityTitle { get; set; }

    /// <summary>توضیحات اختصاصی خدمت در این شهر.</summary>
    public string? CityDescription { get; set; }

    [MaxLength(1000)]
    public string? ImageUrl { get; set; }

    [MaxLength(100)]
    public string? IconName { get; set; }

    /// <summary>نوع ارائهٔ خدمت (حضوری/اعزامی/مشاوره/آنلاین و ...).</summary>
    [MaxLength(100)]
    public string? ServiceType { get; set; }

    // ==================== اطلاعات قیمت ====================

    public decimal? StartingPrice { get; set; }

    public decimal? MinPrice { get; set; }

    public decimal? MaxPrice { get; set; }

    /// <summary>واحد قیمت: ساعتی/شیفتی/روزانه/ماهانه/هر نوبت/توافقی.</summary>
    [MaxLength(50)]
    public string? PriceUnit { get; set; }

    public string? PricingNotes { get; set; }

    public DateTime? PriceUpdatedAt { get; set; }

    [MaxLength(200)]
    public string? PriceSource { get; set; }

    /// <summary>آیا قیمت به‌صورت عمومی در صفحهٔ شهر نمایش داده شود؟</summary>
    public bool ShowPricePublicly { get; set; } = true;

    // ==================== زمان پاسخ و نمایش ====================

    public int EstimatedResponseMinutes { get; set; } = 60;

    public bool Has24HourService { get; set; }

    /// <summary>فهرست مناطق قابل ارائهٔ این خدمت (آرایه JSON از نام مناطق).</summary>
    public string? CoveredAreaNamesJson { get; set; }

    public int DisplayOrder { get; set; }

    /// <summary>نمایش به‌عنوان خدمت ویژه/شاخص شهر.</summary>
    public bool IsFeatured { get; set; }

    /// <summary>لینک ثبت درخواست اختصاصی (در صورت نبود، مسیر پیش‌فرض درخواست استفاده می‌شود).</summary>
    [MaxLength(500)]
    public string? RequestUrl { get; set; }

    /// <summary>لینک صفحهٔ اختصاصی خدمت (در صورت نبود، مسیر پیش‌فرض ساخته می‌شود).</summary>
    [MaxLength(500)]
    public string? LandingUrl { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}
