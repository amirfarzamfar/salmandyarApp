using Salmandyar.Domain.Enums;

namespace Salmandyar.Application.DTOs.CarePlan;

public class CarePlanVitalMonitorDto
{
    public int Id { get; set; }
    public int CarePlanId { get; set; }
    public CareVitalMetric Metric { get; set; }
    public bool IsEnabled { get; set; }
    public int? FrequencyPerDay { get; set; }
    public double? AlertLowerBound { get; set; }
    public double? AlertUpperBound { get; set; }
    public string? AlertInstruction { get; set; }
    public string? OrderSourceText { get; set; }
    public string? OrderedByUserId { get; set; }
    public DateTime CreatedAtUtc { get; set; }
}

public class UpsertCarePlanVitalMonitorDto
{
    public CareVitalMetric Metric { get; set; }
    public bool IsEnabled { get; set; } = true;
    public int? FrequencyPerDay { get; set; }
    public double? AlertLowerBound { get; set; }
    public double? AlertUpperBound { get; set; }
    public string? AlertInstruction { get; set; }
    public string? OrderSourceText { get; set; }
}

/// <summary>خواندن فقط-خواندنی از <c>VitalSign</c> موجود؛ هیچ رکوردی توسط ماژول نوشته نمی‌شود.</summary>
public class CareVitalReadingDto
{
    public int Id { get; set; }
    public CareVitalMetric Metric { get; set; }
    public double? PrimaryValue { get; set; }
    public double? SecondaryValue { get; set; }
    public string? Unit { get; set; }
    public string? Note { get; set; }
    public string? RecordedByName { get; set; }
    public DateTime MeasuredAt { get; set; }
    public DateTime RecordedAt { get; set; }
}
