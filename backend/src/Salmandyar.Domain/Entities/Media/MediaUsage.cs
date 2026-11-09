using System.ComponentModel.DataAnnotations;

namespace Salmandyar.Domain.Entities.Media;

/// <summary>
/// ردیابی محل استفاده یک فایل رسانه در سایر موجودیت‌ها.
/// ترکیب (MediaFileId, EntityType, EntityId, FieldName) یکتاست تا ارتباط تکراری ثبت نشود.
/// </summary>
public class MediaUsage
{
    public Guid Id { get; set; } = Guid.NewGuid();

    public Guid MediaFileId { get; set; }

    public virtual MediaFile MediaFile { get; set; } = null!;

    /// <summary>نوع موجودیت مصرف‌کننده (Article, ServiceSeoProfile, Training, ...).</summary>
    [MaxLength(60)]
    public string EntityType { get; set; } = string.Empty;

    /// <summary>شناسه رکورد مصرف‌کننده به‌صورت رشته (پشتیبانی از int/string/Guid).</summary>
    [MaxLength(64)]
    public string EntityId { get; set; } = string.Empty;

    /// <summary>نام فیلد مصرف‌کننده (FeaturedImageUrl, HeroImageUrl, Content, ...).</summary>
    [MaxLength(60)]
    public string FieldName { get; set; } = string.Empty;

    /// <summary>عنوان خوانا برای نمایش در پنل.</summary>
    [MaxLength(200)]
    public string? ContextLabel { get; set; }

    [MaxLength(500)]
    public string? ContextUrl { get; set; }

    [MaxLength(200)]
    public string? ContextRoute { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}
