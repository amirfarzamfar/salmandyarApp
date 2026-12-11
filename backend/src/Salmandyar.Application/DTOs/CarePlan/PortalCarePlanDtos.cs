using Salmandyar.Domain.Enums;

namespace Salmandyar.Application.DTOs.CarePlan;

/// <summary>
/// نمای بیمار/خانواده. فقط شامل اطلاعات غیرحساس است؛ فیلدهای تخصصی فیلتر می‌شوند.
/// </summary>
public class PortalCarePlanDto
{
    public int Id { get; set; }
    public string Title { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public CarePlanStatus Status { get; set; }
    public int Version { get; set; }
    public DateTime StartDate { get; set; }
    public DateTime? EndDate { get; set; }
    public string? PrimaryCaregiverName { get; set; }
    public double ProgressPercent { get; set; }
    public List<PortalCareGoalDto> Goals { get; set; } = new();
    public List<PortalCareTaskDto> TodayTasks { get; set; } = new();
}

public class PortalCareGoalDto
{
    public int Id { get; set; }
    public string Title { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public CareGoalType Type { get; set; }
    public CareGoalStatus Status { get; set; }
    public string? MetricName { get; set; }
    public string? TargetValue { get; set; }
}

public class PortalCareTaskDto
{
    public long OccurrenceId { get; set; }
    public string Title { get; set; } = string.Empty;
    public string CategoryTitle { get; set; } = string.Empty;
    public DateTime ScheduledForUtc { get; set; }
    public CareTaskStatus Status { get; set; }
    public DateTime? CompletedAtUtc { get; set; }
    /// <summary>توصیه/دستورالعمل غیرحساس (فقط در صورت IsVisibleToPatient).</summary>
    public string? Advice { get; set; }
    /// <summary>نام مسئول اجرای اقدام (در صورت تخصیص یافتن).</summary>
    public string? AssignedToName { get; set; }
    /// <summary>اولویت اقدام برای برجسته‌سازی موارد مهم در پنل بیمار.</summary>
    public CareTaskPriority Priority { get; set; }
    /// <summary>آیا زمان مقرر اقدام گذشته و هنوز انجام نشده است؟</summary>
    public bool IsOverdue { get; set; }
}

public class PortalCarePlanDailyDto
{
    public DateTime Date { get; set; }
    public int TotalTasks { get; set; }
    public int CompletedTasks { get; set; }
    public int RemainingTasks { get; set; }
    public double ProgressPercent { get; set; }
    public List<PortalCareTaskDto> Tasks { get; set; } = new();
}

public class PortalAdviceDto
{
    public string Title { get; set; } = string.Empty;
    public string Advice { get; set; } = string.Empty;
    public string CategoryTitle { get; set; } = string.Empty;
    public DateTime RecordedAtUtc { get; set; }
}
