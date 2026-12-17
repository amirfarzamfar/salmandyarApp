using Salmandyar.Application.DTOs.Medications;
using Salmandyar.Domain.Enums;

namespace Salmandyar.Application.Services.Medications;

public interface IMedicationService
{
    Task<MedicationDto> AddMedicationAsync(CreateMedicationDto dto, MedicationChangeActor? actor = null);
    Task<MedicationDto?> GetMedicationByIdAsync(int id);
    Task<MedicationDto> UpdateMedicationAsync(int id, UpdateMedicationDto dto, MedicationChangeActor? actor = null, string? reason = null);
    Task DeleteMedicationAsync(int id, MedicationChangeActor? actor = null, string? reason = null);
    Task<List<MedicationDto>> GetPatientMedicationsAsync(int patientId);

    /// <summary>برنامه کامل دارویی بیمار برای کاردکس زمان‌بندی (شامل داروهای پایان‌یافته/متوقف).</summary>
    Task<List<MedicationProgramItemDto>> GetPatientMedicationProgramAsync(int patientId);

    /// <summary>تاریخچه تغییرات نسخه/برنامه دارویی بیمار (Audit Trail).</summary>
    Task<List<MedicationChangeLogDto>> GetMedicationChangeHistoryAsync(int patientId, MedicationChangeHistoryQuery query);

    /// <summary>ثبت توضیح تکمیلی مدیریتی روی تاریخچه به‌شکل رویداد اصلاحی جدید.</summary>
    Task<MedicationChangeLogDto> AddMedicationChangeNoteAsync(int patientId, CreateMedicationChangeNoteDto dto, MedicationChangeActor? actor = null);

    /// <summary>توقف موقت یا شروع مجدد برنامه مصرف دارو (با ثبت در تاریخچه).</summary>
    Task<MedicationDto> SetMedicationPausedAsync(int id, bool paused, string? reason, MedicationChangeActor? actor = null);

    Task<List<MedicationDoseDto>> GetDailyScheduleAsync(int patientId, DateTime date);
    Task<List<MedicationDoseDto>> GetPatientMedicationHistoryAsync(int patientId, DateTime? from, DateTime? to, MedicationAdministrationOutcome? administrationOutcome, MedicationTimingStatus? timingStatus, bool onlyIssues, string? search);
    Task<MedicationDoseDto?> GetDoseForPatientAsync(int patientId, int doseId);
    Task<List<MedicationDoseDto>> GetShiftMedicationAdministrationAsync(string caregiverId, ShiftSlot? shiftSlot, DateTime date, bool pendingOnly);
    Task<List<MedicationDoseStatusHistoryDto>> GetDoseHistoryAsync(int doseId);
    Task<MedicationAdministrationOverviewReportDto> GetAdministrationOverviewReportAsync(DateTime from, DateTime to, int? patientId, int? medicationId, ShiftSlot? shiftSlot, string? recordedByUserId, string? search);
    Task<List<MedicationAdministrationTrendPointDto>> GetAdministrationTrendReportAsync(DateTime from, DateTime to, int? patientId, int? medicationId, ShiftSlot? shiftSlot, string? recordedByUserId, string? search);
    Task<List<MedicationAdministrationPatientMedicationAdherenceDto>> GetAdministrationAdherenceBreakdownAsync(DateTime from, DateTime to, int? patientId, int? medicationId, ShiftSlot? shiftSlot, string? recordedByUserId, string? search);
    Task<List<MedicationAdministrationStaffPerformanceDto>> GetAdministrationStaffPerformanceReportAsync(DateTime from, DateTime to, int? patientId, int? medicationId, ShiftSlot? shiftSlot, string? recordedByUserId, string? search);
    Task<int?> GetDoseCareRecipientIdAsync(int doseId);
    Task RecordDoseAsync(int doseId, RecordDoseDto dto, string userId, bool preventBeforeScheduledTime);
    Task<MedicationDoseDto> ConfirmDoseByPatientAsync(int doseId, PatientConfirmMedicationDoseDto dto, string userId);
    Task<MedicationDoseDto> SkipDoseByPatientAsync(int doseId, PatientSkipMedicationDoseDto dto, string userId);
    Task<MedicationDoseDto> RecordDoseByNurseAsync(int doseId, NurseRecordMedicationDoseDto dto, string userId, bool isAdminLike, bool applyNurseShiftRules = true);

    /// <summary>ثبت گروهی دارودهی برای همه داروهای یک ساعت مشخص (اتمیک با نتیجه مستقل هر دارو).</summary>
    Task<BulkRecordMedicationDosesResultDto> BulkRecordDosesByNurseAsync(BulkRecordMedicationDosesDto dto, string userId, bool isAdminLike);

    Task<MedicationDoseDto> ReviewDoseAsync(int doseId, ReviewMedicationDoseDto dto, string userId, bool isAdminLike);

    /// <summary>اصلاح ثبت نوبت دارویی؛ در صورت نبود دسترسی مدیریتی، محدودیت شیفت پرستار اعمال می‌شود.</summary>
    Task<MedicationDoseDto> CorrectDoseAsync(int doseId, CorrectMedicationDoseDto dto, string userId, bool isAdminLike = true);
    Task ResetDoseAsync(int doseId, string userId);
    Task<List<MedicationInventoryTransactionDto>> GetInventoryTransactionsAsync(int medicationId);
    Task<List<MedicationAlertHistoryDto>> GetAlertHistoriesAsync(int medicationId);
    Task<MedicationDto> UpdateInventoryAsync(int medicationId, UpdateMedicationInventoryDto dto, string userId);
    Task GenerateDosesAsync(int medicationId, DateTime from, DateTime to);
    Task CheckMissedDosesAndEscalateAsync();
    Task SendRemindersAsync();
    Task<int> ProcessDueMedicationNotificationsAsync(CancellationToken cancellationToken = default);
}
