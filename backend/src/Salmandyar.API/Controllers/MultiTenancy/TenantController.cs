using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Salmandyar.Application.DTOs.MultiTenancy;
using Salmandyar.Application.Services.MultiTenancy;
using Salmandyar.Domain.Constants;

namespace Salmandyar.API.Controllers.MultiTenancy;

/// <summary>
/// Context سازمان برای پنل سازمانی: برندینگ، فهرست سازمان‌های کاربر و تغییر سازمان فعال.
/// </summary>
[Route("api/tenant")]
[ApiController]
public class TenantController : ControllerBase
{
    private readonly ITenantService _tenant;
    private readonly IOrganizationMemberService _members;

    public TenantController(ITenantService tenant, IOrganizationMemberService members)
    {
        _tenant = tenant;
        _members = members;
    }

    /// <summary>دریافت برندینگ سازمان بر اساس slug (قابل استفاده پیش از ورود برای صفحه لاگین اختصاصی).</summary>
    [HttpGet("branding/{slug}")]
    [AllowAnonymous]
    public async Task<ActionResult<TenantBrandingDto>> GetBranding(string slug)
    {
        var branding = await _tenant.GetBrandingBySlugAsync(slug);
        return branding == null ? NotFound(new { error = "سازمان یافت نشد." }) : Ok(branding);
    }

    /// <summary>فهرست سازمان‌هایی که کاربر جاری عضو آن‌هاست (برای انتخاب سازمان فعال).</summary>
    [HttpGet("my-organizations")]
    [Authorize]
    public async Task<ActionResult> GetMyOrganizations()
    {
        var userId = CurrentUserId;
        if (string.IsNullOrEmpty(userId)) return Unauthorized();

        var currentOrgId = TryGetCurrentOrganizationId();
        return Ok(await _members.GetMyOrganizationsAsync(userId, currentOrgId));
    }

    /// <summary>تغییر/انتخاب سازمان فعال و صدور توکن جدید با Context سازمان جدید.</summary>
    [HttpPost("switch")]
    [Authorize]
    public async Task<ActionResult<SwitchOrganizationResultDto>> Switch([FromBody] SwitchOrganizationDto dto)
    {
        var userId = CurrentUserId;
        if (string.IsNullOrEmpty(userId)) return Unauthorized();

        var ip = HttpContext.Connection.RemoteIpAddress?.ToString();
        var userAgent = Request.Headers.UserAgent.ToString();

        return Ok(await _tenant.SwitchAsync(dto, userId, ip, userAgent));
    }

    /// <summary>پذیرش دعوت‌نامه عضویت در سازمان.</summary>
    [HttpPost("invitations/accept")]
    [AllowAnonymous]
    public async Task<ActionResult<AcceptInvitationResultDto>> AcceptInvitation([FromBody] AcceptInvitationDto dto)
        => Ok(await _members.AcceptInvitationAsync(dto, CurrentUserId));

    private string? CurrentUserId => User.FindFirst(System.Security.Claims.ClaimTypes.NameIdentifier)?.Value;

    private int? TryGetCurrentOrganizationId()
    {
        var raw = User.FindFirst(TenantClaims.OrganizationId)?.Value;
        return int.TryParse(raw, out var id) ? id : null;
    }
}
