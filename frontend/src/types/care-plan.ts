// انواع ماژول «برنامه مراقبتی» (Care Plan) — مطابق DTOهای بک‌اند (CamelCase).
// Enumها عددی هستند (بک‌اند بدون JsonStringEnumConverter سریالایز می‌شود).

export enum CarePlanStatus {
  Draft = 0,
  Active = 1,
  Suspended = 2,
  Completed = 3,
  Archived = 4,
}

export enum CareGoalType {
  ShortTerm = 0,
  LongTerm = 1,
}

export enum CareGoalStatus {
  NotStarted = 0,
  InProgress = 1,
  Achieved = 2,
  NotAchieved = 3,
  Cancelled = 4,
}

export enum CareTaskStatus {
  Pending = 0,
  InProgress = 1,
  Completed = 2,
  Skipped = 3,
  Cancelled = 4,
}

export enum CareTaskPriority {
  Low = 0,
  Normal = 1,
  High = 2,
  Urgent = 3,
}

export enum CareTaskRecurrenceType {
  Once = 0,
  Daily = 1,
  Weekly = 2,
  Monthly = 3,
  SelectedWeekDays = 4,
}

export enum CareTaskOutputType {
  None = 0,
  Number = 1,
  Text = 2,
  Image = 3,
  File = 4,
  Multiple = 5,
}

export enum CareApprovalStatus {
  NotRequired = 0,
  Pending = 1,
  Approved = 2,
  Rejected = 3,
}

export enum CareVitalMetric {
  BloodPressure = 0,
  PulseRate = 1,
  BodyTemperature = 2,
  RespiratoryRate = 3,
  SpO2 = 4,
  BloodSugar = 5,
  Weight = 6,
  FluidIntake = 7,
}

export enum CareMedicationSourceType {
  DoctorOrder = 0,
  PlanAdjustment = 1,
}

export enum CareMedicationStatus {
  Active = 0,
  Discontinued = 1,
  Completed = 2,
}

export enum ConsciousnessLevel {
  Alert = 0,
  Drowsy = 1,
  Confused = 2,
  Stuporous = 3,
  Comatose = 4,
}

export enum MobilityStatus {
  Independent = 0,
  NeedsAssistance = 1,
  WheelchairBound = 2,
  BedBound = 3,
}

export enum FallRiskLevel {
  Low = 0,
  Moderate = 1,
  High = 2,
}

export enum NutritionStatus {
  Normal = 0,
  AtRisk = 1,
  Malnourished = 2,
  NPO = 3,
}

export enum SkinRiskLevel {
  Low = 0,
  Moderate = 1,
  High = 2,
  HasWound = 3,
}

export enum CognitiveStatus {
  Normal = 0,
  MildImpairment = 1,
  ModerateImpairment = 2,
  SevereImpairment = 3,
  Delirium = 4,
}

export enum MedicationFrequencyType {
  Daily = 0,
  Weekly = 1,
  PRN = 2,
  Interval = 3,
  SpecificDays = 4,
}

/** فهرست ترتیبی متریک‌های پایش برای ساخت انتخابگرها. */
export const vitalMetricLabelValues: CareVitalMetric[] = [
  CareVitalMetric.BloodPressure,
  CareVitalMetric.PulseRate,
  CareVitalMetric.BodyTemperature,
  CareVitalMetric.RespiratoryRate,
  CareVitalMetric.SpO2,
  CareVitalMetric.BloodSugar,
  CareVitalMetric.Weight,
  CareVitalMetric.FluidIntake,
];

// ======================= ساختار صفحه‌بندی‌شده =======================

export interface PagedResponse<T> {
  items: T[];
  totalCount: number;
  pageNumber: number;
  pageSize: number;
  totalPages: number;
  hasPreviousPage: boolean;
  hasNextPage: boolean;
}

// ======================= برنامه مراقبتی =======================

export interface CarePlanListQuery {
  patientId?: number | null;
  status?: CarePlanStatus | null;
  caregiverId?: string | null;
  search?: string | null;
  pageNumber?: number;
  pageSize?: number;
}

export interface CreateCarePlanDto {
  careRecipientId: number;
  title: string;
  description: string;
  startDate: string;
  endDate?: string | null;
  primaryCaregiverId?: string | null;
  supervisorId?: string | null;
  basedOnPlanId?: number | null;
}

export interface UpdateCarePlanDto {
  title: string;
  description: string;
  startDate: string;
  endDate?: string | null;
  primaryCaregiverId?: string | null;
  supervisorId?: string | null;
  version: number;
}

export interface CarePlanStatusChangeDto {
  reason?: string | null;
}

export interface CopyCarePlanDto {
  title?: string | null;
  startDate: string;
  endDate?: string | null;
  copyAssessment: boolean;
  copyGoals: boolean;
  copyTasks: boolean;
  copyMedications: boolean;
  copyMonitoring: boolean;
}

export interface CarePlanListItem {
  id: number;
  careRecipientId: number;
  careRecipientName: string;
  title: string;
  status: CarePlanStatus;
  version: number;
  startDate: string;
  endDate?: string | null;
  primaryCaregiverId?: string | null;
  primaryCaregiverName?: string | null;
  supervisorId?: string | null;
  supervisorName?: string | null;
  activeTasksCount: number;
  pendingOccurrencesToday: number;
  createdAtUtc: string;
  updatedAtUtc?: string | null;
}

export interface CarePlanDetail {
  id: number;
  careRecipientId: number;
  careRecipientName: string;
  title: string;
  description: string;
  status: CarePlanStatus;
  version: number;
  startDate: string;
  endDate?: string | null;
  basedOnPlanId?: number | null;
  primaryCaregiverId?: string | null;
  primaryCaregiverName?: string | null;
  supervisorId?: string | null;
  supervisorName?: string | null;
  archivedReason?: string | null;
  createdAtUtc: string;
  publishedAtUtc?: string | null;
  updatedAtUtc?: string | null;
  assessment?: CarePlanAssessment | null;
  goals: CareGoal[];
  medications: CarePlanMedication[];
  vitalMonitors: CarePlanVitalMonitor[];
  tasksCount: number;
  activeTasksCount: number;
}

export interface CarePlanVersion {
  id: number;
  versionNumber: number;
  contentHash: string;
  changeSummary?: string | null;
  changedByName: string;
  changedAtUtc: string;
}

export interface CarePlanChangeLog {
  id: number;
  entityName: string;
  entityId?: string | null;
  action: string;
  reason?: string | null;
  actorName: string;
  actorRole: string;
  createdAtUtc: string;
}

// ======================= ارزیابی =======================

export interface CarePlanAssessment {
  id: number;
  carePlanId: number;
  generalCondition: string;
  consciousness: ConsciousnessLevel;
  mobility: MobilityStatus;
  fallRisk: FallRiskLevel;
  nutrition: NutritionStatus;
  skinAndBedSore: SkinRiskLevel;
  cognitiveAndPsych: CognitiveStatus;
  specialNeeds: string;
  notes: string;
  planVersion: number;
  recordedAtUtc: string;
  recordedById?: string | null;
  recordedByName?: string | null;
}

export interface UpdateCarePlanAssessmentDto {
  generalCondition: string;
  consciousness: ConsciousnessLevel;
  mobility: MobilityStatus;
  fallRisk: FallRiskLevel;
  nutrition: NutritionStatus;
  skinAndBedSore: SkinRiskLevel;
  cognitiveAndPsych: CognitiveStatus;
  specialNeeds: string;
  notes: string;
}

// ======================= اهداف =======================

export interface CareGoal {
  id: number;
  carePlanId: number;
  carePlanAssessmentId?: number | null;
  title: string;
  description: string;
  type: CareGoalType;
  metricName?: string | null;
  metricUnit?: string | null;
  baselineValue?: string | null;
  targetValue?: string | null;
  dueDate?: string | null;
  status: CareGoalStatus;
  orderIndex: number;
}

export interface CreateCareGoalDto {
  title: string;
  description: string;
  type: CareGoalType;
  metricName?: string | null;
  metricUnit?: string | null;
  baselineValue?: string | null;
  targetValue?: string | null;
  dueDate?: string | null;
  orderIndex: number;
}

export interface UpdateCareGoalDto extends CreateCareGoalDto {
  status: CareGoalStatus;
}

// ======================= دسته‌بندی اقدامات =======================

export interface CareActionCategory {
  id: number;
  code: string;
  title: string;
  description?: string | null;
  iconKey?: string | null;
  isSystem: boolean;
  isActive: boolean;
  sortOrder: number;
  carePlanId?: number | null;
}

export interface CreateCareActionCategoryDto {
  code?: string | null;
  title: string;
  description?: string | null;
  iconKey?: string | null;
  sortOrder?: number | null;
  carePlanId?: number | null;
}

export interface UpdateCareActionCategoryDto {
  title: string;
  description?: string | null;
  iconKey?: string | null;
  sortOrder?: number | null;
  isActive: boolean;
}

// ======================= وظیفه =======================

export interface CareTaskListQuery {
  planId?: number | null;
  categoryId?: number | null;
  assignedTo?: string | null;
  isActive?: boolean | null;
}

export interface CareTask {
  id: number;
  carePlanId: number;
  categoryId: number;
  categoryTitle: string;
  title: string;
  instructions: string;
  assignedToUserId?: string | null;
  assignedToName?: string | null;
  assignedRole?: string | null;
  taskStartDate: string;
  taskEndDate?: string | null;
  scheduledTime: string;
  windowMinutes?: number | null;
  recurrenceType: CareTaskRecurrenceType;
  recurrenceInterval?: number | null;
  weekDays: string[];
  dayOfMonth?: number | null;
  priority: CareTaskPriority;
  requiresSupervisorApproval: boolean;
  outputType: CareTaskOutputType;
  requiresEvidence: boolean;
  warnIfNotExecuted: boolean;
  isMedicationTask: boolean;
  medicationItemId?: number | null;
  vitalMetric?: CareVitalMetric | null;
  isVisibleToPatient: boolean;
  orderIndex: number;
  isActive: boolean;
  createdAtUtc: string;
}

export interface CreateCareTaskDto {
  carePlanId: number;
  categoryId: number;
  title: string;
  instructions: string;
  assignedToUserId?: string | null;
  assignedRole?: string | null;
  taskStartDate: string;
  taskEndDate?: string | null;
  scheduledTime: string;
  windowMinutes?: number | null;
  recurrenceType: CareTaskRecurrenceType;
  recurrenceInterval?: number | null;
  weekDays: string[];
  dayOfMonth?: number | null;
  priority: CareTaskPriority;
  requiresSupervisorApproval: boolean;
  outputType: CareTaskOutputType;
  requiresEvidence: boolean;
  warnIfNotExecuted: boolean;
  isMedicationTask: boolean;
  medicationItemId?: number | null;
  vitalMetric?: CareVitalMetric | null;
  isVisibleToPatient: boolean;
  orderIndex: number;
}

export interface UpdateCareTaskDto extends CreateCareTaskDto {
  isActive: boolean;
}

// ======================= Occurrence =======================

export interface CareTaskOccurrenceQuery {
  planId?: number | null;
  categoryId?: number | null;
  assignedTo?: string | null;
  date?: string | null;
  from?: string | null;
  to?: string | null;
  status?: CareTaskStatus | null;
  overdueOnly?: boolean;
  pendingApprovalOnly?: boolean;
}

export interface CareTaskResult {
  id: number;
  resultType: CareTaskOutputType;
  numericValue?: number | null;
  unit?: string | null;
  textValue?: string | null;
  fileName?: string | null;
  mimeType?: string | null;
  fileUrl?: string | null;
  recordedByUserId: string;
  recordedAtUtc: string;
}

export interface CareTaskOccurrence {
  id: number;
  careTaskId: number;
  carePlanId: number;
  taskTitle: string;
  instructions: string;
  categoryId: number;
  categoryTitle: string;
  careRecipientId: number;
  careRecipientName: string;
  scheduledForUtc: string;
  windowStartUtc: string;
  windowEndUtc?: string | null;
  status: CareTaskStatus;
  assignedToUserId?: string | null;
  assignedToName?: string | null;
  completedAtUtc?: string | null;
  completedByUserId?: string | null;
  completedByName?: string | null;
  notes?: string | null;
  skipReason?: string | null;
  lateReason?: string | null;
  approvalStatus: CareApprovalStatus;
  approvedByUserId?: string | null;
  approvedAtUtc?: string | null;
  rejectionReason?: string | null;
  priority: CareTaskPriority;
  outputType: CareTaskOutputType;
  requiresEvidence: boolean;
  isOverdue: boolean;
  results: CareTaskResult[];
}

export interface CareTaskResultInputDto {
  resultType: CareTaskOutputType;
  numericValue?: number | null;
  unit?: string | null;
  textValue?: string | null;
  filePath?: string | null;
  fileName?: string | null;
  mimeType?: string | null;
}

export interface CompleteCareTaskOccurrenceDto {
  notes?: string | null;
  lateReason?: string | null;
  results: CareTaskResultInputDto[];
}

export interface SkipCareTaskOccurrenceDto {
  skipReason: string;
}

export interface CancelCareTaskOccurrenceDto {
  reason?: string | null;
}

export interface RejectCareTaskOccurrenceDto {
  rejectionReason: string;
}

export interface EvidenceUploadResult {
  filePath: string;
  fileName: string;
  mimeType: string;
}

// ======================= دارو =======================

export interface CarePlanMedication {
  id: number;
  carePlanId: number;
  patientMedicationId?: number | null;
  name: string;
  dosage: string;
  unit: string;
  route: string;
  frequencyType: MedicationFrequencyType;
  frequencyDetail?: string | null;
  timesPerDay: string[];
  startDate: string;
  endDate?: string | null;
  instructions?: string | null;
  source: CareMedicationSourceType;
  orderSourceText?: string | null;
  hasSourceDocument: boolean;
  isConfirmed: boolean;
  confirmedByUserId?: string | null;
  confirmedByName?: string | null;
  confirmedAtUtc?: string | null;
  status: CareMedicationStatus;
  createdAtUtc: string;
}

export interface CreateCarePlanMedicationItemDto {
  carePlanId: number;
  /** در صورت انتخاب از کاردکس دارویی بیمار، شناسه PatientMedication مربوطه. */
  patientMedicationId?: number | null;
  name: string;
  dosage: string;
  unit: string;
  route: string;
  frequencyType: MedicationFrequencyType;
  frequencyDetail?: string | null;
  timesPerDay: string[];
  startDate: string;
  endDate?: string | null;
  instructions?: string | null;
  source: CareMedicationSourceType;
  orderSourceText?: string | null;
}

export interface UpdateCarePlanMedicationItemDto extends CreateCarePlanMedicationItemDto {
  status: CareMedicationStatus;
}

export interface ConfirmCarePlanMedicationDto {
  orderSourceText: string;
}

export interface LinkCarePlanMedicationDto {
  createIfMissing: boolean;
  form?: string | null;
  totalQuantity?: number | null;
  doseQuantity?: number | null;
  alertLimit?: number | null;
  gracePeriodMinutes?: number | null;
}

// ======================= پایش علائم حیاتی =======================

export interface CarePlanVitalMonitor {
  id: number;
  carePlanId: number;
  metric: CareVitalMetric;
  isEnabled: boolean;
  frequencyPerDay?: number | null;
  alertLowerBound?: number | null;
  alertUpperBound?: number | null;
  alertInstruction?: string | null;
  orderSourceText?: string | null;
  orderedByUserId?: string | null;
  createdAtUtc: string;
}

export interface UpsertCarePlanVitalMonitorDto {
  metric: CareVitalMetric;
  isEnabled: boolean;
  frequencyPerDay?: number | null;
  alertLowerBound?: number | null;
  alertUpperBound?: number | null;
  alertInstruction?: string | null;
  orderSourceText?: string | null;
}

export interface CareVitalReading {
  id: number;
  metric: CareVitalMetric;
  primaryValue?: number | null;
  secondaryValue?: number | null;
  unit?: string | null;
  note?: string | null;
  recordedByName?: string | null;
  measuredAt: string;
  recordedAt: string;
}

// ======================= داشبورد =======================

export interface CarePlanDashboardQuery {
  patientId?: number | null;
  caregiverId?: string | null;
  categoryId?: number | null;
  date?: string | null;
}

export interface CareTaskTimelineItem {
  occurrenceId: number;
  careTaskId: number;
  taskTitle: string;
  categoryTitle: string;
  careRecipientId: number;
  careRecipientName: string;
  scheduledForUtc: string;
  status: CareTaskStatus;
  priority: CareTaskPriority;
  approvalStatus: CareApprovalStatus;
  assignedToUserId?: string | null;
  assignedToName?: string | null;
  isOverdue: boolean;
}

export interface CarePlanDashboardSummary {
  date: string;
  totalTasks: number;
  completedTasks: number;
  remainingTasks: number;
  overdueTasks: number;
  pendingApprovalTasks: number;
  inProgressTasks: number;
  skippedTasks: number;
  progressPercent: number;
  timeline: CareTaskTimelineItem[];
}

export interface CarePlanProgressPoint {
  date: string;
  totalTasks: number;
  completedTasks: number;
  skippedTasks: number;
  missedTasks: number;
  progressPercent: number;
}

export interface CarePlanProgressReport {
  carePlanId: number;
  planTitle: string;
  from: string;
  to: string;
  overallProgressPercent: number;
  points: CarePlanProgressPoint[];
}

// ======================= پورتال بیمار/خانواده =======================

export interface PortalCareGoal {
  id: number;
  title: string;
  description: string;
  type: CareGoalType;
  status: CareGoalStatus;
  metricName?: string | null;
  targetValue?: string | null;
}

export interface PortalCareTask {
  occurrenceId: number;
  title: string;
  categoryTitle: string;
  scheduledForUtc: string;
  status: CareTaskStatus;
  completedAtUtc?: string | null;
  advice?: string | null;
  /** نام مسئول اجرای اقدام (در صورت تخصیص یافتن). */
  assignedToName?: string | null;
  /** اولویت اقدام؛ برای برجسته‌سازی موارد مهم. */
  priority?: CareTaskPriority;
  /** آیا زمان مقرر گذشته و اقدام هنوز انجام نشده است؟ */
  isOverdue?: boolean;
}

export interface PortalCarePlan {
  id: number;
  title: string;
  description: string;
  status: CarePlanStatus;
  version: number;
  startDate: string;
  endDate?: string | null;
  primaryCaregiverName?: string | null;
  progressPercent: number;
  goals: PortalCareGoal[];
  todayTasks: PortalCareTask[];
}

export interface PortalCarePlanDaily {
  date: string;
  totalTasks: number;
  completedTasks: number;
  remainingTasks: number;
  progressPercent: number;
  tasks: PortalCareTask[];
}

export interface PortalAdvice {
  title: string;
  advice: string;
  categoryTitle: string;
  recordedAtUtc: string;
}
