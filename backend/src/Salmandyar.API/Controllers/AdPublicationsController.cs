using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Salmandyar.Application.DTOs.Ads;
using Salmandyar.Application.DTOs.Common;
using Salmandyar.Application.Services.Ads;
using Salmandyar.Domain.Constants;
using System.Security.Claims;

namespace Salmandyar.API.Controllers;

/// <summary>مدیریت زمان‌بندی و گزارش انتشار آگهی‌ها در پیام‌رسان بله (پنل ادمین).</summary>
[Authorize]
[ApiController]
[Route("api/admin/ads/publications")]
public class AdPublicationsController : ControllerBase
{
    private readonly IAdPublicationService _service;

    public AdPublicationsController(IAdPublicationService service)
    {
        _service = service;
    }

    private string? ActorUserId => User.FindFirstValue(ClaimTypes.NameIdentifier);

    private bool HasPermission(string permission) =>
        User.HasClaim(Permissions.ClaimType, permission) ||
        User.IsInRole(Roles.SuperAdmin) ||
        User.IsInRole(Roles.Admin);

    [HttpGet]
    [ProducesResponseType(typeof(PagedResponse<AdPublicationDto>), 200)]
    public async Task<IActionResult> GetPaged([FromQuery] AdPublicationQueryDto query)
    {
        if (!HasPermission(Permissions.Ads.PublicationManage)) return Forbid();
        var result = await _service.GetPagedAsync(query);
        return Ok(result);
    }

    [HttpGet("by-listing/{adListingId:guid}")]
    public async Task<IActionResult> GetForListing(Guid adListingId)
    {
        if (!HasPermission(Permissions.Ads.PublicationManage)) return Forbid();
        var result = await _service.GetForListingAsync(adListingId);
        return Ok(result);
    }

    [HttpPost("schedule/{adListingId:guid}")]
    public async Task<IActionResult> Schedule(Guid adListingId, [FromBody] ScheduleAdPublicationDto dto)
    {
        if (!HasPermission(Permissions.Ads.PublicationManage)) return Forbid();
        try
        {
            var result = await _service.ScheduleAsync(adListingId, dto, ActorUserId);
            return Ok(result);
        }
        catch (KeyNotFoundException) { return NotFound(); }
        catch (InvalidOperationException ex) { return BadRequest(ex.Message); }
    }

    [HttpPost("publish-now/{adListingId:guid}")]
    public async Task<IActionResult> PublishNow(Guid adListingId, [FromBody] PublishAdPublicationNowDto dto)
    {
        if (!HasPermission(Permissions.Ads.PublicationManage)) return Forbid();
        try
        {
            var result = await _service.PublishNowAsync(adListingId, dto, ActorUserId);
            return Ok(result);
        }
        catch (KeyNotFoundException) { return NotFound(); }
        catch (InvalidOperationException ex) { return BadRequest(ex.Message); }
    }

    [HttpPut("{publicationId:guid}/schedule")]
    public async Task<IActionResult> UpdateSchedule(Guid publicationId, [FromBody] UpdateAdPublicationScheduleDto dto)
    {
        if (!HasPermission(Permissions.Ads.PublicationManage)) return Forbid();
        try
        {
            return Ok(await _service.UpdateScheduleAsync(publicationId, dto, ActorUserId));
        }
        catch (KeyNotFoundException) { return NotFound(); }
        catch (InvalidOperationException ex) { return BadRequest(ex.Message); }
    }

    [HttpPost("{publicationId:guid}/cancel")]
    public async Task<IActionResult> Cancel(Guid publicationId, [FromBody] AdWorkflowActionDto dto)
    {
        if (!HasPermission(Permissions.Ads.PublicationManage)) return Forbid();
        try
        {
            return Ok(await _service.CancelAsync(publicationId, dto.Reason, ActorUserId));
        }
        catch (KeyNotFoundException) { return NotFound(); }
        catch (InvalidOperationException ex) { return BadRequest(ex.Message); }
    }

    [HttpPost("{publicationId:guid}/retry")]
    public async Task<IActionResult> Retry(Guid publicationId)
    {
        if (!HasPermission(Permissions.Ads.PublicationManage)) return Forbid();
        try
        {
            return Ok(await _service.RetryAsync(publicationId, ActorUserId));
        }
        catch (KeyNotFoundException) { return NotFound(); }
        catch (InvalidOperationException ex) { return BadRequest(ex.Message); }
    }

    [HttpPost("{publicationId:guid}/send-now")]
    public async Task<IActionResult> SendNow(Guid publicationId)
    {
        if (!HasPermission(Permissions.Ads.PublicationManage)) return Forbid();
        try
        {
            return Ok(await _service.SendNowAsync(publicationId, ActorUserId));
        }
        catch (KeyNotFoundException) { return NotFound(); }
        catch (InvalidOperationException ex) { return BadRequest(ex.Message); }
    }

    [HttpPost("preview")]
    public async Task<IActionResult> Preview([FromBody] AdPublicationPreviewRequestDto dto)
    {
        if (!HasPermission(Permissions.Ads.PublicationManage)) return Forbid();
        try
        {
            return Ok(await _service.PreviewAsync(dto));
        }
        catch (KeyNotFoundException) { return NotFound(); }
        catch (InvalidOperationException ex) { return BadRequest(ex.Message); }
    }
}
