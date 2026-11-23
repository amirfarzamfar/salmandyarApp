using Microsoft.AspNetCore.Mvc;
using Salmandyar.Application.DTOs.CarePlan;
using Salmandyar.Application.Services.CarePlans;
using Salmandyar.Domain.Constants;

namespace Salmandyar.API.Controllers;

/// <summary>
/// داشبورد اجرایی برنامه مراقبتی: شش شاخص روزانه، تایم‌لاین و روند پیشرفت با فیلترها.
/// </summary>
[Route("api/CarePlanDashboard")]
public class CarePlanDashboardController : CarePlanControllerBase
{
    private readonly ICarePlanDashboardService _service;

    public CarePlanDashboardController(ICarePlanDashboardService service) => _service = service;

    [HttpGet("summary")]
    public async Task<IActionResult> GetSummary([FromQuery] CarePlanDashboardQueryDto query, CancellationToken ct)
    {
        if (!HasPermission(Permissions.CarePlans.ViewReports)) return Forbid();
        try { return Ok(await _service.GetSummaryAsync(query, Actor, ct)); }
        catch (Exception ex) { return HandleError(ex); }
    }

    [HttpGet("timeline")]
    public async Task<IActionResult> GetTimeline([FromQuery] CarePlanTimelineQueryDto query, CancellationToken ct)
    {
        if (!HasPermission(Permissions.CarePlans.ViewReports)) return Forbid();
        try { return Ok(await _service.GetTimelineAsync(query, Actor, ct)); }
        catch (Exception ex) { return HandleError(ex); }
    }

    [HttpGet("progress")]
    public async Task<IActionResult> GetProgress(
        [FromQuery] int planId,
        [FromQuery] DateTime? from,
        [FromQuery] DateTime? to,
        CancellationToken ct)
    {
        if (!HasPermission(Permissions.CarePlans.ViewReports)) return Forbid();
        try
        {
            var fromUtc = from ?? DateTime.UtcNow.Date.AddDays(-29);
            var toUtc = to ?? DateTime.UtcNow.Date;
            return Ok(await _service.GetProgressAsync(planId, fromUtc, toUtc, Actor, ct));
        }
        catch (Exception ex) { return HandleError(ex); }
    }
}
