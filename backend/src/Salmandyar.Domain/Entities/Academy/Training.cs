using Salmandyar.Domain.Enums;
using System;
using System.ComponentModel.DataAnnotations;

namespace Salmandyar.Domain.Entities.Academy;

public class Training
{
    public int Id { get; set; }

    [MaxLength(300)]
    public string Title { get; set; } = string.Empty;

    [MaxLength(350)]
    public string Slug { get; set; } = string.Empty;

    [MaxLength(500)]
    public string ShortDescription { get; set; } = string.Empty;

    [MaxLength(1000)]
    public string? CoverImageUrl { get; set; }

    public string? ContentJson { get; set; }

    public string? ContentHtml { get; set; }

    [Range(1, 1800)]
    public int EstimatedDurationMinutes { get; set; } = 15;

    public int CategoryId { get; set; }

    public virtual TrainingCategory? Category { get; set; }

    public string? AllowedRolesJson { get; set; }

    public int? AssessmentFormId { get; set; }

    public bool IsMandatory { get; set; } = false;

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

    public DateTime? PublishedAt { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    public DateTime? UpdatedAt { get; set; }

    [MaxLength(450)]
    public string? CreatedById { get; set; }

    public virtual User? CreatedBy { get; set; }

    public int? Version { get; set; } = 1;
}
