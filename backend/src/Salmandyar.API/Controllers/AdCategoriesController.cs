using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Salmandyar.Application.DTOs.Ads;
using Salmandyar.Application.Services.Ads;
using Salmandyar.Domain.Constants;

namespace Salmandyar.API.Controllers;

/// <summary>مدیریت دسته‌بندی‌های نیازمندی‌ها (فقط ادمین).</summary>
[Authorize]
[ApiController]
[Route("api/admin/ads/categories")]
public class AdCategoriesController : ControllerBase
{
    private readonly IAdCategoryService _service;

    public AdCategoriesController(IAdCategoryService service)
    {
        _service = service;
    }

    private bool HasPermission(string permission) =>
        User.HasClaim(Permissions.ClaimType, permission) ||
        User.IsInRole(Roles.SuperAdmin) ||
        User.IsInRole(Roles.Admin);

    [HttpGet]
    [ProducesResponseType(typeof(List<AdCategoryDto>), 200)]
    public async Task<IActionResult> GetTree([FromQuery] bool includeInactive = true, [FromQuery] string? adTypeFilter = null)
    {
        if (!HasPermission(Permissions.Ads.View)) return Forbid();
        var result = await _service.GetTreeAsync(includeInactive, adTypeFilter);
        return Ok(result);
    }

    [HttpGet("options")]
    public async Task<IActionResult> GetOptions()
    {
        if (!HasPermission(Permissions.Ads.View)) return Forbid();
        var result = await _service.GetOptionsAsync();
        return Ok(result);
    }

    [HttpGet("{id:int}")]
    public async Task<IActionResult> GetById(int id)
    {
        if (!HasPermission(Permissions.Ads.View)) return Forbid();
        var result = await _service.GetByIdAsync(id);
        if (result == null) return NotFound();
        return Ok(result);
    }

    [HttpPost]
    public async Task<IActionResult> Create([FromBody] CreateAdCategoryDto dto)
    {
        if (!HasPermission(Permissions.Ads.ManageCategories)) return Forbid();
        try
        {
            var result = await _service.CreateAsync(dto);
            return Ok(result);
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(ex.Message);
        }
    }

    [HttpPut("{id:int}")]
    public async Task<IActionResult> Update(int id, [FromBody] UpdateAdCategoryDto dto)
    {
        if (!HasPermission(Permissions.Ads.ManageCategories)) return Forbid();
        try
        {
            var result = await _service.UpdateAsync(id, dto);
            return Ok(result);
        }
        catch (KeyNotFoundException)
        {
            return NotFound();
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(ex.Message);
        }
    }

    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int id)
    {
        if (!HasPermission(Permissions.Ads.ManageCategories)) return Forbid();
        try
        {
            await _service.DeleteAsync(id);
            return NoContent();
        }
        catch (KeyNotFoundException)
        {
            return NotFound();
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(ex.Message);
        }
    }

    [HttpPatch("reorder")]
    public async Task<IActionResult> Reorder([FromBody] ReorderAdCategoryDto dto)
    {
        if (!HasPermission(Permissions.Ads.ManageCategories)) return Forbid();
        try
        {
            var result = await _service.ReorderAsync(dto);
            return Ok(result);
        }
        catch (KeyNotFoundException)
        {
            return NotFound();
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(ex.Message);
        }
    }
}
