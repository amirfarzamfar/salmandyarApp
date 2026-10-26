using Salmandyar.Domain.Enums;
using System;
using System.Collections.Generic;
using System.ComponentModel.DataAnnotations;

namespace Salmandyar.Application.DTOs.Academy;

public class TrainingSummaryDto
{
    public int Id { get; set; }
    public string Title { get; set; } = string.Empty;
    public string Slug { get; set; } = string.Empty;
    public string ShortDescription { get; set; } = string.Empty;
    public string? CoverImageUrl { get; set; }
    public int EstimatedDurationMinutes { get; set; }
    public int CategoryId { get; set; }
    public string CategoryName { get; set; } = string.Empty;
    public bool IsMandatory { get; set; }
    public MandatoryKind MandatoryKind { get; set; }
    public TrainingStatus Status { get; set; }
    public DateTime? PublishedAt { get; set; }
    public int? AssessmentFormId { get; set; }
    public int? MaxExamAttempts { get; set; }
    public List<string> AllowedRoles { get; set; } = new();
}

public class TrainingDetailDto : TrainingSummaryDto
{
    public string? ContentJson { get; set; }
    public string? ContentHtml { get; set; }
    public int? PassingThresholdPercent { get; set; }
    public string? ScientificSource { get; set; }
    public DateTime? LastReviewedDate { get; set; }
    public string? ApprovedBy { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime? UpdatedAt { get; set; }
    public string? AssessmentFormTitle { get; set; }
}

public class TrainingListItemAdminDto : TrainingSummaryDto
{
    public long TotalProgressCount { get; set; }
    public long StudyCompletedCount { get; set; }
    public long ExamPassedCount { get; set; }
}

public class CreateTrainingDto
{
    [Required]
    [MaxLength(300)]
    public string Title { get; set; } = string.Empty;

    [MaxLength(350)]
    public string? Slug { get; set; }

    [Required]
    [MaxLength(500)]
    public string ShortDescription { get; set; } = string.Empty;

    [MaxLength(1000)]
    public string? CoverImageUrl { get; set; }

    public string? ContentJson { get; set; }
    public string? ContentHtml { get; set; }

    [Range(1, 1800)]
    public int EstimatedDurationMinutes { get; set; } = 15;

    [Range(1, int.MaxValue)]
    public int CategoryId { get; set; }

    public List<string> AllowedRoles { get; set; } = new();

    public int? AssessmentFormId { get; set; }

    public bool IsMandatory { get; set; }
    public MandatoryKind MandatoryKind { get; set; } = MandatoryKind.None;

    [Range(0, 100)]
    public int? PassingThresholdPercent { get; set; }

    [Range(0, 20)]
    public int MaxExamAttempts { get; set; } = 0;

    [MaxLength(1000)]
    public string? ScientificSource { get; set; }

    public DateTime? LastReviewedDate { get; set; }

    [MaxLength(300)]
    public string? ApprovedBy { get; set; }

    public TrainingStatus Status { get; set; } = TrainingStatus.Draft;
}

public class UpdateTrainingDto : CreateTrainingDto
{
}

public class ChangeTrainingStatusDto
{
    public TrainingStatus Status { get; set; }
}
