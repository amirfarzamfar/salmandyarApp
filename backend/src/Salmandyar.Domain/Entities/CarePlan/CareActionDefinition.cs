using Salmandyar.Domain.Enums;

namespace Salmandyar.Domain.Entities.CarePlan;

/// <summary>
/// بانک اقدامات مراقبتی: منبع واحد و ساختاریافته اقدامات قابل جست‌وجو.
/// هر اقدام یک الگوی استاندارد (عنوان، هدف، زمان‌بندی پیشنهادی، اولویت، معیار ثبت اجرا و شرایط هشدار)
/// دارد و هنگام ساخت برنامه به یک <see cref="CareTask"/> تبدیل می‌شود.
/// </summary>
public class CareActionDefinition
{
    public int Id { get; set; }

    /// <summary>کد یکتا برای اقدامات سیستمی و قابل ارجاع در تمپلیت‌ها.</summary>
    public string Code { get; set; } = string.Empty;

    public int CategoryId { get; set; }
    public virtual CareActionCategory Category { get; set; } = null!;

    public string Title { get; set; } = string.Empty;
    public string? Description { get; set; }

    /// <summary>هدف بالینی اقدام.</summary>
    public string? Goal { get; set; }

    /// <summary>ساعت پیش‌فرض اجرا (نوع TimeSpan؛ سریال‌سازی در DTO به صورت «HH:mm»).</summary>
    public TimeSpan? DefaultScheduledTime { get; set; }

    /// <summary>تعداد اجرا در روز (پیش‌فرض).</summary>
    public int? DefaultFrequencyPerDay { get; set; }

    public CareTaskRecurrenceType DefaultRecurrenceType { get; set; } = CareTaskRecurrenceType.Daily;

    public CareTaskPriority DefaultPriority { get; set; } = CareTaskPriority.Normal;

    /// <summary>نقش مسئول پیش‌فرض اجرا (نام نقش سیستمی).</summary>
    public string? DefaultAssignedRole { get; set; }

    /// <summary>معیار ثبت اجرا (چه چیزی و چگونه باید مستند شود).</summary>
    public string? RecordingCriteria { get; set; }

    /// <summary>شرط/آستانه هشدار در صورت وجود.</summary>
    public string? AlertCondition { get; set; }

    public CareTaskOutputType RecommendedOutputType { get; set; } = CareTaskOutputType.None;
    public bool RequiresEvidence { get; set; }

    /// <summary>آیا توصیه/دستورالعمل برای بیمار و خانواده قابل نمایش است.</summary>
    public bool IsVisibleToPatient { get; set; } = true;

    public bool IsSystem { get; set; }
    public bool IsActive { get; set; } = true;
    public int SortOrder { get; set; }

    public string? CreatedById { get; set; }
    public DateTime CreatedAtUtc { get; set; } = DateTime.UtcNow;
    public string? UpdatedById { get; set; }
    public DateTime? UpdatedAtUtc { get; set; }
}
