using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Salmandyar.Application.DTOs.Common;
using Salmandyar.Application.DTOs.Marketplace;
using Salmandyar.Application.Services.Marketplace;
using Salmandyar.Domain.Constants;
using Salmandyar.Domain.Enums;

namespace Salmandyar.API.Controllers;

/// <summary>مدیریت یار بازار در پنل ادمین (دسته‌بندی، ارائه‌دهندگان، اعتبارسنجی، خدمات و درخواست‌ها).</summary>
[Authorize(Roles = Roles.AdsManagementRoles)]
[ApiController]
[Route("api/admin/marketplace")]
public class MarketplaceAdminController : ControllerBase
{
    private readonly IMarketplaceCategoryService _categoryService;
    private readonly IMarketplaceProviderService _providerService;
    private readonly IServiceListingService _listingService;
    private readonly IMarketplaceRequestService _requestService;

    public MarketplaceAdminController(
        IMarketplaceCategoryService categoryService,
        IMarketplaceProviderService providerService,
        IServiceListingService listingService,
        IMarketplaceRequestService requestService)
    {
        _categoryService = categoryService;
        _providerService = providerService;
        _listingService = listingService;
        _requestService = requestService;
    }

    private string? ActorUserId => User.FindFirstValue(ClaimTypes.NameIdentifier);

    // ---------- Categories ----------

    [HttpGet("categories")]
    public async Task<IActionResult> GetCategories([FromQuery] bool includeInactive = true)
    {
        return Ok(await _categoryService.GetTreeAsync(includeInactive));
    }

    [HttpGet("categories/options")]
    public async Task<IActionResult> GetCategoryOptions()
    {
        return Ok(await _categoryService.GetOptionsAsync());
    }

    [HttpGet("categories/{id:int}")]
    public async Task<IActionResult> GetCategory(int id)
    {
        var result = await _categoryService.GetByIdAsync(id);
        if (result == null) return NotFound();
        return Ok(result);
    }

    [HttpPost("categories")]
    public async Task<IActionResult> CreateCategory([FromBody] CreateMarketplaceCategoryDto dto)
    {
        try
        {
            return Ok(await _categoryService.CreateAsync(dto));
        }
        catch (InvalidOperationException ex) { return BadRequest(ex.Message); }
    }

    [HttpPut("categories/{id:int}")]
    public async Task<IActionResult> UpdateCategory(int id, [FromBody] UpdateMarketplaceCategoryDto dto)
    {
        try
        {
            return Ok(await _categoryService.UpdateAsync(id, dto));
        }
        catch (KeyNotFoundException) { return NotFound(); }
        catch (InvalidOperationException ex) { return BadRequest(ex.Message); }
    }

    [HttpDelete("categories/{id:int}")]
    public async Task<IActionResult> DeleteCategory(int id)
    {
        try
        {
            await _categoryService.DeleteAsync(id);
            return NoContent();
        }
        catch (KeyNotFoundException) { return NotFound(); }
        catch (InvalidOperationException ex) { return BadRequest(ex.Message); }
    }

    // ---------- Providers ----------

    [HttpGet("providers")]
    [ProducesResponseType(typeof(PagedResponse<MarketplaceProviderDto>), 200)]
    public async Task<IActionResult> GetProviders([FromQuery] MarketplaceProviderQueryDto query)
    {
        return Ok(await _providerService.GetPagedAsync(query));
    }

    [HttpGet("providers/{id:guid}")]
    public async Task<IActionResult> GetProvider(Guid id)
    {
        var result = await _providerService.GetDetailForAdminAsync(id);
        if (result == null) return NotFound();
        return Ok(result);
    }

    [HttpPost("providers/{id:guid}/status")]
    public async Task<IActionResult> UpdateProviderStatus(Guid id, [FromBody] UpdateProviderStatusDto dto)
    {
        try
        {
            return Ok(await _providerService.UpdateStatusAsync(id, dto, ActorUserId ?? string.Empty));
        }
        catch (KeyNotFoundException) { return NotFound(); }
    }

    [HttpPost("providers/{id:guid}/verifications/{level}/review")]
    public async Task<IActionResult> ReviewVerification(Guid id, ProviderVerificationLevel level, [FromBody] ReviewVerificationDto dto)
    {
        try
        {
            return Ok(await _providerService.ReviewVerificationAsync(id, level, dto, ActorUserId ?? string.Empty));
        }
        catch (KeyNotFoundException) { return NotFound(); }
    }

    // ---------- Listings ----------

    [HttpGet("listings")]
    [ProducesResponseType(typeof(PagedResponse<ServiceListingDto>), 200)]
    public async Task<IActionResult> GetListings([FromQuery] ServiceListingQueryDto query)
    {
        return Ok(await _listingService.GetPagedAsync(query, null));
    }

    [HttpGet("listings/{id:guid}")]
    public async Task<IActionResult> GetListing(Guid id)
    {
        var result = await _listingService.GetByIdAsync(id);
        if (result == null) return NotFound();
        return Ok(result);
    }

    [HttpPost("listings/{id:guid}/review")]
    public async Task<IActionResult> ReviewListing(Guid id, [FromBody] MarketplaceListingReviewDto dto)
    {
        try
        {
            return Ok(await _listingService.ReviewAsync(id, dto.Approve, dto.Reason, ActorUserId ?? string.Empty));
        }
        catch (KeyNotFoundException) { return NotFound(); }
        catch (InvalidOperationException ex) { return BadRequest(ex.Message); }
    }

    // ---------- Requests ----------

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
}

/// <summary>درخواست تأیید یا رد یک خدمت بازار توسط مدیر.</summary>
public class MarketplaceListingReviewDto
{
    public bool Approve { get; set; }
    public string? Reason { get; set; }
}
