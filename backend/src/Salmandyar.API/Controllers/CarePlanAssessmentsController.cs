using Microsoft.AspNetCore.Mvc;
using Salmandyar.Application.DTOs.CarePlan;
using Salmandyar.Application.Services.CarePlans;
using Salmandyar.Domain.Constants;

namespace Salmandyar.API.Controllers;

/// <summary>ارزیابی بالینی سطح برنامه مراقبتی (وضعیت عمومی، تحرک، ریسک سقوط و ...).</summary>
[Route("api/CarePlans/{planId:int}/assessment")]
public class CarePlanAssessmentsController : CarePlanControllerBase
{
    private readonly ICarePlanService _service;

    public CarePlanAssessmentsController(ICarePlanService service) => _service = service;

    [HttpPut]
    public async Task<IActionResult> Upsert(int planId, [FromBody] UpdateCarePlanAssessmentDto dto, CancellationToken ct)
    {
        if (!HasPermission(Permissions.CarePlans.Edit)) return Forbid();
        if (await ValidateAsync(dto) is { } invalid) return invalid;
        try { return Ok(await _service.UpsertAssessmentAsync(planId, dto, Actor, ct)); }
        catch (Exception ex) { return HandleError(ex); }
    }
}
