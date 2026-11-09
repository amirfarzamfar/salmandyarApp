using System.ComponentModel.DataAnnotations;
using Salmandyar.Domain.Enums;

namespace Salmandyar.Domain.Entities.Media;

/// <summary>
/// رکورد مرکزی متادیتای هر فایل رسانه. این موجودیت صرفاً «حاکمیت و متادیتا» است و
/// فایل فیزیکی همان‌جا که زیرساخت فعلی ذخیره می‌کند باقی می‌ماند.
/// </summary>
public class MediaFile
{
    public Guid Id { get; set; } = Guid.NewGuid();

    /// <summary>نام فایل ذخیره‌شده روی دیسک (GUID + پسوند).</summary>
    [MaxLength(260)]
    public string FileName { get; set; } = string.Empty;

    [MaxLength(260)]
    public string OriginalFileName { get; set; } = string.Empty;

    [MaxLength(16)]
    public string Extension { get; set; } = string.Empty;

    /// <summary>MIME تأییدشده بر اساس Magic Bytes.</summary>
    [MaxLength(128)]
    public string MimeType { get; set; } = string.Empty;

    public long SizeBytes { get; set; }

    /// <summary>هش SHA-256 محتوای فایل — مبنای تشخیص فایل تکراری.</summary>
    [MaxLength(64)]
    public string Sha256Hash { get; set; } = string.Empty;

    public int? Width { get; set; }

    public int? Height { get; set; }

    [MaxLength(200)]
    public string? Title { get; set; }

    [MaxLength(300)]
    public string? AltText { get; set; }

    [MaxLength(1000)]
    public string? Description { get; set; }

    public MediaAccessLevel AccessLevel { get; set; } = MediaAccessLevel.Public;

    public MediaApprovalStatus ApprovalStatus { get; set; } = MediaApprovalStatus.Approved;

    [MaxLength(500)]
    public string? ReviewNote { get; set; }

    [MaxLength(500)]
    public string? RejectReason { get; set; }

    public string? ReviewedByUserId { get; set; }

    [MaxLength(200)]
    public string? ReviewedByName { get; set; }

    public DateTime? ReviewedAt { get; set; }

    public Guid? CategoryId { get; set; }

    public virtual MediaCategory? Category { get; set; }

    public string? UploadedByUserId { get; set; }

    [MaxLength(200)]
    public string? UploadedByName { get; set; }

    public DateTime UploadedAt { get; set; } = DateTime.UtcNow;

    public DateTime? UpdatedAt { get; set; }

    public string? UpdatedByUserId { get; set; }

    [MaxLength(32)]
    public string StorageProvider { get; set; } = "Local";

    /// <summary>مسیر نسبی فیزیکی فایل — صرفاً داخلی و هرگز به کلاینت افشا نمی‌شود.</summary>
    [MaxLength(500)]
    public string StoragePath { get; set; } = string.Empty;

    /// <summary>فقط برای فایل‌های Public پر می‌شود؛ برای Private خالی می‌ماند.</summary>
    [MaxLength(500)]
    public string? PublicUrl { get; set; }

    public MediaSourceType Source { get; set; } = MediaSourceType.AdminUpload;

    public bool IsClinicalSensitive { get; set; }

    /// <summary>در صورت تشخیص تکرار، به رکورد اصلی ارجاع می‌دهد.</summary>
    public Guid? IsDuplicateOfMediaId { get; set; }

    public virtual MediaFile? IsDuplicateOf { get; set; }

    public Guid? ReplacedByMediaId { get; set; }

    public Guid? ReplacedFromMediaId { get; set; }

    public int Version { get; set; } = 1;

    public MediaRetentionPolicy RetentionPolicy { get; set; } = MediaRetentionPolicy.None;

    public DateTime? RetentionUntil { get; set; }

    /// <summary>تعداد محل‌های استفاده — برای کارایی فیلتر «بدون استفاده».</summary>
    public int UsageCount { get; set; }

    public bool IsDeleted { get; set; }

    public DateTime? DeletedAt { get; set; }

    public string? DeletedByUserId { get; set; }

    public virtual ICollection<MediaFileTag> FileTags { get; set; } = new List<MediaFileTag>();

    public virtual ICollection<MediaUsage> Usages { get; set; } = new List<MediaUsage>();

    public virtual ICollection<MediaVariant> Variants { get; set; } = new List<MediaVariant>();
}
