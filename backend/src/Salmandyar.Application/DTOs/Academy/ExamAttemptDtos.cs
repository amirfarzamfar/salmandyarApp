using Salmandyar.Domain.Enums;
using System;
using System.ComponentModel.DataAnnotations;

namespace Salmandyar.Application.DTOs.Academy;

public class ExamEligibilityDto
{
    public bool IsEligible { get; set; }
    public string? Reason { get; set; }
    public bool HasExam { get; set; }
    public bool StudyCompleted { get; set; }
    public int AttemptsUsed { get; set; }
    public int MaxAttempts { get; set; }
    public int? AssessmentFormId { get; set; }
    public int? PassingThresholdPercent { get; set; }
}

public class SaveExamResultDto
{
    [Range(1, int.MaxValue)]
    public int AssessmentSubmissionId { get; set; }

    public decimal? Score { get; set; }

    [Range(0, 100)]
    public int? PassingThreshold { get; set; }

    public bool IsPassed { get; set; }
}

public class TrainingExamAttemptDto
{
    public int Id { get; set; }
    public int TrainingId { get; set; }
    public int AttemptNumber { get; set; }
    public decimal? Score { get; set; }
    public decimal? PassingThreshold { get; set; }
    public bool IsPassed { get; set; }
    public DateTime AttemptedAt { get; set; }
    public int? AssessmentSubmissionId { get; set; }
}
