using Salmandyar.Domain.Enums;

namespace Salmandyar.Domain.Entities.CarePlan;

public class CareGoal
{
    public int Id { get; set; }

    public int CarePlanId { get; set; }
    public virtual CarePlan CarePlan { get; set; } = null!;

    public int? CarePlanAssessmentId { get; set; }
    public virtual CarePlanAssessment? CarePlanAssessment { get; set; }

    public string Title { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public CareGoalType Type { get; set; } = CareGoalType.ShortTerm;

    /// <summary>شاخص قابل اندازه‌گیری برای ارزیابی هدف</summary>
    public string? MetricName { get; set; }
    public string? MetricUnit { get; set; }
    public string? BaselineValue { get; set; }
    public string? TargetValue { get; set; }

    public DateTime? DueDate { get; set; }
    public CareGoalStatus Status { get; set; } = CareGoalStatus.NotStarted;
    public int OrderIndex { get; set; }
}
