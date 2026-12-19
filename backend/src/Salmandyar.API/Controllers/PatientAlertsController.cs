using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Salmandyar.Application.DTOs.PatientServices;
using Salmandyar.Application.Services.Alerting;
using Salmandyar.Domain.Enums;
using System.Security.Claims;

namespace Salmandyar.API.Controllers;

/// <summary>
/// مرکز مدیریت هشدار و ارتباطات بیمار: نمای کلی، پروفایل اعلان، قواعد، گیرندگان،
/// محدوده‌های پایه، رویدادها، تحویل‌ها و پیام‌های خانواده.
/// </summary>
[ApiController]
[Route("api/patient-alerts")]
[Authorize]
public class PatientAlertsController : ControllerBase
{
    private readonly IPatientAlertCenterService _service;
    private readonly IPatientFamilyMessageService _familyMessageService;

    public PatientAlertsController(
        IPatientAlertCenterService service,
        IPatientFamilyMessageService familyMessageService)
    {
        _service = service;
        _familyMessageService = familyMessageService;
    }

    private string? ActorUserId => User.FindFirstValue(ClaimTypes.NameIdentifier);
    private string ActorName => User.Identity?.Name ?? User.FindFirstValue(ClaimTypes.Name) ?? string.Empty;

    // ======================= نمای کلی / پروفایل =======================

    [HttpGet("{patientId:int}/overview")]
    public async Task<ActionResult<AlertCenterOverviewDto>> GetOverview(int patientId, CancellationToken ct)
        => Ok(await _service.GetOverviewAsync(patientId, ct));

    [HttpGet("{patientId:int}/profile")]
    public async Task<ActionResult<PatientNotificationProfileDto>> GetProfile(int patientId, CancellationToken ct)
        => Ok(await _service.GetProfileAsync(patientId, ct));

    [HttpPut("{patientId:int}/profile")]
    public async Task<ActionResult<PatientNotificationProfileDto>> UpdateProfile(
        int patientId, [FromBody] UpdateProfileRequest request, CancellationToken ct)
        => Ok(await _service.UpdateProfileAsync(patientId, request, ActorUserId, ct));

    // ======================= قواعد مؤثر =======================

    [HttpGet("{patientId:int}/effective-rules")]
    public async Task<ActionResult<EffectiveRulesResponseDto>> GetEffectiveRules(int patientId, CancellationToken ct)
        => Ok(await _service.GetEffectiveRulesAsync(patientId, ct));

    // ======================= تخصیص الگوها =======================

    [HttpGet("{patientId:int}/assignments")]
    public async Task<ActionResult<List<AlertTemplateAssignmentDto>>> GetAssignments(int patientId, CancellationToken ct)
        => Ok(await _service.GetAssignmentsAsync(patientId, ct));

    [HttpPost("{patientId:int}/assignments")]
    public async Task<ActionResult<AlertTemplateAssignmentDto>> CreateAssignment(
        int patientId, [FromBody] CreateAssignmentRequest request, CancellationToken ct)
        => Ok(await _service.CreateAssignmentAsync(patientId, request, ActorUserId, ct));

    [HttpDelete("{patientId:int}/assignments/{id:int}")]
    public async Task<IActionResult> DeleteAssignment(int patientId, int id, CancellationToken ct)
    {
        await _service.DeleteAssignmentAsync(patientId, id, ActorUserId, ct);
        return Ok();
    }

    // ======================= قواعد بیمار =======================

    [HttpGet("{patientId:int}/rules")]
    public async Task<ActionResult<List<PatientAlertRuleDto>>> GetRules(int patientId, CancellationToken ct)
        => Ok(await _service.GetRulesAsync(patientId, ct));

    [HttpPost("{patientId:int}/rules")]
    public async Task<ActionResult<PatientAlertRuleDto>> CreateRule(
        int patientId, [FromBody] SaveAlertRuleRequest request, CancellationToken ct)
        => Ok(await _service.CreateRuleAsync(patientId, request, ActorUserId, ct));

    [HttpPut("{patientId:int}/rules/{id:int}")]
    public async Task<ActionResult<PatientAlertRuleDto>> UpdateRule(
        int patientId, int id, [FromBody] SaveAlertRuleRequest request, CancellationToken ct)
        => Ok(await _service.UpdateRuleAsync(patientId, id, request, ActorUserId, ct));

    [HttpDelete("{patientId:int}/rules/{id:int}")]
    public async Task<IActionResult> DeleteRule(int patientId, int id, CancellationToken ct)
    {
        await _service.DeleteRuleAsync(patientId, id, ActorUserId, ct);
        return Ok();
    }

    // ======================= گیرندگان هشدار =======================

    [HttpGet("{patientId:int}/recipients")]
    public async Task<ActionResult<List<PatientAlertRecipientDto>>> GetRecipients(int patientId, CancellationToken ct)
        => Ok(await _service.GetRecipientsAsync(patientId, ct));

    /// <summary>
    /// مخاطبان مرتبط با بیمار (بیمار، خانواده، پرستار مسئول/شیفت جاری، مدیران و
    /// سوپروایزرهای سازمان) برای افزودن سریع به‌عنوان گیرندهٔ هشدار.
    /// </summary>
    [HttpGet("{patientId:int}/recipient-candidates")]
    public async Task<ActionResult<ServiceNotificationRecipientCandidatesDto>> GetRecipientCandidates(
        int patientId, CancellationToken ct)
        => Ok(await _service.GetRecipientCandidatesAsync(patientId, ct));

    [HttpPost("{patientId:int}/recipients")]
    public async Task<ActionResult<PatientAlertRecipientDto>> CreateRecipient(
        int patientId, [FromBody] SaveAlertRecipientRequest request, CancellationToken ct)
        => Ok(await _service.CreateRecipientAsync(patientId, request, ActorUserId, ct));

    [HttpPut("{patientId:int}/recipients/{id:int}")]
    public async Task<ActionResult<PatientAlertRecipientDto>> UpdateRecipient(
        int patientId, int id, [FromBody] SaveAlertRecipientRequest request, CancellationToken ct)
        => Ok(await _service.UpdateRecipientAsync(patientId, id, request, ActorUserId, ct));

    [HttpDelete("{patientId:int}/recipients/{id:int}")]
    public async Task<IActionResult> DeleteRecipient(int patientId, int id, CancellationToken ct)
    {
        await _service.DeleteRecipientAsync(patientId, id, ActorUserId, ct);
        return Ok();
    }

    // ======================= محدوده‌های پایه =======================

    [HttpGet("{patientId:int}/baseline-ranges")]
    public async Task<ActionResult<List<PatientBaselineRangeDto>>> GetBaselineRanges(int patientId, CancellationToken ct)
        => Ok(await _service.GetBaselineRangesAsync(patientId, ct));

    [HttpPut("{patientId:int}/baseline-ranges")]
    public async Task<ActionResult<List<PatientBaselineRangeDto>>> UpdateBaselineRanges(
        int patientId, [FromBody] SaveBaselineRangesRequest request, CancellationToken ct)
        => Ok(await _service.UpdateBaselineRangesAsync(patientId, request.Ranges, ActorUserId, ct));

    // ======================= قاعدهٔ عمومی اعلان دارو =======================

    [HttpGet("{patientId:int}/medication-notifications")]
    public async Task<ActionResult<GlobalMedicationNotificationRuleDto>> GetGlobalMedicationNotifications(
        int patientId, CancellationToken ct)
        => Ok(await _service.GetGlobalMedicationNotificationsAsync(patientId, ct));

    [HttpPut("{patientId:int}/medication-notifications")]
    public async Task<ActionResult<GlobalMedicationNotificationRuleDto>> UpdateGlobalMedicationNotifications(
        int patientId, [FromBody] GlobalMedicationNotificationRuleDto request, CancellationToken ct)
        => Ok(await _service.UpdateGlobalMedicationNotificationsAsync(patientId, request, ActorUserId, ct));

    // ======================= رویدادها =======================

    [HttpGet("{patientId:int}/events")]
    public async Task<ActionResult<List<AlertEventDto>>> GetEvents(
        int patientId, [FromQuery] AlertEventStatus? status, [FromQuery] int take = 50, CancellationToken ct = default)
        => Ok(await _service.GetEventsAsync(patientId, status, take, ct));

    [HttpPost("{patientId:int}/events/{eventId:long}/acknowledge")]
    public async Task<ActionResult<AlertEventDto>> AcknowledgeEvent(
        int patientId, long eventId, [FromBody] AcknowledgeEventRequest request, CancellationToken ct)
        => Ok(await _service.AcknowledgeEventAsync(patientId, eventId, request, ActorUserId, ActorName, ct));

    // ======================= تحویل‌ها =======================

    [HttpGet("{patientId:int}/deliveries")]
    public async Task<ActionResult<List<AlertDeliveryDto>>> GetDeliveries(
        int patientId, [FromQuery] int take = 50, CancellationToken ct = default)
        => Ok(await _service.GetDeliveriesAsync(patientId, take, ct));

    // ======================= تاریخچهٔ یکپارچه =======================

    [HttpGet("{patientId:int}/history")]
    public async Task<ActionResult<List<UnifiedHistoryItemDto>>> GetUnifiedHistory(
        int patientId, [FromQuery] int take = 100, CancellationToken ct = default)
        => Ok(await _service.GetUnifiedHistoryAsync(patientId, take, ct));

    // ======================= پیام‌های خانواده =======================

    [HttpGet("{patientId:int}/family-messages")]
    public async Task<ActionResult<List<PatientFamilyMessageDto>>> GetFamilyMessages(
        int patientId, [FromQuery] int take = 50, CancellationToken ct = default)
        => Ok(await _familyMessageService.GetHistoryAsync(patientId, take, ct));

    [HttpPost("{patientId:int}/family-messages")]
    public async Task<ActionResult<PatientFamilyMessageDto>> SendFamilyMessage(
        int patientId, [FromBody] SendFamilyMessageRequest request, CancellationToken ct)
    {
        var userId = ActorUserId;
        if (string.IsNullOrEmpty(userId)) return Unauthorized();

        return Ok(await _familyMessageService.SendAsync(patientId, request, userId, ActorName, ct));
    }
}
