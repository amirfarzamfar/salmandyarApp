using Salmandyar.Domain.Enums;
using System;
using System.Collections.Generic;
using System.ComponentModel.DataAnnotations;

namespace Salmandyar.Application.DTOs.Academy;

public class UserProgressSummaryDto
{
    public int TrainingId { get; set; }
    public string TrainingTitle { get; set; } = string.Empty;
    public TrainingProgressStatus Status { get; set; }
    public int ProgressPercent { get; set; }
    public DateTime? LastReadAt { get; set; }
    public DateTime? StartedAt { get; set; }
    public DateTime? StudyCompletedAt { get; set; }
    public bool IsMandatory { get; set; }
    public MandatoryKind MandatoryKind { get; set; }
    public int ExamAttemptsCount { get; set; }
    public decimal? LastExamScore { get; set; }
    public bool? LastExamPassed { get; set; }
    public DateTime? LastExamAttemptedAt { get; set; }
    public int? MaxExamAttempts { get; set; }
    public bool HasExam => TrainingAssessmentFormId.HasValue;
    public int? TrainingAssessmentFormId { get; set; }
    public DateTime? PublishedAt { get; set; }
    public string CategoryName { get; set; } = string.Empty;
    public string? CoverImageUrl { get; set; }
    public int EstimatedDurationMinutes { get; set; }
}

public class UserProgressDashboardSummaryDto
{
    public List<UserProgressSummaryDto> All { get; set; } = new();
    public int TotalMandatoryPending { get; set; }
    public int TotalInProgress { get; set; }
    public int TotalCompleted { get; set; }
    public int TotalExamPassed { get; set; }
    public int OverallProgressPercent { get; set; }
}

public class StartProgressDto
{
    public int TrainingId { get; set; }
}

public class UpdateProgressDto
{
    [Range(0, 100)]
    public int ProgressPercent { get; set; }

    [MaxLength(250)]
    public string? LastReadSectionKey { get; set; }
}

public class CompleteStudyResultDto
{
    public int TrainingProgressId { get; set; }
    public TrainingProgressStatus NewStatus { get; set; }
    public DateTime StudyCompletedAt { get; set; }
    public bool IsEligibleForExam { get; set; }
    public string? IneligibilityReason { get; set; }
}
