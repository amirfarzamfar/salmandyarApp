using Salmandyar.Domain.Enums;

namespace Salmandyar.Domain.Entities.CarePlan;

public class CarePlan
{
    public int Id { get; set; }

    public int CareRecipientId { get; set; }
    public virtual CareRecipient CareRecipient { get; set; } = null!;

    public string Title { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;

    public DateTime StartDate { get; set; }
    public DateTime? EndDate { get; set; }

    public CarePlanStatus Status { get; set; } = CarePlanStatus.Draft;

    /// <summary>شماره نسخه جاری برنامه — برای همزمانی نسخه‌محور</summary>
    public int Version { get; set; } = 1;

    public int? BasedOnPlanId { get; set; }
    public virtual CarePlan? BasedOnPlan { get; set; }

    public string? PrimaryCaregiverId { get; set; }
    public virtual User? PrimaryCaregiver { get; set; }

    public string? SupervisorId { get; set; }
    public virtual User? Supervisor { get; set; }

    public string? CreatedById { get; set; }
    public DateTime CreatedAtUtc { get; set; } = DateTime.UtcNow;

    public string? UpdatedById { get; set; }
    public DateTime? UpdatedAtUtc { get; set; }

    public string? PublishedById { get; set; }
    public DateTime? PublishedAtUtc { get; set; }

    public string? ArchivedReason { get; set; }

    public virtual ICollection<CarePlanAssessment> Assessments { get; set; } = new List<CarePlanAssessment>();
    public virtual ICollection<CareGoal> Goals { get; set; } = new List<CareGoal>();
    public virtual ICollection<CareTask> Tasks { get; set; } = new List<CareTask>();
    public virtual ICollection<CarePlanMedicationItem> Medications { get; set; } = new List<CarePlanMedicationItem>();
    public virtual ICollection<CarePlanVitalMonitor> VitalMonitors { get; set; } = new List<CarePlanVitalMonitor>();
    public virtual ICollection<CarePlanVersion> Versions { get; set; } = new List<CarePlanVersion>();
}
