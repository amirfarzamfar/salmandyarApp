using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Salmandyar.Application.DTOs.Medications;
using Salmandyar.Application.DTOs.PatientServices;
using Salmandyar.Application.Services.Medications;
using Salmandyar.Application.Services.Patients;
using Salmandyar.Application.Services.PatientSelfServiceAccess;
using Salmandyar.Domain.Constants;
using Salmandyar.Domain.Enums;
using System.Security.Claims;

namespace Salmandyar.API.Controllers;

public class RecordDoseFormDto
{
    public DateTime TakenAt { get; set; }
    public string? Notes { get; set; }
    public string? MissedReason { get; set; }
    public DoseStatus Status { get; set; } = DoseStatus.Taken;
    public SideEffectSeverity SideEffectSeverity { get; set; }
    public string? SideEffectDescription { get; set; }
    public IFormFile? Attachment { get; set; }
}

[Authorize]
[ApiController]
[Route("api/[controller]")]
public class MedicationsController : ControllerBase
{
    private readonly IMedicationService _medicationService;
    private readonly IPatientService _patientService;
    private readonly IPatientSelfServiceAccessService _patientSelfServiceAccessService;
    private readonly IMedicationNotificationComposer _notificationComposer;

    public MedicationsController(
        IMedicationService medicationService,
        IPatientService patientService,
        IPatientSelfServiceAccessService patientSelfServiceAccessService,
        IMedicationNotificationComposer notificationComposer)
    {
        _medicationService = medicationService;
        _patientService = patientService;
        _patientSelfServiceAccessService = patientSelfServiceAccessService;
        _notificationComposer = notificationComposer;
    }

    private string? GetCaregiverIdIfRestricted()
    {
        var userId = User.FindFirstValue(ClaimTypes.NameIdentifier);
        if (string.IsNullOrWhiteSpace(userId)) return null;

        var isShiftRestrictedStaff =
            User.IsInRole(Roles.Nurse) ||
            User.IsInRole(Roles.AssistantNurse) ||
            User.IsInRole(Roles.Physiotherapist) ||
            User.IsInRole(Roles.ElderlyCareAssistant);

        if (isShiftRestrictedStaff)
        {
            return userId;
        }

        if (IsAdminLikeActor())
        {
            return null;
        }

        return userId;
    }

    private bool IsPatientSelfServiceActor()
    {
        return User.IsInRole(Roles.Patient) || User.IsInRole(Roles.Elderly) || User.IsInRole(Roles.PatientFamily);
    }

    /// <summary>نقش‌های مدیریتی پلتفرم به‌همراه مالک/مدیر سازمان؛ دسترسی کامل عملیاتی دارند.</summary>
    private bool IsAdminLikeActor()
    {
        return User.IsInRole(Roles.SuperAdmin)
            || User.IsInRole(Roles.Admin)
            || User.IsInRole(Roles.Manager)
            || User.IsInRole(Roles.Supervisor)
            || User.IsInRole(Roles.OrganizationOwner)
            || User.IsInRole(Roles.OrganizationAdmin);
    }

    /// <summary>اطلاعات ثبت‌کننده تغییر برای ثبت در تاریخچه دارویی.</summary>
    private MedicationChangeActor GetMedicationChangeActor()
    {
        var userId = User.FindFirstValue(ClaimTypes.NameIdentifier);
        var name = User.FindFirstValue(ClaimTypes.Name);
        var role = User.FindFirstValue(ClaimTypes.Role);
        return new MedicationChangeActor(userId, name, role);
    }

    [HttpGet("patient/{patientId}")]
    public async Task<ActionResult<List<MedicationDto>>> GetPatientMedications(int patientId)
    {
        var restrictedCaregiverId = GetCaregiverIdIfRestricted();
        var patient = await _patientService.GetPatientByIdAsync(patientId, restrictedCaregiverId);
        if (patient == null) return Forbid();

        return Ok(await _medicationService.GetPatientMedicationsAsync(patientId));
    }

    [HttpPost]
    public async Task<ActionResult<MedicationDto>> AddMedication([FromBody] CreateMedicationDto dto)
    {
        var restrictedCaregiverId = GetCaregiverIdIfRestricted();
        var patient = await _patientService.GetPatientByIdAsync(dto.CareRecipientId, restrictedCaregiverId);
        if (patient == null) return Forbid();

        var userId = User.FindFirstValue(ClaimTypes.NameIdentifier);
        if (userId == null) return Unauthorized();

        try
        {
            if (User.IsInRole(Roles.Patient) || User.IsInRole(Roles.Elderly) || User.IsInRole(Roles.PatientFamily))
            {
                await _patientSelfServiceAccessService.EnsureFeatureSubmissionAllowedAsync(
                    userId,
                    dto.CareRecipientId,
                    PatientSelfServiceFeatures.MedicationKardex);
            }

            return Ok(await _medicationService.AddMedicationAsync(dto, GetMedicationChangeActor()));
        }
        catch (PatientSelfServiceAccessDeniedException ex)
        {
            return StatusCode(StatusCodes.Status403Forbidden, new { error = ex.Message });
        }
    }

    [HttpPut("{id}")]
    public async Task<ActionResult<MedicationDto>> UpdateMedication(int id, [FromBody] UpdateMedicationDto dto)
    {
        var medication = await _medicationService.GetMedicationByIdAsync(id);
        if (medication == null)
        {
            return NotFound(new { error = "Medication not found" });
        }

        var restrictedCaregiverId = GetCaregiverIdIfRestricted();
        var patient = await _patientService.GetPatientByIdAsync(medication.CareRecipientId, restrictedCaregiverId);
        if (patient == null && !(User.IsInRole(Roles.Patient) || User.IsInRole(Roles.Elderly) || User.IsInRole(Roles.PatientFamily)))
        {
            return Forbid();
        }

        var userId = User.FindFirstValue(ClaimTypes.NameIdentifier);
        if (userId == null) return Unauthorized();

        try
        {
            if (User.IsInRole(Roles.Patient) || User.IsInRole(Roles.Elderly) || User.IsInRole(Roles.PatientFamily))
            {
                await _patientSelfServiceAccessService.EnsureFeatureSubmissionAllowedAsync(
                    userId,
                    medication.CareRecipientId,
                    PatientSelfServiceFeatures.MedicationKardex);
            }

            var result = await _medicationService.UpdateMedicationAsync(id, dto, GetMedicationChangeActor());
            return Ok(result);
        }
        catch (PatientSelfServiceAccessDeniedException ex)
        {
            return StatusCode(StatusCodes.Status403Forbidden, new { error = ex.Message });
        }
    }

    [HttpDelete("{id}")]
    public async Task<IActionResult> DeleteMedication(int id, [FromQuery] string? reason = null)
    {
        var medication = await _medicationService.GetMedicationByIdAsync(id);
        if (medication == null)
        {
            return NotFound(new { error = "Medication not found" });
        }

        if (User.IsInRole(Roles.Patient) || User.IsInRole(Roles.Elderly) || User.IsInRole(Roles.PatientFamily))
        {
            return Forbid();
        }

        var restrictedCaregiverId = GetCaregiverIdIfRestricted();
        var patient = await _patientService.GetPatientByIdAsync(medication.CareRecipientId, restrictedCaregiverId);
        if (patient == null)
        {
            return Forbid();
        }

        try
        {
            await _medicationService.DeleteMedicationAsync(id, GetMedicationChangeActor(), reason);
            return NoContent();
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(new { message = ex.Message });
        }
        catch (KeyNotFoundException)
        {
            return NotFound();
        }
    }

    /// <summary>
    /// برنامه کامل دارویی بیمار برای کاردکس زمان‌بندی. طبق قانون سیستم، همه داروهای بیمار
    /// (فعال، متوقف، پایان‌یافته و برنامه‌ریزی‌شده) برگردانده می‌شوند و فقط دارویی که از لیست
    /// کلی حذف شده باشد نمایش داده نمی‌شود.
    /// </summary>
    [HttpGet("patient/{patientId}/program")]
    public async Task<ActionResult<List<MedicationProgramItemDto>>> GetPatientMedicationProgram(int patientId)
    {
        var restrictedCaregiverId = GetCaregiverIdIfRestricted();
        var patient = await _patientService.GetPatientByIdAsync(patientId, restrictedCaregiverId);
        if (patient == null) return Forbid();

        return Ok(await _medicationService.GetPatientMedicationProgramAsync(patientId));
    }

    /// <summary>
    /// تاریخچه تغییرات نسخه/برنامه دارویی بیمار (Audit Trail). برای بیمار، پرستار، سوپروایزر و ادمین.
    /// </summary>
    [HttpGet("patient/{patientId}/change-history")]
    public async Task<ActionResult<List<MedicationChangeLogDto>>> GetMedicationChangeHistory(
        int patientId,
        [FromQuery] DateTime? from,
        [FromQuery] DateTime? to,
        [FromQuery] int? medicationId,
        [FromQuery] MedicationChangeEventType? eventType,
        [FromQuery] string? search)
    {
        var restrictedCaregiverId = GetCaregiverIdIfRestricted();
        var patient = await _patientService.GetPatientByIdAsync(patientId, restrictedCaregiverId);
        if (patient == null) return Forbid();

        var query = new MedicationChangeHistoryQuery
        {
            From = from,
            To = to,
            MedicationId = medicationId,
            EventType = eventType,
            Search = search
        };

        return Ok(await _medicationService.GetMedicationChangeHistoryAsync(patientId, query));
    }

    /// <summary>
    /// ثبت یادداشت/توضیح تکمیلی مدیریتی روی تاریخچه دارویی. تاریخچه اصلی ویرایش/حذف نمی‌شود؛
    /// اصلاح به‌صورت رویداد اصلاحی جدید ثبت می‌گردد.
    /// </summary>
    [HttpPost("patient/{patientId}/change-notes")]
    public async Task<ActionResult<MedicationChangeLogDto>> AddMedicationChangeNote(
        int patientId,
        [FromBody] CreateMedicationChangeNoteDto dto)
    {
        if (IsPatientSelfServiceActor()) return Forbid();

        var restrictedCaregiverId = GetCaregiverIdIfRestricted();
        var patient = await _patientService.GetPatientByIdAsync(patientId, restrictedCaregiverId);
        if (patient == null) return Forbid();

        try
        {
            return Ok(await _medicationService.AddMedicationChangeNoteAsync(patientId, dto, GetMedicationChangeActor()));
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(new { error = ex.Message });
        }
    }

    /// <summary>توقف موقت برنامه مصرف دارو (بدون حذف از کاردکس) با ثبت در تاریخچه.</summary>
    [HttpPost("{id}/pause")]
    public Task<ActionResult<MedicationDto>> PauseMedication(int id, [FromBody] MedicationPauseRequestDto? dto)
        => SetPauseStateAsync(id, paused: true, dto?.Reason);

    /// <summary>شروع مجدد مصرف دارو با ثبت در تاریخچه.</summary>
    [HttpPost("{id}/resume")]
    public Task<ActionResult<MedicationDto>> ResumeMedication(int id, [FromBody] MedicationPauseRequestDto? dto)
        => SetPauseStateAsync(id, paused: false, dto?.Reason);

    private async Task<ActionResult<MedicationDto>> SetPauseStateAsync(int id, bool paused, string? reason)
    {
        if (IsPatientSelfServiceActor()) return Forbid();

        var medication = await _medicationService.GetMedicationByIdAsync(id);
        if (medication == null) return NotFound(new { error = "Medication not found" });

        var restrictedCaregiverId = GetCaregiverIdIfRestricted();
        var patient = await _patientService.GetPatientByIdAsync(medication.CareRecipientId, restrictedCaregiverId);
        if (patient == null) return Forbid();

        try
        {
            return Ok(await _medicationService.SetMedicationPausedAsync(id, paused, reason, GetMedicationChangeActor()));
        }
        catch (KeyNotFoundException ex)
        {
            return NotFound(new { error = ex.Message });
        }
    }

    [HttpGet("patient/{patientId}/schedule")]
    public async Task<ActionResult<List<MedicationDoseDto>>> GetDailySchedule(int patientId, [FromQuery] DateTime date)
    {
        var restrictedCaregiverId = GetCaregiverIdIfRestricted();
        var patient = await _patientService.GetPatientByIdAsync(patientId, restrictedCaregiverId);
        if (patient == null) return Forbid();

        return Ok(await _medicationService.GetDailyScheduleAsync(patientId, date));
    }

    [HttpGet("patient/{patientId}/history")]
    public async Task<ActionResult<List<MedicationDoseDto>>> GetPatientMedicationHistory(
        int patientId,
        [FromQuery] DateTime? from,
        [FromQuery] DateTime? to,
        [FromQuery] MedicationAdministrationOutcome? administrationOutcome,
        [FromQuery] MedicationTimingStatus? timingStatus,
        [FromQuery] bool onlyIssues = false,
        [FromQuery] string? search = null)
    {
        var restrictedCaregiverId = GetCaregiverIdIfRestricted();
        var patient = await _patientService.GetPatientByIdAsync(patientId, restrictedCaregiverId);
        if (patient == null) return Forbid();

        return Ok(await _medicationService.GetPatientMedicationHistoryAsync(
            patientId,
            from,
            to,
            administrationOutcome,
            timingStatus,
            onlyIssues,
            search));
    }

    [HttpGet("patient/{patientId}/doses/{doseId}")]
    public async Task<ActionResult<MedicationDoseDto>> GetDose(int patientId, int doseId)
    {
        var restrictedCaregiverId = GetCaregiverIdIfRestricted();
        var patient = await _patientService.GetPatientByIdAsync(patientId, restrictedCaregiverId);
        if (patient == null) return Forbid();

        var dose = await _medicationService.GetDoseForPatientAsync(patientId, doseId);
        if (dose == null) return NotFound(new { error = "Dose not found" });

        return Ok(dose);
    }

    [HttpGet("shift-board")]
    public async Task<ActionResult<List<MedicationDoseDto>>> GetShiftBoard([FromQuery] DateTime date, [FromQuery] ShiftSlot? shiftSlot, [FromQuery] bool pendingOnly = true)
    {
        var userId = User.FindFirstValue(ClaimTypes.NameIdentifier);
        if (string.IsNullOrWhiteSpace(userId)) return Unauthorized();

        var isShiftRestrictedStaff =
            User.IsInRole(Roles.Nurse) ||
            User.IsInRole(Roles.AssistantNurse) ||
            User.IsInRole(Roles.Physiotherapist) ||
            User.IsInRole(Roles.ElderlyCareAssistant);

        if (!isShiftRestrictedStaff && !IsAdminLikeActor())
        {
            return Forbid();
        }

        if (isShiftRestrictedStaff)
        {
            return Ok(await _medicationService.GetShiftMedicationAdministrationAsync(userId, shiftSlot, date, pendingOnly));
        }

        return Ok(await _medicationService.GetShiftMedicationAdministrationAsync("*", shiftSlot, date, pendingOnly));
    }

    [HttpGet("doses/{doseId}/history")]
    public async Task<ActionResult<List<MedicationDoseStatusHistoryDto>>> GetDoseHistory(int doseId)
    {
        var careRecipientId = await _medicationService.GetDoseCareRecipientIdAsync(doseId);
        if (!careRecipientId.HasValue) return NotFound(new { error = "Dose not found" });

        var restrictedCaregiverId = GetCaregiverIdIfRestricted();
        if (!string.IsNullOrEmpty(restrictedCaregiverId))
        {
            var patient = await _patientService.GetPatientByIdAsync(careRecipientId.Value, restrictedCaregiverId);
            if (patient == null) return Forbid();
        }

        return Ok(await _medicationService.GetDoseHistoryAsync(doseId));
    }

    [HttpGet("reports/overview")]
    public async Task<ActionResult<MedicationAdministrationOverviewReportDto>> GetAdministrationOverviewReport(
        [FromQuery] DateTime from,
        [FromQuery] DateTime to,
        [FromQuery] int? patientId,
        [FromQuery] int? medicationId,
        [FromQuery] ShiftSlot? shiftSlot,
        [FromQuery] string? recordedByUserId,
        [FromQuery] string? search)
    {
        if (!IsAdminLikeActor())
        {
            return Forbid();
        }

        return Ok(await _medicationService.GetAdministrationOverviewReportAsync(from, to, patientId, medicationId, shiftSlot, recordedByUserId, search));
    }

    [HttpGet("reports/missed-trends")]
    public async Task<ActionResult<List<MedicationAdministrationTrendPointDto>>> GetAdministrationTrendReport(
        [FromQuery] DateTime from,
        [FromQuery] DateTime to,
        [FromQuery] int? patientId,
        [FromQuery] int? medicationId,
        [FromQuery] ShiftSlot? shiftSlot,
        [FromQuery] string? recordedByUserId,
        [FromQuery] string? search)
    {
        if (!IsAdminLikeActor())
        {
            return Forbid();
        }

        return Ok(await _medicationService.GetAdministrationTrendReportAsync(from, to, patientId, medicationId, shiftSlot, recordedByUserId, search));
    }

    [HttpGet("reports/adherence-breakdown")]
    public async Task<ActionResult<List<MedicationAdministrationPatientMedicationAdherenceDto>>> GetAdministrationAdherenceBreakdown(
        [FromQuery] DateTime from,
        [FromQuery] DateTime to,
        [FromQuery] int? patientId,
        [FromQuery] int? medicationId,
        [FromQuery] ShiftSlot? shiftSlot,
        [FromQuery] string? recordedByUserId,
        [FromQuery] string? search)
    {
        if (!IsAdminLikeActor())
        {
            return Forbid();
        }

        return Ok(await _medicationService.GetAdministrationAdherenceBreakdownAsync(from, to, patientId, medicationId, shiftSlot, recordedByUserId, search));
    }

    [HttpGet("reports/staff-performance")]
    public async Task<ActionResult<List<MedicationAdministrationStaffPerformanceDto>>> GetAdministrationStaffPerformance(
        [FromQuery] DateTime from,
        [FromQuery] DateTime to,
        [FromQuery] int? patientId,
        [FromQuery] int? medicationId,
        [FromQuery] ShiftSlot? shiftSlot,
        [FromQuery] string? recordedByUserId,
        [FromQuery] string? search)
    {
        if (!IsAdminLikeActor())
        {
            return Forbid();
        }

        return Ok(await _medicationService.GetAdministrationStaffPerformanceReportAsync(from, to, patientId, medicationId, shiftSlot, recordedByUserId, search));
    }

    [HttpPost("doses/{doseId}/confirm-by-patient")]
    public async Task<ActionResult<MedicationDoseDto>> ConfirmByPatient(int doseId, [FromBody] PatientConfirmMedicationDoseDto dto)
    {
        if (!IsPatientSelfServiceActor())
        {
            return Forbid();
        }

        var userId = User.FindFirstValue(ClaimTypes.NameIdentifier);
        if (string.IsNullOrWhiteSpace(userId)) return Unauthorized();

        try
        {
            return Ok(await _medicationService.ConfirmDoseByPatientAsync(doseId, dto, userId));
        }
        catch (PatientSelfServiceAccessDeniedException ex)
        {
            return StatusCode(StatusCodes.Status403Forbidden, new { error = ex.Message });
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(new { error = ex.Message });
        }
        catch (KeyNotFoundException ex)
        {
            return NotFound(new { error = ex.Message });
        }
    }

    [HttpPost("doses/{doseId}/skip-by-patient")]
    public async Task<ActionResult<MedicationDoseDto>> SkipByPatient(int doseId, [FromBody] PatientSkipMedicationDoseDto dto)
    {
        if (!IsPatientSelfServiceActor())
        {
            return Forbid();
        }

        var userId = User.FindFirstValue(ClaimTypes.NameIdentifier);
        if (string.IsNullOrWhiteSpace(userId)) return Unauthorized();

        try
        {
            return Ok(await _medicationService.SkipDoseByPatientAsync(doseId, dto, userId));
        }
        catch (PatientSelfServiceAccessDeniedException ex)
        {
            return StatusCode(StatusCodes.Status403Forbidden, new { error = ex.Message });
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(new { error = ex.Message });
        }
        catch (KeyNotFoundException ex)
        {
            return NotFound(new { error = ex.Message });
        }
    }

    [HttpPost("doses/{doseId}/record-by-nurse")]
    public async Task<ActionResult<MedicationDoseDto>> RecordByNurse(int doseId, [FromBody] NurseRecordMedicationDoseDto dto)
    {
        if (IsPatientSelfServiceActor())
        {
            return Forbid();
        }

        var userId = User.FindFirstValue(ClaimTypes.NameIdentifier);
        if (string.IsNullOrWhiteSpace(userId)) return Unauthorized();

        try
        {
            var restrictedCaregiverId = GetCaregiverIdIfRestricted();
            if (!string.IsNullOrEmpty(restrictedCaregiverId))
            {
                var careRecipientId = await _medicationService.GetDoseCareRecipientIdAsync(doseId);
                if (!careRecipientId.HasValue) return NotFound(new { error = "Dose not found" });

                var patient = await _patientService.GetPatientByIdAsync(careRecipientId.Value, restrictedCaregiverId);
                if (patient == null) return Forbid();
            }

            return Ok(await _medicationService.RecordDoseByNurseAsync(doseId, dto, userId, IsAdminLikeActor()));
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(new { error = ex.Message });
        }
        catch (KeyNotFoundException ex)
        {
            return NotFound(new { error = ex.Message });
        }
    }

    [HttpPost("doses/{doseId}/review")]
    public async Task<ActionResult<MedicationDoseDto>> ReviewDose(int doseId, [FromBody] ReviewMedicationDoseDto dto)
    {
        if (IsPatientSelfServiceActor())
        {
            return Forbid();
        }

        var userId = User.FindFirstValue(ClaimTypes.NameIdentifier);
        if (string.IsNullOrWhiteSpace(userId)) return Unauthorized();

        try
        {
            var restrictedCaregiverId = GetCaregiverIdIfRestricted();
            if (!string.IsNullOrEmpty(restrictedCaregiverId))
            {
                var careRecipientId = await _medicationService.GetDoseCareRecipientIdAsync(doseId);
                if (!careRecipientId.HasValue) return NotFound(new { error = "Dose not found" });

                var patient = await _patientService.GetPatientByIdAsync(careRecipientId.Value, restrictedCaregiverId);
                if (patient == null) return Forbid();
            }

            return Ok(await _medicationService.ReviewDoseAsync(doseId, dto, userId, IsAdminLikeActor()));
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(new { error = ex.Message });
        }
        catch (KeyNotFoundException ex)
        {
            return NotFound(new { error = ex.Message });
        }
    }

    [HttpPost("doses/{doseId}/correct")]
    public async Task<ActionResult<MedicationDoseDto>> CorrectDose(int doseId, [FromBody] CorrectMedicationDoseDto dto)
    {
        if (IsPatientSelfServiceActor())
        {
            return Forbid();
        }

        var userId = User.FindFirstValue(ClaimTypes.NameIdentifier);
        if (string.IsNullOrWhiteSpace(userId)) return Unauthorized();

        try
        {
            // پرستار شیفت نیز مجاز به اصلاح سوابق شیفت خود تا یک ساعت پس از پایان شیفت است؛
            // محدودیت زمانی/دسترسی در لایهٔ سرویس (Backend) اعمال می‌شود.
            var restrictedCaregiverId = GetCaregiverIdIfRestricted();
            if (!string.IsNullOrEmpty(restrictedCaregiverId))
            {
                var careRecipientId = await _medicationService.GetDoseCareRecipientIdAsync(doseId);
                if (!careRecipientId.HasValue) return NotFound(new { error = "Dose not found" });

                var patient = await _patientService.GetPatientByIdAsync(careRecipientId.Value, restrictedCaregiverId);
                if (patient == null) return Forbid();
            }

            return Ok(await _medicationService.CorrectDoseAsync(doseId, dto, userId, IsAdminLikeActor()));
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(new { error = ex.Message });
        }
        catch (KeyNotFoundException ex)
        {
            return NotFound(new { error = ex.Message });
        }
    }

    /// <summary>ثبت گروهی دارودهی برای همه داروهای یک ساعت مشخص (خروجی مستقل برای هر دارو).</summary>
    [HttpPost("doses/bulk-record-by-nurse")]
    public async Task<ActionResult<BulkRecordMedicationDosesResultDto>> BulkRecordByNurse([FromBody] BulkRecordMedicationDosesDto dto)
    {
        if (IsPatientSelfServiceActor())
        {
            return Forbid();
        }

        var userId = User.FindFirstValue(ClaimTypes.NameIdentifier);
        if (string.IsNullOrWhiteSpace(userId)) return Unauthorized();

        try
        {
            var restrictedCaregiverId = GetCaregiverIdIfRestricted();
            if (!string.IsNullOrEmpty(restrictedCaregiverId) && dto.Items is { Count: > 0 })
            {
                foreach (var item in dto.Items)
                {
                    var careRecipientId = await _medicationService.GetDoseCareRecipientIdAsync(item.DoseId);
                    if (!careRecipientId.HasValue) continue;

                    var patient = await _patientService.GetPatientByIdAsync(careRecipientId.Value, restrictedCaregiverId);
                    if (patient == null) return Forbid();
                }
            }

            return Ok(await _medicationService.BulkRecordDosesByNurseAsync(dto, userId, IsAdminLikeActor()));
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(new { error = ex.Message });
        }
        catch (KeyNotFoundException ex)
        {
            return NotFound(new { error = ex.Message });
        }
    }

    [HttpPost("doses/{doseId}/log")]
    public async Task<IActionResult> LogDose(int doseId, [FromBody] RecordDoseDto dto)
    {
        var userId = User.FindFirstValue(ClaimTypes.NameIdentifier);
        if (userId == null) return Unauthorized();

        try
        {
            var restrictedCaregiverId = GetCaregiverIdIfRestricted();
            if (!string.IsNullOrEmpty(restrictedCaregiverId)
                && !(User.IsInRole(Roles.Patient) || User.IsInRole(Roles.Elderly) || User.IsInRole(Roles.PatientFamily)))
            {
                var careRecipientId = await _medicationService.GetDoseCareRecipientIdAsync(doseId);
                if (!careRecipientId.HasValue) return NotFound(new { error = "Dose not found" });

                var patient = await _patientService.GetPatientByIdAsync(careRecipientId.Value, restrictedCaregiverId);
                if (patient == null) return Forbid();
            }

            var preventBeforeScheduledTime =
                User.IsInRole(Roles.Patient) || User.IsInRole(Roles.Elderly) || User.IsInRole(Roles.PatientFamily);
            await _medicationService.RecordDoseAsync(doseId, dto, userId, preventBeforeScheduledTime);
            return Ok();
        }
        catch (PatientSelfServiceAccessDeniedException ex)
        {
            return StatusCode(StatusCodes.Status403Forbidden, new { error = ex.Message });
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(new { error = ex.Message });
        }
        catch (KeyNotFoundException ex)
        {
            return NotFound(new { error = ex.Message });
        }
    }

    [HttpDelete("doses/{doseId}/log")]
    public async Task<IActionResult> ResetDose(int doseId)
    {
        var userId = User.FindFirstValue(ClaimTypes.NameIdentifier);
        if (userId == null) return Unauthorized();

        try
        {
            var restrictedCaregiverId = GetCaregiverIdIfRestricted();
            if (!string.IsNullOrEmpty(restrictedCaregiverId)
                && !(User.IsInRole(Roles.Patient) || User.IsInRole(Roles.Elderly) || User.IsInRole(Roles.PatientFamily)))
            {
                var careRecipientId = await _medicationService.GetDoseCareRecipientIdAsync(doseId);
                if (!careRecipientId.HasValue) return NotFound(new { error = "Dose not found" });

                var patient = await _patientService.GetPatientByIdAsync(careRecipientId.Value, restrictedCaregiverId);
                if (patient == null) return Forbid();
            }

            await _medicationService.ResetDoseAsync(doseId, userId);
            return NoContent();
        }
        catch (PatientSelfServiceAccessDeniedException ex)
        {
            return StatusCode(StatusCodes.Status403Forbidden, new { error = ex.Message });
        }
        catch (KeyNotFoundException ex)
        {
            return NotFound(new { error = ex.Message });
        }
    }

    [HttpGet("{id}/inventory-transactions")]
    public async Task<ActionResult<List<MedicationInventoryTransactionDto>>> GetInventoryTransactions(int id)
    {
        var medication = await _medicationService.GetMedicationByIdAsync(id);
        if (medication == null) return NotFound(new { error = "Medication not found" });

        var restrictedCaregiverId = GetCaregiverIdIfRestricted();
        if (!string.IsNullOrEmpty(restrictedCaregiverId))
        {
            var patient = await _patientService.GetPatientByIdAsync(medication.CareRecipientId, restrictedCaregiverId);
            if (patient == null) return Forbid();
        }

        return Ok(await _medicationService.GetInventoryTransactionsAsync(id));
    }

    [HttpGet("{id}/alert-history")]
    public async Task<ActionResult<List<MedicationAlertHistoryDto>>> GetAlertHistory(int id)
    {
        var medication = await _medicationService.GetMedicationByIdAsync(id);
        if (medication == null) return NotFound(new { error = "Medication not found" });

        var restrictedCaregiverId = GetCaregiverIdIfRestricted();
        if (!string.IsNullOrEmpty(restrictedCaregiverId))
        {
            var patient = await _patientService.GetPatientByIdAsync(medication.CareRecipientId, restrictedCaregiverId);
            if (patient == null) return Forbid();
        }

        return Ok(await _medicationService.GetAlertHistoriesAsync(id));
    }

    [HttpPost("{id}/inventory")]
    public async Task<ActionResult<MedicationDto>> UpdateInventory(int id, [FromBody] UpdateMedicationInventoryDto dto)
    {
        if (User.IsInRole(Roles.Patient) || User.IsInRole(Roles.Elderly) || User.IsInRole(Roles.PatientFamily))
        {
            return Forbid();
        }

        var medication = await _medicationService.GetMedicationByIdAsync(id);
        if (medication == null) return NotFound(new { error = "Medication not found" });

        var restrictedCaregiverId = GetCaregiverIdIfRestricted();
        if (!string.IsNullOrEmpty(restrictedCaregiverId))
        {
            var patient = await _patientService.GetPatientByIdAsync(medication.CareRecipientId, restrictedCaregiverId);
            if (patient == null) return Forbid();
        }

        var userId = User.FindFirstValue(ClaimTypes.NameIdentifier);
        if (userId == null) return Unauthorized();

        try
        {
            return Ok(await _medicationService.UpdateInventoryAsync(id, dto, userId));
        }
        catch (KeyNotFoundException ex)
        {
            return NotFound(new { error = ex.Message });
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(new { error = ex.Message });
        }
    }

    [HttpPost("doses/{doseId}/log-with-evidence")]
    public async Task<IActionResult> LogDoseWithEvidence(int doseId, [FromForm] RecordDoseFormDto form)
    {
        var userId = User.FindFirstValue(ClaimTypes.NameIdentifier);
        if (userId == null) return Unauthorized();

        var restrictedCaregiverId = GetCaregiverIdIfRestricted();
        if (!string.IsNullOrEmpty(restrictedCaregiverId)
            && !(User.IsInRole(Roles.Patient) || User.IsInRole(Roles.Elderly) || User.IsInRole(Roles.PatientFamily)))
        {
            var careRecipientId = await _medicationService.GetDoseCareRecipientIdAsync(doseId);
            if (!careRecipientId.HasValue) return NotFound(new { error = "Dose not found" });

            var patient = await _patientService.GetPatientByIdAsync(careRecipientId.Value, restrictedCaregiverId);
            if (patient == null) return Forbid();
        }

        string? attachmentPath = null;
        if (form.Attachment != null)
        {
            var uploadsFolder = Path.Combine(Directory.GetCurrentDirectory(), "wwwroot", "uploads", "medications");
            if (!Directory.Exists(uploadsFolder)) Directory.CreateDirectory(uploadsFolder);

            var fileName = $"{Guid.NewGuid()}_{form.Attachment.FileName}";
            var filePath = Path.Combine(uploadsFolder, fileName);
            
            using (var stream = new FileStream(filePath, FileMode.Create))
            {
                await form.Attachment.CopyToAsync(stream);
            }
            attachmentPath = $"/uploads/medications/{fileName}";
        }

        var dto = new RecordDoseDto
        {
            TakenAt = form.TakenAt,
            Notes = form.Notes,
            MissedReason = form.MissedReason,
            Status = form.Status,
            SideEffectSeverity = form.SideEffectSeverity,
            SideEffectDescription = form.SideEffectDescription,
            AttachmentPath = attachmentPath
        };

        try
        {
            var preventBeforeScheduledTime =
                User.IsInRole(Roles.Patient) || User.IsInRole(Roles.Elderly) || User.IsInRole(Roles.PatientFamily);
            await _medicationService.RecordDoseAsync(doseId, dto, userId, preventBeforeScheduledTime);
            return Ok();
        }
        catch (PatientSelfServiceAccessDeniedException ex)
        {
            return StatusCode(StatusCodes.Status403Forbidden, new { error = ex.Message });
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(new { error = ex.Message });
        }
        catch (KeyNotFoundException ex)
        {
            return NotFound(new { error = ex.Message });
        }
    }

    /// <summary>
    /// Returns the real recipients available for a medication notification
    /// (patient, patient family, responsible nurse, admins, supervisors).
    /// </summary>
    [HttpGet("notifications/recipients")]
    [ProducesResponseType(typeof(ServiceNotificationRecipientCandidatesDto), 200)]
    public async Task<ActionResult<ServiceNotificationRecipientCandidatesDto>> GetNotificationRecipients(
        [FromQuery] int? careRecipientId = null,
        [FromQuery] int? medicationId = null)
    {
        if (IsPatientSelfServiceActor()) return Forbid();

        var restrictedCaregiverId = GetCaregiverIdIfRestricted();
        if (!string.IsNullOrEmpty(restrictedCaregiverId) && careRecipientId is > 0)
        {
            var patient = await _patientService.GetPatientByIdAsync(careRecipientId.Value, restrictedCaregiverId);
            if (patient == null) return Forbid();
        }

        return Ok(await _notificationComposer.GetRecipientCandidatesAsync(careRecipientId, medicationId));
    }

    /// <summary>
    /// Renders the final medication-notification content (title/subject/body per
    /// channel) using the configured event template with optional custom overrides.
    /// </summary>
    [HttpPost("notifications/preview")]
    [ProducesResponseType(typeof(ServiceNotificationPreviewDto), 200)]
    public async Task<ActionResult<ServiceNotificationPreviewDto>> PreviewNotification(
        [FromBody] MedicationNotificationPreviewRequestDto dto)
    {
        if (IsPatientSelfServiceActor()) return Forbid();

        return Ok(await _notificationComposer.PreviewAsync(dto));
    }
}
