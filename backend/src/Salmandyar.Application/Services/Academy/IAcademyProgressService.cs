using Salmandyar.Application.DTOs.Academy;
using Salmandyar.Application.DTOs.Assessments;
using System.Threading;
using System.Threading.Tasks;

namespace Salmandyar.Application.Services.Academy;

public interface IAcademyProgressService
{
    Task<UserProgressDashboardSummaryDto> GetUserProgressDashboardAsync(string userId, CancellationToken ct = default);

    Task StartProgressAsync(string userId, int trainingId, CancellationToken ct = default);

    Task UpdateProgressAsync(string userId, int trainingId, UpdateProgressDto dto, CancellationToken ct = default);

    Task<CompleteStudyResultDto> CompleteStudyAsync(string userId, int trainingId, CancellationToken ct = default);

    Task<ExamEligibilityDto> GetExamEligibilityAsync(string userId, int trainingId, CancellationToken ct = default);

    Task<TrainingExamAttemptDto> SaveExamResultAsync(string userId, int trainingId, SaveExamResultDto dto, CancellationToken ct = default);

    Task<TrainingExamAttemptDto> SubmitExamForTrainingAsync(string userId, int trainingId, SubmitAssessmentDto dto, CancellationToken ct = default);
}
