using System.ComponentModel.DataAnnotations;
using Salmandyar.Domain.Constants;
using Salmandyar.Domain.Enums;

namespace Salmandyar.Domain.Entities.Media;

/// <summary>
/// قانون آپلود قابل تنظیم. اعتبارسنجی آن در Backend و پیش از ذخیره فیزیکی اعمال می‌شود.
/// </summary>
public class MediaUploadPolicy
{
    public Guid Id { get; set; } = Guid.NewGuid();

    [MaxLength(60)]
    public string Code { get; set; } = string.Empty;

    [MaxLength(150)]
    public string Name { get; set; } = string.Empty;

    [MaxLength(60)]
    public string Scope { get; set; } = string.Empty;

    /// <summary>CSV نام نقش‌های مجاز (بازاستفاده از Roles موجود).</summary>
    [MaxLength(300)]
    public string AllowedRoles { get; set; } = string.Empty;

    [MaxLength(300)]
    public string AllowedExtensions { get; set; } = string.Empty;

    [MaxLength(500)]
    public string AllowedMimeTypes { get; set; } = string.Empty;

    public long MaxSizeBytes { get; set; } = MediaUploadLimits.MaxSizeBytes;

    public int? MinWidth { get; set; }

    public int? MaxWidth { get; set; }

    public int? MinHeight { get; set; }

    public int? MaxHeight { get; set; }

    public int MaxFilesPerRequest { get; set; } = 1;

    public bool AllowMultiple { get; set; }

    public bool RequireApproval { get; set; }

    public Guid? DefaultCategoryId { get; set; }

    public MediaAccessLevel DefaultAccessLevel { get; set; } = MediaAccessLevel.Public;

    /// <summary>پوشه نسبی مقصد (بازاستفاده از مسیرهای ذخیره‌سازی فعلی).</summary>
    [MaxLength(200)]
    public string StorageTarget { get; set; } = string.Empty;

    public MediaRetentionPolicy RetentionPolicy { get; set; } = MediaRetentionPolicy.None;

    public bool IsActive { get; set; } = true;

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    public DateTime? UpdatedAt { get; set; }
}
