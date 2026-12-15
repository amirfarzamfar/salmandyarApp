using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Salmandyar.Application.Services.Alerting;
using Salmandyar.Domain.Enums;
using System.Security.Claims;

namespace Salmandyar.API.Controllers;

/// <summary>
/// کتابخانهٔ الگوهای پیام هشدار: CRUD، نسخه‌بندی و تأیید متن پیام‌ها.
/// </summary>
[ApiController]
[Route("api/alert-message-templates")]
[Authorize]
public class AlertMessageTemplatesController : ControllerBase
{
    private readonly IAlertTemplateLibraryService _service;

    public AlertMessageTemplatesController(IAlertTemplateLibraryService service)
    {
        _service = service;
    }

    private string? ActorUserId => User.FindFirstValue(ClaimTypes.NameIdentifier);

    [HttpGet]
    public async Task<ActionResult<List<NotificationMessageTemplateDto>>> GetMessageTemplates(
        [FromQuery] string? eventKey,
        [FromQuery] AlertSeverity? severity,
        [FromQuery] NotificationDeliveryChannel? channel,
        [FromQuery] AlertEventSourceType? sourceType,
        CancellationToken ct = default)
        => Ok(await _service.GetMessageTemplatesAsync(eventKey, severity, channel, sourceType, ct));

    [HttpPost]
    public async Task<ActionResult<NotificationMessageTemplateDto>> CreateMessageTemplate(
        [FromBody] SaveNotificationMessageTemplateRequest request, CancellationToken ct)
        => Ok(await _service.CreateMessageTemplateAsync(request, ActorUserId, ct));

    [HttpPut("{id:int}")]
    public async Task<ActionResult<NotificationMessageTemplateDto>> UpdateMessageTemplate(
        int id, [FromBody] SaveNotificationMessageTemplateRequest request, CancellationToken ct)
        => Ok(await _service.UpdateMessageTemplateAsync(id, request, ActorUserId, ct));

    [HttpPost("{id:int}/approve")]
    public async Task<ActionResult<NotificationMessageTemplateDto>> ApproveMessageTemplate(int id, CancellationToken ct)
        => Ok(await _service.ApproveMessageTemplateAsync(id, ActorUserId, ct));
}
