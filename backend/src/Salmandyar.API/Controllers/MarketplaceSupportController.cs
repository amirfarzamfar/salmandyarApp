using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Salmandyar.Application.DTOs.Marketplace;
using Salmandyar.Application.Services.Marketplace;

namespace Salmandyar.API.Controllers;

/// <summary>مرکز پشتیبانی بازار: تیکت‌ها، پیام‌ها و امتیاز رضایت کاربر.</summary>
[Authorize]
[ApiController]
[Route("api/marketplace/support")]
public class MarketplaceSupportController : ControllerBase
{
    private readonly IMarketplaceSupportService _service;

    public MarketplaceSupportController(IMarketplaceSupportService service)
    {
        _service = service;
    }

    private string? UserId => User.FindFirstValue(ClaimTypes.NameIdentifier);

    [HttpPost]
    public async Task<IActionResult> Create([FromBody] CreateSupportTicketDto dto)
    {
        if (UserId == null) return Unauthorized();
        try
        {
            return Ok(await _service.CreateAsync(UserId, dto));
        }
        catch (KeyNotFoundException ex) { return NotFound(ex.Message); }
        catch (InvalidOperationException ex) { return BadRequest(ex.Message); }
    }

    [HttpGet("mine")]
    public async Task<IActionResult> GetMine()
    {
        if (UserId == null) return Unauthorized();
        return Ok(await _service.GetMineAsync(UserId));
    }

    [HttpGet("{id:guid}")]
    public async Task<IActionResult> Get(Guid id)
    {
        if (UserId == null) return Unauthorized();
        var result = await _service.GetByIdAsync(id, UserId, false);
        if (result == null) return NotFound();
        return Ok(result);
    }

    [HttpPost("{id:guid}/messages")]
    public async Task<IActionResult> AddMessage(Guid id, [FromBody] AddSupportMessageDto dto)
    {
        if (UserId == null) return Unauthorized();
        try
        {
            return Ok(await _service.AddMessageAsync(UserId, id, dto, false));
        }
        catch (KeyNotFoundException) { return NotFound(); }
        catch (UnauthorizedAccessException) { return Forbid(); }
        catch (InvalidOperationException ex) { return BadRequest(ex.Message); }
    }

    [HttpPost("{id:guid}/rate")]
    public async Task<IActionResult> Rate(Guid id, [FromBody] RateSupportTicketDto dto)
    {
        if (UserId == null) return Unauthorized();
        try
        {
            return Ok(await _service.RateAsync(UserId, id, dto));
        }
        catch (KeyNotFoundException) { return NotFound(); }
        catch (UnauthorizedAccessException) { return Forbid(); }
        catch (InvalidOperationException ex) { return BadRequest(ex.Message); }
    }

    [HttpDelete("{id:guid}")]
    public async Task<IActionResult> Delete(Guid id)
    {
        if (UserId == null) return Unauthorized();
        try
        {
            await _service.DeleteAsync(UserId, id);
            return NoContent();
        }
        catch (KeyNotFoundException) { return NotFound(); }
        catch (UnauthorizedAccessException) { return Forbid(); }
    }
}
