using Microsoft.EntityFrameworkCore;
using Salmandyar.Application.Common.Interfaces;
using Salmandyar.Domain.Constants;
using Salmandyar.Domain.Enums;
using Salmandyar.Infrastructure.Persistence;

namespace Salmandyar.Infrastructure.MultiTenancy;

/// <summary>
/// محافظ دسترسی به محدوده سازمان.
/// تمام سرویس‌ها پیش از دسترسی به داده سازمانی این محافظ را فراخوانی می‌کنند.
/// </summary>
public sealed class OrganizationAccessGuard : IOrganizationAccessGuard
{
    private readonly ITenantContext _tenant;
    private readonly ApplicationDbContext _db;

    public OrganizationAccessGuard(ITenantContext tenant, ApplicationDbContext db)
    {
        _tenant = tenant;
        _db = db;
    }

    public int RequireOrganizationContext()
    {
        var organizationId = _tenant.OrganizationId;
        if (!organizationId.HasValue)
        {
            throw new OrganizationAccessDeniedException("سازمان فعال انتخاب نشده است. لطفاً یک سازمان را انتخاب کنید.");
        }

        return organizationId.Value;
    }

    public async Task EnsureAccessAsync(int organizationId, CancellationToken cancellationToken = default)
    {
        if (!_tenant.IsAuthenticated)
        {
            throw new OrganizationAccessDeniedException("برای دسترسی به این بخش باید وارد شوید.");
        }

        // Super Admin به همه سازمان‌ها دسترسی پشتیبانی دارد.
        if (_tenant.IsSuperAdmin)
        {
            return;
        }

        var userId = _tenant.UserId;
        if (string.IsNullOrWhiteSpace(userId))
        {
            throw new OrganizationAccessDeniedException("شناسه کاربر معتبر نیست.");
        }

        // دسترسی فقط از طریق عضویت فعال و تأییدشده در سازمان تعیین می‌شود.
        var hasMembership = await _db.OrganizationMembers
            .AsNoTracking()
            .AnyAsync(m => m.OrganizationId == organizationId
                           && m.UserId == userId
                           && m.Status == OrganizationMemberStatus.Active,
                cancellationToken);

        if (!hasMembership)
        {
            throw new OrganizationAccessDeniedException("شما عضو این سازمان نیستید.");
        }
    }

    public async Task EnsureManageAccessAsync(int organizationId, CancellationToken cancellationToken = default)
    {
        if (_tenant.IsSuperAdmin)
        {
            return;
        }

        var userId = _tenant.UserId;
        if (string.IsNullOrWhiteSpace(userId))
        {
            throw new OrganizationAccessDeniedException("شناسه کاربر معتبر نیست.");
        }

        var membership = await _db.OrganizationMembers
            .AsNoTracking()
            .Where(m => m.OrganizationId == organizationId
                        && m.UserId == userId
                        && m.Status == OrganizationMemberStatus.Active)
            .Select(m => new
            {
                m.IsOwner,
                RoleName = m.OrganizationRole != null ? m.OrganizationRole.Name : null
            })
            .FirstOrDefaultAsync(cancellationToken);

        if (membership == null)
        {
            throw new OrganizationAccessDeniedException("شما عضو این سازمان نیستید.");
        }

        var isManager = membership.IsOwner
                        || string.Equals(membership.RoleName, OrganizationRoleTemplates.Names.Owner, StringComparison.OrdinalIgnoreCase)
                        || string.Equals(membership.RoleName, OrganizationRoleTemplates.Names.Admin, StringComparison.OrdinalIgnoreCase);

        if (!isManager)
        {
            throw new OrganizationAccessDeniedException("برای این عملیات به سطح دسترسی مدیریت سازمان نیاز دارید.");
        }
    }

    public async Task EnsurePermissionAsync(int organizationId, string permission, CancellationToken cancellationToken = default)
    {
        // Super Admin به تمام عملیات سازمانی دسترسی پشتیبانی دارد.
        if (_tenant.IsSuperAdmin)
        {
            return;
        }

        if (string.IsNullOrWhiteSpace(permission))
        {
            throw new OrganizationAccessDeniedException("مجوز درخواستی نامعتبر است.");
        }

        var userId = _tenant.UserId;
        if (string.IsNullOrWhiteSpace(userId))
        {
            throw new OrganizationAccessDeniedException("شناسه کاربر معتبر نیست.");
        }

        // مجوز مؤثر عضویت فعال: مجوزهای نقش سازمانی ∪ مجوزهای مستقیم عضویت.
        var membership = await _db.OrganizationMembers
            .AsNoTracking()
            .Where(m => m.OrganizationId == organizationId
                        && m.UserId == userId
                        && m.Status == OrganizationMemberStatus.Active)
            .Select(m => new
            {
                RoleId = m.OrganizationRole != null && m.OrganizationRole.IsActive ? m.OrganizationRoleId : null,
                m.DirectPermissionsCsv
            })
            .FirstOrDefaultAsync(cancellationToken);

        if (membership == null)
        {
            throw new OrganizationAccessDeniedException("شما عضو فعال این سازمان نیستید.");
        }

        if (!string.IsNullOrWhiteSpace(membership.DirectPermissionsCsv)
            && membership.DirectPermissionsCsv
                .Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
                .Any(p => string.Equals(p, permission, StringComparison.OrdinalIgnoreCase)))
        {
            return;
        }

        if (membership.RoleId.HasValue)
        {
            var rolePermissionKeys = await _db.OrganizationRolePermissions
                .AsNoTracking()
                .Where(p => p.OrganizationRoleId == membership.RoleId.Value)
                .Select(p => p.PermissionKey)
                .ToListAsync(cancellationToken);

            if (rolePermissionKeys.Any(p => string.Equals(p, permission, StringComparison.OrdinalIgnoreCase)))
            {
                return;
            }
        }

        throw new OrganizationAccessDeniedException("مجوز لازم برای این عملیات را ندارید.");
    }
}
