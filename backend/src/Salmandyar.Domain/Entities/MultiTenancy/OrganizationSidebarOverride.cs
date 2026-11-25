namespace Salmandyar.Domain.Entities.MultiTenancy;

/// <summary>
/// بازنویسی وضعیت یک آیتم نوار ابزار کناری (سایدبار) برای یک سازمان مشخص.
/// اگر رکوردی وجود نداشته باشد، وضعیت آیتم از مقدار پیش‌فرض رجیستری (SidebarItems) تعیین می‌شود.
/// </summary>
public class OrganizationSidebarOverride
{
    public int Id { get; set; }

    public int OrganizationId { get; set; }
    public virtual Organization Organization { get; set; } = null!;

    /// <summary>کلید آیتم سایدبار (مطابق SidebarItems).</summary>
    public string ItemKey { get; set; } = string.Empty;

    /// <summary>آیا این آیتم برای سازمان فعال است؟</summary>
    public bool IsEnabled { get; set; }

    public string? UpdatedByUserId { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
}
