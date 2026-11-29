using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Salmandyar.Application.Common.Interfaces;
using Salmandyar.Application.DTOs.MultiTenancy;
using Salmandyar.Application.Services.MultiTenancy;
using Salmandyar.Domain.Constants;

namespace Salmandyar.API.Controllers.MultiTenancy;

/// <summary>بررسی درخواست‌های اشتراک ثبت‌شده توسط سازمان‌ها (فقط Super Admin).</summary>
[Route("api/admin/subscription-requests")]
[ApiController]
[Authorize(Roles = Roles.SuperAdmin)]
public class OrganizationSubscriptionRequestsController : ControllerBase
{
    private readonly IOrganizationSubscriptionRequestService _requests;

    public OrganizationSubscriptionRequestsController(IOrganizationSubscriptionRequestService requests)
    {
        _requests = requests;
    }

    [HttpGet]
    public async Task<ActionResult> GetRequests([FromQuery] SubscriptionRequestQueryFilter filter)
        => Ok(await _requests.GetRequestsAsync(filter));

    [HttpPost("{id:int}/approve")]
    public async Task<ActionResult<SubscriptionRequestDto>> Approve(int id, [FromBody] ReviewSubscriptionRequestDto dto)
        => Ok(await _requests.ApproveAsync(id, dto, CurrentUserId));

    [HttpPost("{id:int}/reject")]
    public async Task<ActionResult<SubscriptionRequestDto>> Reject(int id, [FromBody] ReviewSubscriptionRequestDto dto)
        => Ok(await _requests.RejectAsync(id, dto, CurrentUserId));

    private string CurrentUserId => User.FindFirst(System.Security.Claims.ClaimTypes.NameIdentifier)?.Value ?? string.Empty;
}

/// <summary>
/// درخواست اشتراک در پنل سازمان. سازمان‌ها فقط می‌توانند پلن‌های فعال را مشاهده و درخواست ثبت/لغو کنند.
/// </summary>
[Route("api/tenant/subscription-requests")]
[ApiController]
[Authorize]
public class TenantSubscriptionRequestsController : ControllerBase
{
    private readonly IOrganizationSubscriptionRequestService _requests;
    private readonly ITenantContext _tenant;

    public TenantSubscriptionRequestsController(IOrganizationSubscriptionRequestService requests, ITenantContext tenant)
    {
        _requests = requests;
        _tenant = tenant;
    }

    /// <summary>پلن‌های اشتراک فعال قابل انتخاب (فقط مشاهده، بدون امکان تعریف/ویرایش).</summary>
    [HttpGet("plans")]
    public async Task<ActionResult> GetPlans()
        => Ok(await _requests.GetRequestablePlansAsync());

    [HttpGet]
    public async Task<ActionResult> GetMyRequests([FromQuery] SubscriptionRequestQueryFilter filter)
    {
        if (_tenant.OrganizationId is not int organizationId || organizationId <= 0)
        {
            return BadRequest(new { error = "سازمان فعال انتخاب نشده است." });
        }

        filter.OrganizationId = organizationId;
        return Ok(await _requests.GetRequestsAsync(filter));
    }

    [HttpPost]
    public async Task<ActionResult<SubscriptionRequestDto>> Create([FromBody] CreateSubscriptionRequestDto dto)
    {
        if (_tenant.OrganizationId is not int organizationId || organizationId <= 0)
        {
            return BadRequest(new { error = "سازمان فعال انتخاب نشده است." });
        }

        var created = await _requests.CreateAsync(organizationId, dto, CurrentUserId);
        return StatusCode(StatusCodes.Status201Created, created);
    }

    [HttpDelete("{id:int}")]
    public async Task<ActionResult<SubscriptionRequestDto>> Cancel(int id)
    {
        if (_tenant.OrganizationId is not int organizationId || organizationId <= 0)
        {
            return BadRequest(new { error = "سازمان فعال انتخاب نشده است." });
        }

        return Ok(await _requests.CancelAsync(organizationId, id, CurrentUserId));
    }

    private string CurrentUserId => User.FindFirst(System.Security.Claims.ClaimTypes.NameIdentifier)?.Value ?? string.Empty;
}
