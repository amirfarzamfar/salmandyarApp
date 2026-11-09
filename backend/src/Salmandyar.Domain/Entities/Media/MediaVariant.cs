using System.ComponentModel.DataAnnotations;
using Salmandyar.Domain.Enums;

namespace Salmandyar.Domain.Entities.Media;

/// <summary>نسخه مشتق‌شده تصویر (Thumbnail/WebP/...). فقط نسخه‌های لازم تولید می‌شود.</summary>
public class MediaVariant
{
    public Guid Id { get; set; } = Guid.NewGuid();

    public Guid MediaFileId { get; set; }

    public virtual MediaFile MediaFile { get; set; } = null!;

    public MediaVariantType VariantType { get; set; }

    [MaxLength(16)]
    public string Format { get; set; } = string.Empty;

    public int Width { get; set; }

    public int Height { get; set; }

    public long SizeBytes { get; set; }

    [MaxLength(500)]
    public string StoragePath { get; set; } = string.Empty;

    [MaxLength(500)]
    public string? PublicUrl { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}
