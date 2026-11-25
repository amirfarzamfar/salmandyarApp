using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Salmandyar.Application.DTOs.MultiTenancy;
using Salmandyar.Application.Services.MultiTenancy;

namespace Salmandyar.API.Controllers.MultiTenancy;

/// <summary>مشاهده فعالیت‌های ثبت‌شده (Audit) یک سازمان.</summary>
[Route("api/admin/organizations/{organizationId:int}/audit")]
[ApiController]
[Authorize]
public class OrganizationAuditController : ControllerBase
{
    private readonly IOrganizationAuditService _audit;

    public OrganizationAuditController(IOrganizationAuditService audit)
    {
        _audit = audit;
    }

    [HttpGet]
    public async Task<ActionResult> GetPaged(int organizationId, [FromQuery] OrganizationAuditQueryFilter filter)
        => Ok(await _audit.GetPagedAsync(organizationId, filter));
}

/// <summary>مشاهده فعالیت‌های ثبت‌شده تمام سازمان‌ها (Super Admin).</summary>
[Route("api/admin/audit")]
[ApiController]
[Authorize]
public class AuditAdminController : ControllerBase
{
    private readonly IOrganizationAuditService _audit;

    public AuditAdminController(IOrganizationAuditService audit)
    {
        _audit = audit;
    }

    [HttpGet]
    public async Task<ActionResult> GetPaged([FromQuery] int? organizationId, [FromQuery] OrganizationAuditQueryFilter filter)
        => Ok(await _audit.GetPagedAsync(organizationId, filter));
}
