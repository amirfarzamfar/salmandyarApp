using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Salmandyar.Application.DTOs.Ads;
using Salmandyar.Application.DTOs.Common;
using Salmandyar.Application.Services.Ads;
using Salmandyar.Domain.Constants;
using Salmandyar.Domain.Enums;
using System.Security.Claims;

namespace Salmandyar.API.Controllers;

/// <summary>مدیریت آگهی‌های نیازمندی‌ها در پنل ادمین.</summary>
[Authorize]
[ApiController]
[Route("api/admin/ads/listings")]
public class AdListingsController : ControllerBase
{
    private readonly IAdListingService _service;

    public AdListingsController(IAdListingService service)
    {
        _service = service;
    }

    private string? ActorUserId => User.FindFirstValue(ClaimTypes.NameIdentifier);

    private bool HasPermission(string permission) =>
        User.HasClaim(Permissions.ClaimType, permission) ||
        User.IsInRole(Roles.SuperAdmin) ||
        User.IsInRole(Roles.Admin);

    [HttpGet]
    [ProducesResponseType(typeof(PagedResponse<AdListingListItemDto>), 200)]
    public async Task<IActionResult> GetPaged([FromQuery] AdListingQueryDto query)
    {
        if (!HasPermission(Permissions.Ads.View)) return Forbid();
        var result = await _service.GetPagedAsync(query);
        return Ok(result);
    }

    [HttpGet("{id:guid}")]
    public async Task<IActionResult> GetById(Guid id)
    {
        if (!HasPermission(Permissions.Ads.View)) return Forbid();
        var result = await _service.GetByIdAsync(id);
        if (result == null) return NotFound();
        return Ok(result);
    }

    [HttpPost]
    public async Task<IActionResult> Create([FromBody] CreateAdListingDto dto)
    {
        if (!HasPermission(Permissions.Ads.Create)) return Forbid();
        try
        {
            var result = await _service.CreateAsync(dto, ActorUserId);
            return Ok(result);
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(ex.Message);
        }
    }

    [HttpPut("{id:guid}")]
    public async Task<IActionResult> Update(Guid id, [FromBody] UpdateAdListingDto dto)
    {
        if (!HasPermission(Permissions.Ads.Edit)) return Forbid();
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
        if (!HasPermission(Permissions.Ads.Delete)) return Forbid();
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

    [HttpPost("{id:guid}/submit-approval")]
    public async Task<IActionResult> SubmitForApproval(Guid id)
    {
        if (!HasPermission(Permissions.Ads.Edit)) return Forbid();
        try
        {
            return Ok(await _service.SubmitForApprovalAsync(id, ActorUserId));
        }
        catch (KeyNotFoundException) { return NotFound(); }
        catch (InvalidOperationException ex) { return BadRequest(ex.Message); }
    }

    [HttpPost("{id:guid}/approve")]
    public async Task<IActionResult> Approve(Guid id)
    {
        if (!HasPermission(Permissions.Ads.Approve)) return Forbid();
        try
        {
            return Ok(await _service.ApproveAsync(id, ActorUserId));
        }
        catch (KeyNotFoundException) { return NotFound(); }
        catch (InvalidOperationException ex) { return BadRequest(ex.Message); }
    }

    [HttpPost("{id:guid}/reject")]
    public async Task<IActionResult> Reject(Guid id, [FromBody] AdWorkflowActionDto dto)
    {
        if (!HasPermission(Permissions.Ads.Approve)) return Forbid();
        if (string.IsNullOrWhiteSpace(dto.Reason)) return BadRequest("علت رد الزامی است.");
        try
        {
            return Ok(await _service.RejectAsync(id, dto.Reason!, ActorUserId));
        }
        catch (KeyNotFoundException) { return NotFound(); }
        catch (InvalidOperationException ex) { return BadRequest(ex.Message); }
    }

    [HttpPost("{id:guid}/status")]
    public async Task<IActionResult> ChangeStatus(Guid id, [FromBody] ChangeAdStatusRequestDto dto)
    {
        if (!HasPermission(Permissions.Ads.Publish)) return Forbid();
        try
        {
            return Ok(await _service.ChangeStatusAsync(id, dto.Status, dto.Reason, ActorUserId));
        }
        catch (KeyNotFoundException) { return NotFound(); }
        catch (InvalidOperationException ex) { return BadRequest(ex.Message); }
    }

    [HttpPost("{id:guid}/publish")]
    public async Task<IActionResult> Publish(Guid id)
    {
        if (!HasPermission(Permissions.Ads.Publish)) return Forbid();
        try
        {
            return Ok(await _service.PublishAsync(id, ActorUserId));
        }
        catch (KeyNotFoundException) { return NotFound(); }
        catch (InvalidOperationException ex) { return BadRequest(ex.Message); }
    }

    [HttpPost("{id:guid}/unpublish")]
    public async Task<IActionResult> Unpublish(Guid id)
    {
        if (!HasPermission(Permissions.Ads.Publish)) return Forbid();
        try
        {
            return Ok(await _service.UnpublishAsync(id, ActorUserId));
        }
        catch (KeyNotFoundException) { return NotFound(); }
        catch (InvalidOperationException ex) { return BadRequest(ex.Message); }
    }

    [HttpPost("{id:guid}/renew")]
    public async Task<IActionResult> Renew(Guid id, [FromBody] RenewAdListingDto dto)
    {
        if (!HasPermission(Permissions.Ads.Publish)) return Forbid();
        try
        {
            return Ok(await _service.RenewAsync(id, dto, ActorUserId));
        }
        catch (KeyNotFoundException) { return NotFound(); }
        catch (InvalidOperationException ex) { return BadRequest(ex.Message); }
    }

    [HttpPost("{id:guid}/duplicate")]
    public async Task<IActionResult> Duplicate(Guid id, [FromBody] DuplicateAdListingDto dto)
    {
        if (!HasPermission(Permissions.Ads.Create)) return Forbid();
        try
        {
            return Ok(await _service.DuplicateAsync(id, dto.NewTitle, ActorUserId));
        }
        catch (KeyNotFoundException) { return NotFound(); }
    }

    [HttpPost("{id:guid}/disable")]
    public async Task<IActionResult> Disable(Guid id, [FromBody] AdWorkflowActionDto dto)
    {
        if (!HasPermission(Permissions.Ads.Publish)) return Forbid();
        try
        {
            return Ok(await _service.DisableImmediatelyAsync(id, dto.Reason, ActorUserId));
        }
        catch (KeyNotFoundException) { return NotFound(); }
        catch (InvalidOperationException ex) { return BadRequest(ex.Message); }
    }

    [HttpPost("expire-due")]
    public async Task<IActionResult> ExpireDue(CancellationToken ct)
    {
        if (!HasPermission(Permissions.Ads.Publish)) return Forbid();
        var count = await _service.ExpireDueListingsAsync(ct);
        return Ok(new { expiredCount = count });
    }
}

public class ChangeAdStatusRequestDto
{
    public AdStatus Status { get; set; }
    public string? Reason { get; set; }
}
