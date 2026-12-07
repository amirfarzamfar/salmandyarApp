using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Salmandyar.Application.DTOs.Marketplace;
using Salmandyar.Application.Services.Marketplace;

namespace Salmandyar.API.Controllers;

/// <summary>
/// فاز ۵ — موتور هوشمند بازار برای متقاضی و ارائه‌دهنده: پیشنهاد خودکار ارائه‌دهنده،
/// پیشنهاد قیمت و پیش‌بینی ظرفیت.
/// </summary>
[Authorize]
[ApiController]
[Route("api/marketplace/intelligence")]
public class MarketplaceIntelligenceController : ControllerBase
{
    private readonly IMarketplaceIntelligenceService _service;

    public MarketplaceIntelligenceController(IMarketplaceIntelligenceService service)
    {
        _service = service;
    }

    private string? UserId => User.FindFirstValue(ClaimTypes.NameIdentifier);

    [HttpGet("recommend")]
    public async Task<IActionResult> Recommend([FromQuery] RecommendProvidersQueryDto query)
    {
        if (UserId == null) return Unauthorized();
        try
        {
            return Ok(await _service.RecommendProvidersForRequestAsync(query));
        }
        catch (KeyNotFoundException ex) { return NotFound(ex.Message); }
        catch (UnauthorizedAccessException) { return Forbid(); }
    }

    [HttpGet("price-suggestion")]
    public async Task<IActionResult> PriceSuggestion([FromQuery] PriceSuggestionQueryDto query)
    {
        try
        {
            return Ok(await _service.GetPriceSuggestionAsync(query));
        }
        catch (KeyNotFoundException ex) { return NotFound(ex.Message); }
    }

    [HttpGet("capacity-forecast/{providerProfileId:guid}")]
    public async Task<IActionResult> CapacityForecast(Guid providerProfileId, [FromQuery] int days = 14, [FromQuery] DateTime? fromDate = null)
    {
        if (UserId == null) return Unauthorized();
        try
        {
            return Ok(await _service.GetCapacityForecastAsync(new CapacityForecastQueryDto
            {
                ProviderProfileId = providerProfileId,
                Days = days,
                FromDate = fromDate
            }));
        }
        catch (KeyNotFoundException ex) { return NotFound(ex.Message); }
    }
}
