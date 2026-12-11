using Salmandyar.Domain.Enums;

namespace Salmandyar.Domain.Entities.CarePlan;

/// <summary>
/// یک قلم اقدام در تمپلیت. الگوی ساخت <see cref="CareTask"/> را نگه می‌دارد و
/// می‌تواند به یک اقدام بانک اقدامات (<see cref="ActionDefinitionId"/>) ارجاع دهد.
/// </summary>
public class CarePlanTemplateItem
{
    public int Id { get; set; }

    public int TemplateId { get; set; }
    public virtual CarePlanTemplate Template { get; set; } = null!;

    /// <summary>ارجاع اختیاری به اقدام بانک اقدامات.</summary>
    public int? ActionDefinitionId { get; set; }
    public virtual CareActionDefinition? ActionDefinition { get; set; }

    public int CategoryId { get; set; }
    public virtual CareActionCategory Category { get; set; } = null!;

    public string Title { get; set; } = string.Empty;
    public string? Instructions { get; set; }
    public string? Goal { get; set; }

    /// <summary>ساعت پیش‌فرض اجرا (سریال‌سازی در DTO به صورت «HH:mm»).</summary>
    public TimeSpan? DefaultScheduledTime { get; set; }

    public int? DefaultFrequencyPerDay { get; set; }
    public CareTaskRecurrenceType DefaultRecurrenceType { get; set; } = CareTaskRecurrenceType.Daily;
    public CareTaskPriority DefaultPriority { get; set; } = CareTaskPriority.Normal;
    public string? DefaultAssignedRole { get; set; }

    /// <summary>معیار ثبت اجرا.</summary>
    public string? RecordingCriteria { get; set; }

    /// <summary>شرط/آستانه هشدار در صورت وجود.</summary>
    public string? AlertCondition { get; set; }

    public CareTaskOutputType OutputType { get; set; } = CareTaskOutputType.None;
    public bool RequiresEvidence { get; set; }
    public bool IsVisibleToPatient { get; set; } = true;

    public int OrderIndex { get; set; }
}
