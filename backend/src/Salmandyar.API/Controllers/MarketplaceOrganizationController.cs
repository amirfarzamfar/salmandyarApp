using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Salmandyar.Application.Common.Interfaces;
using Salmandyar.Application.DTOs.Common;
using Salmandyar.Application.DTOs.Marketplace;
using Salmandyar.Application.Services.Marketplace;
using Salmandyar.Domain.Constants;

namespace Salmandyar.API.Controllers;

/// <summary>
/// پنل سازمان در یار بازار: مدیریت پروفایل ارائه‌دهندهٔ حقوقی، خدمات منتشرشده و درخواست‌های مرتبط.
/// سازمان به‌عنوان ارائه‌دهندهٔ حقوقی به Organization متصل می‌شود و از احراز هویت موجود استفاده می‌کند.
/// </summary>
[Authorize(Roles = Roles.OrganizationPanelRoles)]
[ApiController]
[Route("api/organization/marketplace")]
public class MarketplaceOrganizationController : ControllerBase
{
    private readonly IMarketplaceProviderService _providerService;
    private readonly IServiceListingService _listingService;
    private readonly IMarketplaceRequestService _requestService;
    private readonly IMarketplaceProposalService _proposalService;
    private readonly IMarketplaceBookingService _bookingService;
    private readonly IMarketplaceCareIntegrationService _careIntegrationService;
    private readonly ITenantContext _tenant;

    public MarketplaceOrganizationController(
        IMarketplaceProviderService providerService,
        IServiceListingService listingService,
        IMarketplaceRequestService requestService,
        IMarketplaceProposalService proposalService,
        IMarketplaceBookingService bookingService,
        IMarketplaceCareIntegrationService careIntegrationService,
        ITenantContext tenant)
    {
        _providerService = providerService;
        _listingService = listingService;
        _requestService = requestService;
        _proposalService = proposalService;
        _bookingService = bookingService;
        _careIntegrationService = careIntegrationService;
        _tenant = tenant;
    }

    /// <summary>پروفایل بازار سازمان را در صورت وجود برمی‌گرداند؛ در غیر این صورت null.</summary>
    private async Task<MarketplaceProviderDto?> ResolveProviderAsync()
    {
        var organizationId = _tenant.OrganizationId;
        if (organizationId == null) return null;
        return await _providerService.GetByOrganizationAsync(organizationId.Value);
    }

    private string? ActorUserId => User.FindFirstValue(ClaimTypes.NameIdentifier);

    [HttpGet("provider")]
    public async Task<IActionResult> GetProvider()
    {
        var organizationId = _tenant.OrganizationId;
        if (organizationId == null) return Forbid();

        var result = await _providerService.GetByOrganizationAsync(organizationId.Value);
        if (result == null) return NotFound("هنوز پروفایل بازار برای این سازمان ساخته نشده است.");
        return Ok(result);
    }

    [HttpPost("provider/sync")]
    public async Task<IActionResult> SyncProvider()
    {
        var organizationId = _tenant.OrganizationId;
        if (organizationId == null) return Forbid();

        try
        {
            return Ok(await _providerService.SyncFromOrganizationAsync(organizationId.Value));
        }
        catch (KeyNotFoundException ex) { return NotFound(ex.Message); }
    }

    [HttpGet("listings")]
    [ProducesResponseType(typeof(PagedResponse<ServiceListingDto>), 200)]
    public async Task<IActionResult> GetListings([FromQuery] ServiceListingQueryDto query)
    {
        return Ok(await _listingService.GetPagedAsync(query, null));
    }

    [HttpGet("requests")]
    [ProducesResponseType(typeof(PagedResponse<ServiceRequestDto>), 200)]
    public async Task<IActionResult> GetRequests([FromQuery] ServiceRequestQueryDto query)
    {
        return Ok(await _requestService.GetPagedAsync(query));
    }

    [HttpGet("requests/{id:guid}")]
    public async Task<IActionResult> GetRequest(Guid id)
    {
        var result = await _requestService.GetByIdAsync(id);
        if (result == null) return NotFound();
        return Ok(result);
    }

    [HttpPost("requests/{id:guid}/status")]
    public async Task<IActionResult> UpdateRequestStatus(Guid id, [FromBody] UpdateServiceRequestStatusDto dto)
    {
        try
        {
            return Ok(await _requestService.UpdateStatusAsync(id, dto, ActorUserId ?? string.Empty));
        }
        catch (KeyNotFoundException) { return NotFound(); }
    }

    // ---------- Operations (فاز ۲): پیشنهادها و رزروهای سازمان ----------

    [HttpGet("proposals")]
    [ProducesResponseType(typeof(PagedResponse<ServiceProposalDto>), 200)]
    public async Task<IActionResult> GetProposals([FromQuery] ServiceProposalQueryDto query)
    {
        var provider = await ResolveProviderAsync();
        if (provider == null) return NotFound("هنوز پروفایل بازار برای این سازمان ساخته نشده است.");

        query.ProviderProfileId = provider.Id;
        return Ok(await _proposalService.GetPagedAsync(query));
    }

    [HttpGet("bookings")]
    [ProducesResponseType(typeof(PagedResponse<ServiceBookingDto>), 200)]
    public async Task<IActionResult> GetBookings([FromQuery] ServiceBookingQueryDto query)
    {
        var provider = await ResolveProviderAsync();
        if (provider == null) return NotFound("هنوز پروفایل بازار برای این سازمان ساخته نشده است.");

        query.ProviderProfileId = provider.Id;
        return Ok(await _bookingService.GetPagedAsync(query));
    }

    [HttpGet("bookings/{id:guid}")]
    public async Task<IActionResult> GetBooking(Guid id)
    {
        var provider = await ResolveProviderAsync();
        if (provider == null) return NotFound("هنوز پروفایل بازار برای این سازمان ساخته نشده است.");

        var result = await _bookingService.GetByIdAsync(id);
        if (result == null || result.ProviderProfileId != provider.Id) return NotFound();
        return Ok(result);
    }

    // ---------- Care Integration (فاز ۳): اتصال رزرو به زیرساخت مراقبتی ----------

    [HttpGet("bookings/{id:guid}/care-integration")]
    public async Task<IActionResult> GetBookingCareIntegration(Guid id)
    {
        var provider = await ResolveProviderAsync();
        if (provider == null) return NotFound("هنوز پروفایل بازار برای این سازمان ساخته نشده است.");

        var booking = await _bookingService.GetByIdAsync(id);
        if (booking == null || booking.ProviderProfileId != provider.Id) return NotFound();

        try
        {
            return Ok(await _careIntegrationService.GetBookingIntegrationAsync(ActorUserId ?? string.Empty, id, staffAccess: true));
        }
        catch (KeyNotFoundException ex) { return NotFound(ex.Message); }
    }

    [HttpGet("care-recipient/{careRecipientId:int}/bookings")]
    public async Task<IActionResult> GetCareRecipientBookings(int careRecipientId)
    {
        return Ok(await _careIntegrationService.GetBookingsForCareRecipientAsync(
            ActorUserId ?? string.Empty, careRecipientId, staffAccess: true));
    }
}
