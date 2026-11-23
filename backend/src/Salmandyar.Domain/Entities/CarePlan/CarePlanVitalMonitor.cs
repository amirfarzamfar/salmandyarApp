using Salmandyar.Domain.Enums;

namespace Salmandyar.Domain.Entities.CarePlan;

/// <summary>
/// پیکربندی پایش علائم حیاتی. داده‌های واقعی در <c>VitalSign</c> موجود ذخیره می‌شوند؛
/// این جدول فقط فراوانی و حدود هشدار را نگه می‌دارد.
/// </summary>
public class CarePlanVitalMonitor
{
    public int Id { get; set; }

    public int CarePlanId { get; set; }
    public virtual CarePlan CarePlan { get; set; } = null!;

    public CareVitalMetric Metric { get; set; }
    public bool IsEnabled { get; set; } = true;

    public int? FrequencyPerDay { get; set; }

    public double? AlertLowerBound { get; set; }
    public double? AlertUpperBound { get; set; }

    /// <summary>مبنای بالینی هشدار</summary>
    public string? AlertInstruction { get; set; }
    public string? OrderSourceText { get; set; }
    public string? OrderedByUserId { get; set; }

    public DateTime CreatedAtUtc { get; set; } = DateTime.UtcNow;
}
