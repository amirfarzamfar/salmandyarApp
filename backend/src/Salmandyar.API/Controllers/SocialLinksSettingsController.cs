using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Salmandyar.Application.DTOs.Settings;
using Salmandyar.Application.Services.Settings;
using Salmandyar.Domain.Constants;

namespace Salmandyar.API.Controllers;

[ApiController]
[Route("api/admin/social-links-settings")]
[Authorize(Roles = $"{Roles.SuperAdmin},{Roles.Admin}")]
public class SocialLinksSettingsController : ControllerBase
{
    private readonly ISocialLinksSettingsService _service;

    public SocialLinksSettingsController(ISocialLinksSettingsService service)
    {
        _service = service;
    }

    [HttpGet]
    public async Task<ActionResult<SocialLinksSettingsDto>> Get()
    {
        var settings = await _service.GetSettingsAsync();
        return Ok(settings);
    }

    [HttpPut]
    public async Task<ActionResult<SocialLinksSettingsDto>> Update(UpdateSocialLinksSettingsDto dto)
    {
        var settings = await _service.UpdateSettingsAsync(dto);
        return Ok(settings);
    }
}
