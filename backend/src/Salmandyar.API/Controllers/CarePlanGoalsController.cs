using Microsoft.AspNetCore.Mvc;
using Salmandyar.Application.DTOs.CarePlan;
using Salmandyar.Application.Services.CarePlans;
using Salmandyar.Domain.Constants;

namespace Salmandyar.API.Controllers;

/// <summary>اهداف کوتاه‌مدت و بلندمدت برنامه مراقبتی به‌همراه شاخص اندازه‌گیری.</summary>
[Route("api/CarePlans/{planId:int}/goals")]
public class CarePlanGoalsController : CarePlanControllerBase
{
    private readonly ICarePlanService _service;

    public CarePlanGoalsController(ICarePlanService service) => _service = service;

    [HttpGet]
    public async Task<IActionResult> GetAll(int planId, CancellationToken ct)
    {
        if (!HasPermission(Permissions.CarePlans.View)) return Forbid();
        try { return Ok(await _service.GetGoalsAsync(planId, Actor, ct)); }
        catch (Exception ex) { return HandleError(ex); }
    }

    [HttpPost]
    public async Task<IActionResult> Create(int planId, [FromBody] CreateCareGoalDto dto, CancellationToken ct)
    {
        if (!HasPermission(Permissions.CarePlans.Edit)) return Forbid();
        if (await ValidateAsync(dto) is { } invalid) return invalid;
        try { return StatusCode(StatusCodes.Status201Created, await _service.CreateGoalAsync(planId, dto, Actor, ct)); }
        catch (Exception ex) { return HandleError(ex); }
    }

    [HttpPut("{goalId:int}")]
    public async Task<IActionResult> Update(int planId, int goalId, [FromBody] UpdateCareGoalDto dto, CancellationToken ct)
    {
        if (!HasPermission(Permissions.CarePlans.Edit)) return Forbid();
        if (await ValidateAsync(dto) is { } invalid) return invalid;
        try { return Ok(await _service.UpdateGoalAsync(planId, goalId, dto, Actor, ct)); }
        catch (Exception ex) { return HandleError(ex); }
    }

    [HttpDelete("{goalId:int}")]
    public async Task<IActionResult> Delete(int planId, int goalId, CancellationToken ct)
    {
        if (!HasPermission(Permissions.CarePlans.Edit)) return Forbid();
        try { await _service.DeleteGoalAsync(planId, goalId, Actor, ct); return NoContent(); }
        catch (Exception ex) { return HandleError(ex); }
    }
}
