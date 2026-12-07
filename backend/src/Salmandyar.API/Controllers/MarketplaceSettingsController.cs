using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Salmandyar.Application.DTOs.Settings;
using Salmandyar.Application.Services.Settings;
using Salmandyar.Domain.Constants;

namespace Salmandyar.API.Controllers;

/// <summary>
/// تنظیمات ماژول «یار بازار» — فقط برای سوپرادمین پلتفرم.
/// </summary>
[ApiController]
[Route("api/admin/marketplace-settings")]
[Authorize(Roles = Roles.SuperAdmin)]
public class MarketplaceSettingsController : ControllerBase
{
    private readonly IMarketplaceSettingsService _service;

    public MarketplaceSettingsController(IMarketplaceSettingsService service)
    {
        _service = service;
    }

    [HttpGet]
    public async Task<ActionResult<MarketplaceSettingsDto>> Get()
    {
        var settings = await _service.GetSettingsAsync();
        return Ok(settings);
    }

    [HttpPut]
    public async Task<ActionResult<MarketplaceSettingsDto>> Update(UpdateMarketplaceSettingsDto dto)
    {
        var settings = await _service.UpdateSettingsAsync(dto);
        return Ok(settings);
    }
}
