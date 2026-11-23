using Salmandyar.Application.DTOs.CarePlan;

namespace Salmandyar.Application.Services.CarePlans;

/// <summary>
/// سرویس اقلام دارویی سطح برنامه. جایگزین دستور پزشک نیست؛
/// فعال‌سازی نیازمند منبع دستور و تأیید کاربر مجاز است و در صورت نیاز به <c>PatientMedication</c> موجود لینک می‌شود.
/// </summary>
public interface ICarePlanMedicationService
{
    Task<List<CarePlanMedicationDto>> GetMedicationsAsync(int carePlanId, CarePlanActor actor, CancellationToken ct = default);
    Task<CarePlanMedicationDto> GetMedicationByIdAsync(int id, CarePlanActor actor, CancellationToken ct = default);

    Task<CarePlanMedicationDto> CreateMedicationAsync(CreateCarePlanMedicationItemDto dto, CarePlanActor actor, CancellationToken ct = default);
    Task<CarePlanMedicationDto> UpdateMedicationAsync(int id, UpdateCarePlanMedicationItemDto dto, CarePlanActor actor, CancellationToken ct = default);
    Task DeactivateMedicationAsync(int id, CarePlanActor actor, CancellationToken ct = default);

    /// <summary>تأیید قلم دارویی با الزام منبع دستور؛ لزوماً نسخه جدید برنامه می‌سازد.</summary>
    Task<CarePlanMedicationDto> ConfirmMedicationAsync(int id, ConfirmCarePlanMedicationDto dto, CarePlanActor actor, CancellationToken ct = default);

    /// <summary>ایجاد/لینک <c>PatientMedication</c> موجود تا موتور دوز موجود مسئول اجرا شود.</summary>
    Task<CarePlanMedicationDto> LinkToPatientMedicationAsync(int id, LinkCarePlanMedicationDto dto, CarePlanActor actor, CancellationToken ct = default);
}
