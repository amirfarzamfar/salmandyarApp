using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Salmandyar.Application.DTOs.Common;
using Salmandyar.Application.DTOs.Marketplace;
using Salmandyar.Application.Services.Marketplace;
using Salmandyar.Domain.Constants;
using Salmandyar.Domain.Enums;

namespace Salmandyar.API.Controllers;

/// <summary>
/// فاز ۴ — پنل ادمین بازار برای مدیریت تجاری: قواعد کمیسیون، پرداخت، تسویه،
/// اشتراک ارائه‌دهنده، قرارداد و گزارش‌های تجاری.
/// </summary>
[Authorize(Roles = Roles.AdsManagementRoles)]
[ApiController]
[Route("api/admin/marketplace/business")]
public class MarketplaceBusinessAdminController : ControllerBase
{
    private readonly IMarketplaceBusinessService _service;

    public MarketplaceBusinessAdminController(IMarketplaceBusinessService service)
    {
        _service = service;
    }

    private string? ActorUserId => User.FindFirstValue(ClaimTypes.NameIdentifier);

    // ---------- Commission Rules ----------

    [HttpGet("commission-rules")]
    [ProducesResponseType(typeof(PagedResponse<MarketplaceCommissionRuleDto>), 200)]
    public async Task<IActionResult> GetCommissionRules([FromQuery] MarketplaceCommissionRuleQueryDto query)
    {
        return Ok(await _service.GetCommissionRulesAsync(query));
    }

    [HttpGet("commission-rules/{id:int}")]
    public async Task<IActionResult> GetCommissionRule(int id)
    {
        try
        {
            return Ok(await _service.GetCommissionRuleAsync(id));
        }
        catch (KeyNotFoundException ex) { return NotFound(ex.Message); }
    }

    [HttpPost("commission-rules")]
    public async Task<IActionResult> CreateCommissionRule([FromBody] UpsertMarketplaceCommissionRuleDto dto)
    {
        if (ActorUserId == null) return Unauthorized();
        try
        {
            return Ok(await _service.UpsertCommissionRuleAsync(null, dto, ActorUserId));
        }
        catch (KeyNotFoundException ex) { return NotFound(ex.Message); }
        catch (InvalidOperationException ex) { return BadRequest(ex.Message); }
    }

    [HttpPut("commission-rules/{id:int}")]
    public async Task<IActionResult> UpdateCommissionRule(int id, [FromBody] UpsertMarketplaceCommissionRuleDto dto)
    {
        if (ActorUserId == null) return Unauthorized();
        try
        {
            return Ok(await _service.UpsertCommissionRuleAsync(id, dto, ActorUserId));
        }
        catch (KeyNotFoundException ex) { return NotFound(ex.Message); }
        catch (InvalidOperationException ex) { return BadRequest(ex.Message); }
    }

    [HttpDelete("commission-rules/{id:int}")]
    public async Task<IActionResult> DeleteCommissionRule(int id)
    {
        if (ActorUserId == null) return Unauthorized();
        try
        {
            await _service.DeleteCommissionRuleAsync(id, ActorUserId);
            return NoContent();
        }
        catch (KeyNotFoundException ex) { return NotFound(ex.Message); }
        catch (InvalidOperationException ex) { return BadRequest(ex.Message); }
    }

    // ---------- Payments ----------

    [HttpGet("payments")]
    [ProducesResponseType(typeof(PagedResponse<MarketplacePaymentDto>), 200)]
    public async Task<IActionResult> GetPayments([FromQuery] MarketplacePaymentQueryDto query)
    {
        return Ok(await _service.GetPaymentsAsync(query));
    }

    [HttpGet("payments/{id:guid}")]
    public async Task<IActionResult> GetPayment(Guid id)
    {
        try
        {
            return Ok(await _service.GetPaymentAsync(id));
        }
        catch (KeyNotFoundException ex) { return NotFound(ex.Message); }
    }

    [HttpPost("payments/{id:guid}/mark-paid")]
    public async Task<IActionResult> MarkPaid(Guid id)
    {
        if (ActorUserId == null) return Unauthorized();
        try
        {
            return Ok(await _service.MarkPaymentPaidAsync(id, ActorUserId));
        }
        catch (KeyNotFoundException ex) { return NotFound(ex.Message); }
        catch (InvalidOperationException ex) { return BadRequest(ex.Message); }
    }

    [HttpPost("payments/{id:guid}/refund")]
    public async Task<IActionResult> Refund(Guid id, [FromBody] RefundMarketplacePaymentDto dto)
    {
        if (ActorUserId == null) return Unauthorized();
        try
        {
            return Ok(await _service.RefundPaymentAsync(id, dto, ActorUserId));
        }
        catch (KeyNotFoundException ex) { return NotFound(ex.Message); }
        catch (InvalidOperationException ex) { return BadRequest(ex.Message); }
    }

    [HttpGet("providers/{providerProfileId:guid}/earnings")]
    public async Task<IActionResult> GetProviderEarnings(Guid providerProfileId)
    {
        try
        {
            return Ok(await _service.GetProviderEarningsAsync(providerProfileId));
        }
        catch (KeyNotFoundException ex) { return NotFound(ex.Message); }
    }

    // ---------- Settlements ----------

    [HttpGet("settlements")]
    [ProducesResponseType(typeof(PagedResponse<MarketplaceSettlementDto>), 200)]
    public async Task<IActionResult> GetSettlements([FromQuery] MarketplaceSettlementQueryDto query)
    {
        return Ok(await _service.GetSettlementsAsync(query));
    }

    [HttpGet("settlements/{id:guid}")]
    public async Task<IActionResult> GetSettlement(Guid id)
    {
        try
        {
            return Ok(await _service.GetSettlementAsync(id));
        }
        catch (KeyNotFoundException ex) { return NotFound(ex.Message); }
    }

    [HttpPost("settlements/{id:guid}/process")]
    public async Task<IActionResult> ProcessSettlement(Guid id, [FromBody] ProcessSettlementDto dto)
    {
        if (ActorUserId == null) return Unauthorized();
        try
        {
            return Ok(await _service.ProcessSettlementAsync(id, dto, ActorUserId));
        }
        catch (KeyNotFoundException ex) { return NotFound(ex.Message); }
        catch (InvalidOperationException ex) { return BadRequest(ex.Message); }
    }

    [HttpPost("settlements/{id:guid}/cancel")]
    public async Task<IActionResult> CancelSettlement(Guid id)
    {
        if (ActorUserId == null) return Unauthorized();
        try
        {
            return Ok(await _service.CancelSettlementAsync(id, ActorUserId));
        }
        catch (KeyNotFoundException ex) { return NotFound(ex.Message); }
        catch (InvalidOperationException ex) { return BadRequest(ex.Message); }
    }

    // ---------- Provider Plans ----------

    [HttpGet("plans")]
    public async Task<IActionResult> GetPlans([FromQuery] bool includeInactive = true)
    {
        return Ok(await _service.GetProviderPlansAsync(includeInactive));
    }

    [HttpPost("plans")]
    public async Task<IActionResult> CreatePlan([FromBody] UpsertMarketplaceProviderPlanDto dto)
    {
        try
        {
            return Ok(await _service.UpsertProviderPlanAsync(null, dto));
        }
        catch (InvalidOperationException ex) { return BadRequest(ex.Message); }
    }

    [HttpPut("plans/{id:int}")]
    public async Task<IActionResult> UpdatePlan(int id, [FromBody] UpsertMarketplaceProviderPlanDto dto)
    {
        try
        {
            return Ok(await _service.UpsertProviderPlanAsync(id, dto));
        }
        catch (KeyNotFoundException ex) { return NotFound(ex.Message); }
        catch (InvalidOperationException ex) { return BadRequest(ex.Message); }
    }

    [HttpDelete("plans/{id:int}")]
    public async Task<IActionResult> DeletePlan(int id)
    {
        try
        {
            await _service.DeleteProviderPlanAsync(id);
            return NoContent();
        }
        catch (KeyNotFoundException ex) { return NotFound(ex.Message); }
        catch (InvalidOperationException ex) { return BadRequest(ex.Message); }
    }

    // ---------- Provider Subscriptions ----------

    [HttpGet("subscriptions")]
    [ProducesResponseType(typeof(PagedResponse<MarketplaceProviderSubscriptionDto>), 200)]
    public async Task<IActionResult> GetSubscriptions([FromQuery] MarketplaceProviderSubscriptionQueryDto query)
    {
        return Ok(await _service.GetProviderSubscriptionsAsync(query));
    }

    [HttpGet("providers/{providerProfileId:guid}/subscription")]
    public async Task<IActionResult> GetProviderSubscription(Guid providerProfileId)
    {
        return Ok(await _service.GetProviderSubscriptionAsync(providerProfileId));
    }

    [HttpPost("subscriptions/{subscriptionId:int}/status")]
    public async Task<IActionResult> SetSubscriptionStatus(int subscriptionId, [FromBody] SetSubscriptionStatusRequest body)
    {
        if (ActorUserId == null) return Unauthorized();
        try
        {
            return Ok(await _service.AdminSetSubscriptionStatusAsync(subscriptionId, body.Status, ActorUserId));
        }
        catch (KeyNotFoundException ex) { return NotFound(ex.Message); }
        catch (InvalidOperationException ex) { return BadRequest(ex.Message); }
    }

    // ---------- Contracts ----------

    [HttpGet("contracts")]
    [ProducesResponseType(typeof(PagedResponse<MarketplaceContractDto>), 200)]
    public async Task<IActionResult> GetContracts([FromQuery] MarketplaceContractQueryDto query)
    {
        return Ok(await _service.GetContractsAsync(query));
    }

    [HttpGet("contracts/{id:guid}")]
    public async Task<IActionResult> GetContract(Guid id)
    {
        try
        {
            return Ok(await _service.GetContractAsync(id));
        }
        catch (KeyNotFoundException ex) { return NotFound(ex.Message); }
    }

    // ---------- Business Reports ----------

    [HttpGet("reports/summary")]
    public async Task<IActionResult> GetSummary([FromQuery] MarketplaceBusinessReportQueryDto query)
    {
        return Ok(await _service.GetBusinessSummaryAsync(query));
    }

    [HttpGet("reports/revenue-breakdown")]
    public async Task<IActionResult> GetRevenueBreakdown([FromQuery] MarketplaceBusinessReportQueryDto query)
    {
        return Ok(await _service.GetRevenueBreakdownAsync(query));
    }
}

/// <summary>بدنهٔ تغییر وضعیت اشتراک توسط ادمین.</summary>
public class SetSubscriptionStatusRequest
{
    public SubscriptionStatus Status { get; set; }
}
