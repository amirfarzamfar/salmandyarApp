using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Salmandyar.Application.DTOs.Marketplace;
using Salmandyar.Application.Services.Marketplace;

namespace Salmandyar.API.Controllers;

/// <summary>
/// فاز ۳ — یکپارچگی مراقبتی رزرو: اتصال به پروندهٔ بیمار، برنامهٔ مراقبتی و وظایف،
/// تخصیص پرستار، ثبت گزارش پرستاری و دسترسی خانواده.
/// </summary>
[Authorize]
[ApiController]
[Route("api/marketplace/care-integration")]
public class MarketplaceCareIntegrationController : ControllerBase
{
    private readonly IMarketplaceCareIntegrationService _service;

    public MarketplaceCareIntegrationController(IMarketplaceCareIntegrationService service)
    {
        _service = service;
    }

    private string? UserId => User.FindFirstValue(ClaimTypes.NameIdentifier);

    [HttpGet("booking/{bookingId:guid}")]
    public async Task<IActionResult> GetBooking(Guid bookingId)
    {
        if (UserId == null) return Unauthorized();
        try
        {
            return Ok(await _service.GetBookingIntegrationAsync(UserId, bookingId, staffAccess: false));
        }
        catch (KeyNotFoundException ex) { return NotFound(ex.Message); }
        catch (UnauthorizedAccessException) { return Forbid(); }
    }

    [HttpPost("booking/{bookingId:guid}/link-recipient")]
    public async Task<IActionResult> LinkRecipient(Guid bookingId, [FromBody] LinkBookingCareRecipientDto dto)
    {
        if (UserId == null) return Unauthorized();
        try
        {
            return Ok(await _service.LinkCareRecipientAsync(UserId, bookingId, dto));
        }
        catch (KeyNotFoundException ex) { return NotFound(ex.Message); }
        catch (UnauthorizedAccessException) { return Forbid(); }
        catch (InvalidOperationException ex) { return BadRequest(ex.Message); }
    }

    [HttpPost("booking/{bookingId:guid}/assign-nurse")]
    public async Task<IActionResult> AssignNurse(Guid bookingId, [FromBody] AssignBookingNurseDto dto)
    {
        if (UserId == null) return Unauthorized();
        try
        {
            return Ok(await _service.AssignNurseAsync(UserId, bookingId, dto));
        }
        catch (KeyNotFoundException ex) { return NotFound(ex.Message); }
        catch (UnauthorizedAccessException) { return Forbid(); }
        catch (InvalidOperationException ex) { return BadRequest(ex.Message); }
    }

    [HttpPost("booking/{bookingId:guid}/link-care-plan")]
    public async Task<IActionResult> LinkCarePlan(Guid bookingId, [FromBody] LinkBookingCarePlanDto dto)
    {
        if (UserId == null) return Unauthorized();
        try
        {
            return Ok(await _service.LinkCarePlanAsync(UserId, bookingId, dto));
        }
        catch (KeyNotFoundException ex) { return NotFound(ex.Message); }
        catch (UnauthorizedAccessException) { return Forbid(); }
        catch (InvalidOperationException ex) { return BadRequest(ex.Message); }
    }

    [HttpPost("booking/{bookingId:guid}/create-care-plan")]
    public async Task<IActionResult> CreateCarePlan(Guid bookingId, [FromBody] CreateBookingCarePlanDto dto)
    {
        if (UserId == null) return Unauthorized();
        try
        {
            return Ok(await _service.CreateCarePlanFromBookingAsync(UserId, bookingId, dto));
        }
        catch (KeyNotFoundException ex) { return NotFound(ex.Message); }
        catch (UnauthorizedAccessException) { return Forbid(); }
        catch (InvalidOperationException ex) { return BadRequest(ex.Message); }
    }

    [HttpPost("booking/{bookingId:guid}/generate-task")]
    public async Task<IActionResult> GenerateTask(Guid bookingId, [FromBody] GenerateBookingTaskDto dto)
    {
        if (UserId == null) return Unauthorized();
        try
        {
            return Ok(await _service.GenerateTaskAsync(UserId, bookingId, dto));
        }
        catch (KeyNotFoundException ex) { return NotFound(ex.Message); }
        catch (UnauthorizedAccessException) { return Forbid(); }
        catch (InvalidOperationException ex) { return BadRequest(ex.Message); }
    }

    [HttpPost("booking/{bookingId:guid}/nursing-report")]
    public async Task<IActionResult> RecordNursingReport(Guid bookingId, [FromBody] RecordNursingReportFromBookingDto dto)
    {
        if (UserId == null) return Unauthorized();
        try
        {
            return Ok(await _service.RecordNursingReportAsync(UserId, bookingId, dto));
        }
        catch (KeyNotFoundException ex) { return NotFound(ex.Message); }
        catch (UnauthorizedAccessException) { return Forbid(); }
        catch (InvalidOperationException ex) { return BadRequest(ex.Message); }
    }

    [HttpGet("care-recipient/{careRecipientId:int}/bookings")]
    public async Task<IActionResult> GetCareRecipientBookings(int careRecipientId)
    {
        if (UserId == null) return Unauthorized();
        try
        {
            return Ok(await _service.GetBookingsForCareRecipientAsync(UserId, careRecipientId, staffAccess: false));
        }
        catch (UnauthorizedAccessException) { return Forbid(); }
    }

    [HttpGet("care-recipient/{careRecipientId:int}/family-summary")]
    public async Task<IActionResult> GetFamilySummary(int careRecipientId)
    {
        if (UserId == null) return Unauthorized();
        try
        {
            return Ok(await _service.GetFamilySummaryAsync(UserId, careRecipientId));
        }
        catch (KeyNotFoundException ex) { return NotFound(ex.Message); }
        catch (UnauthorizedAccessException) { return Forbid(); }
    }

    [HttpGet("my-assigned")]
    public async Task<IActionResult> GetMyAssigned()
    {
        if (UserId == null) return Unauthorized();
        return Ok(await _service.GetMyAssignedBookingsAsync(UserId));
    }
}
