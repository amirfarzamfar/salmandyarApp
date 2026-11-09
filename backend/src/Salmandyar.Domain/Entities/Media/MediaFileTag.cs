namespace Salmandyar.Domain.Entities.Media;

/// <summary>جدول واسط رابطه چند‑به‑چند بین فایل رسانه و برچسب.</summary>
public class MediaFileTag
{
    public Guid MediaFileId { get; set; }

    public virtual MediaFile MediaFile { get; set; } = null!;

    public Guid MediaTagId { get; set; }

    public virtual MediaTag MediaTag { get; set; } = null!;
}
