using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Salmandyar.Application.DTOs.MultiTenancy;
using Salmandyar.Application.Services.MultiTenancy;
using Salmandyar.Domain.Constants;

namespace Salmandyar.API.Controllers.MultiTenancy;

/// <summary>داشبورد مدیریتی سراسری پلتفرم (فقط Super Admin).</summary>
[Route("api/admin/dashboard")]
[ApiController]
[Authorize(Roles = Roles.SuperAdmin)]
public class SuperAdminDashboardController : ControllerBase
{
    private readonly IOrganizationService _organizations;
    private readonly IOrganizationSubscriptionService _subscriptions;

    public SuperAdminDashboardController(
        IOrganizationService organizations,
        IOrganizationSubscriptionService subscriptions)
    {
        _organizations = organizations;
        _subscriptions = subscriptions;
    }

    [HttpGet("summary")]
    public async Task<ActionResult<SuperAdminDashboardDto>> Summary()
        => Ok(await _organizations.GetSuperAdminDashboardAsync());

    /// <summary>پردازش اشتراک‌های منقضی‌شده و ورود به دوره مهلت تمدید.</summary>
    [HttpPost("process-expirations")]
    public async Task<ActionResult> ProcessExpirations(CancellationToken cancellationToken)
        => Ok(new { processed = await _subscriptions.ProcessExpirationsAsync(cancellationToken) });
}
