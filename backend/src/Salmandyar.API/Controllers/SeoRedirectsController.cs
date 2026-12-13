using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Salmandyar.Application.DTOs.Seo;
using Salmandyar.Application.Services.Seo;
using Salmandyar.Domain.Constants;

namespace Salmandyar.API.Controllers;

/// <summary>
/// مدیریت قواعد ریدایرکت داخلی سایت.
/// برای خواندن مجوز <c>ads.view</c> و برای تغییر مجوز <c>ads.manage_categories</c> لازم است.
/// </summary>
[Authorize]
[ApiController]
[Route("api/admin/seo/redirects")]
public class SeoRedirectsController : ControllerBase
{
    private readonly ISeoRedirectService _service;

    public SeoRedirectsController(ISeoRedirectService service)
    {
        _service = service;
    }

    private bool HasPermission(string permission) =>
        User.HasClaim(Permissions.ClaimType, permission) ||
        User.IsInRole(Roles.SuperAdmin) ||
        User.IsInRole(Roles.Admin);

    [HttpGet]
    [ProducesResponseType(typeof(List<SeoRedirectDto>), 200)]
    public async Task<IActionResult> GetAll([FromQuery] string? search)
    {
        if (!HasPermission(Permissions.Ads.View)) return Forbid();
        return Ok(await _service.GetAllAsync(search));
    }

    [HttpGet("{id:int}")]
    [ProducesResponseType(typeof(SeoRedirectDto), 200)]
    [ProducesResponseType(404)]
    public async Task<IActionResult> GetById(int id)
    {
        if (!HasPermission(Permissions.Ads.View)) return Forbid();
        var item = await _service.GetByIdAsync(id);
        return item == null ? NotFound() : Ok(item);
    }

    [HttpPost]
    [ProducesResponseType(typeof(SeoRedirectDto), 201)]
    [ProducesResponseType(400)]
    public async Task<IActionResult> Create([FromBody] SaveSeoRedirectDto dto)
    {
        if (!HasPermission(Permissions.Ads.ManageCategories)) return Forbid();
        try
        {
            var created = await _service.CreateAsync(dto);
            return StatusCode(201, created);
        }
        catch (ArgumentException ex)
        {
            return BadRequest(ex.Message);
        }
        catch (InvalidOperationException ex)
        {
            return Conflict(ex.Message);
        }
    }

    [HttpPut("{id:int}")]
    [ProducesResponseType(typeof(SeoRedirectDto), 200)]
    [ProducesResponseType(400)]
    [ProducesResponseType(404)]
    public async Task<IActionResult> Update(int id, [FromBody] SaveSeoRedirectDto dto)
    {
        if (!HasPermission(Permissions.Ads.ManageCategories)) return Forbid();
        try
        {
            var updated = await _service.UpdateAsync(id, dto);
            return updated == null ? NotFound() : Ok(updated);
        }
        catch (ArgumentException ex)
        {
            return BadRequest(ex.Message);
        }
        catch (InvalidOperationException ex)
        {
            return Conflict(ex.Message);
        }
    }

    [HttpDelete("{id:int}")]
    [ProducesResponseType(204)]
    [ProducesResponseType(404)]
    public async Task<IActionResult> Delete(int id)
    {
        if (!HasPermission(Permissions.Ads.ManageCategories)) return Forbid();
        var deleted = await _service.DeleteAsync(id);
        return deleted ? NoContent() : NotFound();
    }
}
