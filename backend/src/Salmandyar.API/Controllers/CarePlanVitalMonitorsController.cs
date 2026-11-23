using Microsoft.AspNetCore.Mvc;
using Salmandyar.Application.DTOs.CarePlan;
using Salmandyar.Application.Services.CarePlans;
using Salmandyar.Domain.Constants;

namespace Salmandyar.API.Controllers;

/// <summary>
/// پیکربندی پایش علائم حیاتی سطح برنامه. مقادیر واقعی از جدول <c>VitalSign</c> موجود
/// خوانده می‌شوند و این ماژول هیچ رکوردی در آن جدول نمی‌نویسد.
/// </summary>
[Route("api/CarePlanVitalMonitors")]
public class CarePlanVitalMonitorsController : CarePlanControllerBase
{
    private readonly ICarePlanVitalMonitorService _service;

    public CarePlanVitalMonitorsController(ICarePlanVitalMonitorService service) => _service = service;

    [HttpGet]
    public async Task<IActionResult> GetByPlan([FromQuery] int carePlanId, CancellationToken ct)
    {
        if (!HasPermission(Permissions.CarePlans.View)) return Forbid();
        try { return Ok(await _service.GetMonitorsAsync(carePlanId, Actor, ct)); }
        catch (Exception ex) { return HandleError(ex); }
    }

    /// <summary>ایجاد/به‌روزرسانی پیکربندی پایش یک شاخص برای برنامه.</summary>
    [HttpPut("{carePlanId:int}")]
    public async Task<IActionResult> Upsert(int carePlanId, [FromBody] UpsertCarePlanVitalMonitorDto dto, CancellationToken ct)
    {
        if (!HasPermission(Permissions.CarePlans.ManageMonitoring)) return Forbid();
        if (await ValidateAsync(dto) is { } invalid) return invalid;
        try { return Ok(await _service.UpsertMonitorAsync(carePlanId, dto, Actor, ct)); }
        catch (Exception ex) { return HandleError(ex); }
    }

    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int id, CancellationToken ct)
    {
        if (!HasPermission(Permissions.CarePlans.ManageMonitoring)) return Forbid();
        try { await _service.DeleteMonitorAsync(id, Actor, ct); return NoContent(); }
        catch (Exception ex) { return HandleError(ex); }
    }

    /// <summary>خواندن فقط-خواندنی مقادیر ثبت‌شده شاخص از <c>VitalSign</c>.</summary>
    [HttpGet("{planId:int}/readings")]
    public async Task<IActionResult> GetReadings(
        int planId,
        [FromQuery] int metric,
        [FromQuery] DateTime? from,
        [FromQuery] DateTime? to,
        [FromQuery] int take = 100,
        CancellationToken ct = default)
    {
        if (!HasPermission(Permissions.CarePlans.View)) return Forbid();
        try { return Ok(await _service.GetReadingsAsync(planId, metric, from, to, take, Actor, ct)); }
        catch (Exception ex) { return HandleError(ex); }
    }
}
