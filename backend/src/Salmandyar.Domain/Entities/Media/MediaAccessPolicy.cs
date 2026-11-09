using System.ComponentModel.DataAnnotations;
using Salmandyar.Domain.Enums;

namespace Salmandyar.Domain.Entities.Media;

/// <summary>
/// سیاست دسترسی نقش‑محور رسانه. از نقش‌های موجود پروژه استفاده می‌کند و نقش تکراری نمی‌سازد.
/// </summary>
public class MediaAccessPolicy
{
    public Guid Id { get; set; } = Guid.NewGuid();

    [MaxLength(60)]
    public string RoleName { get; set; } = string.Empty;

    public bool CanView { get; set; }

    public bool CanUpload { get; set; }

    public bool CanEdit { get; set; }

    public bool CanDelete { get; set; }

    public bool CanApprove { get; set; }

    public bool CanManagePolicies { get; set; }

    public bool CanManageCategories { get; set; }

    public bool CanViewLogs { get; set; }

    public bool CanViewStorage { get; set; }

    public MediaAccessScope Scope { get; set; } = MediaAccessScope.All;

    public bool IsActive { get; set; } = true;

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    public DateTime? UpdatedAt { get; set; }
}
