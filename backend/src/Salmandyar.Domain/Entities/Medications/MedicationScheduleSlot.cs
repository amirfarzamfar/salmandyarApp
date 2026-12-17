namespace Salmandyar.Domain.Entities.Medications;

/// <summary>
/// یک «اسلات زمان‌بندی» دارو: ترکیب (روز هفته، ساعت) با دوز اختصاصی همان اسلات.
/// این موجودیت منبع اصلی تولید نوبت‌های مصرف است و امکان می‌دهد دوز در ساعات
/// مختلف روز یا روزهای مختلف هفته متفاوت باشد (مثلاً ساعت ۱۴ دوز ۵۰ و ساعت ۱۸ دوز ۱۰۰).
/// </summary>
public class MedicationScheduleSlot
{
    public int Id { get; set; }

    public int PatientMedicationId { get; set; }
    public virtual PatientMedication PatientMedication { get; set; } = null!;

    /// <summary>
    /// روز هفته به‌صورت عدد (0=یک‌شنبه … 6=شنبه). مقدار null یعنی این اسلات برای همهٔ
    /// روزهای هفته اعمال می‌شود و در صورت وجود اسلات اختصاصی همان روز، آن اولویت دارد.
    /// </summary>
    public int? DayOfWeek { get; set; }

    /// <summary>ساعت مصرف در روز (بدون تاریخ، بر مبنای ساعت محلی ایران).</summary>
    public TimeSpan TimeOfDay { get; set; }

    /// <summary>مقدار مصرف برای این اسلات (مبنای نمایش و کسر از موجودی).</summary>
    public decimal DoseAmount { get; set; }

    public bool IsActive { get; set; } = true;

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}
