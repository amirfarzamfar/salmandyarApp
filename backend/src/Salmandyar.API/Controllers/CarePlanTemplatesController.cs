using Microsoft.AspNetCore.Mvc;
using Salmandyar.Application.DTOs.CarePlan;
using Salmandyar.Application.Services.CarePlans;
using Salmandyar.Domain.Constants;

namespace Salmandyar.API.Controllers;

/// <summary>
/// کتابخانه تمپلیت‌های هوشمند مراقبتی: مدیریت تمپلیت‌ها و اعمال/ذخیره تمپلیت روی یک برنامه.
/// تمپلیت هرگز خودکار به برنامه فعال تبدیل نمی‌شود؛ اعمال آن نیازمند تأیید پرستار است.
/// </summary>
[Route("api/CarePlanTemplates")]
public class CarePlanTemplatesController : CarePlanControllerBase
{
    private readonly ICarePlanTemplateService _service;

    public CarePlanTemplatesController(ICarePlanTemplateService service) => _service = service;

    [HttpGet]
    public async Task<IActionResult> GetAll([FromQuery] CarePlanTemplateQueryDto query, CancellationToken ct)
    {
        if (!HasPermission(Permissions.CarePlans.View)) return Forbid();
        try { return Ok(await _service.GetTemplatesAsync(query, Actor, ct)); }
        catch (Exception ex) { return HandleError(ex); }
    }

    [HttpGet("{id:int}")]
    public async Task<IActionResult> GetById(int id, CancellationToken ct)
    {
        if (!HasPermission(Permissions.CarePlans.View)) return Forbid();
        try { return Ok(await _service.GetTemplateByIdAsync(id, Actor, ct)); }
        catch (Exception ex) { return HandleError(ex); }
    }

    [HttpPost]
    public async Task<IActionResult> Create([FromBody] CreateCarePlanTemplateDto dto, CancellationToken ct)
    {
        if (!HasPermission(Permissions.CarePlans.ManageTasks)) return Forbid();
        if (await ValidateAsync(dto) is { } invalid) return invalid;
        try { return StatusCode(StatusCodes.Status201Created, await _service.CreateTemplateAsync(dto, Actor, ct)); }
        catch (Exception ex) { return HandleError(ex); }
    }

    [HttpPut("{id:int}")]
    public async Task<IActionResult> Update(int id, [FromBody] UpdateCarePlanTemplateDto dto, CancellationToken ct)
    {
        if (!HasPermission(Permissions.CarePlans.ManageTasks)) return Forbid();
        if (await ValidateAsync(dto) is { } invalid) return invalid;
        try { return Ok(await _service.UpdateTemplateAsync(id, dto, Actor, ct)); }
        catch (Exception ex) { return HandleError(ex); }
    }

    /// <summary>اعمال تمپلیت روی برنامه مشخص (به‌عنوان وظایف واقعی با جلوگیری از تکرار).</summary>
    [HttpPost("/api/CarePlans/{planId:int}/apply-template")]
    public async Task<IActionResult> Apply(int planId, [FromBody] ApplyTemplateRequestDto dto, CancellationToken ct)
    {
        if (!HasPermission(Permissions.CarePlans.ManageTasks)) return Forbid();
        if (await ValidateAsync(dto) is { } invalid) return invalid;
        try { return Ok(await _service.ApplyTemplateAsync(planId, dto, Actor, ct)); }
        catch (Exception ex) { return HandleError(ex); }
    }

    /// <summary>ذخیره برنامه فعلی به‌عنوان تمپلیت (شخصی یا سازمانی).</summary>
    [HttpPost("/api/CarePlans/{planId:int}/save-as-template")]
    public async Task<IActionResult> SaveAsTemplate(int planId, [FromBody] SavePlanAsTemplateDto dto, CancellationToken ct)
    {
        if (!HasPermission(Permissions.CarePlans.Edit)) return Forbid();
        if (await ValidateAsync(dto) is { } invalid) return invalid;
        try { return StatusCode(StatusCodes.Status201Created, await _service.SavePlanAsTemplateAsync(planId, dto, Actor, ct)); }
        catch (Exception ex) { return HandleError(ex); }
    }
}
