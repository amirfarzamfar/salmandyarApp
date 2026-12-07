using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Salmandyar.Application.DTOs.Common;
using Salmandyar.Application.DTOs.Marketplace;
using Salmandyar.Application.Services.Marketplace;
using Salmandyar.Domain.Constants;
using Salmandyar.Domain.Enums;

namespace Salmandyar.API.Controllers;

/// <summary>عملیات بازار در پنل ادمین (پیشنهادها، رزروها، نظرات، شکایت‌ها، پشتیبانی و جایگزینی).</summary>
[Authorize(Roles = Roles.AdsManagementRoles)]
[ApiController]
[Route("api/admin/marketplace/ops")]
public class MarketplaceOperationsAdminController : ControllerBase
{
    private readonly IMarketplaceProposalService _proposalService;
    private readonly IMarketplaceBookingService _bookingService;
    private readonly IServiceReviewService _reviewService;
    private readonly IMarketplaceComplaintService _complaintService;
    private readonly IMarketplaceSupportService _supportService;
    private readonly IProviderReplacementService _replacementService;

    public MarketplaceOperationsAdminController(
        IMarketplaceProposalService proposalService,
        IMarketplaceBookingService bookingService,
        IServiceReviewService reviewService,
        IMarketplaceComplaintService complaintService,
        IMarketplaceSupportService supportService,
        IProviderReplacementService replacementService)
    {
        _proposalService = proposalService;
        _bookingService = bookingService;
        _reviewService = reviewService;
        _complaintService = complaintService;
        _supportService = supportService;
        _replacementService = replacementService;
    }

    private string? ActorUserId => User.FindFirstValue(ClaimTypes.NameIdentifier);

    // ---------- Proposals ----------

    [HttpGet("proposals")]
    [ProducesResponseType(typeof(PagedResponse<ServiceProposalDto>), 200)]
    public async Task<IActionResult> GetProposals([FromQuery] ServiceProposalQueryDto query)
    {
        return Ok(await _proposalService.GetPagedAsync(query));
    }

    [HttpPost("proposals/expire-stale")]
    public async Task<IActionResult> ExpireStaleProposals()
    {
        return Ok(new { expired = await _proposalService.ExpireStaleAsync() });
    }

    // ---------- Bookings ----------

    [HttpGet("bookings")]
    [ProducesResponseType(typeof(PagedResponse<ServiceBookingDto>), 200)]
    public async Task<IActionResult> GetBookings([FromQuery] ServiceBookingQueryDto query)
    {
        return Ok(await _bookingService.GetPagedAsync(query));
    }

    [HttpGet("bookings/{id:guid}")]
    public async Task<IActionResult> GetBooking(Guid id)
    {
        var result = await _bookingService.GetByIdAsync(id);
        if (result == null) return NotFound();
        return Ok(result);
    }

    [HttpPost("bookings/{id:guid}/status")]
    public async Task<IActionResult> UpdateBookingStatus(Guid id, [FromBody] AdminBookingStatusDto dto)
    {
        try
        {
            return Ok(await _bookingService.AdminUpdateStatusAsync(id, dto.Status, ActorUserId ?? string.Empty, dto.Note));
        }
        catch (KeyNotFoundException) { return NotFound(); }
        catch (InvalidOperationException ex) { return BadRequest(ex.Message); }
    }

    // ---------- Reviews ----------

    [HttpGet("reviews")]
    [ProducesResponseType(typeof(PagedResponse<ServiceReviewDto>), 200)]
    public async Task<IActionResult> GetReviews([FromQuery] ServiceReviewQueryDto query)
    {
        return Ok(await _reviewService.GetPagedAsync(query));
    }

    [HttpPost("reviews/{id:guid}/moderate")]
    public async Task<IActionResult> ModerateReview(Guid id, [FromBody] ReviewModerationDto dto)
    {
        try
        {
            return Ok(await _reviewService.ModerateAsync(id, dto, ActorUserId ?? string.Empty));
        }
        catch (KeyNotFoundException) { return NotFound(); }
    }

    [HttpGet("reviews/providers/{providerProfileId:guid}/summary")]
    public async Task<IActionResult> GetProviderRatingSummary(Guid providerProfileId)
    {
        return Ok(await _reviewService.GetProviderRatingSummaryAsync(providerProfileId));
    }

    [HttpPost("reviews/providers/{providerProfileId:guid}/recalculate")]
    public async Task<IActionResult> RecalculateProviderRating(Guid providerProfileId)
    {
        await _reviewService.RecalculateProviderRatingAsync(providerProfileId);
        return NoContent();
    }

    // ---------- Complaints ----------

    [HttpGet("complaints")]
    [ProducesResponseType(typeof(PagedResponse<MarketplaceComplaintDto>), 200)]
    public async Task<IActionResult> GetComplaints([FromQuery] ComplaintQueryDto query)
    {
        return Ok(await _complaintService.GetPagedAsync(query));
    }

    [HttpGet("complaints/{id:guid}")]
    public async Task<IActionResult> GetComplaint(Guid id)
    {
        var result = await _complaintService.GetByIdAsync(id);
        if (result == null) return NotFound();
        return Ok(result);
    }

    [HttpPost("complaints/{id:guid}/resolve")]
    public async Task<IActionResult> ResolveComplaint(Guid id, [FromBody] ResolveComplaintDto dto)
    {
        try
        {
            return Ok(await _complaintService.ResolveAsync(id, dto, ActorUserId ?? string.Empty));
        }
        catch (KeyNotFoundException) { return NotFound(); }
        catch (InvalidOperationException ex) { return BadRequest(ex.Message); }
    }

    // ---------- Support ----------

    [HttpGet("support")]
    [ProducesResponseType(typeof(PagedResponse<SupportTicketDto>), 200)]
    public async Task<IActionResult> GetTickets([FromQuery] SupportTicketQueryDto query)
    {
        return Ok(await _supportService.GetPagedAsync(query, null));
    }

    [HttpGet("support/{id:guid}")]
    public async Task<IActionResult> GetTicket(Guid id)
    {
        var result = await _supportService.GetByIdAsync(id, null, true);
        if (result == null) return NotFound();
        return Ok(result);
    }

    [HttpPost("support/{id:guid}/messages")]
    public async Task<IActionResult> AddTicketMessage(Guid id, [FromBody] AddSupportMessageDto dto)
    {
        if (ActorUserId == null) return Unauthorized();
        try
        {
            return Ok(await _supportService.AddMessageAsync(ActorUserId, id, dto, true));
        }
        catch (KeyNotFoundException) { return NotFound(); }
        catch (InvalidOperationException ex) { return BadRequest(ex.Message); }
    }

    [HttpPut("support/{id:guid}")]
    public async Task<IActionResult> UpdateTicket(Guid id, [FromBody] UpdateSupportTicketDto dto)
    {
        if (ActorUserId == null) return Unauthorized();
        try
        {
            return Ok(await _supportService.UpdateAsync(id, dto, ActorUserId, true));
        }
        catch (KeyNotFoundException) { return NotFound(); }
        catch (InvalidOperationException ex) { return BadRequest(ex.Message); }
    }

    // ---------- Replacements ----------

    [HttpGet("replacements")]
    [ProducesResponseType(typeof(PagedResponse<ProviderReplacementRequestDto>), 200)]
    public async Task<IActionResult> GetReplacements([FromQuery] ReplacementQueryDto query)
    {
        return Ok(await _replacementService.GetPagedAsync(query));
    }

    [HttpGet("replacements/{id:guid}")]
    public async Task<IActionResult> GetReplacement(Guid id)
    {
        var result = await _replacementService.GetByIdAsync(id);
        if (result == null) return NotFound();
        return Ok(result);
    }

    [HttpPost("replacements/{id:guid}/resolve")]
    public async Task<IActionResult> ResolveReplacement(Guid id, [FromBody] ResolveReplacementDto dto)
    {
        try
        {
            return Ok(await _replacementService.ResolveAsync(id, dto, ActorUserId ?? string.Empty));
        }
        catch (KeyNotFoundException) { return NotFound(); }
        catch (InvalidOperationException ex) { return BadRequest(ex.Message); }
    }
}

/// <summary>بدنهٔ درخواست تغییر وضعیت رزرو توسط مدیر.</summary>
public class AdminBookingStatusDto
{
    public MarketplaceBookingStatus Status { get; set; }
    public string? Note { get; set; }
}
