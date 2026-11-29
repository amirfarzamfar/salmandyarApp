using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Salmandyar.Application.DTOs.MultiTenancy;
using Salmandyar.Application.Services.MultiTenancy;

namespace Salmandyar.API.Controllers.MultiTenancy;

/// <summary>
/// مدیریت سراسری مدیران و ادمین‌های سازمان‌ها (فقط Super Admin).
/// مشابه «مدیریت کاربران» پنل ادمین، اما تنها کاربرانی که در سازمانی نقش مالک/مدیر دارند نمایش داده می‌شوند.
/// </summary>
[Route("api/admin/organization-managers")]
[ApiController]
[Authorize]
public class OrganizationManagersController : ControllerBase
{
    private readonly IOrganizationManagerDirectoryService _managers;

    public OrganizationManagersController(IOrganizationManagerDirectoryService managers)
    {
        _managers = managers;
    }

    [HttpGet]
    public async Task<ActionResult> GetManagers([FromQuery] OrganizationManagerQueryFilter filter)
        => Ok(await _managers.GetManagersAsync(filter));

    [HttpGet("{userId}")]
    public async Task<ActionResult<OrganizationManagerDetailDto>> GetManager(string userId)
    {
        var manager = await _managers.GetManagerAsync(userId);
        return manager == null ? NotFound(new { error = "مدیر سازمان یافت نشد." }) : Ok(manager);
    }

    [HttpPatch("{userId}/account-status")]
    public async Task<ActionResult<OrganizationManagerDetailDto>> UpdateAccountStatus(string userId,
        [FromBody] UpdateOrganizationManagerAccountDto dto)
        => Ok(await _managers.UpdateAccountStatusAsync(userId, dto, CurrentUserId));

    [HttpPut("{userId}")]
    public async Task<ActionResult<OrganizationManagerDetailDto>> UpdateManager(string userId,
        [FromBody] UpdateOrganizationManagerProfileDto dto)
        => Ok(await _managers.UpdateManagerAsync(userId, dto, CurrentUserId));

    [HttpDelete("{userId}")]
    public async Task<IActionResult> DeleteManager(string userId)
    {
        await _managers.DeleteManagerAsync(userId, CurrentUserId);
        return NoContent();
    }

    [HttpPost("{userId}/reset-password")]
    public async Task<IActionResult> ResetPassword(string userId, [FromBody] ResetOrganizationManagerPasswordDto dto)
    {
        await _managers.ResetPasswordAsync(userId, dto, CurrentUserId);
        return NoContent();
    }

    [HttpPost("{userId}/force-logout")]
    public async Task<IActionResult> ForceLogout(string userId)
    {
        await _managers.ForceLogoutAsync(userId, CurrentUserId);
        return NoContent();
    }

    [HttpPut("{userId}/organizations/{organizationId:int}/access")]
    public async Task<ActionResult<OrganizationManagerDetailDto>> UpdateOrganizationAccess(string userId, int organizationId,
        [FromBody] UpdateOrganizationManagerAccessDto dto)
        => Ok(await _managers.UpdateOrganizationAccessAsync(userId, organizationId, dto, CurrentUserId));

    private string CurrentUserId => User.FindFirst(System.Security.Claims.ClaimTypes.NameIdentifier)?.Value ?? string.Empty;
}
