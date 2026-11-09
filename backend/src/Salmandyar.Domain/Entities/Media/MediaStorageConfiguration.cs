using System.ComponentModel.DataAnnotations;

namespace Salmandyar.Domain.Entities.Media;

/// <summary>
/// پیکربندی فضای ذخیره‌سازی رسانه. Provider فعلی Local است و برای توسعه به S3/Azure آماده نگه داشته می‌شود.
/// </summary>
public class MediaStorageConfiguration
{
    public Guid Id { get; set; } = Guid.NewGuid();

    [MaxLength(100)]
    public string Name { get; set; } = string.Empty;

    [MaxLength(32)]
    public string Provider { get; set; } = "Local";

    [MaxLength(500)]
    public string? BasePath { get; set; }

    [MaxLength(500)]
    public string? PublicBaseUrl { get; set; }

    public long? MaxTotalBytes { get; set; }

    /// <summary>JSON سقف مصرف به تفکیک نقش.</summary>
    public string? RoleUsageLimitsJson { get; set; }

    /// <summary>JSON پیکربندی اندازه/فرمت/کیفیت Variantها.</summary>
    public string? VariantsConfigJson { get; set; }

    public bool IsActive { get; set; } = true;

    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
}
