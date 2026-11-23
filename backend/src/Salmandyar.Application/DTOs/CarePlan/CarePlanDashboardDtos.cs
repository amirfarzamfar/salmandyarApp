using Salmandyar.Domain.Enums;

namespace Salmandyar.Application.DTOs.CarePlan;

public class CarePlanDashboardQueryDto
{
    public int? PatientId { get; set; }
    public string? CaregiverId { get; set; }
    public int? CategoryId { get; set; }
    public DateTime? Date { get; set; }
}

public class CarePlanTimelineQueryDto : CarePlanDashboardQueryDto
{
}

/// <summary>شش شاخص داشبورد اجرایی + درصد پیشرفت.</summary>
public class CarePlanDashboardSummaryDto
{
    public DateTime Date { get; set; }
    public int TotalTasks { get; set; }
    public int CompletedTasks { get; set; }
    public int RemainingTasks { get; set; }
    public int OverdueTasks { get; set; }
    public int PendingApprovalTasks { get; set; }
    public int InProgressTasks { get; set; }
    public int SkippedTasks { get; set; }
    public double ProgressPercent { get; set; }
    public List<CareTaskTimelineItemDto> Timeline { get; set; } = new();
}

public class CareTaskTimelineItemDto
{
    public long OccurrenceId { get; set; }
    public int CareTaskId { get; set; }
    public string TaskTitle { get; set; } = string.Empty;
    public string CategoryTitle { get; set; } = string.Empty;
    public int CareRecipientId { get; set; }
    public string CareRecipientName { get; set; } = string.Empty;
    public DateTime ScheduledForUtc { get; set; }
    public CareTaskStatus Status { get; set; }
    public CareTaskPriority Priority { get; set; }
    public CareApprovalStatus ApprovalStatus { get; set; }
    public string? AssignedToUserId { get; set; }
    public string? AssignedToName { get; set; }
    public bool IsOverdue { get; set; }
}

public class CarePlanProgressPointDto
{
    public DateTime Date { get; set; }
    public int TotalTasks { get; set; }
    public int CompletedTasks { get; set; }
    public int SkippedTasks { get; set; }
    public int MissedTasks { get; set; }
    public double ProgressPercent { get; set; }
}

public class CarePlanProgressReportDto
{
    public int CarePlanId { get; set; }
    public string PlanTitle { get; set; } = string.Empty;
    public DateTime From { get; set; }
    public DateTime To { get; set; }
    public double OverallProgressPercent { get; set; }
    public List<CarePlanProgressPointDto> Points { get; set; } = new();
}
