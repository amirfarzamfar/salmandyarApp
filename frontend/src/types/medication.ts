import type { ServiceNotificationChannel, ServiceNotificationRecipientDto } from './patient-service';

/**
 * Advanced medication notification (SMS / In-App / Email) with one or more
 * recipients and optional advanced scheduling. Structurally mirrors
 * `CustomServiceNotificationDto` so the shared composer helpers can be reused.
 */
export interface MedicationNotificationDto {
    channel: ServiceNotificationChannel;
    channels?: ServiceNotificationChannel[];
    title?: string | null;
    emailSubject?: string | null;
    message?: string | null;
    recipients: ServiceNotificationRecipientDto[];
    scheduledSendAt?: string | null;
    eventKey?: string | null;
    templateId?: number | null;
    reminderOffsetMinutes?: number | null;
    idempotencyKey?: string | null;
    note?: string | null;
}

/** Per-channel preview request for a medication notification. */
export interface MedicationNotificationPreviewRequestDto {
    eventKey?: string | null;
    channels: ServiceNotificationChannel[];
    customTitle?: string | null;
    customMessage?: string | null;
    emailSubject?: string | null;
    note?: string | null;
    careRecipientId?: number | null;
    medicationId?: number | null;
}

export enum MedicationCriticality {
    Routine = 0,
    Important = 1,
    HighAlert = 2,
    LifeSaving = 3
}

export enum MedicationFrequencyType {
    Daily = 0,
    Weekly = 1,
    PRN = 2,
    Interval = 3,
    SpecificDays = 4
}

export enum DoseStatus {
    Scheduled = 0,
    Due = 1,
    Late = 2,
    Taken = 3,
    Missed = 4,
    Cancelled = 5,
    Skipped = 6
}

export enum MedicationAdministrationOutcome {
    Unknown = 0,
    Taken = 1,
    Missed = 2,
    SkippedByPatient = 3,
    NotApplicable = 4
}

export enum MedicationTimingStatus {
    Unknown = 0,
    OnTime = 1,
    Late = 2,
    Missed = 3
}

export enum MedicationVerificationStatus {
    Pending = 0,
    ConfirmedByNurse = 1,
    CorrectedByAdmin = 2,
    RejectedByNurse = 3,
    CorrectedByNurse = 4
}

export enum MedicationAdministrationSourceType {
    Unknown = 0,
    Patient = 1,
    Nurse = 2,
    System = 3,
    Admin = 4
}

export enum ShiftSlot {
    None = 0,
    Morning = 1,
    Evening = 2,
    Night = 3,
    Long = 4,
    TwentyFourHour = 5
}

export enum SideEffectSeverity {
    None = 0,
    Mild = 1,
    Moderate = 2,
    Severe = 3
}

export enum MedicationStockStatus {
    InStock = 0,
    LowStock = 1,
    OutOfStock = 2
}

export enum MedicationInventoryTransactionType {
    InitialStock = 0,
    DoseConsumption = 1,
    ManualIncrease = 2,
    ManualDecrease = 3,
    Adjustment = 4,
    StockReturn = 5
}

export enum MedicationAlertChannel {
    InApp = 0,
    Sms = 1,
    Email = 2
}

export enum MedicationAlertHistoryStatus {
    Success = 0,
    Failed = 1
}

/**
 * نوع رویداد در تاریخچه تغییرات نسخه/برنامه دارویی بیمار.
 * این تاریخچه با تاریخچه اجرای نوبت‌های مصرف (MedicationDoseStatusHistory) متفاوت است.
 */
export enum MedicationChangeEventType {
    Added = 0,
    Removed = 1,
    DosageChanged = 2,
    ScheduleTimeChanged = 3,
    FrequencyChanged = 4,
    RouteChanged = 5,
    StartDateChanged = 6,
    EndDateChanged = 7,
    Paused = 8,
    Resumed = 9,
    InstructionsChanged = 10,
    StatusChanged = 11,
    FormChanged = 12,
    NameChanged = 13,
    QuantityChanged = 14,
    CorrectionNote = 15
}

export type MedicationProgramStatus = 'active' | 'future' | 'ended' | 'paused' | 'prn';

/**
 * یک بازهٔ زمان‌بندی مصرف با دوز اختصاصی (روز هفته × ساعت).
 * مقدار doseAmount هم برای نمایش کنار ساعت و هم برای کسر از موجودی استفاده می‌شود.
 */
export interface MedicationScheduleSlot {
    /** 0=یک‌شنبه … 6=شنبه؛ null یعنی این اسلات برای همهٔ روزهای هفته اعمال می‌شود. */
    dayOfWeek?: number | null;
    /** ساعت مصرف به‌صورت «HH:mm». */
    time: string;
    /** مقدار مصرف این نوبت (مبنای نمایش و کسر از موجودی). */
    doseAmount: number;
}

/** یک قلم از برنامه کامل دارویی بیمار برای کاردکس زمان‌بندی. */
export interface MedicationProgramItem {
    medicationId: number;
    careRecipientId: number;
    name: string;
    form: string;
    dosage: string;
    unit?: string | null;
    route: string;
    frequencyType: MedicationFrequencyType;
    frequencyDetail?: string | null;
    scheduledTimes: string[];
    startDate: string;
    endDate?: string | null;
    isPRN: boolean;
    highAlert: boolean;
    isPaused: boolean;
    criticality: MedicationCriticality;
    instructions?: string | null;
    doseQuantity: number;
    totalQuantity: number;
    alertLimit: number;
    scheduleSlots: MedicationScheduleSlot[];
    stockStatus: MedicationStockStatus;
    stockStatusLabel: string;
    status: MedicationProgramStatus;
    statusLabel: string;
}

/** یک رویداد در تاریخچه تغییرات نسخه/برنامه دارویی بیمار. */
export interface MedicationChangeLog {
    id: number;
    patientId: number;
    medicationId: number;
    medicationName: string;
    eventType: MedicationChangeEventType;
    eventTypeLabel: string;
    previousValue?: string | null;
    newValue?: string | null;
    description?: string | null;
    reason?: string | null;
    changedByUserId?: string | null;
    changedByName?: string | null;
    changedByRole?: string | null;
    notes?: string | null;
    metadataJson?: string | null;
    createdAtUtc: string;
}

export interface MedicationChangeHistoryFilters {
    from?: string;
    to?: string;
    medicationId?: number;
    eventType?: MedicationChangeEventType;
    search?: string;
}

export interface CreateMedicationChangeNoteDto {
    medicationId?: number | null;
    medicationName?: string | null;
    note: string;
    reason?: string | null;
}

export interface Medication {
    id: number;
    careRecipientId: number;
    name: string;
    form: string;
    dosage: string;
    unit?: string | null;
    route: string;
    frequencyType: MedicationFrequencyType;
    frequencyDetail?: string;
    startDate: string;
    endDate?: string;
    isPRN: boolean;
    highAlert: boolean;
    criticality: MedicationCriticality;
    instructions?: string;
    isPaused: boolean;
    pausedAt?: string | null;
    
    gracePeriodMinutes: number;
    notifyPatient: boolean;
    notifyNurse: boolean;
    notifySupervisor: boolean;
    notifyFamily: boolean;
    escalationEnabled: boolean;

    totalQuantity: number;
    alertLimit: number;
    doseQuantity: number;
    scheduleSlots: MedicationScheduleSlot[];
    stockStatus: MedicationStockStatus;
    stockStatusLabel: string;
    isLowStockAlertActive: boolean;
    lowStockAlertActivatedAt?: string;
    alertLowStockInAppEnabled: boolean;
    alertLowStockSmsEnabled: boolean;
    alertLowStockEmailEnabled: boolean;
    alertLowStockPatient: boolean;
    alertLowStockNurse: boolean;
    alertLowStockFamily: boolean;
    alertLowStockAdmin: boolean;
    alertLowStockCustomPhone?: string;
    alertLowStockCustomEmail?: string;

    /** Advanced custom notifications (multi-channel, multi-recipient, scheduled). */
    notifications: MedicationNotificationDto[];
}

export interface CreateMedicationDto {
    careRecipientId: number;
    name: string;
    form: string;
    dosage: string;
    unit?: string | null;
    route: string;
    frequencyType: MedicationFrequencyType;
    frequencyDetail?: string;
    startDate: string;
    endDate?: string;
    isPRN: boolean;
    highAlert: boolean;
    criticality: MedicationCriticality;
    instructions?: string;

    gracePeriodMinutes: number;
    notifyPatient: boolean;
    notifyNurse: boolean;
    notifySupervisor: boolean;
    notifyFamily: boolean;
    escalationEnabled: boolean;

    totalQuantity: number;
    alertLimit: number;
    doseQuantity: number;
    scheduleSlots: MedicationScheduleSlot[];
    alertLowStockInAppEnabled: boolean;
    alertLowStockSmsEnabled: boolean;
    alertLowStockEmailEnabled: boolean;
    alertLowStockPatient: boolean;
    alertLowStockNurse: boolean;
    alertLowStockFamily: boolean;
    alertLowStockAdmin: boolean;
    alertLowStockCustomPhone?: string;
    alertLowStockCustomEmail?: string;

    /** Advanced custom notifications (multi-channel, multi-recipient, scheduled). */
    notifications: MedicationNotificationDto[];
}

export interface MedicationDose {
    id: number;
    medicationId: number;
    careRecipientId: number;
    patientName: string;
    medicationName: string;
    dosage: string;
    route: string;
    instructions: string;
    scheduledTime: string;
    allowedConfirmationUntil?: string;
    status: DoseStatus;
    administrationOutcome: MedicationAdministrationOutcome;
    timingStatus: MedicationTimingStatus;
    verificationStatus: MedicationVerificationStatus;
    sourceType: MedicationAdministrationSourceType;
    takenAt?: string;
    actualAdministrationAt?: string;
    delayMinutes?: number;
    administrationWindowMinutesSnapshot: number;
    takenByName?: string;
    recordedByName?: string;
    verifiedByName?: string;
    correctedByName?: string;
    notes?: string;
    clinicalNotes?: string;
    patientComment?: string;
    correctionReason?: string;
    missedReason?: string;
    sideEffectSeverity: SideEffectSeverity;
    sideEffectDescription?: string;
    scheduledShiftSlot: ShiftSlot;
    recordedShiftSlot: ShiftSlot;
    currentQuantity: number;
    alertLimit: number;
    doseQuantity: number;
    /** مقدار مصرف همین نوبت (نمایش و مبنای کسر از موجودی). */
    doseAmount: number;
    /** واحد دوز همین نوبت. */
    doseUnit?: string | null;
    stockStatus: MedicationStockStatus;
    stockStatusLabel: string;
    isLowStockAlertActive: boolean;
}

export interface RecordDoseDto {
    takenAt: string;
    status: DoseStatus;
    notes?: string;
    missedReason?: string;
    sideEffectSeverity: SideEffectSeverity;
    sideEffectDescription?: string;
}

export interface PatientConfirmMedicationDoseDto {
    actualAdministrationAt?: string;
    patientComment?: string;
    notes?: string;
}

export interface PatientSkipMedicationDoseDto {
    reason: string;
    patientComment?: string;
    notes?: string;
}

export interface PatientMedicationHistoryFilters {
    from?: string;
    to?: string;
    administrationOutcome?: MedicationAdministrationOutcome;
    timingStatus?: MedicationTimingStatus;
    onlyIssues?: boolean;
    search?: string;
}

export interface NurseRecordMedicationDoseDto {
    outcome: MedicationAdministrationOutcome;
    actualAdministrationAt?: string;
    notes?: string;
    clinicalNotes?: string;
    patientComment?: string;
    missedReason?: string;
    /** دلیل تأخیر؛ برای ثبت بیش از یک ساعت پس از زمان مقرر الزامی است. */
    delayReason?: string;
    sideEffectSeverity: SideEffectSeverity;
    sideEffectDescription?: string;
    attachmentPath?: string;
}

/** یک قلم از ثبت گروهی دارودهی (داروهای یک ساعت مشخص). */
export interface BulkRecordMedicationDoseItemDto {
    doseId: number;
    outcome: MedicationAdministrationOutcome;
    actualAdministrationAt?: string;
    /** دلیل تأخیر؛ برای ثبت دیرهنگام (بیش از یک ساعت) الزامی است. */
    delayReason?: string;
    notes?: string;
    clinicalNotes?: string;
}

export interface BulkRecordMedicationDosesDto {
    items: BulkRecordMedicationDoseItemDto[];
}

/** نتیجهٔ ثبت گروهی برای هر دارو به‌صورت مستقل. */
export interface BulkRecordMedicationDoseResultDto {
    doseId: number;
    success: boolean;
    skipped: boolean;
    dose?: MedicationDose;
    message?: string;
}

export interface BulkRecordMedicationDosesResultDto {
    totalCount: number;
    recordedCount: number;
    skippedCount: number;
    failedCount: number;
    results: BulkRecordMedicationDoseResultDto[];
}

export interface ReviewMedicationDoseDto {
    approve: boolean;
    reason?: string;
    clinicalNotes?: string;
}

export interface CorrectMedicationDoseDto {
    outcome: MedicationAdministrationOutcome;
    actualAdministrationAt?: string;
    correctionReason: string;
    notes?: string;
    clinicalNotes?: string;
    patientComment?: string;
    missedReason?: string;
    sideEffectSeverity: SideEffectSeverity;
    sideEffectDescription?: string;
    attachmentPath?: string;
}

export interface MedicationDoseStatusHistory {
    id: number;
    changedAtUtc: string;
    action: string;
    changedByName?: string;
    reason?: string;
    notes?: string;
    fromStatus: DoseStatus;
    toStatus: DoseStatus;
    fromAdministrationOutcome: MedicationAdministrationOutcome;
    toAdministrationOutcome: MedicationAdministrationOutcome;
    fromTimingStatus: MedicationTimingStatus;
    toTimingStatus: MedicationTimingStatus;
    fromVerificationStatus: MedicationVerificationStatus;
    toVerificationStatus: MedicationVerificationStatus;
    sourceType: MedicationAdministrationSourceType;
    metadataJson?: string;
}

export interface MedicationAdministrationPatientSummary {
    careRecipientId: number;
    patientName: string;
    totalDoses: number;
    takenCount: number;
    missedCount: number;
    lateCount: number;
    adherenceRate: number;
}

export interface MedicationAdministrationMissedMedication {
    medicationId: number;
    medicationName: string;
    missedCount: number;
}

export interface MedicationAdministrationReportRow {
    doseId: number;
    careRecipientId: number;
    patientName: string;
    medicationId: number;
    medicationName: string;
    scheduledTime: string;
    actualAdministrationAt?: string;
    status: DoseStatus;
    administrationOutcome: MedicationAdministrationOutcome;
    timingStatus: MedicationTimingStatus;
    verificationStatus: MedicationVerificationStatus;
    recordedByName?: string;
    verifiedByName?: string;
    scheduledShiftSlot: ShiftSlot;
    delayMinutes?: number;
    notes?: string;
}

export interface MedicationAdministrationOverviewReport {
    totalDoses: number;
    takenCount: number;
    onTimeCount: number;
    lateCount: number;
    missedCount: number;
    skippedCount: number;
    pendingCount: number;
    adherenceRate: number;
    onTimeRate: number;
    patients: MedicationAdministrationPatientSummary[];
    mostMissedMedications: MedicationAdministrationMissedMedication[];
    rows: MedicationAdministrationReportRow[];
}

export interface MedicationAdministrationTrendPoint {
    date: string;
    takenCount: number;
    lateCount: number;
    missedCount: number;
    skippedCount: number;
}

export interface MedicationAdministrationPatientMedicationAdherence {
    careRecipientId: number;
    patientName: string;
    medicationId: number;
    medicationName: string;
    totalDoses: number;
    takenCount: number;
    onTimeCount: number;
    lateCount: number;
    missedCount: number;
    skippedCount: number;
    adherenceRate: number;
    onTimeRate: number;
}

export interface MedicationAdministrationStaffPerformance {
    userId: string;
    userName: string;
    recordedCount: number;
    verifiedCount: number;
    correctedCount: number;
    lateCount: number;
    missedCount: number;
    totalTouchedCount: number;
}

export interface MedicationAdministrationReportFilters {
    from: string;
    to: string;
    patientId?: number;
    medicationId?: number;
    shiftSlot?: ShiftSlot;
    recordedByUserId?: string;
    search?: string;
}

export interface MedicationInventoryTransaction {
    id: number;
    createdAt: string;
    performedByName?: string;
    transactionType: MedicationInventoryTransactionType;
    transactionTypeLabel: string;
    quantityChanged: number;
    quantityBefore: number;
    quantityAfter: number;
    notes?: string;
}

export interface MedicationAlertHistory {
    id: number;
    medicationName: string;
    patientName: string;
    createdAt: string;
    alertTypeLabel: string;
    recipient: string;
    channel: MedicationAlertChannel;
    channelLabel: string;
    message: string;
    deliveryStatus: MedicationAlertHistoryStatus;
    deliveryStatusLabel: string;
    errorMessage?: string;
}

export interface UpdateMedicationInventoryDto {
    transactionType: MedicationInventoryTransactionType;
    quantity: number;
    notes?: string;
}
