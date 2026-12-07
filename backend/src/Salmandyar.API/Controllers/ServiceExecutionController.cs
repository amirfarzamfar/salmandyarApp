using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Salmandyar.Application.DTOs.Marketplace;
using Salmandyar.Application.Services.Marketplace;

namespace Salmandyar.API.Controllers;

/// <summary>گزارش اجرای خدمت: ثبت توسط ارائه‌دهنده و نظارت/تأیید سوپروایزر.</summary>
[Authorize]
[ApiController]
[Route("api/marketplace/executions")]
public class ServiceExecutionController : ControllerBase
{
    private readonly IServiceExecutionService _service;

    public ServiceExecutionController(IServiceExecutionService service)
    {
        _service = service;
    }

    private string? UserId => User.FindFirstValue(ClaimTypes.NameIdentifier);

    [HttpGet("booking/{bookingId:guid}")]
    public async Task<IActionResult> GetByBooking(Guid bookingId)
    {
        var result = await _service.GetByBookingAsync(bookingId);
        if (result == null) return NotFound();
        return Ok(result);
    }

    [HttpPost("booking/{bookingId:guid}")]
    public async Task<IActionResult> Save(Guid bookingId, [FromBody] SaveExecutionReportDto dto)
    {
        if (UserId == null) return Unauthorized();
        try
        {
            return Ok(await _service.SaveAsync(UserId, bookingId, dto));
        }
        catch (KeyNotFoundException ex) { return NotFound(ex.Message); }
        catch (UnauthorizedAccessException) { return Forbid(); }
        catch (InvalidOperationException ex) { return BadRequest(ex.Message); }
    }

    [HttpPost("booking/{bookingId:guid}/supervise")]
    public async Task<IActionResult> Supervise(Guid bookingId, [FromBody] ExecutionSupervisorReviewDto dto)
    {
        if (UserId == null) return Unauthorized();
        try
        {
            return Ok(await _service.SupervisorReviewAsync(UserId, bookingId, dto));
        }
        catch (KeyNotFoundException ex) { return NotFound(ex.Message); }
        catch (UnauthorizedAccessException) { return Forbid(); }
        catch (InvalidOperationException ex) { return BadRequest(ex.Message); }
    }
}
