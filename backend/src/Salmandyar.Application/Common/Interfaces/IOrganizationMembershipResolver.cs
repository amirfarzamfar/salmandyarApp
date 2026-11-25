namespace Salmandyar.Application.Common.Interfaces;

/// <summary>اطلاعات عضویت یک کاربر در یک سازمان به همراه مجوزهای مؤثر.</summary>
public record UserTenantMembership(
    int OrganizationId,
    string OrganizationName,
    string OrganizationSlug,
    string? RoleName,
    string? RoleDisplayName,
    bool IsOwner,
    bool IsDefault,
    IReadOnlyCollection<string> Permissions);

/// <summary>
/// حل‌کننده عضویت سازمانی کاربر؛ تنها منبع معتبر برای تعیین سازمان فعال و مجوزهای سازمانی.
/// </summary>
public interface IOrganizationMembershipResolver
{
    Task<UserTenantMembership?> GetDefaultMembershipAsync(string userId, CancellationToken cancellationToken = default);

    Task<UserTenantMembership?> GetMembershipAsync(string userId, int organizationId, CancellationToken cancellationToken = default);

    Task<IReadOnlyList<UserTenantMembership>> GetAllMembershipsAsync(string userId, CancellationToken cancellationToken = default);

    Task<IReadOnlyCollection<string>> GetEffectivePermissionsAsync(string userId, int organizationId, CancellationToken cancellationToken = default);
}
