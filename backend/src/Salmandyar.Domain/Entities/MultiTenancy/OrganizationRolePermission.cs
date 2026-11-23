namespace Salmandyar.Domain.Entities.MultiTenancy;

/// <summary>اتصال نقش سازمانی به یک مجوز (کلید مجوز از Salmandyar.Domain.Constants.Permissions).</summary>
public class OrganizationRolePermission
{
    public int Id { get; set; }

    public int OrganizationRoleId { get; set; }
    public virtual OrganizationRole OrganizationRole { get; set; } = null!;

    /// <summary>کلید مجوز. مثال: patients.view</summary>
    public string PermissionKey { get; set; } = string.Empty;

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}
