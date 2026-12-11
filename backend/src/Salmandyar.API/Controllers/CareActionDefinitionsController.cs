using Microsoft.AspNetCore.Mvc;
using Salmandyar.Application.DTOs.CarePlan;
using Salmandyar.Application.Services.CarePlans;
using Salmandyar.Domain.Constants;

namespace Salmandyar.API.Controllers;

/// <summary>
/// بانک اقدامات مراقبتی: کتابخانه ساختاریافته اقدامات قابل جست‌وجو و دسته‌بندی‌شده.
/// خواندن برای همه نقش‌های دارای مجوز، ایجاد/ویرایش برای نقش‌های دارای مجوز مدیریت وظایف.
/// </summary>
[Route("api/CareActionDefinitions")]
public class CareActionDefinitionsController : CarePlanControllerBase
{
    private readonly ICareActionDefinitionService _service;

    public CareActionDefinitionsController(ICareActionDefinitionService service) => _service = service;

    [HttpGet]
    public async Task<IActionResult> GetAll([FromQuery] CareActionDefinitionQueryDto query, CancellationToken ct)
    {
        if (!HasPermission(Permissions.CarePlans.View)) return Forbid();
        try { return Ok(await _service.GetDefinitionsAsync(query, Actor, ct)); }
        catch (Exception ex) { return HandleError(ex); }
    }

    [HttpGet("{id:int}")]
    public async Task<IActionResult> GetById(int id, CancellationToken ct)
    {
        if (!HasPermission(Permissions.CarePlans.View)) return Forbid();
        try { return Ok(await _service.GetDefinitionByIdAsync(id, Actor, ct)); }
        catch (Exception ex) { return HandleError(ex); }
    }

    [HttpPost]
    public async Task<IActionResult> Create([FromBody] CreateCareActionDefinitionDto dto, CancellationToken ct)
    {
        if (!HasPermission(Permissions.CarePlans.ManageTasks)) return Forbid();
        if (await ValidateAsync(dto) is { } invalid) return invalid;
        try { return StatusCode(StatusCodes.Status201Created, await _service.CreateDefinitionAsync(dto, Actor, ct)); }
        catch (Exception ex) { return HandleError(ex); }
    }

    [HttpPut("{id:int}")]
    public async Task<IActionResult> Update(int id, [FromBody] UpdateCareActionDefinitionDto dto, CancellationToken ct)
    {
        if (!HasPermission(Permissions.CarePlans.ManageTasks)) return Forbid();
        if (await ValidateAsync(dto) is { } invalid) return invalid;
        try { return Ok(await _service.UpdateDefinitionAsync(id, dto, Actor, ct)); }
        catch (Exception ex) { return HandleError(ex); }
    }
}
