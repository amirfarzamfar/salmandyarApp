using Salmandyar.Application.DTOs.Assessments;
using Salmandyar.Domain.Enums;

namespace Salmandyar.Application.Services.Assessments;

public interface IAssessmentService
{
    Task<AssessmentFormDto> CreateFormAsync(CreateAssessmentFormDto dto);
    Task<List<AssessmentFormDto>> GetAllFormsAsync();
    Task<AssessmentFormDto?> GetFormByIdAsync(int id);
    Task<AssessmentFormDto> UpdateFormAsync(int id, CreateAssessmentFormDto dto);
    Task DeleteFormAsync(int id);
    Task ToggleFormActivationAsync(int id);
    Task<AssessmentFormDto?> GetActiveFormAsync(AssessmentType type);
    Task<List<AssessmentFormDto>> GetActiveFormsByTypeAsync(AssessmentType type);
    Task<AssessmentFormDto?> GetActivePublicFormByWorkflowAsync(AssessmentFormWorkflow workflow, int? serviceDefinitionId = null, string? code = null);
    Task<UserProfileDto> SubmitAssessmentAsync(string userId, SubmitAssessmentDto dto, bool allowResubmission = false);
    Task<UserProfileDto?> GetUserProfileAsync(string userId);
    Task<List<AssessmentFormDto>> GetAvailableAssessmentsForUserAsync(string userId, AssessmentType formType, IEnumerable<AssessmentType> userRoles);
    Task<List<AssessmentFormDto>> GetPublicHealthTestsAsync(CancellationToken ct = default);
    Task<AssessmentFormDto?> GetPublicHealthTestByCodeAsync(string code, CancellationToken ct = default);
}
