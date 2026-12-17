using Salmandyar.Domain.Enums;

namespace Salmandyar.Application.DTOs.Medications;

public class MedicationDto
{
    public int Id { get; set; }
    public int CareRecipientId { get; set; }
    public string Name { get; set; } = string.Empty;
    public string Form { get; set; } = string.Empty;
    public string Dosage { get; set; } = string.Empty;
    public string? Unit { get; set; }
    public string Route { get; set; } = string.Empty;
    public MedicationFrequencyType FrequencyType { get; set; }
    public string? FrequencyDetail { get; set; }
    public DateTime StartDate { get; set; }
    public DateTime? EndDate { get; set; }
    public bool IsPRN { get; set; }
    public bool HighAlert { get; set; }
    public MedicationCriticality Criticality { get; set; }
    public string? Instructions { get; set; }
    public bool IsPaused { get; set; }
    public DateTime? PausedAt { get; set; }
    
    public int GracePeriodMinutes { get; set; }
    public bool NotifyPatient { get; set; }
    public bool NotifyNurse { get; set; }
    public bool NotifySupervisor { get; set; }
    public bool NotifyFamily { get; set; }
    public bool EscalationEnabled { get; set; }

    public decimal TotalQuantity { get; set; }
    public int AlertLimit { get; set; }
    public decimal DoseQuantity { get; set; }
    public MedicationStockStatus StockStatus { get; set; }
    public string StockStatusLabel { get; set; } = string.Empty;
    public bool IsLowStockAlertActive { get; set; }
    public DateTime? LowStockAlertActivatedAt { get; set; }
    public bool AlertLowStockInAppEnabled { get; set; }
    public bool AlertLowStockSmsEnabled { get; set; }
    public bool AlertLowStockEmailEnabled { get; set; }
    public bool AlertLowStockPatient { get; set; }
    public bool AlertLowStockNurse { get; set; }
    public bool AlertLowStockFamily { get; set; }
    public bool AlertLowStockAdmin { get; set; }
    public string? AlertLowStockCustomPhone { get; set; }
    public string? AlertLowStockCustomEmail { get; set; }

    /// <summary>Advanced custom notifications (multi-channel, multi-recipient, scheduled).</summary>
    public List<MedicationNotificationDto> Notifications { get; set; } = new();

    /// <summary>اسلات‌های زمان‌بندی مصرف (روز هفته، ساعت، دوز اختصاصی هر اسلات).</summary>
    public List<MedicationScheduleSlotDto> ScheduleSlots { get; set; } = new();
}

/// <summary>یک اسلات زمان‌بندی مصرف: ترکیب روز هفته و ساعت با دوز اختصاصی.</summary>
public class MedicationScheduleSlotDto
{
    /// <summary>روز هفته (0=یک‌شنبه … 6=شنبه). خالی یعنی این اسلات برای همهٔ روزها اعمال می‌شود.</summary>
    public int? DayOfWeek { get; set; }

    /// <summary>ساعت مصرف به قالب «HH:mm».</summary>
    public string Time { get; set; } = string.Empty;

    /// <summary>مقدار دوز این اسلات (مبنای نمایش و کسر از موجودی).</summary>
    public decimal DoseAmount { get; set; }
}

public class CreateMedicationDto
{
    public int CareRecipientId { get; set; }
    public string Name { get; set; } = string.Empty;
    public string Form { get; set; } = string.Empty;
    public string Dosage { get; set; } = string.Empty;
    public string? Unit { get; set; }
    public string Route { get; set; } = string.Empty;
    public MedicationFrequencyType FrequencyType { get; set; }
    public string? FrequencyDetail { get; set; }
    public DateTime StartDate { get; set; }
    public DateTime? EndDate { get; set; }
    public bool IsPRN { get; set; }
    public bool HighAlert { get; set; }
    public MedicationCriticality Criticality { get; set; }
    public string? Instructions { get; set; }

    public int GracePeriodMinutes { get; set; } = 30;
    public bool NotifyPatient { get; set; }
    public bool NotifyNurse { get; set; }
    public bool NotifySupervisor { get; set; }
    public bool NotifyFamily { get; set; }
    public bool EscalationEnabled { get; set; }

    public decimal TotalQuantity { get; set; }
    public int AlertLimit { get; set; }
    public decimal DoseQuantity { get; set; } = 1;
    public bool AlertLowStockInAppEnabled { get; set; } = true;
    public bool AlertLowStockSmsEnabled { get; set; }
    public bool AlertLowStockEmailEnabled { get; set; }
    public bool AlertLowStockPatient { get; set; }
    public bool AlertLowStockNurse { get; set; }
    public bool AlertLowStockFamily { get; set; }
    public bool AlertLowStockAdmin { get; set; }
    public string? AlertLowStockCustomPhone { get; set; }
    public string? AlertLowStockCustomEmail { get; set; }

    /// <summary>Advanced custom notifications (multi-channel, multi-recipient, scheduled).</summary>
    public List<MedicationNotificationDto> Notifications { get; set; } = new();

    /// <summary>اسلات‌های زمان‌بندی مصرف (روز هفته، ساعت، دوز اختصاصی هر اسلات).</summary>
    public List<MedicationScheduleSlotDto> ScheduleSlots { get; set; } = new();
}

public class UpdateMedicationDto
{
    public string Name { get; set; } = string.Empty;
    public string Form { get; set; } = string.Empty;
    public string Dosage { get; set; } = string.Empty;
    public string? Unit { get; set; }
    public string Route { get; set; } = string.Empty;
    public MedicationFrequencyType FrequencyType { get; set; }
    public string? FrequencyDetail { get; set; }
    public DateTime StartDate { get; set; }
    public DateTime? EndDate { get; set; }
    public bool IsPRN { get; set; }
    public bool HighAlert { get; set; }
    public MedicationCriticality Criticality { get; set; }
    public string? Instructions { get; set; }

    public int GracePeriodMinutes { get; set; } = 30;
    public bool NotifyPatient { get; set; }
    public bool NotifyNurse { get; set; }
    public bool NotifySupervisor { get; set; }
    public bool NotifyFamily { get; set; }
    public bool EscalationEnabled { get; set; }

    public decimal TotalQuantity { get; set; }
    public int AlertLimit { get; set; }
    public decimal DoseQuantity { get; set; } = 1;
    public bool AlertLowStockInAppEnabled { get; set; } = true;
    public bool AlertLowStockSmsEnabled { get; set; }
    public bool AlertLowStockEmailEnabled { get; set; }
    public bool AlertLowStockPatient { get; set; }
    public bool AlertLowStockNurse { get; set; }
    public bool AlertLowStockFamily { get; set; }
    public bool AlertLowStockAdmin { get; set; }
    public string? AlertLowStockCustomPhone { get; set; }
    public string? AlertLowStockCustomEmail { get; set; }

    /// <summary>Advanced custom notifications (multi-channel, multi-recipient, scheduled).</summary>
    public List<MedicationNotificationDto> Notifications { get; set; } = new();

    /// <summary>اسلات‌های زمان‌بندی مصرف (روز هفته، ساعت، دوز اختصاصی هر اسلات).</summary>
    public List<MedicationScheduleSlotDto> ScheduleSlots { get; set; } = new();
}

public class MedicationDoseDto
{
    public int Id { get; set; }
    public int MedicationId { get; set; }
    public int CareRecipientId { get; set; }
    public string PatientName { get; set; } = string.Empty;
    public string MedicationName { get; set; } = string.Empty;
    public string Dosage { get; set; } = string.Empty;
    public string Route { get; set; } = string.Empty;
    public string Instructions { get; set; } = string.Empty;
    public DateTime ScheduledTime { get; set; }
    public DateTime? AllowedConfirmationUntil { get; set; }
    public decimal DoseAmount { get; set; }
    public string? DoseUnit { get; set; }
    public DoseStatus Status { get; set; }
    public MedicationAdministrationOutcome AdministrationOutcome { get; set; }
    public MedicationTimingStatus TimingStatus { get; set; }
    public MedicationVerificationStatus VerificationStatus { get; set; }
    public MedicationAdministrationSourceType SourceType { get; set; }
    public DateTime? TakenAt { get; set; }
    public DateTime? ActualAdministrationAt { get; set; }
    public int? DelayMinutes { get; set; }
    public int AdministrationWindowMinutesSnapshot { get; set; }
    public string? TakenByName { get; set; }
    public string? RecordedByName { get; set; }
    public string? VerifiedByName { get; set; }
    public string? CorrectedByName { get; set; }
    public string? Notes { get; set; }
    public string? ClinicalNotes { get; set; }
    public string? PatientComment { get; set; }
    public string? CorrectionReason { get; set; }
    public string? MissedReason { get; set; }
    public SideEffectSeverity SideEffectSeverity { get; set; }
    public string? SideEffectDescription { get; set; }
    public ShiftSlot ScheduledShiftSlot { get; set; }
    public ShiftSlot RecordedShiftSlot { get; set; }
    public decimal CurrentQuantity { get; set; }
    public int AlertLimit { get; set; }
    public decimal DoseQuantity { get; set; }
    public MedicationStockStatus StockStatus { get; set; }
    public string StockStatusLabel { get; set; } = string.Empty;
    public bool IsLowStockAlertActive { get; set; }
    
    public string? AttachmentPath { get; set; }
    public bool IsReminderSent { get; set; }
    public DoseEscalationLevel EscalationLevel { get; set; }
}

public class RecordDoseDto
{
    public DateTime TakenAt { get; set; }
    public string? Notes { get; set; }
    public string? MissedReason { get; set; }
    public DoseStatus Status { get; set; } = DoseStatus.Taken;
    public SideEffectSeverity SideEffectSeverity { get; set; }
    public string? SideEffectDescription { get; set; }
    
    public string? AttachmentPath { get; set; }
}

public class PatientConfirmMedicationDoseDto
{
    public DateTime? ActualAdministrationAt { get; set; }
    public string? PatientComment { get; set; }
    public string? Notes { get; set; }
}

public class PatientSkipMedicationDoseDto
{
    public string Reason { get; set; } = string.Empty;
    public string? PatientComment { get; set; }
    public string? Notes { get; set; }
}

public class NurseRecordMedicationDoseDto
{
    public MedicationAdministrationOutcome Outcome { get; set; }
    public DateTime? ActualAdministrationAt { get; set; }
    public string? Notes { get; set; }
    public string? ClinicalNotes { get; set; }
    public string? PatientComment { get; set; }
    public string? MissedReason { get; set; }

    /// <summary>دلیل تأخیر؛ برای ثبت دارودهی بیش از یک ساعت پس از زمان مقرر الزامی است.</summary>
    public string? DelayReason { get; set; }
    public SideEffectSeverity SideEffectSeverity { get; set; }
    public string? SideEffectDescription { get; set; }
    public string? AttachmentPath { get; set; }
}

public class ReviewMedicationDoseDto
{
    public bool Approve { get; set; }
    public string? Reason { get; set; }
    public string? ClinicalNotes { get; set; }
}

/// <summary>یک قلم از عملیات ثبت گروهی دارودهی (داروهای یک ساعت مشخص).</summary>
public class BulkRecordMedicationDoseItemDto
{
    public int DoseId { get; set; }
    public MedicationAdministrationOutcome Outcome { get; set; } = MedicationAdministrationOutcome.Taken;
    public DateTime? ActualAdministrationAt { get; set; }

    /// <summary>دلیل تأخیر؛ برای ثبت دیرهنگام (بیش از یک ساعت پس از زمان مقرر) الزامی است.</summary>
    public string? DelayReason { get; set; }
    public string? Notes { get; set; }
    public string? ClinicalNotes { get; set; }
}

/// <summary>درخواست ثبت گروهی دارودهی برای چند نوبت دارویی.</summary>
public class BulkRecordMedicationDosesDto
{
    public List<BulkRecordMedicationDoseItemDto> Items { get; set; } = new();
}

/// <summary>نتیجه ثبت گروهی برای هر نوبت دارویی به‌صورت مستقل.</summary>
public class BulkRecordMedicationDoseResultDto
{
    public int DoseId { get; set; }

    /// <summary>ثبت با موفقیت انجام شد.</summary>
    public bool Success { get; set; }

    /// <summary>نوبت قبلاً ثبت شده بود و دوباره ثبت نشد.</summary>
    public bool Skipped { get; set; }

    public MedicationDoseDto? Dose { get; set; }

    /// <summary>پیام موفقیت یا علت عدم ثبت برای نمایش به کاربر.</summary>
    public string? Message { get; set; }
}

/// <summary>خلاصه نتیجه ثبت گروهی دارودهی.</summary>
public class BulkRecordMedicationDosesResultDto
{
    public int TotalCount { get; set; }
    public int RecordedCount { get; set; }
    public int SkippedCount { get; set; }
    public int FailedCount { get; set; }
    public List<BulkRecordMedicationDoseResultDto> Results { get; set; } = new();
}

public class CorrectMedicationDoseDto
{
    public MedicationAdministrationOutcome Outcome { get; set; }
    public DateTime? ActualAdministrationAt { get; set; }
    public string CorrectionReason { get; set; } = string.Empty;
    public string? Notes { get; set; }
    public string? ClinicalNotes { get; set; }
    public string? PatientComment { get; set; }
    public string? MissedReason { get; set; }
    public SideEffectSeverity SideEffectSeverity { get; set; }
    public string? SideEffectDescription { get; set; }
    public string? AttachmentPath { get; set; }
}

public class MedicationDoseStatusHistoryDto
{
    public long Id { get; set; }
    public DateTime ChangedAtUtc { get; set; }
    public string Action { get; set; } = string.Empty;
    public string? ChangedByName { get; set; }
    public string? Reason { get; set; }
    public string? Notes { get; set; }
    public DoseStatus FromStatus { get; set; }
    public DoseStatus ToStatus { get; set; }
    public MedicationAdministrationOutcome FromAdministrationOutcome { get; set; }
    public MedicationAdministrationOutcome ToAdministrationOutcome { get; set; }
    public MedicationTimingStatus FromTimingStatus { get; set; }
    public MedicationTimingStatus ToTimingStatus { get; set; }
    public MedicationVerificationStatus FromVerificationStatus { get; set; }
    public MedicationVerificationStatus ToVerificationStatus { get; set; }
    public MedicationAdministrationSourceType SourceType { get; set; }
    public string? MetadataJson { get; set; }
}

public class MedicationAdministrationOverviewReportDto
{
    public int TotalDoses { get; set; }
    public int TakenCount { get; set; }
    public int OnTimeCount { get; set; }
    public int LateCount { get; set; }
    public int MissedCount { get; set; }
    public int SkippedCount { get; set; }
    public int PendingCount { get; set; }
    public decimal AdherenceRate { get; set; }
    public decimal OnTimeRate { get; set; }
    public List<MedicationAdministrationPatientSummaryDto> Patients { get; set; } = [];
    public List<MedicationAdministrationMissedMedicationDto> MostMissedMedications { get; set; } = [];
    public List<MedicationAdministrationReportRowDto> Rows { get; set; } = [];
}

public class MedicationAdministrationPatientSummaryDto
{
    public int CareRecipientId { get; set; }
    public string PatientName { get; set; } = string.Empty;
    public int TotalDoses { get; set; }
    public int TakenCount { get; set; }
    public int MissedCount { get; set; }
    public int LateCount { get; set; }
    public decimal AdherenceRate { get; set; }
}

public class MedicationAdministrationMissedMedicationDto
{
    public int MedicationId { get; set; }
    public string MedicationName { get; set; } = string.Empty;
    public int MissedCount { get; set; }
}

public class MedicationAdministrationReportRowDto
{
    public int DoseId { get; set; }
    public int CareRecipientId { get; set; }
    public string PatientName { get; set; } = string.Empty;
    public int MedicationId { get; set; }
    public string MedicationName { get; set; } = string.Empty;
    public DateTime ScheduledTime { get; set; }
    public DateTime? ActualAdministrationAt { get; set; }
    public DoseStatus Status { get; set; }
    public MedicationAdministrationOutcome AdministrationOutcome { get; set; }
    public MedicationTimingStatus TimingStatus { get; set; }
    public MedicationVerificationStatus VerificationStatus { get; set; }
    public string? RecordedByName { get; set; }
    public string? VerifiedByName { get; set; }
    public ShiftSlot ScheduledShiftSlot { get; set; }
    public int? DelayMinutes { get; set; }
    public string? Notes { get; set; }
}

public class MedicationAdministrationTrendPointDto
{
    public DateTime Date { get; set; }
    public int TakenCount { get; set; }
    public int LateCount { get; set; }
    public int MissedCount { get; set; }
    public int SkippedCount { get; set; }
}

public class MedicationAdministrationPatientMedicationAdherenceDto
{
    public int CareRecipientId { get; set; }
    public string PatientName { get; set; } = string.Empty;
    public int MedicationId { get; set; }
    public string MedicationName { get; set; } = string.Empty;
    public int TotalDoses { get; set; }
    public int TakenCount { get; set; }
    public int OnTimeCount { get; set; }
    public int LateCount { get; set; }
    public int MissedCount { get; set; }
    public int SkippedCount { get; set; }
    public decimal AdherenceRate { get; set; }
    public decimal OnTimeRate { get; set; }
}

public class MedicationAdministrationStaffPerformanceDto
{
    public string UserId { get; set; } = string.Empty;
    public string UserName { get; set; } = string.Empty;
    public int RecordedCount { get; set; }
    public int VerifiedCount { get; set; }
    public int CorrectedCount { get; set; }
    public int LateCount { get; set; }
    public int MissedCount { get; set; }
    public int TotalTouchedCount { get; set; }
}

public class MedicationInventoryTransactionDto
{
    public int Id { get; set; }
    public DateTime CreatedAt { get; set; }
    public string? PerformedByName { get; set; }
    public MedicationInventoryTransactionType TransactionType { get; set; }
    public string TransactionTypeLabel { get; set; } = string.Empty;
    public decimal QuantityChanged { get; set; }
    public decimal QuantityBefore { get; set; }
    public decimal QuantityAfter { get; set; }
    public string? Notes { get; set; }
}

public class MedicationAlertHistoryDto
{
    public int Id { get; set; }
    public string MedicationName { get; set; } = string.Empty;
    public string PatientName { get; set; } = string.Empty;
    public DateTime CreatedAt { get; set; }
    public MedicationAlertType AlertType { get; set; }
    public string AlertTypeLabel { get; set; } = string.Empty;
    public string Recipient { get; set; } = string.Empty;
    public MedicationAlertChannel Channel { get; set; }
    public string ChannelLabel { get; set; } = string.Empty;
    public string Message { get; set; } = string.Empty;
    public MedicationAlertHistoryStatus DeliveryStatus { get; set; }
    public string DeliveryStatusLabel { get; set; } = string.Empty;
    public string? ErrorMessage { get; set; }
}

public class UpdateMedicationInventoryDto
{
    public MedicationInventoryTransactionType TransactionType { get; set; }
    public decimal Quantity { get; set; }
    public string? Notes { get; set; }
}

/// <summary>
/// شناسه فرد انجام‌دهنده تغییر (از Claims درخواست جاری). برای ثبت در تاریخچه دارویی.
/// </summary>
public sealed record MedicationChangeActor(string? UserId, string? Name, string? Role);

/// <summary>یک رویداد در تاریخچه تغییرات نسخه/برنامه دارویی بیمار.</summary>
public class MedicationChangeLogDto
{
    public long Id { get; set; }
    public int PatientId { get; set; }
    public int MedicationId { get; set; }
    public string MedicationName { get; set; } = string.Empty;
    public MedicationChangeEventType EventType { get; set; }
    public string EventTypeLabel { get; set; } = string.Empty;
    public string? PreviousValue { get; set; }
    public string? NewValue { get; set; }
    public string? Description { get; set; }
    public string? Reason { get; set; }
    public string? ChangedByUserId { get; set; }
    public string? ChangedByName { get; set; }
    public string? ChangedByRole { get; set; }
    public string? Notes { get; set; }
    public string? MetadataJson { get; set; }
    public DateTime CreatedAtUtc { get; set; }
}

/// <summary>فیلترهای استعلام تاریخچه تغییرات دارویی.</summary>
public class MedicationChangeHistoryQuery
{
    public DateTime? From { get; set; }
    public DateTime? To { get; set; }
    public int? MedicationId { get; set; }
    public MedicationChangeEventType? EventType { get; set; }
    public string? Search { get; set; }
}

/// <summary>ثبت یادداشت/توضیح تکمیلی مدیریتی روی تاریخچه (رویداد اصلاحی جدید).</summary>
public class CreateMedicationChangeNoteDto
{
    public int? MedicationId { get; set; }
    public string? MedicationName { get; set; }
    public string Note { get; set; } = string.Empty;
    public string? Reason { get; set; }
}

/// <summary>درخواست توقف موقت / شروع مجدد مصرف دارو.</summary>
public class MedicationPauseRequestDto
{
    public string? Reason { get; set; }
}

/// <summary>
/// یک قلم از برنامه کامل دارویی بیمار برای کاردکس زمان‌بندی.
/// همه داروهای بیمار (به‌جز حذف‌شده‌ها) را برمی‌گرداند — صرف‌نظر از تاریخ پایان/غیرفعال بودن.
/// </summary>
public class MedicationProgramItemDto
{
    public int MedicationId { get; set; }
    public int CareRecipientId { get; set; }
    public string Name { get; set; } = string.Empty;
    public string Form { get; set; } = string.Empty;
    public string Dosage { get; set; } = string.Empty;
    public string? Unit { get; set; }
    public string Route { get; set; } = string.Empty;
    public MedicationFrequencyType FrequencyType { get; set; }
    public string? FrequencyDetail { get; set; }
    public List<string> ScheduledTimes { get; set; } = new();

    /// <summary>اسلات‌های زمان‌بندی مصرف (روز هفته، ساعت، دوز اختصاصی) برای نمایش در کاردکس.</summary>
    public List<MedicationScheduleSlotDto> ScheduleSlots { get; set; } = new();
    public DateTime StartDate { get; set; }
    public DateTime? EndDate { get; set; }
    public bool IsPRN { get; set; }
    public bool HighAlert { get; set; }
    public bool IsPaused { get; set; }
    public MedicationCriticality Criticality { get; set; }
    public string? Instructions { get; set; }
    public decimal DoseQuantity { get; set; }
    public decimal TotalQuantity { get; set; }
    public int AlertLimit { get; set; }
    public MedicationStockStatus StockStatus { get; set; }
    public string StockStatusLabel { get; set; } = string.Empty;
    public string Status { get; set; } = string.Empty;
    public string StatusLabel { get; set; } = string.Empty;
}
