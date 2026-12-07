using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Salmandyar.Application.DTOs.Marketplace;
using Salmandyar.Application.Services.Marketplace;

namespace Salmandyar.API.Controllers;

/// <summary>تقویم کاری، ظرفیت، مرخصی و بررسی در دسترس بودن ارائه‌دهنده.</summary>
[Authorize]
[ApiController]
[Route("api/marketplace/provider/availability")]
public class ProviderAvailabilityController : ControllerBase
{
    private readonly IProviderAvailabilityService _service;

    public ProviderAvailabilityController(IProviderAvailabilityService service)
    {
        _service = service;
    }

    private string? UserId => User.FindFirstValue(ClaimTypes.NameIdentifier);

    // ---------- Weekly availability ----------

    [HttpGet]
    public async Task<IActionResult> GetMyAvailability()
    {
        if (UserId == null) return Unauthorized();
        return Ok(await _service.GetMyAvailabilityAsync(UserId));
    }

    [HttpPost]
    public async Task<IActionResult> Add([FromBody] CreateProviderAvailabilityDto dto)
    {
        if (UserId == null) return Unauthorized();
        try
        {
            return Ok(await _service.AddAvailabilityAsync(UserId, dto));
        }
        catch (KeyNotFoundException) { return NotFound(); }
        catch (InvalidOperationException ex) { return BadRequest(ex.Message); }
    }

    [HttpPut("{id:guid}")]
    public async Task<IActionResult> Update(Guid id, [FromBody] UpdateProviderAvailabilityDto dto)
    {
        if (UserId == null) return Unauthorized();
        try
        {
            return Ok(await _service.UpdateAvailabilityAsync(UserId, id, dto));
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
            await _service.DeleteAvailabilityAsync(UserId, id);
            return NoContent();
        }
        catch (KeyNotFoundException) { return NotFound(); }
        catch (UnauthorizedAccessException) { return Forbid(); }
    }

    // ---------- Time off ----------

    [HttpGet("timeoffs")]
    public async Task<IActionResult> GetTimeOffs()
    {
        if (UserId == null) return Unauthorized();
        return Ok(await _service.GetMyTimeOffsAsync(UserId));
    }

    [HttpPost("timeoffs")]
    public async Task<IActionResult> AddTimeOff([FromBody] CreateProviderTimeOffDto dto)
    {
        if (UserId == null) return Unauthorized();
        try
        {
            return Ok(await _service.AddTimeOffAsync(UserId, dto));
        }
        catch (KeyNotFoundException) { return NotFound(); }
        catch (InvalidOperationException ex) { return BadRequest(ex.Message); }
    }

    [HttpDelete("timeoffs/{id:guid}")]
    public async Task<IActionResult> DeleteTimeOff(Guid id)
    {
        if (UserId == null) return Unauthorized();
        try
        {
            await _service.DeleteTimeOffAsync(UserId, id);
            return NoContent();
        }
        catch (KeyNotFoundException) { return NotFound(); }
        catch (UnauthorizedAccessException) { return Forbid(); }
    }

    // ---------- Calendar & slot check ----------

    [HttpGet("calendar")]
    public async Task<IActionResult> GetCalendar()
    {
        if (UserId == null) return Unauthorized();
        return Ok(await _service.GetMyCalendarAsync(UserId));
    }

    [HttpPost("slot-check/{providerProfileId:guid}")]
    public async Task<IActionResult> CheckSlot(Guid providerProfileId, [FromBody] ProviderSlotCheckDto dto)
    {
        return Ok(await _service.CheckSlotAsync(providerProfileId, dto));
    }
}
