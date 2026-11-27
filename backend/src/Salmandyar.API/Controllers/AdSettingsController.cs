using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Salmandyar.Application.DTOs.Ads;
using Salmandyar.Application.Services.Ads;
using Salmandyar.Domain.Constants;

namespace Salmandyar.API.Controllers;

/// <summary>تنظیمات، قالب‌های پیام و داشبورد ماژول نیازمندی‌ها (پنل ادمین).</summary>
[Authorize]
[ApiController]
[Route("api/admin/ads")]
public class AdSettingsController : ControllerBase
{
    private readonly IAdBaleSettingsService _settingsService;
    private readonly IAdBaleTemplateService _templateService;
    private readonly IAdDashboardService _dashboardService;

    public AdSettingsController(
        IAdBaleSettingsService settingsService,
        IAdBaleTemplateService templateService,
        IAdDashboardService dashboardService)
    {
        _settingsService = settingsService;
        _templateService = templateService;
        _dashboardService = dashboardService;
    }

    private bool HasPermission(string permission) =>
        User.HasClaim(Permissions.ClaimType, permission) ||
        User.IsInRole(Roles.SuperAdmin) ||
        User.IsInRole(Roles.Admin);

    #region Dashboard

    [HttpGet("dashboard")]
    [ProducesResponseType(typeof(AdDashboardStatsDto), 200)]
    public async Task<IActionResult> GetDashboard([FromQuery] DateTime? from = null, [FromQuery] DateTime? to = null)
    {
        if (!HasPermission(Permissions.Ads.ViewReports)) return Forbid();
        var result = await _dashboardService.GetStatsAsync(from, to);
        return Ok(result);
    }

    #endregion

    #region Bale Settings

    [HttpGet("bale-settings")]
    [ProducesResponseType(typeof(AdBaleSettingsDto), 200)]
    public async Task<IActionResult> GetBaleSettings()
    {
        if (!HasPermission(Permissions.Ads.SettingsManage)) return Forbid();
        return Ok(await _settingsService.GetAsync());
    }

    [HttpPut("bale-settings")]
    public async Task<IActionResult> UpdateBaleSettings([FromBody] UpdateAdBaleSettingsDto dto)
    {
        if (!HasPermission(Permissions.Ads.SettingsManage)) return Forbid();
        var result = await _settingsService.UpdateAsync(dto);
        return Ok(result);
    }

    [HttpPost("bale-settings/test")]
    [ProducesResponseType(typeof(AdBaleTestResultDto), 200)]
    public async Task<IActionResult> TestBaleConnection()
    {
        if (!HasPermission(Permissions.Ads.SettingsManage)) return Forbid();
        return Ok(await _settingsService.TestConnectionAsync());
    }

    /// <summary>کشف شناسه عددی گروه‌ها/کانال‌ها (شامل کانال‌های خصوصی بدون یوزرنیم).</summary>
    [HttpPost("bale-settings/discover-chats")]
    public async Task<IActionResult> DiscoverBaleChats()
    {
        if (!HasPermission(Permissions.Ads.SettingsManage)) return Forbid();
        return Ok(await _settingsService.DiscoverChatsAsync());
    }

    /// <summary>ارسال پیام آزمایشی به مقاصد فعال بله و گزارش نتیجه هر مقصد.</summary>
    [HttpPost("bale-settings/send-test")]
    public async Task<IActionResult> SendBaleTest([FromBody] SendAdBaleTestMessageDto? dto)
    {
        if (!HasPermission(Permissions.Ads.SettingsManage)) return Forbid();
        return Ok(await _settingsService.SendTestAsync(dto ?? new SendAdBaleTestMessageDto()));
    }

    #endregion

    #region Bale Templates

    [HttpGet("bale-templates")]
    [ProducesResponseType(typeof(List<AdBaleTemplateDto>), 200)]
    public async Task<IActionResult> GetTemplates()
    {
        if (!HasPermission(Permissions.Ads.SettingsManage)) return Forbid();
        return Ok(await _templateService.GetAllAsync());
    }

    [HttpGet("bale-templates/{id:int}")]
    public async Task<IActionResult> GetTemplate(int id)
    {
        if (!HasPermission(Permissions.Ads.SettingsManage)) return Forbid();
        var result = await _templateService.GetByIdAsync(id);
        if (result == null) return NotFound();
        return Ok(result);
    }

    [HttpPost("bale-templates")]
    public async Task<IActionResult> CreateTemplate([FromBody] CreateAdBaleTemplateDto dto)
    {
        if (!HasPermission(Permissions.Ads.SettingsManage)) return Forbid();
        try
        {
            return Ok(await _templateService.CreateAsync(dto));
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(ex.Message);
        }
    }

    [HttpPut("bale-templates/{id:int}")]
    public async Task<IActionResult> UpdateTemplate(int id, [FromBody] UpdateAdBaleTemplateDto dto)
    {
        if (!HasPermission(Permissions.Ads.SettingsManage)) return Forbid();
        try
        {
            return Ok(await _templateService.UpdateAsync(id, dto));
        }
        catch (KeyNotFoundException)
        {
            return NotFound();
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(ex.Message);
        }
    }

    [HttpDelete("bale-templates/{id:int}")]
    public async Task<IActionResult> DeleteTemplate(int id)
    {
        if (!HasPermission(Permissions.Ads.SettingsManage)) return Forbid();
        try
        {
            await _templateService.DeleteAsync(id);
            return NoContent();
        }
        catch (KeyNotFoundException)
        {
            return NotFound();
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(ex.Message);
        }
    }

    #endregion
}
