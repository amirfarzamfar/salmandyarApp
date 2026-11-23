using Microsoft.AspNetCore.Mvc;
using Salmandyar.Application.DTOs.CarePlan;
using Salmandyar.Application.Services.CarePlans;
using Salmandyar.Domain.Constants;

namespace Salmandyar.API.Controllers;

/// <summary>
/// دسته‌بندی اقدامات مراقبتی: دسته‌های سیستمی سراسری (فقط مدیریت) و دسته اختصاصی هر برنامه.
/// </summary>
[Route("api/CareActionCategories")]
public class CareActionCategoriesController : CarePlanControllerBase
{
    private readonly ICareActionCategoryService _service;

    public CareActionCategoriesController(ICareActionCategoryService service) => _service = service;

    [HttpGet]
    public async Task<IActionResult> GetAll(
        [FromQuery] int? carePlanId,
        [FromQuery] bool includeInactive = false,
        CancellationToken ct = default)
    {
        if (!HasPermission(Permissions.CarePlans.View)) return Forbid();
        try { return Ok(await _service.GetCategoriesAsync(carePlanId, includeInactive, Actor, ct)); }
        catch (Exception ex) { return HandleError(ex); }
    }

    [HttpPost]
    public async Task<IActionResult> Create([FromBody] CreateCareActionCategoryDto dto, CancellationToken ct)
    {
        if (!HasPermission(Permissions.CarePlans.ManageTasks)) return Forbid();
        if (await ValidateAsync(dto) is { } invalid) return invalid;
        try { return StatusCode(StatusCodes.Status201Created, await _service.CreateCategoryAsync(dto, Actor, ct)); }
        catch (Exception ex) { return HandleError(ex); }
    }

    [HttpPut("{id:int}")]
    public async Task<IActionResult> Update(int id, [FromBody] UpdateCareActionCategoryDto dto, CancellationToken ct)
    {
        if (!HasPermission(Permissions.CarePlans.ManageTasks)) return Forbid();
        if (await ValidateAsync(dto) is { } invalid) return invalid;
        try { return Ok(await _service.UpdateCategoryAsync(id, dto, Actor, ct)); }
        catch (Exception ex) { return HandleError(ex); }
    }
}
