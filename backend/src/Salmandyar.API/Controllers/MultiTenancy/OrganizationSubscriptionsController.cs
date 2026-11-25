using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Salmandyar.Application.DTOs.MultiTenancy;
using Salmandyar.Application.Services.MultiTenancy;

namespace Salmandyar.API.Controllers.MultiTenancy;

/// <summary>مدیریت اشتراک سازمان، ظرفیت پرسنل/بیمار و پرداخت‌های اشتراک.</summary>
[Route("api/admin/organizations/{organizationId:int}/subscription")]
[ApiController]
[Authorize]
public class OrganizationSubscriptionsController : ControllerBase
{
    private readonly IOrganizationSubscriptionService _subscriptions;

    public OrganizationSubscriptionsController(IOrganizationSubscriptionService subscriptions)
    {
        _subscriptions = subscriptions;
    }

    [HttpGet]
    public async Task<ActionResult<OrganizationSubscriptionDto?>> GetCurrent(int organizationId)
        => Ok(await _subscriptions.GetCurrentAsync(organizationId));

    [HttpGet("usage")]
    public async Task<ActionResult<OrganizationUsageSummaryDto>> GetUsage(int organizationId)
        => Ok(await _subscriptions.GetUsageAsync(organizationId));

    [HttpGet("capacity/{metricKey}")]
    public async Task<ActionResult<CapacityCheckResultDto>> CheckCapacity(int organizationId, string metricKey, [FromQuery] int additional = 1)
        => Ok(await _subscriptions.CheckCapacityAsync(organizationId, metricKey, additional));

    [HttpPost]
    public async Task<ActionResult<OrganizationSubscriptionDto>> Create(int organizationId, [FromBody] CreateOrganizationSubscriptionDto dto)
        => StatusCode(StatusCodes.Status201Created, await _subscriptions.CreateOrActivateAsync(organizationId, dto, CurrentUserId));

    [HttpPost("renew")]
    public async Task<ActionResult<OrganizationSubscriptionDto>> Renew(int organizationId, [FromBody] RenewSubscriptionDto dto)
        => Ok(await _subscriptions.RenewAsync(organizationId, dto, CurrentUserId));

    [HttpPost("change-plan")]
    public async Task<ActionResult<OrganizationSubscriptionDto>> ChangePlan(int organizationId, [FromBody] ChangeSubscriptionPlanDto dto)
        => Ok(await _subscriptions.ChangePlanAsync(organizationId, dto, CurrentUserId));

    [HttpPost("suspend")]
    public async Task<ActionResult<OrganizationSubscriptionDto>> Suspend(int organizationId, [FromBody] OrganizationActionDto dto)
        => Ok(await _subscriptions.SuspendAsync(organizationId, dto.Reason ?? string.Empty, CurrentUserId));

    [HttpPost("cancel")]
    public async Task<ActionResult<OrganizationSubscriptionDto>> Cancel(int organizationId, [FromBody] OrganizationActionDto dto)
        => Ok(await _subscriptions.CancelAsync(organizationId, dto.Reason ?? string.Empty, CurrentUserId));

    [HttpPost("capacity")]
    public async Task<ActionResult<OrganizationSubscriptionDto>> AddCapacity(int organizationId, [FromBody] AddCapacityDto dto)
        => Ok(await _subscriptions.AddCapacityAsync(organizationId, dto, CurrentUserId));

    [HttpPost("payments")]
    public async Task<ActionResult<SubscriptionPaymentDto>> RecordPayment(int organizationId, [FromBody] RecordSubscriptionPaymentDto dto)
        => StatusCode(StatusCodes.Status201Created, await _subscriptions.RecordPaymentAsync(organizationId, dto, CurrentUserId));

    private string CurrentUserId => User.FindFirst(System.Security.Claims.ClaimTypes.NameIdentifier)?.Value ?? string.Empty;
}
