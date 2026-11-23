using Salmandyar.Domain.Enums;

namespace Salmandyar.Domain.Entities.MultiTenancy;

/// <summary>
/// عضویت یک کاربر در یک سازمان. یک کاربر می‌تواند در چند سازمان عضو باشد.
/// نقش کاربر در هر سازمان مستقل از سازمان دیگر است.
/// </summary>
public class OrganizationMember
{
    public int Id { get; set; }

    public int OrganizationId { get; set; }
    public virtual Organization Organization { get; set; } = null!;

    public string UserId { get; set; } = string.Empty;
    public virtual User User { get; set; } = null!;

    /// <summary>نقش سازمانی کاربر (در صورت null از نقش پیش‌فرض سازمان استفاده می‌شود).</summary>
    public int? OrganizationRoleId { get; set; }
    public virtual OrganizationRole? OrganizationRole { get; set; }

    /// <summary>عنوان شغلی نمایشی.</summary>
    public string? JobTitle { get; set; }

    public OrganizationMemberStatus Status { get; set; } = OrganizationMemberStatus.Active;

    /// <summary>آیا این کاربر مالک سازمان است؟</summary>
    public bool IsOwner { get; set; }

    /// <summary>آیا سازمان فعال انتخاب‌شده پیش‌فرض این کاربر است؟</summary>
    public bool IsDefault { get; set; }

    public string? InvitedByUserId { get; set; }

    /// <summary>مجوزهای اختصاصی مستقیماً روی این عضویت (فراتر از نقش).</summary>
    public string? DirectPermissionsCsv { get; set; }

    public DateTime JoinedAt { get; set; } = DateTime.UtcNow;
    public DateTime? RemovedAt { get; set; }
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
}
