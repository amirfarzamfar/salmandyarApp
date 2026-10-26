using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Salmandyar.Application.DTOs.Settings;
using Salmandyar.Application.Services.Settings;
using Salmandyar.Domain.Constants;

namespace Salmandyar.API.Controllers;

[ApiController]
[Route("api/admin/password-reset-settings")]
[Authorize(Roles = $"{Roles.SuperAdmin},{Roles.Admin},{Roles.Manager},{Roles.Supervisor}")]
public class PasswordResetSettingsController : ControllerBase
{
    private readonly IPasswordResetSettingsService _service;

    public PasswordResetSettingsController(IPasswordResetSettingsService service)
    {
        _service = service;
    }

    [HttpGet]
    public async Task<ActionResult<PasswordResetSettingsDto>> Get()
    {
        var settings = await _service.GetSettingsAsync();
        return Ok(settings);
    }

    [HttpPut]
    public async Task<ActionResult<PasswordResetSettingsDto>> Update(UpdatePasswordResetSettingsDto dto)
    {
        var settings = await _service.UpdateSettingsAsync(dto);
        return Ok(settings);
    }
}
