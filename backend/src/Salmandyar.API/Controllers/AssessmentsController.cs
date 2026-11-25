using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Salmandyar.Application.DTOs.Assessments;
using Salmandyar.Application.Services.Assessments;
using Salmandyar.Application.Services.Academy;
using Salmandyar.Domain.Constants;
using Salmandyar.Domain.Enums;
using Salmandyar.Infrastructure.Persistence;
using System.Security.Claims;
using System.Linq;

namespace Salmandyar.API.Controllers;

[ApiController]
[Route("api/[controller]")]
public class AssessmentsController : ControllerBase
{
    private readonly IAssessmentService _assessmentService;
    private readonly IAcademyProgressService _academyProgressService;
    private readonly ApplicationDbContext _db;

    public AssessmentsController(
        IAssessmentService assessmentService,
        IAcademyProgressService academyProgressService,
        ApplicationDbContext db)
    {
        _assessmentService = assessmentService;
        _academyProgressService = academyProgressService;
        _db = db;
    }

    [HttpPost("forms")]
    [Authorize(Roles = Roles.OrganizationOperationsRoles)]
    public async Task<IActionResult> CreateForm([FromBody] CreateAssessmentFormDto dto)
    {
        var form = await _assessmentService.CreateFormAsync(dto);
        return Ok(form);
    }

    [HttpGet("forms")]
    [Authorize(Roles = Roles.OrganizationOperationsRoles)]
    public async Task<IActionResult> GetAllForms()
    {
        var forms = await _assessmentService.GetAllFormsAsync();
        return Ok(forms);
    }

    [HttpGet("forms/details/{id}")]
    [Authorize]
    public async Task<IActionResult> GetFormById(int id, CancellationToken ct = default)
    {
        var form = await _assessmentService.GetFormByIdAsync(id);
        if (form == null) return NotFound();

        if (CanManageForms())
        {
            return Ok(form);
        }

        var currentTypes = GetCurrentAssessmentTypes().ToHashSet();
        var isPatientFacingHomeCareUser = currentTypes.Contains(AssessmentType.Patient)
            || currentTypes.Contains(AssessmentType.Elderly)
            || currentTypes.Contains(AssessmentType.PatientFamily);

        var matchesTargetType = form.TargetTypes.Any(currentTypes.Contains);
        var canAccessHomeCareWizard = form.Workflow == AssessmentFormWorkflow.HomeCareRequest && isPatientFacingHomeCareUser;

        // Direct assignment: if the user has an active assignment for this form, allow access
        if (!matchesTargetType && !canAccessHomeCareWizard)
        {
            var userId = User.FindFirstValue(ClaimTypes.NameIdentifier);
            if (!string.IsNullOrEmpty(userId))
            {
                var hasActiveAssignment = await _db.AssessmentAssignments
                    .AnyAsync(a => a.UserId == userId &&
                                   a.FormId == form.Id &&
                                   !a.IsDeleted &&
                                   (a.Status == AssessmentAssignmentStatus.Pending ||
                                    a.Status == AssessmentAssignmentStatus.InProgress), ct);

                if (hasActiveAssignment)
                {
                    return Ok(form);
                }
            }
        }

        // Academy exams: the form is linked to one or more Trainings.
        // Allow access if the current user is eligible to take the exam for
        // at least one of those trainings (study completed, within attempt limits).
        if (!matchesTargetType && !canAccessHomeCareWizard)
        {
            var userId = User.FindFirstValue(ClaimTypes.NameIdentifier);
            if (!string.IsNullOrEmpty(userId))
            {
                var linkedTrainingIds = await _db.Trainings
                    .Where(t => t.AssessmentFormId == form.Id)
                    .Select(t => t.Id)
                    .ToListAsync(ct);

                foreach (var trainingId in linkedTrainingIds)
                {
                    var eligibility = await _academyProgressService.GetExamEligibilityAsync(userId, trainingId, ct);
                    if (eligibility.IsEligible)
                    {
                        return Ok(form);
                    }
                }
            }

            if (!form.IsActive)
            {
                return Forbid();
            }

            return Forbid();
        }

        if (!form.IsActive)
        {
            return Forbid();
        }

        return Ok(form);
    }

    [HttpPut("forms/{id}")]
    [Authorize(Roles = Roles.OrganizationOperationsRoles)]
    public async Task<IActionResult> UpdateForm(int id, [FromBody] CreateAssessmentFormDto dto)
    {
        try
        {
            var form = await _assessmentService.UpdateFormAsync(id, dto);
            return Ok(form);
        }
        catch (Exception ex)
        {
            return NotFound(ex.Message);
        }
    }

    [HttpDelete("forms/{id}")]
    [Authorize(Roles = Roles.OrganizationOperationsRoles)]
    public async Task<IActionResult> DeleteForm(int id)
    {
        await _assessmentService.DeleteFormAsync(id);
        return NoContent();
    }

    [HttpPatch("forms/{id}/toggle")]
    [Authorize(Roles = Roles.OrganizationOperationsRoles)]
    public async Task<IActionResult> ToggleForm(int id)
    {
        await _assessmentService.ToggleFormActivationAsync(id);
        return Ok();
    }

    [HttpGet("forms/{type}")]
    [Authorize]
    public async Task<IActionResult> GetActiveForm(AssessmentType type)
    {
        var form = await _assessmentService.GetActiveFormAsync(type);
        if (form == null) return NotFound("No active form found for this type.");
        return Ok(form);
    }

    [HttpGet("forms/list/{type}")]
    [Authorize]
    public async Task<IActionResult> GetActiveFormsByType(AssessmentType type)
    {
        var forms = await _assessmentService.GetActiveFormsByTypeAsync(type);
        return Ok(forms);
    }

    [HttpPost("submit")]
    [Authorize]
    public async Task<IActionResult> SubmitAssessment([FromBody] SubmitAssessmentDto dto)
    {
        var userId = User.FindFirstValue(ClaimTypes.NameIdentifier);
        if (string.IsNullOrEmpty(userId)) return Unauthorized();

        try
        {
            var profile = await _assessmentService.SubmitAssessmentAsync(userId, dto);
            return Ok(profile);
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(ex.Message);
        }
        catch (Exception ex)
        {
            return StatusCode(500, ex.Message);
        }
    }

    [HttpGet("profile")]
    [Authorize]
    public async Task<IActionResult> GetMyProfile()
    {
        var userId = User.FindFirstValue(ClaimTypes.NameIdentifier);
        if (string.IsNullOrEmpty(userId)) return Unauthorized();

        var profile = await _assessmentService.GetUserProfileAsync(userId);
        if (profile == null) return NotFound("Profile not found.");
        return Ok(profile);
    }

    [HttpGet("available")]
    [Authorize]
    public async Task<IActionResult> GetAvailableAssessments([FromQuery] AssessmentType type)
    {
        var userId = User.FindFirstValue(ClaimTypes.NameIdentifier);
        if (string.IsNullOrEmpty(userId)) return Unauthorized();

        var userRoles = GetCurrentAssessmentTypes().ToList();
        var forms = await _assessmentService.GetAvailableAssessmentsForUserAsync(userId, type, userRoles);
        return Ok(forms);
    }

    private bool CanManageForms()
    {
        return User.IsInRole(Roles.SuperAdmin)
            || User.IsInRole(Roles.Admin)
            || User.IsInRole(Roles.Manager)
            || User.IsInRole(Roles.Supervisor)
            || User.IsInRole(Roles.OrganizationOwner)
            || User.IsInRole(Roles.OrganizationAdmin);
    }

    private IEnumerable<AssessmentType> GetCurrentAssessmentTypes()
    {
        if (User.IsInRole(Roles.Manager) || User.IsInRole(Roles.OrganizationOwner) || User.IsInRole(Roles.OrganizationAdmin)) yield return AssessmentType.Manager;
        if (User.IsInRole(Roles.Supervisor)) yield return AssessmentType.Supervisor;
        if (User.IsInRole(Roles.Nurse)) yield return AssessmentType.Nurse;
        if (User.IsInRole(Roles.AssistantNurse)) yield return AssessmentType.AssistantNurse;
        if (User.IsInRole(Roles.Physiotherapist)) yield return AssessmentType.Physiotherapist;
        if (User.IsInRole(Roles.ElderlyCareAssistant)) yield return AssessmentType.ElderlyCareAssistant;
        if (User.IsInRole(Roles.Elderly)) yield return AssessmentType.Elderly;
        if (User.IsInRole(Roles.Patient)) yield return AssessmentType.Patient;
        if (User.IsInRole(Roles.PatientFamily)) yield return AssessmentType.PatientFamily;
    }
}
