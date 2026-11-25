using Microsoft.EntityFrameworkCore;
using Salmandyar.Application.Common.Interfaces;
using Salmandyar.Application.DTOs.MultiTenancy;
using Salmandyar.Application.Services.MultiTenancy;
using Salmandyar.Domain.Constants;
using Salmandyar.Domain.Entities.MultiTenancy;
using Salmandyar.Infrastructure.Persistence;

namespace Salmandyar.Infrastructure.MultiTenancy.Services;

/// <summary>مدیریت نقش‌ها و مجوزهای اختصاصی هر سازمان.</summary>
public sealed class OrganizationRoleService : IOrganizationRoleService
{
    private readonly ApplicationDbContext _db;
    private readonly IOrganizationAccessGuard _guard;
    private readonly IOrganizationAuditService _audit;
    private readonly ITenantContext _tenant;

    public OrganizationRoleService(
        ApplicationDbContext db,
        IOrganizationAccessGuard guard,
        IOrganizationAuditService audit,
        ITenantContext tenant)
    {
        _db = db;
        _guard = guard;
        _audit = audit;
        _tenant = tenant;
    }

    public async Task<IReadOnlyList<OrganizationRoleDto>> GetRolesAsync(int organizationId)
    {
        await _guard.EnsureAccessAsync(organizationId);

        var roles = await _db.OrganizationRoles
            .AsNoTracking()
            .Where(r => r.OrganizationId == organizationId)
            .OrderBy(r => r.SortOrder)
            .ThenBy(r => r.Id)
            .Select(r => new
            {
                r.Id,
                r.Name,
                r.Description,
                r.IsSystem,
                r.IsDefault,
                r.IsActive,
                r.SortOrder,
                MemberCount = r.Members.Count(m => m.Status == Domain.Enums.OrganizationMemberStatus.Active),
                Permissions = r.Permissions.Select(p => p.PermissionKey).ToList()
            })
            .ToListAsync();

        return roles.Select(r => new OrganizationRoleDto
        {
            Id = r.Id,
            Name = r.Name,
            DisplayName = ResolveDisplayName(r.Name),
            Description = r.Description,
            IsSystem = r.IsSystem,
            IsDefault = r.IsDefault,
            IsActive = r.IsActive,
            SortOrder = r.SortOrder,
            MemberCount = r.MemberCount,
            Permissions = r.Permissions.OrderBy(p => p, StringComparer.OrdinalIgnoreCase).ToList()
        }).ToList();
    }

    public async Task<OrganizationRoleDto?> GetRoleAsync(int organizationId, int roleId)
    {
        await _guard.EnsureAccessAsync(organizationId);

        var role = await _db.OrganizationRoles
            .AsNoTracking()
            .Where(r => r.Id == roleId && r.OrganizationId == organizationId)
            .Select(r => new OrganizationRoleDto
            {
                Id = r.Id,
                Name = r.Name,
                Description = r.Description,
                IsSystem = r.IsSystem,
                IsDefault = r.IsDefault,
                IsActive = r.IsActive,
                SortOrder = r.SortOrder,
                Permissions = r.Permissions.Select(p => p.PermissionKey).ToList()
            })
            .FirstOrDefaultAsync();

        if (role == null)
        {
            return null;
        }

        role.DisplayName = ResolveDisplayName(role.Name);
        return role;
    }

    public async Task<OrganizationRoleDto> CreateRoleAsync(int organizationId, UpsertOrganizationRoleDto dto, string actorUserId)
    {
        await _guard.EnsureManageAccessAsync(organizationId);
        await _guard.EnsurePermissionAsync(organizationId, OrganizationPermissions.Organization.ManageRoles);

        var name = (dto.Name ?? string.Empty).Trim();
        if (string.IsNullOrWhiteSpace(name))
        {
            throw new InvalidOperationException("نام نقش الزامی است.");
        }

        var normalized = name.ToUpperInvariant();
        var exists = await _db.OrganizationRoles
            .AnyAsync(r => r.OrganizationId == organizationId && r.NormalizedName == normalized);

        if (exists)
        {
            throw new InvalidOperationException("نقشی با این نام در سازمان وجود دارد.");
        }

        var role = new OrganizationRole
        {
            OrganizationId = organizationId,
            Name = name,
            NormalizedName = normalized,
            Description = dto.Description,
            IsSystem = false,
            IsDefault = dto.IsDefault,
            IsActive = dto.IsActive,
            SortOrder = dto.SortOrder,
            CreatedAt = DateTime.UtcNow,
            UpdatedAt = DateTime.UtcNow
        };

        ApplyPermissions(role, dto.Permissions);

        if (dto.IsDefault)
        {
            await ClearOtherDefaultsAsync(organizationId, null);
        }

        _db.OrganizationRoles.Add(role);
        await _db.SaveChangesAsync();

        await _audit.LogAsync(organizationId, "Create", "OrganizationRole", role.Id.ToString(),
            $"ایجاد نقش «{role.Name}»", userId: actorUserId);

        return (await GetRoleAsync(organizationId, role.Id))!;
    }

    public async Task<OrganizationRoleDto> UpdateRoleAsync(int organizationId, int roleId, UpsertOrganizationRoleDto dto, string actorUserId)
    {
        await _guard.EnsureManageAccessAsync(organizationId);
        await _guard.EnsurePermissionAsync(organizationId, OrganizationPermissions.Organization.ManageRoles);

        var role = await _db.OrganizationRoles
            .Include(r => r.Permissions)
            .FirstOrDefaultAsync(r => r.Id == roleId && r.OrganizationId == organizationId)
            ?? throw new KeyNotFoundException("نقش یافت نشد.");

        if (role.IsSystem && !string.Equals(role.Name, dto.Name, StringComparison.OrdinalIgnoreCase) && role.Name == OrganizationRoleTemplates.Names.Owner)
        {
            throw new InvalidOperationException("نقش مالک سازمان قابل تغییر نام نیست.");
        }

        if (!role.IsSystem)
        {
            var newName = (dto.Name ?? string.Empty).Trim();
            if (string.IsNullOrWhiteSpace(newName))
            {
                throw new InvalidOperationException("نام نقش الزامی است.");
            }

            var normalized = newName.ToUpperInvariant();
            var duplicate = await _db.OrganizationRoles
                .AnyAsync(r => r.OrganizationId == organizationId && r.NormalizedName == normalized && r.Id != roleId);
            if (duplicate)
            {
                throw new InvalidOperationException("نقشی با این نام در سازمان وجود دارد.");
            }

            role.Name = newName;
            role.NormalizedName = normalized;
        }

        role.Description = dto.Description ?? role.Description;
        role.IsActive = dto.IsActive;
        role.SortOrder = dto.SortOrder;
        role.UpdatedAt = DateTime.UtcNow;

        role.Permissions.Clear();
        ApplyPermissions(role, dto.Permissions);

        if (dto.IsDefault && !role.IsSystem)
        {
            await ClearOtherDefaultsAsync(organizationId, roleId);
        }

        role.IsDefault = dto.IsDefault;

        await _db.SaveChangesAsync();

        await _audit.LogAsync(organizationId, "Update", "OrganizationRole", role.Id.ToString(),
            $"ویرایش نقش «{role.Name}»", userId: actorUserId);

        return (await GetRoleAsync(organizationId, role.Id))!;
    }

    public async Task DeleteRoleAsync(int organizationId, int roleId, string actorUserId)
    {
        await _guard.EnsureManageAccessAsync(organizationId);
        await _guard.EnsurePermissionAsync(organizationId, OrganizationPermissions.Organization.ManageRoles);

        var role = await _db.OrganizationRoles
            .Include(r => r.Permissions)
            .Include(r => r.Members)
            .FirstOrDefaultAsync(r => r.Id == roleId && r.OrganizationId == organizationId)
            ?? throw new KeyNotFoundException("نقش یافت نشد.");

        if (role.IsSystem)
        {
            throw new InvalidOperationException("نقش‌های سیستمی قابل حذف نیستند.");
        }

        var hasMembers = role.Members.Any(m => m.Status != Domain.Enums.OrganizationMemberStatus.Removed);
        if (hasMembers)
        {
            throw new InvalidOperationException("این نقش به یک یا چند عضو اختصاص یافته است و قابل حذف نیست.");
        }

        _db.OrganizationRolePermissions.RemoveRange(role.Permissions);
        _db.OrganizationRoles.Remove(role);
        await _db.SaveChangesAsync();

        await _audit.LogAsync(organizationId, "Delete", "OrganizationRole", roleId.ToString(),
            $"حذف نقش «{role.Name}»", userId: actorUserId);
    }

    public PermissionCatalogDto GetPermissionCatalog()
    {
        var groups = OrganizationPermissions.Catalog
            .GroupBy(p => p.Group)
            .Select(g => new PermissionGroupDto
            {
                Group = g.Key,
                DisplayName = ResolveGroupDisplayName(g.Key),
                Description = null,
                Permissions = g.Select(p => new PermissionItemDto
                {
                    Key = p.Key,
                    DisplayName = string.IsNullOrWhiteSpace(p.DisplayName) ? p.Key : p.DisplayName
                }).ToList()
            })
            .OrderBy(g => ResolveGroupSortOrder(g.Group))
            .ToList();

        return new PermissionCatalogDto { Groups = groups };
    }

    private static void ApplyPermissions(OrganizationRole role, IEnumerable<string>? permissions)
    {
        if (permissions == null)
        {
            return;
        }

        var allowed = new HashSet<string>(OrganizationPermissions.Assignable, StringComparer.OrdinalIgnoreCase);
        foreach (var permission in permissions
                     .Where(p => !string.IsNullOrWhiteSpace(p))
                     .Distinct(StringComparer.OrdinalIgnoreCase))
        {
            // فقط مجوزهای سطح سازمان قابل تخصیص هستند؛ هرگز نمی‌توان دسترسی Super Admin ساخت.
            if (!allowed.Contains(permission))
            {
                continue;
            }

            role.Permissions.Add(new OrganizationRolePermission { PermissionKey = permission });
        }
    }

    private async Task ClearOtherDefaultsAsync(int organizationId, int? exceptRoleId)
    {
        var others = await _db.OrganizationRoles
            .Where(r => r.OrganizationId == organizationId && r.IsDefault && (exceptRoleId == null || r.Id != exceptRoleId))
            .ToListAsync();

        foreach (var role in others)
        {
            role.IsDefault = false;
        }
    }

    private static string ResolveDisplayName(string name)
    {
        if (OrganizationRoleTemplates.ByName.TryGetValue(name, out var template))
        {
            return template.DisplayName;
        }

        return name;
    }

    private static string ResolveGroupDisplayName(string group)
    {
        if (group == "organization")
        {
            return "مدیریت سازمان";
        }

        return OrganizationModules.ByKey.TryGetValue(group, out var module) ? module.DisplayName : group;
    }

    private static int ResolveGroupSortOrder(string group)
    {
        if (group == "organization")
        {
            return -1;
        }

        return OrganizationModules.ByKey.TryGetValue(group, out var module) ? module.SortOrder : 999;
    }
}
