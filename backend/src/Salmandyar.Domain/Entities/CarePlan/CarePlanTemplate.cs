using Salmandyar.Domain.Entities;

namespace Salmandyar.Domain.Entities.CarePlan;

/// <summary>
/// کتابخانه تمپلیت‌های هوشمند مراقبتی. هر تمپلیت مجموعه‌ای از اقدامات آماده است
/// که پرستار می‌تواند بر اساس وضعیت بیمار آن را انتخاب، شخصی‌سازی و به برنامه فعال تبدیل کند.
/// </summary>
public class CarePlanTemplate
{
    public int Id { get; set; }

    /// <summary>کد یکتا برای تمپلیت‌های سیستمی و قابل ارجاع.</summary>
    public string Code { get; set; } = string.Empty;

    public string Title { get; set; } = string.Empty;
    public string? Description { get; set; }

    /// <summary>
    /// برچسب‌های شرطی به فرمت JSON (مثال: ["diabetes","immobile","pressure_ulcer"]).
    /// موتور پیشنهاددهنده بر اساس این برچسب‌ها تمپلیت را به وضعیت بیمار نگاشت می‌کند.
    /// </summary>
    public string? ConditionTagsJson { get; set; }

    public int? TargetAgeMin { get; set; }
    public int? TargetAgeMax { get; set; }

    /// <summary>سطح مراقبت هدف تمپلیت (در صورت وجود).</summary>
    public CareLevel? TargetCareLevel { get; set; }

    public bool IsSystem { get; set; }
    public bool IsActive { get; set; } = true;
    public int Version { get; set; } = 1;
    public int SortOrder { get; set; }

    public string? CreatedById { get; set; }
    public DateTime CreatedAtUtc { get; set; } = DateTime.UtcNow;
    public string? UpdatedById { get; set; }
    public DateTime? UpdatedAtUtc { get; set; }

    public virtual ICollection<CarePlanTemplateItem> Items { get; set; } = new List<CarePlanTemplateItem>();
}
