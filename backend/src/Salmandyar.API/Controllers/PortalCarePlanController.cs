using Microsoft.AspNetCore.Mvc;
using Salmandyar.Application.Services.CarePlans;
using Salmandyar.Domain.Constants;

namespace Salmandyar.API.Controllers;

/// <summary>
/// نمای فقط-خواندنی برنامه مراقبتی برای بیمار و خانواده. بیمار از روی هویت کاربر جاری
/// رزولوشن می‌شود و اطلاعات حساس در سرویس فیلتر می‌شوند.
/// </summary>
[Route("api/PortalCarePlan")]
public class PortalCarePlanController : CarePlanControllerBase
{
    private readonly IPortalCarePlanService _service;

    public PortalCarePlanController(IPortalCarePlanService service) => _service = service;

    /// <summary>دسترسی پرتال: بیمار/سالمند/خانواده یا دارنده مجوز مشاهده پرتال.</summary>
    private bool CanUsePortal =>
        HasPermission(Permissions.Portal.ViewProfile) ||
        Actor.IsPatientLike ||
        Actor.HasRole(Roles.PatientFamily);

    [HttpGet("active")]
    public async Task<IActionResult> GetActive(CancellationToken ct)
    {
        if (!CanUsePortal) return Forbid();
        try
        {
            var result = await _service.GetActiveAsync(Actor, ct);
            return result is null ? NoContent() : Ok(result);
        }
        catch (Exception ex) { return HandleError(ex); }
    }

    [HttpGet("daily")]
    public async Task<IActionResult> GetDaily([FromQuery] DateTime? date, CancellationToken ct)
    {
        if (!CanUsePortal) return Forbid();
        try
        {
            var result = await _service.GetDailyAsync(date, Actor, ct);
            return result is null ? NoContent() : Ok(result);
        }
        catch (Exception ex) { return HandleError(ex); }
    }

    [HttpGet("advice")]
    public async Task<IActionResult> GetAdvice(CancellationToken ct)
    {
        if (!CanUsePortal) return Forbid();
        try { return Ok(await _service.GetAdviceAsync(Actor, ct)); }
        catch (Exception ex) { return HandleError(ex); }
    }
}
