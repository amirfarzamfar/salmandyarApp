using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Salmandyar.Application.Services.Alerting;
using Salmandyar.Domain.Enums;
using System.Security.Claims;

namespace Salmandyar.API.Controllers;

/// <summary>
/// کتابخانهٔ الگوهای قواعد هشدار (سراسری/سازمانی): CRUD، نسخه‌بندی، شبیه‌سازی و تأیید.
/// </summary>
[ApiController]
[Route("api/alert-templates")]
[Authorize]
public class AlertTemplateLibraryController : ControllerBase
{
    private readonly IAlertTemplateLibraryService _service;

    public AlertTemplateLibraryController(IAlertTemplateLibraryService service)
    {
        _service = service;
    }

    private string? ActorUserId => User.FindFirstValue(ClaimTypes.NameIdentifier);

    [HttpGet]
    public async Task<ActionResult<List<AlertRuleTemplateDto>>> GetTemplates(
        [FromQuery] AlertRuleTemplateCategory? category,
        [FromQuery] bool includeGlobal = true,
        CancellationToken ct = default)
        => Ok(await _service.GetTemplatesAsync(category, includeGlobal, ct));

    [HttpGet("{id:int}")]
    public async Task<ActionResult<AlertRuleTemplateDto>> GetTemplate(int id, CancellationToken ct)
        => Ok(await _service.GetTemplateAsync(id, ct));

    [HttpPost]
    public async Task<ActionResult<AlertRuleTemplateDto>> CreateTemplate(
        [FromBody] SaveAlertRuleTemplateRequest request, CancellationToken ct)
        => Ok(await _service.CreateTemplateAsync(request, ActorUserId, ct));

    [HttpPut("{id:int}")]
    public async Task<ActionResult<AlertRuleTemplateDto>> UpdateTemplate(
        int id, [FromBody] SaveAlertRuleTemplateRequest request, CancellationToken ct)
        => Ok(await _service.UpdateTemplateAsync(id, request, ActorUserId, ct));

    [HttpPost("{id:int}/clone")]
    public async Task<ActionResult<AlertRuleTemplateDto>> CloneTemplate(int id, CancellationToken ct)
        => Ok(await _service.CloneTemplateAsync(id, ActorUserId, ct));

    [HttpPost("{id:int}/approve")]
    public async Task<ActionResult<AlertRuleTemplateDto>> ApproveTemplate(int id, CancellationToken ct)
        => Ok(await _service.ApproveTemplateAsync(id, ActorUserId, ct));

    [HttpGet("groups/{groupKey:guid}/versions")]
    public async Task<ActionResult<List<AlertRuleTemplateDto>>> GetTemplateVersions(Guid groupKey, CancellationToken ct)
        => Ok(await _service.GetTemplateVersionsAsync(groupKey, ct));
}
