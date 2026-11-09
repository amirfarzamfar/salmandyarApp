using System.ComponentModel.DataAnnotations;
using Salmandyar.Domain.Enums;

namespace Salmandyar.Domain.Entities.Media;

/// <summary>
/// تاریخچه درخواست آپلود در گردش کار تأیید. وضعیت نهایی روی MediaFile.ApprovalStatus نگه داشته می‌شود.
/// </summary>
public class MediaUploadRequest
{
    public Guid Id { get; set; } = Guid.NewGuid();

    public Guid MediaFileId { get; set; }

    public virtual MediaFile MediaFile { get; set; } = null!;

    public Guid? PolicyId { get; set; }

    public string? RequestedByUserId { get; set; }

    [MaxLength(200)]
    public string? RequestedByName { get; set; }

    public DateTime RequestedAt { get; set; } = DateTime.UtcNow;

    public MediaApprovalStatus Status { get; set; } = MediaApprovalStatus.Pending;

    public int Priority { get; set; }

    public string? ReviewedByUserId { get; set; }

    [MaxLength(200)]
    public string? ReviewedByName { get; set; }

    public DateTime? ReviewedAt { get; set; }

    [MaxLength(500)]
    public string? ReviewNote { get; set; }

    [MaxLength(500)]
    public string? RejectReason { get; set; }
}
