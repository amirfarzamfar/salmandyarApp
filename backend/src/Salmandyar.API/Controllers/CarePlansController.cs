using Microsoft.AspNetCore.Mvc;
using Salmandyar.Application.DTOs.CarePlan;
using Salmandyar.Application.Services.CarePlans;
using Salmandyar.Domain.Constants;
using Salmandyar.Domain.Enums;

namespace Salmandyar.API.Controllers;

/// <summary>
/// مدیریت برنامه‌های مراقبتی: ایجاد/ویرایش، چرخه وضعیت (انتشار/توقف/تکمیل/آرشیو)،
/// کپی/تمدید، نسخه‌ها و تاریخچه تغییرات.
/// </summary>
[Route("api/CarePlans")]
public class CarePlansController : CarePlanControllerBase
{
    private readonly ICarePlanService _service;

    public CarePlansController(ICarePlanService service) => _service = service;

    [HttpGet]
    public async Task<IActionResult> GetPaged([FromQuery] CarePlanListQueryDto query, CancellationToken ct)
    {
        if (!HasPermission(Permissions.CarePlans.View)) return Forbid();
        try { return Ok(await _service.GetPagedAsync(query, Actor, ct)); }
        catch (Exception ex) { return HandleError(ex); }
    }

    [HttpGet("{id:int}")]
    public async Task<IActionResult> GetById(int id, CancellationToken ct)
    {
        if (!HasPermission(Permissions.CarePlans.View)) return Forbid();
        try { return Ok(await _service.GetByIdAsync(id, Actor, ct)); }
        catch (Exception ex) { return HandleError(ex); }
    }

    [HttpPost]
    public async Task<IActionResult> Create([FromBody] CreateCarePlanDto dto, CancellationToken ct)
    {
        if (!HasPermission(Permissions.CarePlans.Create)) return Forbid();
        if (await ValidateAsync(dto) is { } invalid) return invalid;
        try { return StatusCode(StatusCodes.Status201Created, await _service.CreateAsync(dto, Actor, ct)); }
        catch (Exception ex) { return HandleError(ex); }
    }

    [HttpPut("{id:int}")]
    public async Task<IActionResult> Update(int id, [FromBody] UpdateCarePlanDto dto, CancellationToken ct)
    {
        if (!HasPermission(Permissions.CarePlans.Edit)) return Forbid();
        if (await ValidateAsync(dto) is { } invalid) return invalid;
        try { return Ok(await _service.UpdateAsync(id, dto, Actor, ct)); }
        catch (Exception ex) { return HandleError(ex); }
    }

    /// <summary>انتشار برنامه (Draft/Suspended → Active) با ساخت نسخه جدید.</summary>
    [HttpPost("{id:int}/publish")]
    public Task<IActionResult> Publish(int id, [FromBody] CarePlanStatusChangeDto? dto, CancellationToken ct)
        => ChangeStatusAsync(id, CarePlanStatus.Active, dto, ct);

    [HttpPost("{id:int}/suspend")]
    public Task<IActionResult> Suspend(int id, [FromBody] CarePlanStatusChangeDto? dto, CancellationToken ct)
        => ChangeStatusAsync(id, CarePlanStatus.Suspended, dto, ct);

    [HttpPost("{id:int}/resume")]
    public Task<IActionResult> Resume(int id, [FromBody] CarePlanStatusChangeDto? dto, CancellationToken ct)
        => ChangeStatusAsync(id, CarePlanStatus.Active, dto, ct);

    [HttpPost("{id:int}/complete")]
    public Task<IActionResult> Complete(int id, [FromBody] CarePlanStatusChangeDto? dto, CancellationToken ct)
        => ChangeStatusAsync(id, CarePlanStatus.Completed, dto, ct);

    [HttpPost("{id:int}/archive")]
    public Task<IActionResult> Archive(int id, [FromBody] CarePlanStatusChangeDto? dto, CancellationToken ct)
        => ChangeStatusAsync(id, CarePlanStatus.Archived, dto, ct);

    /// <summary>کپی/تمدید برنامه به‌عنوان پیش‌نویس جدید با <c>BasedOnPlanId</c>.</summary>
    [HttpPost("{id:int}/copy")]
    public async Task<IActionResult> Copy(int id, [FromBody] CopyCarePlanDto dto, CancellationToken ct)
    {
        if (!HasPermission(Permissions.CarePlans.Create)) return Forbid();
        if (await ValidateAsync(dto) is { } invalid) return invalid;
        try { return StatusCode(StatusCodes.Status201Created, await _service.CopyAsync(id, dto, Actor, ct)); }
        catch (Exception ex) { return HandleError(ex); }
    }

    [HttpGet("{id:int}/versions")]
    public async Task<IActionResult> GetVersions(int id, CancellationToken ct)
    {
        if (!HasPermission(Permissions.CarePlans.View)) return Forbid();
        try { return Ok(await _service.GetVersionsAsync(id, Actor, ct)); }
        catch (Exception ex) { return HandleError(ex); }
    }

    [HttpGet("{id:int}/history")]
    public async Task<IActionResult> GetHistory(int id, CancellationToken ct)
    {
        if (!HasPermission(Permissions.CarePlans.ViewReports)) return Forbid();
        try { return Ok(await _service.GetHistoryAsync(id, Actor, ct)); }
        catch (Exception ex) { return HandleError(ex); }
    }

    private async Task<IActionResult> ChangeStatusAsync(int id, CarePlanStatus status, CarePlanStatusChangeDto? dto, CancellationToken ct)
    {
        if (!HasPermission(Permissions.CarePlans.Publish)) return Forbid();
        try { return Ok(await _service.ChangeStatusAsync(id, status, dto ?? new CarePlanStatusChangeDto(), Actor, ct)); }
        catch (Exception ex) { return HandleError(ex); }
    }
}
