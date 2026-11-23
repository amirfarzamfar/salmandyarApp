namespace Salmandyar.Domain.Entities.MultiTenancy;

/// <summary>
/// بازنویسی وضعیت یک ماژول برای یک سازمان مشخص.
/// اگر رکوردی وجود نداشته باشد، وضعیت ماژول از پلن اشتراک تعیین می‌شود.
/// </summary>
public class OrganizationModuleOverride
{
    public int Id { get; set; }

    public int OrganizationId { get; set; }
    public virtual Organization Organization { get; set; } = null!;

    /// <summary>کلید ماژول (مطابق OrganizationModules).</summary>
    public string ModuleKey { get; set; } = string.Empty;

    /// <summary>آیا این ماژول برای سازمان فعال است؟</summary>
    public bool IsEnabled { get; set; }

    /// <summary>آیا Super Admin این وضعیت را قفل کرده و سازمان‌ها نمی‌توانند تغییر دهند؟</summary>
    public bool IsLocked { get; set; }

    public string? Notes { get; set; }

    public string? UpdatedByUserId { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
}
