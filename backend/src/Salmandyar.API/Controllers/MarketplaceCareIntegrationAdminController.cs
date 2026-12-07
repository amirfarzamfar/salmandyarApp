using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Salmandyar.Application.DTOs.Common;
using Salmandyar.Application.DTOs.Marketplace;
using Salmandyar.Application.Services.Marketplace;
using Salmandyar.Domain.Constants;

namespace Salmandyar.API.Controllers;

/// <summary>فاز ۳ — نظارت سوپروایزر بر یکپارچگی مراقبتی رزروها در پنل ادمین.</summary>
[Authorize(Roles = Roles.AdsManagementRoles)]
[ApiController]
[Route("api/admin/marketplace/care-integration")]
public class MarketplaceCareIntegrationAdminController : ControllerBase
{
    private readonly IMarketplaceCareIntegrationService _service;

    public MarketplaceCareIntegrationAdminController(IMarketplaceCareIntegrationService service)
    {
        _service = service;
    }

    private string? ActorUserId => User.FindFirstValue(ClaimTypes.NameIdentifier);

    [HttpGet("supervision-queue")]
    [ProducesResponseType(typeof(PagedResponse<CareIntegrationSupervisionItemDto>), 200)]
    public async Task<IActionResult> GetSupervisionQueue([FromQuery] CareIntegrationSupervisionQueryDto query)
    {
        return Ok(await _service.GetSupervisionQueueAsync(query));
    }

    [HttpPost("booking/{bookingId:guid}/supervise")]
    public async Task<IActionResult> Supervise(Guid bookingId, [FromBody] CareIntegrationSupervisorReviewDto dto)
    {
        if (ActorUserId == null) return Unauthorized();
        try
        {
            return Ok(await _service.SupervisorReviewAsync(ActorUserId, bookingId, dto));
        }
        catch (KeyNotFoundException ex) { return NotFound(ex.Message); }
    }

    [HttpGet("booking/{bookingId:guid}")]
    public async Task<IActionResult> GetBooking(Guid bookingId)
    {
        if (ActorUserId == null) return Unauthorized();
        try
        {
            return Ok(await _service.GetBookingIntegrationAsync(ActorUserId, bookingId, staffAccess: true));
        }
        catch (KeyNotFoundException ex) { return NotFound(ex.Message); }
    }

    [HttpGet("care-recipient/{careRecipientId:int}/bookings")]
    public async Task<IActionResult> GetCareRecipientBookings(int careRecipientId)
    {
        if (ActorUserId == null) return Unauthorized();
        return Ok(await _service.GetBookingsForCareRecipientAsync(ActorUserId, careRecipientId, staffAccess: true));
    }
}
