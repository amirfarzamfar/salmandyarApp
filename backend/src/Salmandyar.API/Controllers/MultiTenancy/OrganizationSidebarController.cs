using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Salmandyar.Application.Common.Interfaces;
using Salmandyar.Application.DTOs.MultiTenancy;
using Salmandyar.Application.Services.MultiTenancy;
using Salmandyar.Domain.Constants;

namespace Salmandyar.API.Controllers.MultiTenancy;

/// <summary>مدیریت آیتم‌های نوار ابزار کناری پنل ادمین هر سازمان (توسط Super Admin).</summary>
[Route("api/admin/organizations/{organizationId:int}/sidebar")]
[ApiController]
[Authorize(Roles = Roles.SuperAdmin)]
public class OrganizationSidebarController : ControllerBase
{
    private readonly ISidebarEntitlementService _sidebar;

    public OrganizationSidebarController(ISidebarEntitlementService sidebar)
    {
        _sidebar = sidebar;
    }

    [HttpGet]
    public async Task<ActionResult> GetSidebar(int organizationId)
        => Ok(await _sidebar.GetOrganizationSidebarAsync(organizationId));

    [HttpPut("{itemKey}")]
    public async Task<ActionResult<OrganizationSidebarItemStateDto>> SetItem(int organizationId, string itemKey, [FromBody] SetSidebarItemStateDto dto)
        => Ok(await _sidebar.SetSidebarItemStateAsync(organizationId, itemKey, dto, CurrentUserId));

    private string CurrentUserId => User.FindFirst(System.Security.Claims.ClaimTypes.NameIdentifier)?.Value ?? string.Empty;
}

/// <summary>آیتم‌های فعال نوار ابزار کناری برای سازمان فعال کاربر جاری (مورد استفاده سایدبار فرانت‌اند).</summary>
[Route("api/tenant/sidebar")]
[ApiController]
[Authorize]
public class TenantSidebarController : ControllerBase
{
    private readonly ISidebarEntitlementService _sidebar;
    private readonly ITenantContext _tenant;

    public TenantSidebarController(ISidebarEntitlementService sidebar, ITenantContext tenant)
    {
        _sidebar = sidebar;
        _tenant = tenant;
    }

    [HttpGet]
    public async Task<ActionResult> GetMySidebar()
    {
        // بدون سازمان فعال: محدودیتی اعمال نمی‌شود و همه آیتم‌ها برگردانده می‌شوند.
        if (_tenant.OrganizationId is not int organizationId || organizationId <= 0)
        {
            return Ok(SidebarItems.AllKeys);
        }

        return Ok(await _sidebar.GetEnabledSidebarKeysAsync(organizationId));
    }

    /// <summary>
    /// درخت کامل ماژول‌های اکوسیستم ادمین (آیتم‌ها و زیرمنوها) به همراه وضعیت فعال/غیرفعال برای سازمان جاری.
    /// فقط برای مشاهده در پنل سازمان است و امکان تغییر وضعیت ندارد.
    /// </summary>
    [HttpGet("/api/tenant/modules")]
    public async Task<ActionResult> GetMyModules()
    {
        var organizationId = _tenant.OrganizationId is int id && id > 0 ? id : 0;
        return Ok(await _sidebar.GetOrganizationSidebarAsync(organizationId));
    }
}
