using Salmandyar.Domain.Enums;
using System;
using System.ComponentModel.DataAnnotations;

namespace Salmandyar.Domain.Entities.Academy;

public class TrainingProgress
{
    public int Id { get; set; }

    [MaxLength(450)]
    public string UserId { get; set; } = string.Empty;

    public virtual User? User { get; set; }

    public int TrainingId { get; set; }

    public virtual Training? Training { get; set; }

    public TrainingProgressStatus Status { get; set; } = TrainingProgressStatus.NotStarted;

    [Range(0, 100)]
    public int ProgressPercent { get; set; } = 0;

    [MaxLength(250)]
    public string? LastReadSectionKey { get; set; }

    public DateTime? LastReadAt { get; set; }

    public DateTime? StartedAt { get; set; }

    public DateTime? StudyCompletedAt { get; set; }

    public int? Version { get; set; } = 1;
}
