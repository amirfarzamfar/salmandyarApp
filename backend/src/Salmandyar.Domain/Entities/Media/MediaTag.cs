using System.ComponentModel.DataAnnotations;

namespace Salmandyar.Domain.Entities.Media;

/// <summary>برچسب رسانه برای سازمان‌دهی و فیلتر سریع.</summary>
public class MediaTag
{
    public Guid Id { get; set; } = Guid.NewGuid();

    [MaxLength(100)]
    public string Name { get; set; } = string.Empty;

    [MaxLength(100)]
    public string Slug { get; set; } = string.Empty;

    [MaxLength(16)]
    public string? Color { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}
