using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Salmandyar.Application.DTOs.MultiTenancy;
using Salmandyar.Application.Services.MultiTenancy;

namespace Salmandyar.API.Controllers.MultiTenancy;

/// <summary>مدیریت ماژول‌های سازمان (Feature Entitlement).</summary>
[Route("api/admin/organizations/{organizationId:int}/modules")]
[ApiController]
[Authorize]
public class OrganizationModulesController : ControllerBase
{
    private readonly IModuleEntitlementService _modules;

    public OrganizationModulesController(IModuleEntitlementService modules)
    {
        _modules = modules;
    }

    [HttpGet]
    public async Task<ActionResult> GetModules(int organizationId)
        => Ok(await _modules.GetOrganizationModulesAsync(organizationId));

    /// <summary>تغییر وضعیت ماژول فقط توسط Super Admin مجاز است (سازمان‌ها лишь مشاهده می‌کنند).</summary>
    [HttpPut("{moduleKey}")]
    [Authorize(Roles = Salmandyar.Domain.Constants.Roles.SuperAdmin)]
    public async Task<ActionResult<OrganizationModuleStateDto>> SetModule(int organizationId, string moduleKey, [FromBody] SetModuleStateDto dto)
        => Ok(await _modules.SetModuleStateAsync(organizationId, moduleKey, dto, CurrentUserId));

    private string CurrentUserId => User.FindFirst(System.Security.Claims.ClaimTypes.NameIdentifier)?.Value ?? string.Empty;
}

/// <summary>کاتالوگ ماژول‌های ممکن (سراسری).</summary>
[Route("api/admin/modules")]
[ApiController]
[Authorize]
public class ModuleCatalogController : ControllerBase
{
    private readonly IModuleEntitlementService _modules;

    public ModuleCatalogController(IModuleEntitlementService modules)
    {
        _modules = modules;
    }

    [HttpGet("catalog")]
    public ActionResult GetCatalog() => Ok(_modules.GetModuleCatalog());
}
