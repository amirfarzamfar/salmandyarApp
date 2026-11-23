using Microsoft.AspNetCore.Mvc;
using Salmandyar.Application.DTOs.CarePlan;
using Salmandyar.Application.Services.CarePlans;
using Salmandyar.Domain.Constants;

namespace Salmandyar.API.Controllers;

/// <summary>
/// اقلام دارویی سطح برنامه مراقبتی. جایگزین دستور پزشک نیست؛ تأیید قلم دارویی نیازمند
/// منبع دستور است و در صورت نیاز به کاردکس بیمار (<c>PatientMedication</c>) لینک می‌شود.
/// </summary>
[Route("api/CarePlanMedications")]
public class CarePlanMedicationsController : CarePlanControllerBase
{
    private readonly ICarePlanMedicationService _service;

    public CarePlanMedicationsController(ICarePlanMedicationService service) => _service = service;

    [HttpGet]
    public async Task<IActionResult> GetByPlan([FromQuery] int carePlanId, CancellationToken ct)
    {
        if (!HasPermission(Permissions.CarePlans.View)) return Forbid();
        try { return Ok(await _service.GetMedicationsAsync(carePlanId, Actor, ct)); }
        catch (Exception ex) { return HandleError(ex); }
    }

    [HttpGet("{id:int}")]
    public async Task<IActionResult> GetById(int id, CancellationToken ct)
    {
        if (!HasPermission(Permissions.CarePlans.View)) return Forbid();
        try { return Ok(await _service.GetMedicationByIdAsync(id, Actor, ct)); }
        catch (Exception ex) { return HandleError(ex); }
    }

    [HttpPost]
    public async Task<IActionResult> Create([FromBody] CreateCarePlanMedicationItemDto dto, CancellationToken ct)
    {
        if (!HasPermission(Permissions.CarePlans.Edit)) return Forbid();
        if (await ValidateAsync(dto) is { } invalid) return invalid;
        try { return StatusCode(StatusCodes.Status201Created, await _service.CreateMedicationAsync(dto, Actor, ct)); }
        catch (Exception ex) { return HandleError(ex); }
    }

    [HttpPut("{id:int}")]
    public async Task<IActionResult> Update(int id, [FromBody] UpdateCarePlanMedicationItemDto dto, CancellationToken ct)
    {
        if (!HasPermission(Permissions.CarePlans.Edit)) return Forbid();
        if (await ValidateAsync(dto) is { } invalid) return invalid;
        try { return Ok(await _service.UpdateMedicationAsync(id, dto, Actor, ct)); }
        catch (Exception ex) { return HandleError(ex); }
    }

    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Deactivate(int id, CancellationToken ct)
    {
        if (!HasPermission(Permissions.CarePlans.Edit)) return Forbid();
        try { await _service.DeactivateMedicationAsync(id, Actor, ct); return NoContent(); }
        catch (Exception ex) { return HandleError(ex); }
    }

    /// <summary>تأیید قلم دارویی با الزام منبع دستور (پزشک/نسخه).</summary>
    [HttpPost("{id:int}/confirm")]
    public async Task<IActionResult> Confirm(int id, [FromBody] ConfirmCarePlanMedicationDto dto, CancellationToken ct)
    {
        if (!HasPermission(Permissions.CarePlans.ManageMedications)) return Forbid();
        if (await ValidateAsync(dto) is { } invalid) return invalid;
        try { return Ok(await _service.ConfirmMedicationAsync(id, dto, Actor, ct)); }
        catch (Exception ex) { return HandleError(ex); }
    }

    /// <summary>اتصال قلم دارویی به کاردکس بیمار (ایجاد در صورت نبود).</summary>
    [HttpPost("{id:int}/link-to-patient-medication")]
    public async Task<IActionResult> Link(int id, [FromBody] LinkCarePlanMedicationDto dto, CancellationToken ct)
    {
        if (!HasPermission(Permissions.CarePlans.ManageMedications)) return Forbid();
        if (await ValidateAsync(dto) is { } invalid) return invalid;
        try { return Ok(await _service.LinkToPatientMedicationAsync(id, dto, Actor, ct)); }
        catch (Exception ex) { return HandleError(ex); }
    }
}
