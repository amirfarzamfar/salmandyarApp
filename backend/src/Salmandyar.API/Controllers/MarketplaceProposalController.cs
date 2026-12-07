using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Salmandyar.Application.DTOs.Marketplace;
using Salmandyar.Application.Services.Marketplace;

namespace Salmandyar.API.Controllers;

/// <summary>
/// پیشنهاد قیمت: ارائه‌دهندهٔ تأییدشده پیشنهاد ثبت می‌کند و متقاضی روی پیشنهادها تصمیم می‌گیرد.
/// از همان احراز هویت موجود استفاده می‌کند.
/// </summary>
[Authorize]
[ApiController]
[Route("api/marketplace/proposals")]
public class MarketplaceProposalController : ControllerBase
{
    private readonly IMarketplaceProposalService _service;

    public MarketplaceProposalController(IMarketplaceProposalService service)
    {
        _service = service;
    }

    private string? UserId => User.FindFirstValue(ClaimTypes.NameIdentifier);

    [HttpPost]
    public async Task<IActionResult> Create([FromBody] CreateServiceProposalDto dto)
    {
        if (UserId == null) return Unauthorized();
        try
        {
            return Ok(await _service.CreateAsync(UserId, dto));
        }
        catch (KeyNotFoundException ex) { return NotFound(ex.Message); }
        catch (UnauthorizedAccessException) { return Forbid(); }
        catch (InvalidOperationException ex) { return BadRequest(ex.Message); }
    }

    [HttpGet("mine")]
    public async Task<IActionResult> GetMine()
    {
        if (UserId == null) return Unauthorized();
        return Ok(await _service.GetMyProposalsAsync(UserId));
    }

    [HttpGet("request/{requestId:guid}")]
    public async Task<IActionResult> GetForMyRequest(Guid requestId)
    {
        if (UserId == null) return Unauthorized();
        try
        {
            return Ok(await _service.GetProposalsForMyRequestAsync(UserId, requestId));
        }
        catch (KeyNotFoundException) { return NotFound(); }
        catch (UnauthorizedAccessException) { return Forbid(); }
    }

    [HttpGet("{id:guid}")]
    public async Task<IActionResult> Get(Guid id)
    {
        var result = await _service.GetByIdAsync(id);
        if (result == null) return NotFound();
        return Ok(result);
    }

    [HttpPut("{id:guid}")]
    public async Task<IActionResult> Update(Guid id, [FromBody] UpdateServiceProposalDto dto)
    {
        if (UserId == null) return Unauthorized();
        try
        {
            return Ok(await _service.UpdateAsync(UserId, id, dto));
        }
        catch (KeyNotFoundException) { return NotFound(); }
        catch (UnauthorizedAccessException) { return Forbid(); }
        catch (InvalidOperationException ex) { return BadRequest(ex.Message); }
    }

    [HttpPost("{id:guid}/withdraw")]
    public async Task<IActionResult> Withdraw(Guid id)
    {
        if (UserId == null) return Unauthorized();
        try
        {
            return Ok(await _service.WithdrawAsync(UserId, id));
        }
        catch (KeyNotFoundException) { return NotFound(); }
        catch (UnauthorizedAccessException) { return Forbid(); }
        catch (InvalidOperationException ex) { return BadRequest(ex.Message); }
    }

    [HttpPost("{id:guid}/decide")]
    public async Task<IActionResult> Decide(Guid id, [FromBody] ProposalDecisionDto dto)
    {
        if (UserId == null) return Unauthorized();
        try
        {
            return Ok(await _service.DecideAsync(UserId, id, dto));
        }
        catch (KeyNotFoundException) { return NotFound(); }
        catch (UnauthorizedAccessException) { return Forbid(); }
        catch (InvalidOperationException ex) { return BadRequest(ex.Message); }
    }
}
