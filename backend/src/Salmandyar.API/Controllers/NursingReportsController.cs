using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Salmandyar.Application.Services.NursingReports;
using Salmandyar.Application.Services.NursingReports.Dtos;
using Salmandyar.Application.Services.Patients;
using Salmandyar.Application.Services.PatientSelfServiceAccess;
using Salmandyar.Domain.Constants;

namespace Salmandyar.API.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize]
public class NursingReportsController : ControllerBase
{
    private readonly INursingReportService _service;
    private readonly IPatientService _patientService;

    public NursingReportsController(INursingReportService service, IPatientService patientService)
    {
        _service = service;
        _patientService = patientService;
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

        if (User.IsInRole(Roles.SuperAdmin) || User.IsInRole(Roles.Admin) || User.IsInRole(Roles.Manager) || User.IsInRole(Roles.Supervisor)
            || User.IsInRole(Roles.OrganizationOwner) || User.IsInRole(Roles.OrganizationAdmin))
        {
            return null;
        }

        return userId;
    }

    private IReadOnlyList<string> GetCurrentUserRoles()
    {
        return User.FindAll(ClaimTypes.Role).Select(c => c.Value).Distinct().ToList();
    }

    private bool HasPermission(string permission)
    {
        return User.HasClaim(Permissions.ClaimType, permission) ||
               User.IsInRole(Roles.SuperAdmin) ||
               User.IsInRole(Roles.Admin) ||
               User.IsInRole(Roles.OrganizationOwner) ||
               User.IsInRole(Roles.OrganizationAdmin);
    }

    [HttpPost]
    [Authorize(Roles = $"{Roles.SuperAdmin},{Roles.Admin},{Roles.Manager},{Roles.Supervisor},{Roles.Nurse},{Roles.AssistantNurse},{Roles.Physiotherapist},{Roles.ElderlyCareAssistant},{Roles.OrganizationOwner},{Roles.OrganizationAdmin}")]
    public async Task<IActionResult> CreateReport(SubmitNursingReportDto dto)
    {
        var authorId = User.FindFirstValue(ClaimTypes.NameIdentifier);
        if (authorId == null) return Unauthorized();

        var restrictedCaregiverId = GetCaregiverIdIfRestricted();
        var patient = await _patientService.GetPatientByIdAsync(dto.CareRecipientId, restrictedCaregiverId);
        if (patient == null) return Forbid();

        try
        {
            var report = await _service.CreateReportAsync(authorId, dto);
            return Ok(new { id = report.Id });
        }
        catch (PatientSelfServiceAccessDeniedException ex)
        {
            return StatusCode(StatusCodes.Status403Forbidden, new { error = ex.Message });
        }
    }

    [HttpGet("my-reports")]
    public async Task<IActionResult> GetMyReports()
    {
        var authorId = User.FindFirstValue(ClaimTypes.NameIdentifier);
        if (authorId == null) return Unauthorized();

        var reports = await _service.GetReportsByAuthorAsync(authorId);
        return Ok(reports);
    }

    [HttpGet("{id}")]
    public async Task<IActionResult> GetReport(int id)
    {
        var userId = User.FindFirstValue(ClaimTypes.NameIdentifier);
        if (userId == null) return Unauthorized();

        var report = await _service.GetReportForEditAsync(id);
        if (report == null) return NotFound();

        // Restricted caregivers can only fetch a report if it's their own and they're on shift.
        var restrictedCaregiverId = GetCaregiverIdIfRestricted();
        if (restrictedCaregiverId != null)
        {
            var roles = GetCurrentUserRoles();
            var canEdit = await _service.CanUserEditReportAsync(userId, roles, HasPermission(Permissions.Reports.EditNursing), id);
            if (!canEdit) return Forbid();
        }

        return Ok(report);
    }

    [HttpPut("{id}")]
    [Authorize(Roles = $"{Roles.SuperAdmin},{Roles.Admin},{Roles.Manager},{Roles.Supervisor},{Roles.Nurse},{Roles.AssistantNurse},{Roles.Physiotherapist},{Roles.ElderlyCareAssistant},{Roles.OrganizationOwner},{Roles.OrganizationAdmin}")]
    public async Task<IActionResult> UpdateReport(int id, SubmitNursingReportDto dto)
    {
        var userId = User.FindFirstValue(ClaimTypes.NameIdentifier);
        if (userId == null) return Unauthorized();

        var roles = GetCurrentUserRoles();
        var hasEditPermission = HasPermission(Permissions.Reports.EditNursing);

        try
        {
            var report = await _service.UpdateReportAsync(userId, roles, hasEditPermission, id, dto);
            return Ok(new { id = report.Id });
        }
        catch (KeyNotFoundException ex)
        {
            return NotFound(new { error = ex.Message });
        }
        catch (UnauthorizedAccessException ex)
        {
            return StatusCode(StatusCodes.Status403Forbidden, new { error = ex.Message });
        }
    }

    [HttpDelete("{id}")]
    [Authorize(Roles = Roles.OrganizationOperationsRoles)]
    public async Task<IActionResult> DeleteReport(int id)
    {
        var userId = User.FindFirstValue(ClaimTypes.NameIdentifier);
        if (userId == null) return Unauthorized();

        var roles = GetCurrentUserRoles();
        var hasDeletePermission = HasPermission(Permissions.Reports.DeleteNursing);

        try
        {
            await _service.DeleteReportAsync(userId, roles, hasDeletePermission, id);
            return NoContent();
        }
        catch (KeyNotFoundException ex)
        {
            return NotFound(new { error = ex.Message });
        }
        catch (UnauthorizedAccessException ex)
        {
            return StatusCode(StatusCodes.Status403Forbidden, new { error = ex.Message });
        }
    }
}
