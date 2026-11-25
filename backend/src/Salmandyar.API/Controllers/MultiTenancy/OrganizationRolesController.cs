using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Salmandyar.Application.DTOs.MultiTenancy;
using Salmandyar.Application.Services.MultiTenancy;

namespace Salmandyar.API.Controllers.MultiTenancy;

/// <summary>مدیریت نقش‌ها و مجوزهای سازمان.</summary>
[Route("api/admin/organizations/{organizationId:int}/roles")]
[ApiController]
[Authorize]
public class OrganizationRolesController : ControllerBase
{
    private readonly IOrganizationRoleService _roles;

    public OrganizationRolesController(IOrganizationRoleService roles)
    {
        _roles = roles;
    }

    [HttpGet]
    public async Task<ActionResult> GetRoles(int organizationId)
        => Ok(await _roles.GetRolesAsync(organizationId));

    [HttpGet("{roleId:int}")]
    public async Task<ActionResult<OrganizationRoleDto>> GetRole(int organizationId, int roleId)
    {
        var role = await _roles.GetRoleAsync(organizationId, roleId);
        return role == null ? NotFound(new { error = "نقش یافت نشد." }) : Ok(role);
    }

    [HttpPost]
    public async Task<ActionResult<OrganizationRoleDto>> Create(int organizationId, [FromBody] UpsertOrganizationRoleDto dto)
        => StatusCode(StatusCodes.Status201Created, await _roles.CreateRoleAsync(organizationId, dto, CurrentUserId));

    [HttpPut("{roleId:int}")]
    public async Task<ActionResult<OrganizationRoleDto>> Update(int organizationId, int roleId, [FromBody] UpsertOrganizationRoleDto dto)
        => Ok(await _roles.UpdateRoleAsync(organizationId, roleId, dto, CurrentUserId));

    [HttpDelete("{roleId:int}")]
    public async Task<IActionResult> Delete(int organizationId, int roleId)
    {
        await _roles.DeleteRoleAsync(organizationId, roleId, CurrentUserId);
        return NoContent();
    }

    private string CurrentUserId => User.FindFirst(System.Security.Claims.ClaimTypes.NameIdentifier)?.Value ?? string.Empty;
}

/// <summary>کاتالوگ مجوزهای قابل تخصیص (سراسری).</summary>
[Route("api/admin/permissions")]
[ApiController]
[Authorize]
public class PermissionCatalogController : ControllerBase
{
    private readonly IOrganizationRoleService _roles;

    public PermissionCatalogController(IOrganizationRoleService roles)
    {
        _roles = roles;
    }

    [HttpGet("catalog")]
    public ActionResult<PermissionCatalogDto> GetCatalog() => Ok(_roles.GetPermissionCatalog());
}
