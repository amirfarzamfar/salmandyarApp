using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Salmandyar.Application.DTOs.Marketplace;
using Salmandyar.Application.Services.Marketplace;

namespace Salmandyar.API.Controllers;

/// <summary>
/// رزرو قطعی خدمت: ایجاد از پیشنهاد پذیرفته‌شده و مدیریت چرخهٔ عمر رزرو (تأیید، شروع، تکمیل، لغو).
/// </summary>
[Authorize]
[ApiController]
[Route("api/marketplace/bookings")]
public class MarketplaceBookingController : ControllerBase
{
    private readonly IMarketplaceBookingService _service;

    public MarketplaceBookingController(IMarketplaceBookingService service)
    {
        _service = service;
    }

    private string? UserId => User.FindFirstValue(ClaimTypes.NameIdentifier);

    [HttpPost]
    public async Task<IActionResult> Create([FromBody] CreateBookingFromProposalDto dto)
    {
        if (UserId == null) return Unauthorized();
        try
        {
            return Ok(await _service.CreateFromProposalAsync(UserId, dto));
        }
        catch (KeyNotFoundException ex) { return NotFound(ex.Message); }
        catch (UnauthorizedAccessException) { return Forbid(); }
        catch (InvalidOperationException ex) { return BadRequest(ex.Message); }
    }

    [HttpGet("mine")]
    public async Task<IActionResult> GetMine()
    {
        if (UserId == null) return Unauthorized();
        return Ok(await _service.GetMyBookingsAsync(UserId));
    }

    [HttpGet("provider")]
    public async Task<IActionResult> GetProviderBookings()
    {
        if (UserId == null) return Unauthorized();
        return Ok(await _service.GetProviderBookingsAsync(UserId));
    }

    [HttpGet("{id:guid}")]
    public async Task<IActionResult> Get(Guid id)
    {
        if (UserId == null) return Unauthorized();
        try
        {
            return Ok(await _service.GetByIdForUserAsync(UserId, id));
        }
        catch (KeyNotFoundException) { return NotFound(); }
        catch (UnauthorizedAccessException) { return Forbid(); }
    }

    [HttpPut("{id:guid}/schedule")]
    public async Task<IActionResult> UpdateSchedule(Guid id, [FromBody] UpdateBookingScheduleDto dto)
    {
        if (UserId == null) return Unauthorized();
        try
        {
            return Ok(await _service.UpdateScheduleAsync(UserId, id, dto));
        }
        catch (KeyNotFoundException) { return NotFound(); }
        catch (UnauthorizedAccessException) { return Forbid(); }
        catch (InvalidOperationException ex) { return BadRequest(ex.Message); }
    }

    [HttpPost("{id:guid}/confirm")]
    public async Task<IActionResult> Confirm(Guid id)
    {
        if (UserId == null) return Unauthorized();
        try
        {
            return Ok(await _service.ConfirmAsync(UserId, id));
        }
        catch (KeyNotFoundException) { return NotFound(); }
        catch (UnauthorizedAccessException) { return Forbid(); }
        catch (InvalidOperationException ex) { return BadRequest(ex.Message); }
    }

    [HttpPost("{id:guid}/start")]
    public async Task<IActionResult> Start(Guid id)
    {
        if (UserId == null) return Unauthorized();
        try
        {
            return Ok(await _service.StartAsync(UserId, id));
        }
        catch (KeyNotFoundException) { return NotFound(); }
        catch (UnauthorizedAccessException) { return Forbid(); }
        catch (InvalidOperationException ex) { return BadRequest(ex.Message); }
    }

    [HttpPost("{id:guid}/complete")]
    public async Task<IActionResult> Complete(Guid id)
    {
        if (UserId == null) return Unauthorized();
        try
        {
            return Ok(await _service.CompleteAsync(UserId, id));
        }
        catch (KeyNotFoundException) { return NotFound(); }
        catch (UnauthorizedAccessException) { return Forbid(); }
        catch (InvalidOperationException ex) { return BadRequest(ex.Message); }
    }

    [HttpPost("{id:guid}/cancel")]
    public async Task<IActionResult> Cancel(Guid id, [FromBody] CancelBookingDto dto)
    {
        if (UserId == null) return Unauthorized();
        try
        {
            return Ok(await _service.CancelAsync(UserId, id, dto));
        }
        catch (KeyNotFoundException) { return NotFound(); }
        catch (UnauthorizedAccessException) { return Forbid(); }
        catch (InvalidOperationException ex) { return BadRequest(ex.Message); }
    }
}
