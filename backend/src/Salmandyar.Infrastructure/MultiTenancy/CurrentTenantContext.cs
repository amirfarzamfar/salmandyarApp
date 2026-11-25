using System.Security.Claims;
using Microsoft.AspNetCore.Http;
using Salmandyar.Application.Common.Interfaces;
using Salmandyar.Domain.Constants;

namespace Salmandyar.Infrastructure.MultiTenancy;

/// <summary>
/// پیاده‌سازی Context سازمان فعال بر اساس Claimهای توکن درخواست جاری.
/// این کلاس هرگز OrganizationId را از Query/Body نمی‌خواند.
/// </summary>
public sealed class CurrentTenantContext : ITenantContext
{
    private readonly IHttpContextAccessor _httpContextAccessor;

    public CurrentTenantContext(IHttpContextAccessor httpContextAccessor)
    {
        _httpContextAccessor = httpContextAccessor;
    }

    private ClaimsPrincipal? Principal => _httpContextAccessor.HttpContext?.User;

    public string? UserId => Principal?.FindFirstValue(ClaimTypes.NameIdentifier);

    public bool IsAuthenticated => Principal?.Identity?.IsAuthenticated == true;

    public int? OrganizationId
    {
        get
        {
            var raw = Principal?.FindFirstValue(TenantClaims.OrganizationId);
            return int.TryParse(raw, out var id) && id > 0 ? id : null;
        }
    }

    public string? OrganizationSlug => Principal?.FindFirstValue(TenantClaims.OrganizationSlug);

    public string? OrganizationRole => Principal?.FindFirstValue(TenantClaims.OrganizationRole);

    public bool IsSuperAdmin => Principal?.IsInRole(Roles.SuperAdmin) == true;

    public bool HasOrganizationContext => OrganizationId.HasValue;

    public bool IsImpersonating => Principal?.FindFirstValue(TenantClaims.Impersonation) == "1";

    public string? ImpersonationReason => Principal?.FindFirstValue(TenantClaims.ImpersonationReason);
}
