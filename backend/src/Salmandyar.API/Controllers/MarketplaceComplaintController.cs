using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Salmandyar.Application.DTOs.Marketplace;
using Salmandyar.Application.Services.Marketplace;

namespace Salmandyar.API.Controllers;

/// <summary>شکایت‌ها و اختلافات بازار: ثبت توسط کاربران و پاسخ ارائه‌دهنده.</summary>
[Authorize]
[ApiController]
[Route("api/marketplace/complaints")]
public class MarketplaceComplaintController : ControllerBase
{
    private readonly IMarketplaceComplaintService _service;

    public MarketplaceComplaintController(IMarketplaceComplaintService service)
    {
        _service = service;
    }

    private string? UserId => User.FindFirstValue(ClaimTypes.NameIdentifier);

    [HttpPost]
    public async Task<IActionResult> Create([FromBody] CreateComplaintDto dto)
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

    [HttpGet("{id:guid}")]
    public async Task<IActionResult> Get(Guid id)
    {
        var result = await _service.GetByIdAsync(id);
        if (result == null) return NotFound();
        return Ok(result);
    }

    [HttpPost("{id:guid}/provider-response")]
    public async Task<IActionResult> ProviderRespond(Guid id, [FromBody] ProviderComplaintResponseDto dto)
    {
        if (UserId == null) return Unauthorized();
        try
        {
            return Ok(await _service.ProviderRespondAsync(UserId, id, dto));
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
