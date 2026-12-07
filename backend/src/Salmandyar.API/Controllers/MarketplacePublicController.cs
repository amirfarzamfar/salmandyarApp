using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Salmandyar.Application.DTOs.Common;
using Salmandyar.Application.DTOs.Marketplace;
using Salmandyar.Application.Services.Marketplace;
using Salmandyar.Application.Services.Settings;

namespace Salmandyar.API.Controllers;

/// <summary>نمایش عمومی یار بازار (صفحه اصلی، جست‌وجو، صفحات SEO و Sitemap).</summary>
[AllowAnonymous]
[ApiController]
[Route("api/public/marketplace")]
public class MarketplacePublicController : ControllerBase
{
    private readonly IMarketplacePublicService _publicService;
    private readonly IMarketplaceSettingsService _settingsService;

    public MarketplacePublicController(
        IMarketplacePublicService publicService,
        IMarketplaceSettingsService settingsService)
    {
        _publicService = publicService;
        _settingsService = settingsService;
    }

    /// <summary>
    /// وضعیت نمایش بخش «یار بازار» در پنل پرسنل و بیماران.
    /// اگر مخفی باشد، پنل پرستار و پرتال بیمار تمام ورودی‌های این بخش را پنهان می‌کنند.
    /// </summary>
    [HttpGet("visibility")]
    public async Task<IActionResult> GetVisibility()
    {
        var hidden = await _settingsService.IsHiddenInNurseAndPatientPanelsAsync();
        return Ok(new { isHiddenInNurseAndPatientPanels = hidden });
    }

    [HttpGet("home")]
    [ProducesResponseType(typeof(MarketplaceHomeDto), 200)]
    public async Task<IActionResult> GetHome()
    {
        return Ok(await _publicService.GetHomeAsync());
    }

    [HttpGet("categories")]
    [ProducesResponseType(typeof(List<MarketplaceCategoryDto>), 200)]
    public async Task<IActionResult> GetCategories()
    {
        return Ok(await _publicService.GetPublicCategoriesAsync());
    }

    [HttpGet("categories/options")]
    [ProducesResponseType(typeof(List<MarketplaceCategoryOptionDto>), 200)]
    public async Task<IActionResult> GetCategoryOptions()
    {
        return Ok(await _publicService.GetPublicCategoryOptionsAsync());
    }

    [HttpGet("listings")]
    [ProducesResponseType(typeof(PagedResponse<ServiceListingPublicDto>), 200)]
    public async Task<IActionResult> SearchListings([FromQuery] MarketplacePublicQueryDto query)
    {
        return Ok(await _publicService.SearchListingsAsync(query));
    }

    [HttpGet("listings/{slug}")]
    [ProducesResponseType(typeof(ServiceListingPublicDetailDto), 200)]
    [ProducesResponseType(404)]
    public async Task<IActionResult> GetListingBySlug(string slug)
    {
        var result = await _publicService.GetListingBySlugAsync(slug);
        if (result == null) return NotFound();
        return Ok(result);
    }

    [HttpPost("listings/id/{id:guid}/view")]
    public async Task<IActionResult> RegisterListingView(Guid id)
    {
        await _publicService.RegisterListingViewAsync(id);
        return NoContent();
    }

    [HttpGet("providers/{slug}")]
    [ProducesResponseType(typeof(MarketplaceProviderPublicDto), 200)]
    [ProducesResponseType(404)]
    public async Task<IActionResult> GetProviderBySlug(string slug)
    {
        var result = await _publicService.GetProviderBySlugAsync(slug);
        if (result == null) return NotFound();
        return Ok(result);
    }

    [HttpGet("sitemap")]
    [ProducesResponseType(typeof(List<MarketplaceSitemapItemDto>), 200)]
    public async Task<IActionResult> GetSitemap([FromQuery] int maxItems = 1000)
    {
        return Ok(await _publicService.GetSitemapItemsAsync(maxItems));
    }
}
