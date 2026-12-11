using Microsoft.AspNetCore.Mvc;
using Salmandyar.Application.DTOs.CarePlan;
using Salmandyar.Application.Services.CarePlans;
using Salmandyar.Domain.Constants;
using Salmandyar.Domain.Enums;

namespace Salmandyar.API.Controllers;

/// <summary>
/// موتور هوشمند تحلیل وضعیت بیمار و پیشنهاد برنامه مراقبتی.
/// این بخش داخلی و ویژه کادر درمان است؛ بیمار/خانواده به آن دسترسی ندارند.
/// خروجی صرفاً «پیشنهاد برای بررسی» است و هیچ اقدام خودکاری انجام نمی‌شود.
/// </summary>
[Route("api/CareRecommendations")]
public class CareRecommendationsController : CarePlanControllerBase
{
    private readonly ICareRecommendationService _service;

    public CareRecommendationsController(ICareRecommendationService service) => _service = service;

    /// <summary>خلاصه وضعیت فعلی بیمار برای شروع برنامه‌ریزی (تشخیص‌ها، سطح مراقبت، تگ‌های شناسایی‌شده).</summary>
    [HttpGet("summary/{careRecipientId:int}")]
    public async Task<IActionResult> GetSummary(int careRecipientId, CancellationToken ct)
    {
        if (Actor.IsPatientLike) return Forbid();
        if (!HasPermission(Permissions.CarePlans.View)) return Forbid();
        try { return Ok(await _service.GetSummaryAsync(careRecipientId, Actor, ct)); }
        catch (Exception ex) { return HandleError(ex); }
    }

    /// <summary>لیست پیشنهادهای ذخیره‌شده یک بیمار (یا برنامه) با فیلتر وضعیت.</summary>
    [HttpGet]
    public async Task<IActionResult> GetRecommendations(
        [FromQuery] int careRecipientId,
        [FromQuery] int? carePlanId,
        [FromQuery] CareRecommendationStatus? status,
        CancellationToken ct)
    {
        if (Actor.IsPatientLike) return Forbid();
        if (!HasPermission(Permissions.CarePlans.View)) return Forbid();
        if (careRecipientId <= 0) return BadRequest(new { message = "شناسه بیمار الزامی است." });
        try { return Ok(await _service.GetRecommendationsAsync(careRecipientId, carePlanId, status, Actor, ct)); }
        catch (Exception ex) { return HandleError(ex); }
    }

    /// <summary>تولید پیشنهادهای هوشمند بر اساس اطلاعات واقعی پرونده بیمار.</summary>
    [HttpPost("generate")]
    public async Task<IActionResult> Generate([FromBody] GenerateRecommendationsDto dto, CancellationToken ct)
    {
        if (Actor.IsPatientLike) return Forbid();
        if (!HasPermission(Permissions.CarePlans.View)) return Forbid();
        if (await ValidateAsync(dto) is { } invalid) return invalid;
        try { return Ok(await _service.GenerateAsync(dto, Actor, ct)); }
        catch (Exception ex) { return HandleError(ex); }
    }

    /// <summary>ثبت رسیدگی پرستار به یک پیشنهاد (تأیید/رد) همراه با یادداشت.</summary>
    [HttpPost("{id:long}/handle")]
    public async Task<IActionResult> Handle(long id, [FromBody] HandleRecommendationDto dto, CancellationToken ct)
    {
        if (Actor.IsPatientLike) return Forbid();
        if (!HasPermission(Permissions.CarePlans.View)) return Forbid();
        if (await ValidateAsync(dto) is { } invalid) return invalid;
        try { return Ok(await _service.HandleRecommendationAsync(id, dto, Actor, ct)); }
        catch (Exception ex) { return HandleError(ex); }
    }
}
