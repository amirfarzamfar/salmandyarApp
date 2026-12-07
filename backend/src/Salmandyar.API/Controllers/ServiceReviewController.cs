using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Salmandyar.Application.DTOs.Marketplace;
using Salmandyar.Application.Services.Marketplace;

namespace Salmandyar.API.Controllers;

/// <summary>امتیازدهی و کیفیت خدمات: ثبت نظر توسط متقاضی، پاسخ ارائه‌دهنده و گزارش تخلف.</summary>
[Authorize]
[ApiController]
[Route("api/marketplace/reviews")]
public class ServiceReviewController : ControllerBase
{
    private readonly IServiceReviewService _service;

    public ServiceReviewController(IServiceReviewService service)
    {
        _service = service;
    }

    private string? UserId => User.FindFirstValue(ClaimTypes.NameIdentifier);

    [HttpPost]
    public async Task<IActionResult> Create([FromBody] CreateServiceReviewDto dto)
    {
        if (UserId == null) return Unauthorized();
        try
        {
            return Ok(await _service.CreateAsync(UserId, dto));
        }
        catch (KeyNotFoundException ex) { return NotFound(ex.Message); }
        catch (UnauthorizedAccessException) { return Forbid(); }
        catch (InvalidOperationException ex) { return BadRequest(ex.Message); }
    }

    [HttpGet("mine")]
    public async Task<IActionResult> GetMine()
    {
        if (UserId == null) return Unauthorized();
        return Ok(await _service.GetMineAsync(UserId));
    }

    [HttpGet("booking/{bookingId:guid}")]
    public async Task<IActionResult> GetByBooking(Guid bookingId)
    {
        var result = await _service.GetByBookingAsync(bookingId);
        if (result == null) return NotFound();
        return Ok(result);
    }

    [HttpGet("provider/{providerProfileId:guid}")]
    public async Task<IActionResult> GetForProvider(Guid providerProfileId)
    {
        return Ok(await _service.GetForProviderAsync(providerProfileId));
    }

    [HttpGet("provider/{providerProfileId:guid}/summary")]
    public async Task<IActionResult> GetProviderSummary(Guid providerProfileId)
    {
        return Ok(await _service.GetProviderRatingSummaryAsync(providerProfileId));
    }

    [HttpPost("{id:guid}/reply")]
    public async Task<IActionResult> Reply(Guid id, [FromBody] ProviderReplyDto dto)
    {
        if (UserId == null) return Unauthorized();
        try
        {
            return Ok(await _service.ReplyAsync(UserId, id, dto));
        }
        catch (KeyNotFoundException) { return NotFound(); }
        catch (UnauthorizedAccessException) { return Forbid(); }
    }

    [HttpPost("{id:guid}/report")]
    public async Task<IActionResult> Report(Guid id)
    {
        if (UserId == null) return Unauthorized();
        try
        {
            return Ok(await _service.ReportAsync(UserId, id));
        }
        catch (KeyNotFoundException) { return NotFound(); }
        catch (UnauthorizedAccessException) { return Forbid(); }
    }
}
