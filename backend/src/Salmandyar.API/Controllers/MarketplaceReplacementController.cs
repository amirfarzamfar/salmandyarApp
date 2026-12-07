using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Salmandyar.Application.DTOs.Marketplace;
using Salmandyar.Application.Services.Marketplace;

namespace Salmandyar.API.Controllers;

/// <summary>جایگزینی نیرو برای رزروها: ثبت درخواست توسط متقاضی و پیگیری وضعیت.</summary>
[Authorize]
[ApiController]
[Route("api/marketplace/replacements")]
public class MarketplaceReplacementController : ControllerBase
{
    private readonly IProviderReplacementService _service;

    public MarketplaceReplacementController(IProviderReplacementService service)
    {
        _service = service;
    }

    private string? UserId => User.FindFirstValue(ClaimTypes.NameIdentifier);

    [HttpPost]
    public async Task<IActionResult> Create([FromBody] CreateReplacementRequestDto dto)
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

    [HttpGet("booking/{bookingId:guid}")]
    public async Task<IActionResult> GetByBooking(Guid bookingId)
    {
        var result = await _service.GetByBookingAsync(bookingId);
        if (result == null) return NotFound();
        return Ok(result);
    }

    [HttpGet("{id:guid}")]
    public async Task<IActionResult> Get(Guid id)
    {
        var result = await _service.GetByIdAsync(id);
        if (result == null) return NotFound();
        return Ok(result);
    }
}
