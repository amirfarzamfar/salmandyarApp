using Salmandyar.Domain.Enums;

namespace Salmandyar.Domain.Entities.CarePlan;

/// <summary>نمونه زمان‌بندی‌شده و قابل اجرای یک وظیفه (واحد اجرا)</summary>
public class CareTaskOccurrence
{
    public long Id { get; set; }

    public int CareTaskId { get; set; }
    public virtual CareTask Task { get; set; } = null!;

    public DateTime ScheduledForUtc { get; set; }
    public DateTime WindowStartUtc { get; set; }
    public DateTime? WindowEndUtc { get; set; }

    public CareTaskStatus Status { get; set; } = CareTaskStatus.Pending;

    public string? AssignedToUserId { get; set; }

    public DateTime? CompletedAtUtc { get; set; }
    public string? CompletedByUserId { get; set; }

    public string? Notes { get; set; }
    public string? SkipReason { get; set; }
    public string? LateReason { get; set; }

    public CareApprovalStatus ApprovalStatus { get; set; } = CareApprovalStatus.NotRequired;
    public string? ApprovedByUserId { get; set; }
    public DateTime? ApprovedAtUtc { get; set; }
    public string? RejectionReason { get; set; }

    public DateTime CreatedAtUtc { get; set; } = DateTime.UtcNow;

    public virtual ICollection<CareTaskResult> Results { get; set; } = new List<CareTaskResult>();
}
