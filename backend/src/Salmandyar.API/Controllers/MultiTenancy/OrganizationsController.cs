using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Salmandyar.Application.DTOs.MultiTenancy;
using Salmandyar.Application.Services.MultiTenancy;
using Salmandyar.Domain.Constants;

namespace Salmandyar.API.Controllers.MultiTenancy;

/// <summary>مدیریت سازمان‌ها (Tenant) توسط Super Admin.</summary>
[Route("api/admin/organizations")]
[ApiController]
[Authorize]
public class OrganizationsController : ControllerBase
{
    private readonly IOrganizationService _organizations;

    public OrganizationsController(IOrganizationService organizations)
    {
        _organizations = organizations;
    }

    [HttpGet]
    public async Task<ActionResult> GetPaged([FromQuery] OrganizationQueryFilter filter)
        => Ok(await _organizations.GetPagedAsync(filter));

    // فهرست کل سازمان‌ها تنها برای Super Admin؛ در غیر این صورت هر کاربر احراز هویت‌شده
    // می‌توانست همه سازمان‌های پلتفرم را شمارش کند.
    [HttpGet("lookup")]
    [Authorize(Roles = Roles.SuperAdmin)]
    public async Task<ActionResult> Lookup()
        => Ok(await _organizations.GetLookupAsync());

    [HttpGet("{id:int}")]
    public async Task<ActionResult<OrganizationDetailDto>> GetById(int id)
    {
        var organization = await _organizations.GetByIdAsync(id);
        return organization == null ? NotFound(new { error = "سازمان یافت نشد." }) : Ok(organization);
    }

    [HttpPost]
    public async Task<ActionResult<OrganizationDetailDto>> Create([FromBody] CreateOrganizationDto dto)
    {
        var actorId = User.FindFirst(System.Security.Claims.ClaimTypes.NameIdentifier)?.Value ?? string.Empty;
        var created = await _organizations.CreateAsync(dto, actorId);
        return StatusCode(StatusCodes.Status201Created, created);
    }

    [HttpPut("{id:int}")]
    public async Task<ActionResult<OrganizationDetailDto>> Update(int id, [FromBody] UpdateOrganizationDto dto)
    {
        var actorId = User.FindFirst(System.Security.Claims.ClaimTypes.NameIdentifier)?.Value ?? string.Empty;
        return Ok(await _organizations.UpdateAsync(id, dto, actorId));
    }

    [HttpDelete("{id:int}")]
    public async Task<ActionResult> Delete(int id)
    {
        var actorId = User.FindFirst(System.Security.Claims.ClaimTypes.NameIdentifier)?.Value ?? string.Empty;
        var message = await _organizations.DeleteAsync(id, actorId);
        return Ok(new { message });
    }

    [HttpPost("{id:int}/approve")]
    public async Task<ActionResult<OrganizationDetailDto>> Approve(int id)
    {
        var actorId = User.FindFirst(System.Security.Claims.ClaimTypes.NameIdentifier)?.Value ?? string.Empty;
        return Ok(await _organizations.ApproveAsync(id, actorId));
    }

    [HttpPost("{id:int}/reject")]
    public async Task<ActionResult<OrganizationDetailDto>> Reject(int id, [FromBody] OrganizationActionDto dto)
    {
        var actorId = User.FindFirst(System.Security.Claims.ClaimTypes.NameIdentifier)?.Value ?? string.Empty;
        return Ok(await _organizations.RejectAsync(id, dto.Reason ?? string.Empty, actorId));
    }

    [HttpPost("{id:int}/suspend")]
    public async Task<ActionResult<OrganizationDetailDto>> Suspend(int id, [FromBody] OrganizationActionDto dto)
    {
        var actorId = User.FindFirst(System.Security.Claims.ClaimTypes.NameIdentifier)?.Value ?? string.Empty;
        return Ok(await _organizations.SuspendAsync(id, dto.Reason ?? string.Empty, actorId));
    }

    [HttpPost("{id:int}/activate")]
    public async Task<ActionResult<OrganizationDetailDto>> Activate(int id)
    {
        var actorId = User.FindFirst(System.Security.Claims.ClaimTypes.NameIdentifier)?.Value ?? string.Empty;
        return Ok(await _organizations.ActivateAsync(id, actorId));
    }

    [HttpGet("{id:int}/performance")]
    public async Task<ActionResult<OrganizationPerformanceDto>> Performance(int id)
        => Ok(await _organizations.GetPerformanceAsync(id));

    [HttpGet("{id:int}/branding")]
    public async Task<ActionResult<OrganizationBrandingDto>> GetBranding(int id)
        => Ok(await _organizations.GetBrandingAsync(id));

    [HttpPut("{id:int}/branding")]
    public async Task<ActionResult<OrganizationBrandingDto>> UpdateBranding(int id, [FromBody] OrganizationBrandingDto dto)
    {
        var actorId = User.FindFirst(System.Security.Claims.ClaimTypes.NameIdentifier)?.Value ?? string.Empty;
        return Ok(await _organizations.UpdateBrandingAsync(id, dto, actorId));
    }

    [HttpPut("{id:int}/settings")]
    public async Task<ActionResult<OrganizationSettingsDto>> UpdateSettings(int id, [FromBody] OrganizationSettingsDto dto)
    {
        var actorId = User.FindFirst(System.Security.Claims.ClaimTypes.NameIdentifier)?.Value ?? string.Empty;
        return Ok(await _organizations.UpdateSettingsAsync(id, dto, actorId));
    }
}
