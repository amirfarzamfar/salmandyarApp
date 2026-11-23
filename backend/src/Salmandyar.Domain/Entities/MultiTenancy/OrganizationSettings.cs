namespace Salmandyar.Domain.Entities.MultiTenancy;

/// <summary>تنظیمات اختصاصی هر سازمان.</summary>
public class OrganizationSettings
{
    public int Id { get; set; }
    public int OrganizationId { get; set; }
    public virtual Organization Organization { get; set; } = null!;

    public string DefaultCulture { get; set; } = "fa-IR";
    public string TimeZone { get; set; } = "Asia/Tehran";
    public bool AllowPublicRegistration { get; set; } = true;
    public bool AutoApprovePatients { get; set; } = true;
    public bool EnforceTwoFactorForAdmins { get; set; }
    public int DefaultAppointmentDurationMinutes { get; set; } = 30;
    public string? CustomFieldJson { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
}
