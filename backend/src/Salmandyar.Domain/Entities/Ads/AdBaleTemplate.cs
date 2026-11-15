using Salmandyar.Domain.Enums;

namespace Salmandyar.Domain.Entities.Ads;

/// <summary>
/// قالب پیام انتشار در بله. می‌تواند عمومی (پیش‌فرض) باشد یا مخصوص یک دسته/نوع آگهی.
/// فیلدهای خالی در زمان تولید پیام حذف می‌شوند.
/// </summary>
public class AdBaleTemplate
{
    public int Id { get; set; }

    public string Title { get; set; } = string.Empty;

    public int? CategoryId { get; set; }
    public virtual AdCategory? Category { get; set; }

    public AdType? AdType { get; set; }

    /// <summary>متن قالب همراه با placeholder ها (مانند {{title}}).</summary>
    public string Body { get; set; } = string.Empty;

    public bool IsDefault { get; set; }

    public bool IsActive { get; set; } = true;

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime? UpdatedAt { get; set; }
}
