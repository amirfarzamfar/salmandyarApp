using Salmandyar.Domain.Entities.Medications;
using Salmandyar.Domain.Enums;

namespace Salmandyar.Domain.Entities.CarePlan;

/// <summary>
/// قلم دارویی سطح برنامه. جایگزین دستور پزشک نیست؛ در صورت تأیید به <see cref="PatientMedication"/> لینک می‌شود.
/// </summary>
public class CarePlanMedicationItem
{
    public int Id { get; set; }

    public int CarePlanId { get; set; }
    public virtual CarePlan CarePlan { get; set; } = null!;

    /// <summary>در صورت اتصال، موتور دوز موجود مسئول اجرای مصرف خواهد بود</summary>
    public int? PatientMedicationId { get; set; }
    public virtual PatientMedication? PatientMedication { get; set; }

    public string Name { get; set; } = string.Empty;
    public string Dosage { get; set; } = string.Empty;
    public string Unit { get; set; } = string.Empty;
    public string Route { get; set; } = string.Empty;

    public MedicationFrequencyType FrequencyType { get; set; } = MedicationFrequencyType.Daily;
    public string? FrequencyDetail { get; set; }

    /// <summary>ساعت‌های مصرف به فرمت JSON؛ مثال: ["08:00","20:00"]</summary>
    public string? TimesPerDayJson { get; set; }

    public DateTime StartDate { get; set; }
    public DateTime? EndDate { get; set; }
    public string? Instructions { get; set; }

    public CareMedicationSourceType Source { get; set; } = CareMedicationSourceType.DoctorOrder;

    /// <summary>منبع دستور (پزشک/نسخه) — برای فعال‌سازی الزامی است</summary>
    public string? OrderSourceText { get; set; }

    /// <summary>تصویر نسخه در فضای فایل خصوصی</summary>
    public string? SourceDocumentPath { get; set; }

    public bool IsConfirmed { get; set; }
    public string? ConfirmedByUserId { get; set; }
    public DateTime? ConfirmedAtUtc { get; set; }

    public CareMedicationStatus Status { get; set; } = CareMedicationStatus.Active;

    public string? CreatedById { get; set; }
    public DateTime CreatedAtUtc { get; set; } = DateTime.UtcNow;
}
