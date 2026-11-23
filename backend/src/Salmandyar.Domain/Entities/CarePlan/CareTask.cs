using Salmandyar.Domain.Enums;

namespace Salmandyar.Domain.Entities.CarePlan;

public class CareTask
{
    public int Id { get; set; }

    public int CarePlanId { get; set; }
    public virtual CarePlan CarePlan { get; set; } = null!;

    public int CategoryId { get; set; }
    public virtual CareActionCategory Category { get; set; } = null!;

    public string Title { get; set; } = string.Empty;
    public string Instructions { get; set; } = string.Empty;

    public string? AssignedToUserId { get; set; }
    public virtual User? AssignedToUser { get; set; }

    /// <summary>نقش مسئول اجرا در صورت عدم تعیین فرد مشخص</summary>
    public string? AssignedRole { get; set; }

    public DateTime TaskStartDate { get; set; }
    public DateTime? TaskEndDate { get; set; }

    public TimeSpan ScheduledTime { get; set; }

    /// <summary>زمان مجاز اجرا حول زمان برنامه‌ریزی‌شده (دقیقه)</summary>
    public int? WindowMinutes { get; set; }

    public CareTaskRecurrenceType RecurrenceType { get; set; } = CareTaskRecurrenceType.Once;
    public int? RecurrenceInterval { get; set; }

    /// <summary>روزهای هفته انتخابی به فرمت JSON؛ مثال: ["Sat","Mon"]</summary>
    public string? WeekDaysJson { get; set; }

    public int? DayOfMonth { get; set; }

    public CareTaskPriority Priority { get; set; } = CareTaskPriority.Normal;
    public bool RequiresSupervisorApproval { get; set; }

    public CareTaskOutputType OutputType { get; set; } = CareTaskOutputType.None;
    public bool RequiresEvidence { get; set; }
    public bool WarnIfNotExecuted { get; set; } = true;

    /// <summary>آیا این وظیفه از نوع دارویی است (نیازمند منبع دستور و تأیید)</summary>
    public bool IsMedicationTask { get; set; }

    public int? MedicationItemId { get; set; }
    public virtual CarePlanMedicationItem? MedicationItem { get; set; }

    public CareVitalMetric? VitalMetric { get; set; }

    /// <summary>آیا دستورالعمل/توصیه این وظیفه برای بیمار و خانواده قابل مشاهده است</summary>
    public bool IsVisibleToPatient { get; set; } = true;

    public int OrderIndex { get; set; }
    public bool IsActive { get; set; } = true;

    public string? CreatedById { get; set; }
    public DateTime CreatedAtUtc { get; set; } = DateTime.UtcNow;
    public string? UpdatedById { get; set; }
    public DateTime? UpdatedAtUtc { get; set; }

    public virtual ICollection<CareTaskOccurrence> Occurrences { get; set; } = new List<CareTaskOccurrence>();
}
