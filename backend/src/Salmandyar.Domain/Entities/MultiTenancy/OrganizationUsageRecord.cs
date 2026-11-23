namespace Salmandyar.Domain.Entities.MultiTenancy;

/// <summary>
/// ثبت مصرف منابع سازمان در طول زمان (برای گزارش مصرف و کنترل ظرفیت).
/// </summary>
public class OrganizationUsageRecord
{
    public long Id { get; set; }

    public int OrganizationId { get; set; }
    public virtual Organization Organization { get; set; } = null!;

    /// <summary>کلید متریک مصرفی (Patients, Employees, Managers, Storage, ApiCalls ...).</summary>
    public string MetricKey { get; set; } = string.Empty;

    /// <summary>مقدار مصرف‌شده.</summary>
    public decimal Value { get; set; }

    /// <summary>سقف مجاز در لحظه ثبت (اختیاری).</summary>
    public decimal? Limit { get; set; }

    /// <summary>تاریخ شروع بازه (مثلاً ابتدای ماه).</summary>
    public DateTime PeriodStart { get; set; }

    /// <summary>تاریخ پایان بازه.</summary>
    public DateTime PeriodEnd { get; set; }

    public DateTime RecordedAt { get; set; } = DateTime.UtcNow;
}
