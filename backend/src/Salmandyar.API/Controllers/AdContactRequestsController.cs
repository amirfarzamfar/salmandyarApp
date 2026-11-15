using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Salmandyar.Application.DTOs.Ads;
using Salmandyar.Application.DTOs.Common;
using Salmandyar.Application.Services.Ads;
using Salmandyar.Domain.Constants;
using System.Security.Claims;

namespace Salmandyar.API.Controllers;

/// <summary>مدیریت درخواست‌های ارتباط ثبت‌شده روی آگهی‌ها (پنل ادمین).</summary>
[Authorize]
[ApiController]
[Route("api/admin/ads/contact-requests")]
public class AdContactRequestsController : ControllerBase
{
    private readonly IAdContactRequestService _service;

    public AdContactRequestsController(IAdContactRequestService service)
    {
        _service = service;
    }

    private string? ActorUserId => User.FindFirstValue(ClaimTypes.NameIdentifier);

    private bool HasPermission(string permission) =>
        User.HasClaim(Permissions.ClaimType, permission) ||
        User.IsInRole(Roles.SuperAdmin) ||
        User.IsInRole(Roles.Admin);

    [HttpGet]
    [ProducesResponseType(typeof(PagedResponse<AdContactRequestDto>), 200)]
    public async Task<IActionResult> GetPaged([FromQuery] AdContactRequestQueryDto query)
    {
        if (!HasPermission(Permissions.Ads.ContactRequestsView)) return Forbid();
        var result = await _service.GetPagedAsync(query);
        return Ok(result);
    }

    [HttpGet("{id:guid}")]
    public async Task<IActionResult> GetById(Guid id)
    {
        if (!HasPermission(Permissions.Ads.ContactRequestsView)) return Forbid();
        var result = await _service.GetByIdAsync(id);
        if (result == null) return NotFound();
        return Ok(result);
    }

    [HttpGet("by-listing/{adListingId:guid}")]
    public async Task<IActionResult> GetForListing(Guid adListingId)
    {
        if (!HasPermission(Permissions.Ads.ContactRequestsView)) return Forbid();
        var result = await _service.GetForListingAsync(adListingId);
        return Ok(result);
    }

    [HttpPatch("{id:guid}")]
    public async Task<IActionResult> Update(Guid id, [FromBody] UpdateAdContactRequestDto dto)
    {
        if (!HasPermission(Permissions.Ads.ContactRequestsManage)) return Forbid();
        try
        {
            var result = await _service.UpdateAsync(id, dto, ActorUserId);
            return Ok(result);
        }
        catch (KeyNotFoundException)
        {
            return NotFound();
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(ex.Message);
        }
    }

    [HttpDelete("{id:guid}")]
    public async Task<IActionResult> Delete(Guid id)
    {
        if (!HasPermission(Permissions.Ads.ContactRequestsManage)) return Forbid();
        try
        {
            await _service.DeleteAsync(id, ActorUserId);
            return NoContent();
        }
        catch (KeyNotFoundException)
        {
            return NotFound();
        }
    }
}
