using System.ComponentModel.DataAnnotations;
using Salmandyar.Domain.Enums;

namespace Salmandyar.Domain.Entities.Content;

/// <summary>
/// یک منوی قابل مدیریت از پنل ادمین (مثلاً «منوی اصلی»، «منوی موبایل»، «منوی فوتر»).
/// منوها به‌صورت مستقل برای موبایل، تبلت و دسکتاپ قابل فعال/غیرفعال شدن هستند.
/// </summary>
public class WebMenu
{
    public int Id { get; set; }

    [MaxLength(200)]
    public string Title { get; set; } = string.Empty;

    /// <summary>شناسهٔ یکتای متنی منو (برای ارجاع پایدار و جلوگیری از منوی تکراری).</summary>
    [MaxLength(100)]
    public string Key { get; set; } = string.Empty;

    [MaxLength(500)]
    public string? Description { get; set; }

    public MenuLocation Location { get; set; } = MenuLocation.Header;

    public bool IsActive { get; set; } = true;

    public bool ShowOnMobile { get; set; } = true;

    public bool ShowOnTablet { get; set; } = true;

    public bool ShowOnDesktop { get; set; } = true;

    public int DisplayOrder { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    public DateTime? UpdatedAt { get; set; }

    public virtual ICollection<WebMenuItem> Items { get; set; } = new List<WebMenuItem>();
}

/// <summary>
/// یک آیتم منو (با قابلیت زیرمنو و زیرمنوی چندسطحی).
/// </summary>
public class WebMenuItem
{
    public int Id { get; set; }

    public int MenuId { get; set; }

    public virtual WebMenu Menu { get; set; } = null!;

    public int? ParentId { get; set; }

    public virtual WebMenuItem? Parent { get; set; }

    public virtual ICollection<WebMenuItem> Children { get; set; } = new List<WebMenuItem>();

    /// <summary>عنوان نمایشی؛ در صورت خالی بودن از عنوان محتوای مرتبط استفاده می‌شود.</summary>
    [MaxLength(200)]
    public string? Title { get; set; }

    public MenuLinkType LinkType { get; set; } = MenuLinkType.Custom;

    /// <summary>لینک دلخواه؛ فقط برای نوع «لینک دلخواه» و «صفحه ثابت» استفاده می‌شود.</summary>
    [MaxLength(1000)]
    public string? LinkUrl { get; set; }

    /// <summary>شناسهٔ محتوای مرتبط (مقاله، بیماری، شهر و ...).</summary>
    public int? TargetId { get; set; }

    /// <summary>نامک آخرین نسخهٔ محتوای مرتبط؛ برای پایداری لینک در صورت در دسترس نبودن محتوا.</summary>
    [MaxLength(200)]
    public string? TargetSlug { get; set; }

    /// <summary>نام آیکون (از میان آیکون‌های مجاز فرانت‌اند).</summary>
    [MaxLength(50)]
    public string? IconName { get; set; }

    [MaxLength(50)]
    public string? BadgeText { get; set; }

    public int DisplayOrder { get; set; }

    public bool IsActive { get; set; } = true;

    public bool ShowOnMobile { get; set; } = true;

    public bool ShowOnTablet { get; set; } = true;

    public bool ShowOnDesktop { get; set; } = true;

    public bool OpenInNewTab { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    public DateTime? UpdatedAt { get; set; }
}
