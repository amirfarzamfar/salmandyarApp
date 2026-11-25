using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Salmandyar.Application.DTOs.MultiTenancy;
using Salmandyar.Application.Services.MultiTenancy;

namespace Salmandyar.API.Controllers.MultiTenancy;

/// <summary>مدیریت مالی و کمیسیون یک سازمان مشخص.</summary>
[Route("api/admin/organizations/{organizationId:int}/finance")]
[ApiController]
[Authorize]
public class OrganizationFinanceController : ControllerBase
{
    private readonly IOrganizationFinanceService _finance;

    public OrganizationFinanceController(IOrganizationFinanceService finance)
    {
        _finance = finance;
    }

    [HttpGet("summary")]
    public async Task<ActionResult<OrganizationFinancialSummaryDto>> GetSummary(int organizationId)
        => Ok(await _finance.GetSummaryAsync(organizationId));

    [HttpGet("transactions")]
    public async Task<ActionResult> GetTransactions(int organizationId, [FromQuery] OrganizationTransactionQueryFilter filter)
    {
        filter.OrganizationId = organizationId;
        return Ok(await _finance.GetTransactionsAsync(filter));
    }

    [HttpGet("commissions")]
    public async Task<ActionResult> GetCommissions(int organizationId)
        => Ok(await _finance.GetCommissionsAsync(organizationId));

    [HttpPost("commissions")]
    public async Task<ActionResult<OrganizationCommissionDto>> CreateCommission(int organizationId, [FromBody] UpsertOrganizationCommissionDto dto)
        => Ok(await _finance.UpsertCommissionAsync(organizationId, null, dto, CurrentUserId));

    [HttpPut("commissions/{commissionId:int}")]
    public async Task<ActionResult<OrganizationCommissionDto>> UpdateCommission(int organizationId, int commissionId, [FromBody] UpsertOrganizationCommissionDto dto)
        => Ok(await _finance.UpsertCommissionAsync(organizationId, commissionId, dto, CurrentUserId));

    [HttpPost("commissions/{commissionId:int}/settle")]
    public async Task<ActionResult<OrganizationCommissionDto>> SettleCommission(int organizationId, int commissionId, [FromBody] SettleCommissionDto dto)
        => Ok(await _finance.SettleCommissionAsync(organizationId, commissionId, dto.Amount, CurrentUserId));

    private string CurrentUserId => User.FindFirst(System.Security.Claims.ClaimTypes.NameIdentifier)?.Value ?? string.Empty;
}

/// <summary>مدیریت مالی سراسری (فقط Super Admin).</summary>
[Route("api/admin/finance")]
[ApiController]
[Authorize]
public class FinanceAdminController : ControllerBase
{
    private readonly IOrganizationFinanceService _finance;

    public FinanceAdminController(IOrganizationFinanceService finance)
    {
        _finance = finance;
    }

    [HttpGet("transactions")]
    public async Task<ActionResult> GetTransactions([FromQuery] OrganizationTransactionQueryFilter filter)
        => Ok(await _finance.GetTransactionsAsync(filter));

    [HttpGet("summaries")]
    public async Task<ActionResult> GetSummaries()
        => Ok(await _finance.GetAllSummariesAsync());

    private string CurrentUserId => User.FindFirst(System.Security.Claims.ClaimTypes.NameIdentifier)?.Value ?? string.Empty;
}

/// <summary>ورودی تسویه کمیسیون.</summary>
public class SettleCommissionDto
{
    public decimal Amount { get; set; }
}
