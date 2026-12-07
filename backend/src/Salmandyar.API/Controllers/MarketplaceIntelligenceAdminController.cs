using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Salmandyar.Application.DTOs.Marketplace;
using Salmandyar.Application.Services.Marketplace;
using Salmandyar.Domain.Constants;

namespace Salmandyar.API.Controllers;

/// <summary>
/// فاز ۵ — پنل ادمین تحلیلی بازار: تحلیل تقاضای جغرافیایی، تحلیل عملکرد ارائه‌دهندگان،
/// آمار گسترش، پیشنهاد قیمت و پیش‌بینی ظرفیت.
/// </summary>
[Authorize(Roles = Roles.AdsManagementRoles)]
[ApiController]
[Route("api/admin/marketplace/intelligence")]
public class MarketplaceIntelligenceAdminController : ControllerBase
{
    private readonly IMarketplaceIntelligenceService _service;

    public MarketplaceIntelligenceAdminController(IMarketplaceIntelligenceService service)
    {
        _service = service;
    }

    [HttpGet("geographic-demand")]
    public async Task<IActionResult> GeographicDemand()
    {
        return Ok(await _service.GetGeographicDemandAsync());
    }

    [HttpGet("provider-performance")]
    public async Task<IActionResult> ProviderPerformance([FromQuery] ProviderPerformanceQueryDto query)
    {
        return Ok(await _service.GetProviderPerformanceAsync(query));
    }

    [HttpGet("growth-stats")]
    public async Task<IActionResult> GrowthStats()
    {
        return Ok(await _service.GetGrowthStatsAsync());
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
