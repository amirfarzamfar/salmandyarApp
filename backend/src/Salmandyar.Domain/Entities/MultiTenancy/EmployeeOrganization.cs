using Salmandyar.Domain.Enums;

namespace Salmandyar.Domain.Entities.MultiTenancy;

/// <summary>
/// موجودیت واسط ارتباط پرسنل (User) با سازمان.
/// یک پرسنل می‌تواند در چند سازمان فعالیت کند؛ نقش و سوابق در هر سازمان مستقل است.
/// این جدول با OrganizationMember متفاوت است: OrganizationMember دسترسی/نقش پنل را نگه می‌دارد،
/// این جدول سابقه همکاری شغلی (پرسنلی) را ثبت می‌کند.
/// </summary>
public class EmployeeOrganization
{
    public int Id { get; set; }

    public int OrganizationId { get; set; }
    public virtual Organization Organization { get; set; } = null!;

    public string UserId { get; set; } = string.Empty;
    public virtual User User { get; set; } = null!;

    /// <summary>کد پرسنلی در محدوده همان سازمان.</summary>
    public string? EmployeeCode { get; set; }

    /// <summary>سمت/عنوان شغلی در این سازمان.</summary>
    public string? JobTitle { get; set; }

    /// <summary>بخش/دپارتمان.</summary>
    public string? Department { get; set; }

    public EmployeeCollaborationStatus Status { get; set; } = EmployeeCollaborationStatus.Active;

    /// <summary>نوع همکاری (تمام‌وقت/پاره‌وقت/قراردادی ...).</summary>
    public string? EmploymentType { get; set; }

    public DateTime JoinedAt { get; set; } = DateTime.UtcNow;
    public DateTime? LeftAt { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
}
