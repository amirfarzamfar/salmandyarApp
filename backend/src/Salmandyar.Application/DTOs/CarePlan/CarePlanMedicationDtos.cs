using Salmandyar.Domain.Enums;

namespace Salmandyar.Application.DTOs.CarePlan;

public class CarePlanMedicationDto
{
    public int Id { get; set; }
    public int CarePlanId { get; set; }
    public int? PatientMedicationId { get; set; }
    public string Name { get; set; } = string.Empty;
    public string Dosage { get; set; } = string.Empty;
    public string Unit { get; set; } = string.Empty;
    public string Route { get; set; } = string.Empty;
    public MedicationFrequencyType FrequencyType { get; set; }
    public string? FrequencyDetail { get; set; }
    public List<string> TimesPerDay { get; set; } = new();
    public DateTime StartDate { get; set; }
    public DateTime? EndDate { get; set; }
    public string? Instructions { get; set; }
    public CareMedicationSourceType Source { get; set; }
    public string? OrderSourceText { get; set; }
    public bool HasSourceDocument { get; set; }
    public bool IsConfirmed { get; set; }
    public string? ConfirmedByUserId { get; set; }
    public string? ConfirmedByName { get; set; }
    public DateTime? ConfirmedAtUtc { get; set; }
    public CareMedicationStatus Status { get; set; }
    public DateTime CreatedAtUtc { get; set; }
}

public class CreateCarePlanMedicationItemDto
{
    public int CarePlanId { get; set; }
    /// <summary>در صورت انتخاب از کاردکس دارویی بیمار، شناسه PatientMedication مربوطه.</summary>
    public int? PatientMedicationId { get; set; }
    public string Name { get; set; } = string.Empty;
    public string Dosage { get; set; } = string.Empty;
    public string Unit { get; set; } = string.Empty;
    public string Route { get; set; } = string.Empty;
    public MedicationFrequencyType FrequencyType { get; set; } = MedicationFrequencyType.Daily;
    public string? FrequencyDetail { get; set; }
    public List<string> TimesPerDay { get; set; } = new();
    public DateTime StartDate { get; set; }
    public DateTime? EndDate { get; set; }
    public string? Instructions { get; set; }
    public CareMedicationSourceType Source { get; set; } = CareMedicationSourceType.DoctorOrder;
    /// <summary>منبع دستور (پزشک/نسخه) — برای تأیید الزامی است.</summary>
    public string? OrderSourceText { get; set; }
}

public class UpdateCarePlanMedicationItemDto : CreateCarePlanMedicationItemDto
{
    public CareMedicationStatus Status { get; set; } = CareMedicationStatus.Active;
}

public class ConfirmCarePlanMedicationDto
{
    public string OrderSourceText { get; set; } = string.Empty;
}

public class LinkCarePlanMedicationDto
{
    /// <summary>در صورت نبود داروی مرتبط، یک PatientMedication جدید ساخته شود.</summary>
    public bool CreateIfMissing { get; set; } = true;
    public string? Form { get; set; }
    public int? TotalQuantity { get; set; }
    public int? DoseQuantity { get; set; }
    public int? AlertLimit { get; set; }
    public int? GracePeriodMinutes { get; set; }
}
