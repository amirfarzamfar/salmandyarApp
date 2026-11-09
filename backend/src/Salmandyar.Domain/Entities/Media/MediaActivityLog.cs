using System.ComponentModel.DataAnnotations;
using Salmandyar.Domain.Enums;

namespace Salmandyar.Domain.Entities.Media;

/// <summary>
/// لاگ فعالیت رسانه. محتوای حساس یا مسیر فیزیکی هرگز در این رکورد ثبت نمی‌شود.
/// </summary>
public class MediaActivityLog
{
    public Guid Id { get; set; } = Guid.NewGuid();

    public Guid? MediaFileId { get; set; }

    public MediaActivityAction Action { get; set; }

    public string? UserId { get; set; }

    [MaxLength(200)]
    public string? UserName { get; set; }

    public DateTime OccurredAt { get; set; } = DateTime.UtcNow;

    [MaxLength(64)]
    public string? IpAddress { get; set; }

    [MaxLength(400)]
    public string? UserAgent { get; set; }

    [MaxLength(60)]
    public string? EntityType { get; set; }

    [MaxLength(64)]
    public string? EntityId { get; set; }

    /// <summary>JSON مقدار قبلی — فقط فیلدهای غیرحساس.</summary>
    public string? OldValueJson { get; set; }

    /// <summary>JSON مقدار جدید — فقط فیلدهای غیرحساس.</summary>
    public string? NewValueJson { get; set; }

    public MediaActivityResult Result { get; set; } = MediaActivityResult.Success;

    [MaxLength(500)]
    public string? Reason { get; set; }
}
