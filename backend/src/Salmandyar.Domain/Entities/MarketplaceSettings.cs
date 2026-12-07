namespace Salmandyar.Domain.Entities;

/// <summary>
/// تنظیمات ماژول «یار بازار».
/// این تنظیمات تک‌سطری است و از پنل پلتفرم سوپرادمین مدیریت می‌شود.
/// </summary>
public class MarketplaceSettings
{
    public int Id { get; set; }

    /// <summary>
    /// اگر true باشد، کل بخش «یار بازار» از پنل پرسنل (پرستار) و بیماران مخفی می‌شود.
    /// پیش‌فرض true است تا تا زمان تکمیل شدن این بخش، برای پرسنل و بیماران نمایش داده نشود.
    /// </summary>
    public bool IsHiddenInNurseAndPatientPanels { get; set; } = true;

    /// <summary>زمان آخرین تغییر تنظیمات.</summary>
    public DateTime? UpdatedAt { get; set; }
}
