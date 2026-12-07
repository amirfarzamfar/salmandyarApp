using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Salmandyar.Application.DTOs.Marketplace;
using Salmandyar.Application.Services.Marketplace;
using Salmandyar.Domain.Enums;

namespace Salmandyar.API.Controllers;

/// <summary>
/// پنل ارائه‌دهندهٔ بازار (پرستار/مراقب/سازمان): پروفایل، اعتبارسنجی، خدمات و درخواست‌های خود.
/// از همان احراز هویت و نقش‌های موجود استفاده می‌کند و پنل موازی ایجاد نمی‌کند.
/// </summary>
[Authorize]
[ApiController]
[Route("api/marketplace/provider")]
public class MarketplaceProviderController : ControllerBase
{
    private readonly IMarketplaceProviderService _providerService;
    private readonly IServiceListingService _listingService;
    private readonly IMarketplaceRequestService _requestService;
    private readonly IMarketplaceMatchingService _matchingService;

    public MarketplaceProviderController(
        IMarketplaceProviderService providerService,
        IServiceListingService listingService,
        IMarketplaceRequestService requestService,
        IMarketplaceMatchingService matchingService)
    {
        _providerService = providerService;
        _listingService = listingService;
        _requestService = requestService;
        _matchingService = matchingService;
    }

    private string? UserId => User.FindFirstValue(ClaimTypes.NameIdentifier);

    // ---------- Provider profile ----------

    [HttpGet("me")]
    public async Task<IActionResult> GetMyProvider()
    {
        if (UserId == null) return Unauthorized();
        var result = await _providerService.GetMyProviderAsync(UserId);
        if (result == null) return NotFound("هنوز پروفایل ارائه‌دهنده ثبت نشده است.");
        return Ok(result);
    }

    [HttpPut("me")]
    public async Task<IActionResult> UpsertMyProvider([FromBody] UpsertMarketplaceProviderDto dto)
    {
        if (UserId == null) return Unauthorized();
        try
        {
            return Ok(await _providerService.UpsertMyProviderAsync(UserId, dto));
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(ex.Message);
        }
    }

    [HttpPost("me/submit")]
    public async Task<IActionResult> SubmitMyProvider()
    {
        if (UserId == null) return Unauthorized();
        try
        {
            return Ok(await _providerService.SubmitMyProviderAsync(UserId));
        }
        catch (KeyNotFoundException ex) { return NotFound(ex.Message); }
        catch (InvalidOperationException ex) { return BadRequest(ex.Message); }
    }

    [HttpPost("me/documents")]
    [RequestSizeLimit(20 * 1024 * 1024)]
    public async Task<IActionResult> UploadVerificationDocument(
        [FromForm] ProviderVerificationLevel level,
        [FromForm] string documentType,
        [FromForm] DateTime? expiresAt,
        IFormFile file)
    {
        if (UserId == null) return Unauthorized();
        if (file == null || file.Length == 0) return BadRequest("فایل مدرک الزامی است.");

        var meta = new SubmitVerificationDocumentDto
        {
            Level = level,
            DocumentType = documentType,
            ExpiresAt = expiresAt
        };

        try
        {
            await using var stream = file.OpenReadStream();
            var result = await _providerService.AddVerificationDocumentAsync(
                UserId, meta, file.FileName, file.ContentType, file.Length, stream);
            return Ok(result);
        }
        catch (KeyNotFoundException ex) { return NotFound(ex.Message); }
        catch (InvalidOperationException ex) { return BadRequest(ex.Message); }
    }

    // ---------- Listings ----------

    [HttpGet("listings")]
    public async Task<IActionResult> GetMyListings()
    {
        if (UserId == null) return Unauthorized();
        return Ok(await _listingService.GetMyListingsAsync(UserId));
    }

    [HttpPost("listings")]
    public async Task<IActionResult> CreateListing([FromBody] CreateServiceListingDto dto)
    {
        if (UserId == null) return Unauthorized();
        try
        {
            return Ok(await _listingService.CreateAsync(UserId, dto));
        }
        catch (InvalidOperationException ex) { return BadRequest(ex.Message); }
    }

    [HttpPut("listings/{id:guid}")]
    public async Task<IActionResult> UpdateListing(Guid id, [FromBody] UpdateServiceListingDto dto)
    {
        if (UserId == null) return Unauthorized();
        try
        {
            return Ok(await _listingService.UpdateAsync(UserId, id, dto));
        }
        catch (KeyNotFoundException) { return NotFound(); }
        catch (UnauthorizedAccessException) { return Forbid(); }
        catch (InvalidOperationException ex) { return BadRequest(ex.Message); }
    }

    [HttpPost("listings/{id:guid}/submit")]
    public async Task<IActionResult> SubmitListing(Guid id)
    {
        if (UserId == null) return Unauthorized();
        try
        {
            return Ok(await _listingService.SubmitForReviewAsync(UserId, id));
        }
        catch (KeyNotFoundException) { return NotFound(); }
        catch (UnauthorizedAccessException) { return Forbid(); }
        catch (InvalidOperationException ex) { return BadRequest(ex.Message); }
    }

    [HttpDelete("listings/{id:guid}")]
    public async Task<IActionResult> DeleteListing(Guid id)
    {
        if (UserId == null) return Unauthorized();
        try
        {
            await _listingService.DeleteAsync(UserId, id);
            return NoContent();
        }
        catch (KeyNotFoundException) { return NotFound(); }
        catch (UnauthorizedAccessException) { return Forbid(); }
    }

    // ---------- Service requests (as seeker) ----------

    [HttpGet("requests")]
    public async Task<IActionResult> GetMyRequests()
    {
        if (UserId == null) return Unauthorized();
        return Ok(await _requestService.GetMyRequestsAsync(UserId));
    }

    [HttpPost("requests")]
    public async Task<IActionResult> CreateRequest([FromBody] CreateServiceRequestDto dto)
    {
        if (UserId == null) return Unauthorized();
        try
        {
            return Ok(await _requestService.CreateAsync(UserId, dto));
        }
        catch (InvalidOperationException ex) { return BadRequest(ex.Message); }
    }

    [HttpPut("requests/{id:guid}")]
    public async Task<IActionResult> UpdateRequest(Guid id, [FromBody] UpdateServiceRequestDto dto)
    {
        if (UserId == null) return Unauthorized();
        try
        {
            return Ok(await _requestService.UpdateAsync(UserId, id, dto));
        }
        catch (KeyNotFoundException) { return NotFound(); }
        catch (UnauthorizedAccessException) { return Forbid(); }
        catch (InvalidOperationException ex) { return BadRequest(ex.Message); }
    }

    [HttpPost("requests/{id:guid}/submit")]
    public async Task<IActionResult> SubmitRequest(Guid id)
    {
        if (UserId == null) return Unauthorized();
        try
        {
            return Ok(await _requestService.SubmitAsync(UserId, id));
        }
        catch (KeyNotFoundException) { return NotFound(); }
        catch (UnauthorizedAccessException) { return Forbid(); }
        catch (InvalidOperationException ex) { return BadRequest(ex.Message); }
    }

    [HttpPost("requests/{id:guid}/cancel")]
    public async Task<IActionResult> CancelRequest(Guid id)
    {
        if (UserId == null) return Unauthorized();
        try
        {
            return Ok(await _requestService.CancelAsync(UserId, id));
        }
        catch (KeyNotFoundException) { return NotFound(); }
        catch (UnauthorizedAccessException) { return Forbid(); }
        catch (InvalidOperationException ex) { return BadRequest(ex.Message); }
    }

    [HttpGet("requests/{id:guid}/matches")]
    public async Task<IActionResult> GetMatches(Guid id, [FromQuery] int max = 10)
    {
        if (UserId == null) return Unauthorized();
        try
        {
            return Ok(await _matchingService.RecommendForMyRequestAsync(UserId, id, max));
        }
        catch (KeyNotFoundException) { return NotFound(); }
        catch (UnauthorizedAccessException) { return Forbid(); }
    }
}
