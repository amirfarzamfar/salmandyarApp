using System.Security.Claims;
using Microsoft.AspNetCore.Http;
using Microsoft.EntityFrameworkCore;
using Salmandyar.Application.Common.Interfaces;
using Salmandyar.Application.DTOs.Common;
using Salmandyar.Application.DTOs.MultiTenancy;
using Salmandyar.Application.Services.MultiTenancy;
using Salmandyar.Domain.Entities.MultiTenancy;
using Salmandyar.Infrastructure.Persistence;

namespace Salmandyar.Infrastructure.MultiTenancy.Services;

/// <summary>ثبت و مشاهده رویدادهای حساس سازمانی.</summary>
public sealed class OrganizationAuditService : IOrganizationAuditService
{
    private readonly ApplicationDbContext _db;
    private readonly IHttpContextAccessor _httpContextAccessor;
    private readonly IOrganizationAccessGuard _guard;
    private readonly ITenantContext _tenant;

    public OrganizationAuditService(
        ApplicationDbContext db,
        IHttpContextAccessor httpContextAccessor,
        IOrganizationAccessGuard guard,
        ITenantContext tenant)
    {
        _db = db;
        _httpContextAccessor = httpContextAccessor;
        _guard = guard;
        _tenant = tenant;
    }

    public async Task LogAsync(int? organizationId, string action, string? entityName, string? entityId, string? description,
        bool isImpersonation = false, string? impersonationReason = null, string? metadataJson = null,
        string? userId = null, string? userDisplayName = null)
    {
        var httpContext = _httpContextAccessor.HttpContext;

        var resolvedUserId = userId ?? httpContext?.User?.FindFirstValue(ClaimTypes.NameIdentifier);
        var resolvedName = userDisplayName;
        if (string.IsNullOrWhiteSpace(resolvedName) && httpContext?.User != null)
        {
            var given = httpContext.User.FindFirstValue(ClaimTypes.GivenName);
            var family = httpContext.User.FindFirstValue(ClaimTypes.Surname);
            var full = $"{given} {family}".Trim();
            resolvedName = string.IsNullOrWhiteSpace(full) ? null : full;
        }

        var ip = httpContext?.Connection?.RemoteIpAddress?.ToString();
        var userAgent = httpContext?.Request?.Headers["User-Agent"].ToString();

        _db.OrganizationAuditLogs.Add(new OrganizationAuditLog
        {
            OrganizationId = organizationId,
            UserId = resolvedUserId,
            UserDisplayName = resolvedName,
            Action = action,
            EntityName = entityName,
            EntityId = entityId,
            Description = description,
            IsImpersonation = isImpersonation,
            ImpersonationReason = impersonationReason,
            IpAddress = ip,
            UserAgent = string.IsNullOrWhiteSpace(userAgent) ? null : userAgent,
            MetadataJson = metadataJson,
            OccurredAt = DateTime.UtcNow
        });

        await _db.SaveChangesAsync();
    }

    public async Task<PagedResponse<OrganizationAuditLogDto>> GetPagedAsync(int? organizationId, OrganizationAuditQueryFilter filter)
    {
        // جداسازی اطلاعات: دسترسی به Audit تنها برای سازمان‌های مجاز کاربر بررسی می‌شود.
        // درخواست بدون مشخص‌کردن سازمان (نمای سراسری) فقط برای Super Admin مجاز است.
        if (organizationId.HasValue)
        {
            await _guard.EnsureAccessAsync(organizationId.Value);
        }
        else if (!_tenant.IsSuperAdmin)
        {
            throw new OrganizationAccessDeniedException("مشاهده فعالیت‌های تمام سازمان‌ها فقط برای مدیر ارشد سامانه مجاز است.");
        }

        var pageNumber = filter.PageNumber < 1 ? 1 : filter.PageNumber;
        var pageSize = filter.PageSize is < 1 or > 200 ? 20 : filter.PageSize;

        var query = _db.OrganizationAuditLogs.AsNoTracking().AsQueryable();

        if (organizationId.HasValue)
        {
            query = query.Where(x => x.OrganizationId == organizationId.Value);
        }

        if (!string.IsNullOrWhiteSpace(filter.Action))
        {
            var action = filter.Action.Trim();
            query = query.Where(x => x.Action == action);
        }

        if (!string.IsNullOrWhiteSpace(filter.EntityName))
        {
            var entityName = filter.EntityName.Trim();
            query = query.Where(x => x.EntityName == entityName);
        }

        if (!string.IsNullOrWhiteSpace(filter.UserId))
        {
            var userId = filter.UserId.Trim();
            query = query.Where(x => x.UserId == userId);
        }

        if (filter.From.HasValue)
        {
            query = query.Where(x => x.OccurredAt >= filter.From.Value);
        }

        if (filter.To.HasValue)
        {
            query = query.Where(x => x.OccurredAt <= filter.To.Value);
        }

        var totalCount = await query.CountAsync();

        var items = await query
            .OrderByDescending(x => x.OccurredAt)
            .Skip((pageNumber - 1) * pageSize)
            .Take(pageSize)
            .Select(x => new OrganizationAuditLogDto
            {
                Id = x.Id,
                OrganizationId = x.OrganizationId,
                OrganizationName = x.OrganizationId != null
                    ? _db.Organizations.Where(o => o.Id == x.OrganizationId).Select(o => o.Name).FirstOrDefault()
                    : null,
                UserId = x.UserId,
                UserDisplayName = x.UserDisplayName,
                Action = x.Action,
                EntityName = x.EntityName,
                EntityId = x.EntityId,
                Description = x.Description,
                IsImpersonation = x.IsImpersonation,
                ImpersonationReason = x.ImpersonationReason,
                IpAddress = x.IpAddress,
                OccurredAt = x.OccurredAt
            })
            .ToListAsync();

        return new PagedResponse<OrganizationAuditLogDto>
        {
            Items = items,
            TotalCount = totalCount,
            PageNumber = pageNumber,
            PageSize = pageSize
        };
    }
}
