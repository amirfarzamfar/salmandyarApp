using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Salmandyar.Application.DTOs.Ads;
using Salmandyar.Application.DTOs.Common;
using Salmandyar.Application.Services.Ads;
using Salmandyar.Domain.Constants;
using System.Security.Claims;

namespace Salmandyar.API.Controllers;

/// <summary>
/// مدیریت صندوق درخواست‌ها، مسئول پاسخ‌گویی و نظارت سوپرادمین روی گفت‌وگوی آگهی.
/// </summary>
[Authorize]
[ApiController]
[Route("api/admin/ads/marketplace")]
public class AdminAdMarketplaceController : ControllerBase
{
    private readonly IAdMarketplaceRequestService _requestService;
    private readonly IAdMarketplaceAdminService _adminService;
    private readonly IAdMarketplaceMonitorService _monitorService;
    private readonly IAdMarketplaceSettingsService _settingsService;

    public AdminAdMarketplaceController(
        IAdMarketplaceRequestService requestService,
        IAdMarketplaceAdminService adminService,
        IAdMarketplaceMonitorService monitorService,
        IAdMarketplaceSettingsService settingsService)
    {
        _requestService = requestService;
        _adminService = adminService;
        _monitorService = monitorService;
        _settingsService = settingsService;
    }

    private string? ActorUserId => User.FindFirstValue(ClaimTypes.NameIdentifier);

    private string? ClientIpAddress => HttpContext.Connection.RemoteIpAddress?.ToString();

    private bool HasPermission(string permission) =>
        User.HasClaim(Permissions.ClaimType, permission) ||
        User.IsInRole(Roles.SuperAdmin) ||
        User.IsInRole(Roles.Admin);

    /// <summary>نظارت اختصاصی سوپرادمین: فقط claim اختصاصی یا نقش سوپرادمین (نه ادمین عمومی).</summary>
    private bool HasMonitorPermission =>
        User.HasClaim(Permissions.ClaimType, Permissions.AdMarketplace.Monitor) ||
        User.IsInRole(Roles.SuperAdmin);

    // ================= صندوق درخواست‌ها =================

    [HttpGet("inbox")]
    [ProducesResponseType(typeof(PagedResponse<AdMarketplaceRequestListItemDto>), 200)]
    public async Task<IActionResult> GetInbox([FromQuery] AdMarketplaceRequestQueryDto query)
    {
        if (string.IsNullOrWhiteSpace(ActorUserId)) return Unauthorized();
        if (!HasPermission(Permissions.AdMarketplace.View) && !HasPermission(Permissions.AdMarketplace.ManageInbox)) return Forbid();

        var result = await _requestService.GetInboxAsync(ActorUserId!, query, elevatedAccess: true);
        return Ok(result);
    }

    [HttpGet("requests/{requestId:guid}")]
    public async Task<IActionResult> GetRequestDetails(Guid requestId)
    {
        if (string.IsNullOrWhiteSpace(ActorUserId)) return Unauthorized();
        if (!HasPermission(Permissions.AdMarketplace.View) && !HasPermission(Permissions.AdMarketplace.ManageInbox)) return Forbid();

        var result = await _requestService.GetRequestDetailsAsync(requestId, ActorUserId!, elevatedAccess: true);
        return result == null ? NotFound() : Ok(result);
    }

    [HttpPost("requests/{requestId:guid}/assign")]
    public async Task<IActionResult> AssignResponder(Guid requestId, [FromBody] AssignAdMarketplaceResponderDto dto)
    {
        if (string.IsNullOrWhiteSpace(ActorUserId)) return Unauthorized();
        if (!HasPermission(Permissions.AdMarketplace.ManageInbox)) return Forbid();

        try
        {
            var result = await _adminService.AssignResponderAsync(requestId, dto, ActorUserId!, ClientIpAddress);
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

    [HttpPatch("requests/{requestId:guid}/status")]
    public async Task<IActionResult> UpdateStatus(Guid requestId, [FromBody] UpdateAdMarketplaceRequestStatusDto dto)
    {
        if (string.IsNullOrWhiteSpace(ActorUserId)) return Unauthorized();
        if (!HasPermission(Permissions.AdMarketplace.ManageInbox)) return Forbid();

        try
        {
            var result = await _adminService.UpdateStatusAsync(requestId, dto, ActorUserId!, ClientIpAddress);
            return Ok(result);
        }
        catch (KeyNotFoundException)
        {
            return NotFound();
        }
    }

    [HttpPost("requests/{requestId:guid}/notes")]
    public async Task<IActionResult> AddNote(Guid requestId, [FromBody] AddAdMarketplaceNoteDto dto)
    {
        if (string.IsNullOrWhiteSpace(ActorUserId)) return Unauthorized();
        if (!HasPermission(Permissions.AdMarketplace.ManageInbox)) return Forbid();

        try
        {
            var result = await _adminService.AddNoteAsync(requestId, dto, ActorUserId!);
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

    // ================= مسئول پاسخ‌گویی آگهی =================

    [HttpGet("listings/{adListingId:guid}/setting")]
    public async Task<IActionResult> GetListingSetting(Guid adListingId)
    {
        if (!HasPermission(Permissions.AdMarketplace.ManageListingResponder) && !HasPermission(Permissions.AdMarketplace.ManageInbox)) return Forbid();
        var result = await _adminService.GetListingSettingAsync(adListingId);
        return result == null ? NotFound() : Ok(result);
    }

    [HttpPut("listings/{adListingId:guid}/setting")]
    public async Task<IActionResult> SetListingSetting(Guid adListingId, [FromBody] UpdateAdMarketplaceListingSettingDto dto)
    {
        if (string.IsNullOrWhiteSpace(ActorUserId)) return Unauthorized();
        if (!HasPermission(Permissions.AdMarketplace.ManageListingResponder)) return Forbid();

        try
        {
            var result = await _adminService.SetListingSettingAsync(adListingId, dto, ActorUserId!);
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

    // ================= تنظیمات سراسری =================

    [HttpGet("settings")]
    public async Task<IActionResult> GetSettings()
    {
        if (!HasPermission(Permissions.AdMarketplace.ManageSettings)) return Forbid();
        return Ok(await _settingsService.GetAsync());
    }

    [HttpPut("settings")]
    public async Task<IActionResult> UpdateSettings([FromBody] UpdateAdMarketplaceChatSettingsDto dto)
    {
        if (string.IsNullOrWhiteSpace(ActorUserId)) return Unauthorized();
        if (!HasPermission(Permissions.AdMarketplace.ManageSettings)) return Forbid();
        return Ok(await _settingsService.UpdateAsync(dto, ActorUserId!));
    }

    // ================= گزارش‌های تخلف =================

    [HttpGet("reports")]
    [ProducesResponseType(typeof(PagedResponse<AdMarketplaceReportDto>), 200)]
    public async Task<IActionResult> GetReports([FromQuery] AdMarketplaceRequestQueryDto query)
    {
        if (!HasPermission(Permissions.AdMarketplace.ManageReports) && !HasMonitorPermission) return Forbid();
        return Ok(await _monitorService.GetReportsAsync(query));
    }

    [HttpPatch("reports/{reportId:guid}")]
    public async Task<IActionResult> ReviewReport(Guid reportId, [FromBody] ReviewAdMarketplaceReportDto dto)
    {
        if (string.IsNullOrWhiteSpace(ActorUserId)) return Unauthorized();
        if (!HasPermission(Permissions.AdMarketplace.ManageReports)) return Forbid();

        try
        {
            var result = await _monitorService.ReviewReportAsync(reportId, dto, ActorUserId!, ClientIpAddress);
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

    // ================= نظارت اختصاصی سوپرادمین =================

    [HttpGet("monitor/conversations")]
    [ProducesResponseType(typeof(PagedResponse<AdMarketplaceConversationDto>), 200)]
    public async Task<IActionResult> MonitorConversations([FromQuery] AdMarketplaceMonitorQueryDto query)
    {
        if (string.IsNullOrWhiteSpace(ActorUserId)) return Unauthorized();
        if (!HasMonitorPermission) return Forbid();

        return Ok(await _monitorService.GetConversationsAsync(query, ActorUserId!, ClientIpAddress));
    }

    [HttpGet("monitor/conversations/{conversationId:guid}/messages")]
    public async Task<IActionResult> MonitorConversationMessages(Guid conversationId)
    {
        if (string.IsNullOrWhiteSpace(ActorUserId)) return Unauthorized();
        if (!HasMonitorPermission) return Forbid();

        var result = await _monitorService.GetConversationMessagesAsync(conversationId, ActorUserId!, ClientIpAddress);
        return result == null ? NotFound() : Ok(result);
    }
}
