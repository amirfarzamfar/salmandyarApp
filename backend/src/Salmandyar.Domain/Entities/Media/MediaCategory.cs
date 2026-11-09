using System.ComponentModel.DataAnnotations;
using Salmandyar.Domain.Enums;

namespace Salmandyar.Domain.Entities.Media;

/// <summary>
/// دسته‌بندی درختی رسانه. دسته‌بندی منطقی از سطح دسترسی و محل ذخیره جدا نگه داشته می‌شود.
/// </summary>
public class MediaCategory
{
    public Guid Id { get; set; } = Guid.NewGuid();

    [MaxLength(150)]
    public string Name { get; set; } = string.Empty;

    [MaxLength(150)]
    public string Slug { get; set; } = string.Empty;

    public Guid? ParentId { get; set; }

    public virtual MediaCategory? Parent { get; set; }

    public virtual ICollection<MediaCategory> Children { get; set; } = new List<MediaCategory>();

    public int SortOrder { get; set; }

    [MaxLength(500)]
    public string? Description { get; set; }

    [MaxLength(64)]
    public string? Icon { get; set; }

    public MediaAccessLevel DefaultAccessLevel { get; set; } = MediaAccessLevel.Public;

    /// <summary>دسته‌های پایه سیستمی قابل حذف نیستند.</summary>
    public bool IsSystem { get; set; }

    public bool IsActive { get; set; } = true;

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    public DateTime? UpdatedAt { get; set; }
}
