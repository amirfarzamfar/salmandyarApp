using Salmandyar.Domain.Enums;

namespace Salmandyar.Application.DTOs.Academy;

public class AdminProgressRowDto
{
    public string UserId { get; set; } = string.Empty;
    public string UserFullName { get; set; } = string.Empty;
    public string UserRole { get; set; } = string.Empty;
    public string? UserRoleDisplayName { get; set; }
    public int TrainingId { get; set; }
    public string TrainingTitle { get; set; } = string.Empty;
    public bool TrainingIsMandatory { get; set; }
    public MandatoryKind TrainingMandatoryKind { get; set; }
    public TrainingProgressStatus ProgressStatus { get; set; }
    public int ProgressPercent { get; set; }
    public System.DateTime? StudyCompletedAt { get; set; }
    public int ExamAttemptsCount { get; set; }
    public decimal? LastExamScore { get; set; }
    public bool? LastExamPassed { get; set; }
    public System.DateTime? LastExamAttemptedAt { get; set; }
}

public class TrainingStatsDto
{
    public int TrainingId { get; set; }
    public string TrainingTitle { get; set; } = string.Empty;
    public bool IsMandatory { get; set; }
    public MandatoryKind MandatoryKind { get; set; }
    public int CategoryId { get; set; }
    public string CategoryName { get; set; } = string.Empty;
    public long TotalAssignedPersonnel { get; set; }
    public long NotStartedCount { get; set; }
    public long InProgressCount { get; set; }
    public long StudyCompletedCount { get; set; }
    public long ExamPassedCount { get; set; }
    public long ExamFailedCount { get; set; }
    public double CompletionRatePercent { get; set; }
    public double PassRatePercent { get; set; }
    public decimal? AverageScore { get; set; }
}

public class CategoryStatsDto
{
    public int CategoryId { get; set; }
    public string CategoryName { get; set; } = string.Empty;
    public int TrainingCount { get; set; }
    public int PublishedTrainingCount { get; set; }
    public long TotalStudyCompleted { get; set; }
    public long TotalExamPassed { get; set; }
}

public class AcademyDashboardStatsDto
{
    public int TotalCategories { get; set; }
    public int TotalTrainings { get; set; }
    public int TotalPublishedTrainings { get; set; }
    public long TotalStudyCompleted { get; set; }
    public long TotalExamPassed { get; set; }
    public long TotalEnrollments { get; set; }
    public double OverallCompletionPercent { get; set; }
    public List<CategoryStatsDto> CategoryStats { get; set; } = new();
    public List<TrainingStatsDto> TopTrainingsByCompletion { get; set; } = new();
}
