using Salmandyar.Domain.Enums;

namespace Salmandyar.Domain.Entities.MultiTenancy;

/// <summary>
/// سازمان (Tenant) — هر مؤسسه/مرکز درمانی یک Organization است.
/// تمام داده‌های عملیاتی از طریق OrganizationId به سازمان متصل می‌شوند.
/// </summary>
public class Organization
{
    public int Id { get; set; }

    public string Name { get; set; } = string.Empty;

    /// <summary>شناسه یکتای انگلیسی برای استفاده در URL و برندینگ.</summary>
    public string Slug { get; set; } = string.Empty;

    public OrganizationType Type { get; set; } = OrganizationType.Other;

    public OrganizationStatus Status { get; set; } = OrganizationStatus.PendingApproval;

    public string? City { get; set; }
    public string? Province { get; set; }
    public string? Address { get; set; }
    public string? ContactEmail { get; set; }
    public string? ContactPhone { get; set; }
    public string? Description { get; set; }
    public string? RegistrationNumber { get; set; }

    /// <summary>کاربر مالک/مدیر اصلی سازمان.</summary>
    public string? OwnerUserId { get; set; }
    public virtual User? OwnerUser { get; set; }

    public bool IsActive { get; set; } = true;

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
    public DateTime? ApprovedAt { get; set; }
    public string? ApprovedByUserId { get; set; }
    public DateTime? SuspendedAt { get; set; }
    public string? SuspensionReason { get; set; }
    public DateTime? RejectedAt { get; set; }
    public string? RejectionReason { get; set; }

    public virtual OrganizationSettings? Settings { get; set; }
    public virtual OrganizationBranding? Branding { get; set; }
    public virtual ICollection<OrganizationMember> Members { get; set; } = new List<OrganizationMember>();
    public virtual ICollection<OrganizationRole> Roles { get; set; } = new List<OrganizationRole>();
    public virtual ICollection<OrganizationInvitation> Invitations { get; set; } = new List<OrganizationInvitation>();
    public virtual ICollection<OrganizationModuleOverride> ModuleOverrides { get; set; } = new List<OrganizationModuleOverride>();
    public virtual ICollection<OrganizationSidebarOverride> SidebarOverrides { get; set; } = new List<OrganizationSidebarOverride>();
    public virtual ICollection<OrganizationSubscription> Subscriptions { get; set; } = new List<OrganizationSubscription>();
    public virtual ICollection<PatientOrganization> PatientLinks { get; set; } = new List<PatientOrganization>();
    public virtual ICollection<EmployeeOrganization> EmployeeLinks { get; set; } = new List<EmployeeOrganization>();
}
