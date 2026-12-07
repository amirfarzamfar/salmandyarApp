using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Salmandyar.Application.DTOs.Marketplace;
using Salmandyar.Application.Services.Marketplace;

namespace Salmandyar.API.Controllers;

/// <summary>
/// فاز ۴ — بخش تجاری بازار برای متقاضی و ارائه‌دهنده: پرداخت، تسویه، اشتراک و قرارداد.
/// دسترسی به داده‌ها بر اساس هویت کاربر جاری اعمال می‌شود.
/// </summary>
[Authorize]
[ApiController]
[Route("api/marketplace/business")]
public class MarketplaceBusinessController : ControllerBase
{
    private readonly IMarketplaceBusinessService _service;

    public MarketplaceBusinessController(IMarketplaceBusinessService service)
    {
        _service = service;
    }

    private string? UserId => User.FindFirstValue(ClaimTypes.NameIdentifier);

    // ---------- Payments ----------

    [HttpGet("my-payments")]
    public async Task<IActionResult> GetMyPayments()
    {
        if (UserId == null) return Unauthorized();
        return Ok(await _service.GetMyPaymentsAsync(UserId));
    }

    [HttpGet("provider-payments")]
    public async Task<IActionResult> GetProviderPayments()
    {
        if (UserId == null) return Unauthorized();
        return Ok(await _service.GetProviderPaymentsAsync(UserId));
    }

    [HttpGet("my-earnings")]
    public async Task<IActionResult> GetMyEarnings()
    {
        if (UserId == null) return Unauthorized();
        return Ok(await _service.GetMyProviderEarningsAsync(UserId));
    }

    [HttpGet("payments/{id:guid}")]
    public async Task<IActionResult> GetPayment(Guid id)
    {
        if (UserId == null) return Unauthorized();
        try
        {
            return Ok(await _service.GetPaymentAsync(id));
        }
        catch (KeyNotFoundException ex) { return NotFound(ex.Message); }
    }

    [HttpGet("payments/booking/{bookingId:guid}")]
    public async Task<IActionResult> GetPaymentByBooking(Guid bookingId)
    {
        if (UserId == null) return Unauthorized();
        return Ok(await _service.GetPaymentByBookingAsync(bookingId));
    }

    [HttpPost("payments")]
    public async Task<IActionResult> RecordPayment([FromBody] RecordMarketplacePaymentDto dto)
    {
        if (UserId == null) return Unauthorized();
        try
        {
            return Ok(await _service.RecordPaymentAsync(UserId, dto));
        }
        catch (KeyNotFoundException ex) { return NotFound(ex.Message); }
        catch (UnauthorizedAccessException) { return Forbid(); }
        catch (InvalidOperationException ex) { return BadRequest(ex.Message); }
    }

    // ---------- Settlements ----------

    [HttpGet("my-settlements")]
    public async Task<IActionResult> GetMySettlements()
    {
        if (UserId == null) return Unauthorized();
        return Ok(await _service.GetMySettlementsAsync(UserId));
    }

    [HttpGet("settlements/{id:guid}")]
    public async Task<IActionResult> GetSettlement(Guid id)
    {
        if (UserId == null) return Unauthorized();
        try
        {
            return Ok(await _service.GetSettlementAsync(id));
        }
        catch (KeyNotFoundException ex) { return NotFound(ex.Message); }
    }

    [HttpPost("settlements")]
    public async Task<IActionResult> RequestSettlement([FromBody] RequestSettlementDto dto)
    {
        if (UserId == null) return Unauthorized();
        try
        {
            return Ok(await _service.RequestSettlementAsync(UserId, dto));
        }
        catch (KeyNotFoundException ex) { return NotFound(ex.Message); }
        catch (UnauthorizedAccessException) { return Forbid(); }
        catch (InvalidOperationException ex) { return BadRequest(ex.Message); }
    }

    // ---------- Provider Plans & Subscriptions ----------

    [HttpGet("plans")]
    public async Task<IActionResult> GetPlans()
    {
        return Ok(await _service.GetProviderPlansAsync(includeInactive: false));
    }

    [HttpGet("my-subscription")]
    public async Task<IActionResult> GetMySubscription()
    {
        if (UserId == null) return Unauthorized();
        return Ok(await _service.GetMyProviderSubscriptionAsync(UserId));
    }

    [HttpPost("subscribe")]
    public async Task<IActionResult> Subscribe([FromBody] SubscribeProviderDto dto)
    {
        if (UserId == null) return Unauthorized();
        try
        {
            return Ok(await _service.SubscribeMyProviderAsync(UserId, dto));
        }
        catch (KeyNotFoundException ex) { return NotFound(ex.Message); }
        catch (UnauthorizedAccessException) { return Forbid(); }
        catch (InvalidOperationException ex) { return BadRequest(ex.Message); }
    }

    [HttpPost("change-plan")]
    public async Task<IActionResult> ChangePlan([FromBody] ChangeProviderPlanDto dto)
    {
        if (UserId == null) return Unauthorized();
        try
        {
            return Ok(await _service.ChangeProviderPlanAsync(UserId, dto));
        }
        catch (KeyNotFoundException ex) { return NotFound(ex.Message); }
        catch (UnauthorizedAccessException) { return Forbid(); }
        catch (InvalidOperationException ex) { return BadRequest(ex.Message); }
    }

    [HttpPost("cancel-subscription")]
    public async Task<IActionResult> CancelSubscription([FromBody] CancelSubscriptionRequest? body)
    {
        if (UserId == null) return Unauthorized();
        try
        {
            return Ok(await _service.CancelMyProviderSubscriptionAsync(UserId, body?.Reason));
        }
        catch (KeyNotFoundException ex) { return NotFound(ex.Message); }
        catch (UnauthorizedAccessException) { return Forbid(); }
        catch (InvalidOperationException ex) { return BadRequest(ex.Message); }
    }

    // ---------- Contracts ----------

    [HttpGet("my-contracts")]
    public async Task<IActionResult> GetMyContracts()
    {
        if (UserId == null) return Unauthorized();
        return Ok(await _service.GetMyContractsAsync(UserId));
    }

    [HttpGet("contracts/{id:guid}")]
    public async Task<IActionResult> GetContract(Guid id)
    {
        if (UserId == null) return Unauthorized();
        try
        {
            return Ok(await _service.GetContractAsync(id));
        }
        catch (KeyNotFoundException ex) { return NotFound(ex.Message); }
    }

    [HttpGet("contracts/booking/{bookingId:guid}")]
    public async Task<IActionResult> GetContractByBooking(Guid bookingId)
    {
        if (UserId == null) return Unauthorized();
        return Ok(await _service.GetContractByBookingAsync(bookingId));
    }

    [HttpPost("contracts")]
    public async Task<IActionResult> CreateOrUpdateContract([FromBody] UpsertMarketplaceContractDto dto)
    {
        if (UserId == null) return Unauthorized();
        try
        {
            return Ok(await _service.CreateOrUpdateContractAsync(UserId, dto));
        }
        catch (KeyNotFoundException ex) { return NotFound(ex.Message); }
        catch (UnauthorizedAccessException) { return Forbid(); }
        catch (InvalidOperationException ex) { return BadRequest(ex.Message); }
    }

    [HttpPost("contracts/{id:guid}/sign")]
    public async Task<IActionResult> SignContract(Guid id, [FromBody] SignMarketplaceContractDto dto)
    {
        if (UserId == null) return Unauthorized();
        try
        {
            return Ok(await _service.SignContractAsync(UserId, id, dto));
        }
        catch (KeyNotFoundException ex) { return NotFound(ex.Message); }
        catch (UnauthorizedAccessException) { return Forbid(); }
        catch (InvalidOperationException ex) { return BadRequest(ex.Message); }
    }

    [HttpPost("contracts/{id:guid}/cancel")]
    public async Task<IActionResult> CancelContract(Guid id, [FromBody] CancelMarketplaceContractDto dto)
    {
        if (UserId == null) return Unauthorized();
        try
        {
            return Ok(await _service.CancelContractAsync(UserId, id, dto));
        }
        catch (KeyNotFoundException ex) { return NotFound(ex.Message); }
        catch (UnauthorizedAccessException) { return Forbid(); }
        catch (InvalidOperationException ex) { return BadRequest(ex.Message); }
    }
}

/// <summary>بدنهٔ اختیاری لغو اشتراک ارائه‌دهنده.</summary>
public class CancelSubscriptionRequest
{
    public string? Reason { get; set; }
}
