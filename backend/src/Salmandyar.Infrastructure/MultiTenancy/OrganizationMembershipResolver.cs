using Microsoft.EntityFrameworkCore;
using Salmandyar.Application.Common.Interfaces;
using Salmandyar.Domain.Enums;
using Salmandyar.Infrastructure.Persistence;

namespace Salmandyar.Infrastructure.MultiTenancy;

/// <summary>
/// محاسبه عضویت‌ها و مجوزهای مؤثر سازمانی کاربر.
/// مجوز مؤثر = مجوزهای نقش سازمانی ∪ مجوزهای مستقیم عضویت.
/// </summary>
public sealed class OrganizationMembershipResolver : IOrganizationMembershipResolver
{
    private readonly ApplicationDbContext _db;

    public OrganizationMembershipResolver(ApplicationDbContext db)
    {
        _db = db;
    }

    public async Task<UserTenantMembership?> GetDefaultMembershipAsync(string userId, CancellationToken cancellationToken = default)
    {
        var memberships = await QueryMembershipsAsync(userId, cancellationToken);
        if (memberships.Count == 0)
        {
            return null;
        }

        return memberships.FirstOrDefault(m => m.IsDefault) ?? memberships[0];
    }

    public async Task<UserTenantMembership?> GetMembershipAsync(string userId, int organizationId, CancellationToken cancellationToken = default)
    {
        var memberships = await QueryMembershipsAsync(userId, cancellationToken);
        return memberships.FirstOrDefault(m => m.OrganizationId == organizationId);
    }

    public async Task<IReadOnlyList<UserTenantMembership>> GetAllMembershipsAsync(string userId, CancellationToken cancellationToken = default)
        => await QueryMembershipsAsync(userId, cancellationToken);

    public async Task<IReadOnlyCollection<string>> GetEffectivePermissionsAsync(string userId, int organizationId, CancellationToken cancellationToken = default)
    {
        var membership = await GetMembershipAsync(userId, organizationId, cancellationToken);
        return membership?.Permissions ?? Array.Empty<string>();
    }

    private async Task<List<UserTenantMembership>> QueryMembershipsAsync(string userId, CancellationToken cancellationToken)
    {
        var raw = await _db.OrganizationMembers
            .AsNoTracking()
            .Where(m => m.UserId == userId && m.Status != OrganizationMemberStatus.Removed)
            .Select(m => new
            {
                m.OrganizationId,
                OrganizationName = m.Organization.Name,
                OrganizationSlug = m.Organization.Slug,
                OrganizationStatus = m.Organization.Status,
                m.IsOwner,
                m.IsDefault,
                m.Status,
                RoleName = m.OrganizationRole != null ? m.OrganizationRole.Name : null,
                RoleDisplayName = m.OrganizationRole != null ? m.OrganizationRole.Name : null,
                RolePermissions = m.OrganizationRole != null && m.OrganizationRole.IsActive
                    ? m.OrganizationRole.Permissions.Select(p => p.PermissionKey).ToList()
                    : new List<string>(),
                m.DirectPermissionsCsv
            })
            .ToListAsync(cancellationToken);

        var result = new List<UserTenantMembership>(raw.Count);
        foreach (var item in raw)
        {
            var permissions = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
            foreach (var permission in item.RolePermissions)
            {
                if (!string.IsNullOrWhiteSpace(permission))
                {
                    permissions.Add(permission);
                }
            }

            if (!string.IsNullOrWhiteSpace(item.DirectPermissionsCsv))
            {
                foreach (var permission in item.DirectPermissionsCsv.Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries))
                {
                    permissions.Add(permission);
                }
            }

            result.Add(new UserTenantMembership(
                item.OrganizationId,
                item.OrganizationName,
                item.OrganizationSlug,
                item.RoleName,
                item.RoleDisplayName,
                item.IsOwner,
                item.IsDefault,
                permissions.OrderBy(p => p, StringComparer.OrdinalIgnoreCase).ToList()));
        }

        return result;
    }
}
