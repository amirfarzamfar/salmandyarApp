// انواع «برنامه‌ریزی هوشمند مراقبت» — مطابق DTOهای بک‌اند (CamelCase).
// Enumها عددی هستند (بک‌اند بدون JsonStringEnumConverter سریالایز می‌شود).
// توجه: مقادیر عددی باید با Salmandyar.Domain.Enums هم‌تراز بمانند.

import { CareLevel } from "@/types/patient";
import { CareTaskOutputType, CareTaskPriority, CareTaskRecurrenceType } from "@/types/care-plan";

// ======================= Enumها =======================

/** نوع پیشنهاد هوشمند. */
export enum CareRecommendationType {
  TemplateSuggestion = 0,
  ActionSuggestion = 1,
  MonitoringNeed = 2,
  MissingAction = 3,
  VitalTrend = 4,
  LabChange = 5,
  MobilityReview = 6,
  FallRiskReview = 7,
  SkinWoundReview = 8,
  PlanReview = 9,
  DataConflict = 10,
}

/** اولویت بررسی پیشنهاد (نه شدت بالینی). */
export enum CareRecommendationSeverity {
  Info = 0,
  Low = 1,
  Medium = 2,
  High = 3,
  Critical = 4,
}

/** وضعیت رسیدگی پرستار به پیشنهاد. */
export enum CareRecommendationStatus {
  New = 0,
  Acknowledged = 1,
  Accepted = 2,
  Dismissed = 3,
}

/** مبنای تولید پیشنهاد. */
export enum CareRecommendationSource {
  Rule = 0,
  Template = 1,
}

// ======================= بانک اقدامات =======================

export interface CareActionDefinitionQuery {
  search?: string | null;
  categoryId?: number | null;
  includeInactive?: boolean;
  onlySystem?: boolean;
}

export interface CareActionDefinition {
  id: number;
  code: string;
  categoryId: number;
  categoryTitle: string;
  categoryIconKey?: string | null;
  title: string;
  description?: string | null;
  goal?: string | null;
  /** ساعت پیش‌فرض به فرمت «HH:mm». */
  defaultScheduledTime?: string | null;
  defaultFrequencyPerDay?: number | null;
  defaultRecurrenceType: CareTaskRecurrenceType;
  defaultPriority: CareTaskPriority;
  defaultAssignedRole?: string | null;
  recordingCriteria?: string | null;
  alertCondition?: string | null;
  recommendedOutputType: CareTaskOutputType;
  requiresEvidence: boolean;
  isVisibleToPatient: boolean;
  isSystem: boolean;
  isActive: boolean;
  sortOrder: number;
}

export interface CreateCareActionDefinitionDto {
  code?: string | null;
  categoryId: number;
  title: string;
  description?: string | null;
  goal?: string | null;
  defaultScheduledTime?: string | null;
  defaultFrequencyPerDay?: number | null;
  defaultRecurrenceType: CareTaskRecurrenceType;
  defaultPriority: CareTaskPriority;
  defaultAssignedRole?: string | null;
  recordingCriteria?: string | null;
  alertCondition?: string | null;
  recommendedOutputType: CareTaskOutputType;
  requiresEvidence: boolean;
  isVisibleToPatient: boolean;
  sortOrder?: number | null;
}

export interface UpdateCareActionDefinitionDto extends Omit<CreateCareActionDefinitionDto, "code"> {
  isActive: boolean;
}

// ======================= کتابخانه تمپلیت‌ها =======================

export interface CarePlanTemplateQuery {
  search?: string | null;
  tag?: string | null;
  includeInactive?: boolean;
}

export interface CarePlanTemplateSummary {
  id: number;
  code: string;
  title: string;
  description?: string | null;
  conditionTags: string[];
  targetAgeMin?: number | null;
  targetAgeMax?: number | null;
  targetCareLevel?: CareLevel | null;
  isSystem: boolean;
  isActive: boolean;
  version: number;
  sortOrder: number;
  itemsCount: number;
}

export interface CarePlanTemplateItem {
  id: number;
  actionDefinitionId?: number | null;
  actionCode?: string | null;
  categoryId: number;
  categoryTitle: string;
  title: string;
  instructions?: string | null;
  goal?: string | null;
  defaultScheduledTime?: string | null;
  defaultFrequencyPerDay?: number | null;
  defaultRecurrenceType: CareTaskRecurrenceType;
  defaultPriority: CareTaskPriority;
  defaultAssignedRole?: string | null;
  recordingCriteria?: string | null;
  alertCondition?: string | null;
  outputType: CareTaskOutputType;
  requiresEvidence: boolean;
  isVisibleToPatient: boolean;
  orderIndex: number;
}

export interface CarePlanTemplate extends CarePlanTemplateSummary {
  items: CarePlanTemplateItem[];
}

export interface CarePlanTemplateItemInput {
  actionDefinitionId?: number | null;
  categoryId: number;
  title: string;
  instructions?: string | null;
  goal?: string | null;
  defaultScheduledTime?: string | null;
  defaultFrequencyPerDay?: number | null;
  defaultRecurrenceType: CareTaskRecurrenceType;
  defaultPriority: CareTaskPriority;
  defaultAssignedRole?: string | null;
  recordingCriteria?: string | null;
  alertCondition?: string | null;
  outputType: CareTaskOutputType;
  requiresEvidence: boolean;
  isVisibleToPatient: boolean;
  orderIndex: number;
}

export interface CreateCarePlanTemplateDto {
  code?: string | null;
  title: string;
  description?: string | null;
  conditionTags: string[];
  targetAgeMin?: number | null;
  targetAgeMax?: number | null;
  targetCareLevel?: CareLevel | null;
  isSystem: boolean;
  sortOrder?: number | null;
  items: CarePlanTemplateItemInput[];
}

export interface UpdateCarePlanTemplateDto extends CreateCarePlanTemplateDto {
  isActive: boolean;
}

export interface ApplyTemplateRequestDto {
  templateId: number;
  startDate?: string | null;
  endDate?: string | null;
  skipDuplicates: boolean;
  /** فهرست کدهای اقدام حذف‌شده توسط پرستار پیش از اعمال. */
  excludedActionCodes: string[];
  /** فهرست عنوان‌های حذف‌شده (برای آیتم‌های بدون کد اقدام). */
  excludedTitles: string[];
}

export interface ApplyTemplateResult {
  carePlanId: number;
  templateId: number;
  addedCount: number;
  skippedDuplicateCount: number;
  addedTitles: string[];
  skippedTitles: string[];
}

export interface SavePlanAsTemplateDto {
  title: string;
  description?: string | null;
  conditionTags: string[];
}

// ======================= موتور پیشنهاددهنده =======================

export interface CarePatientSummary {
  careRecipientId: number;
  name: string;
  age?: number | null;
  careLevel: CareLevel;
  currentStatus: string;
  primaryDiagnosis?: string | null;
  medicalHistory?: string | null;
  needs?: string | null;
  activePlanId?: number | null;
  activePlanTitle?: string | null;
  activeTasksCount: number;
  hasRecentVitals: boolean;
  hasRecentLabs: boolean;
  lastVitalAtUtc?: string | null;
  lastLabAtUtc?: string | null;
  detectedTags: string[];
}

export interface CareRecommendationEvidence {
  label: string;
  value: string;
  atUtc?: string | null;
  analysisWindow?: string | null;
}

export interface CareRecommendation {
  id: number;
  type: CareRecommendationType;
  severity: CareRecommendationSeverity;
  status: CareRecommendationStatus;
  source: CareRecommendationSource;
  ruleKey: string;
  title: string;
  reason: string;
  suggestedAction?: string | null;
  dataLimitation?: string | null;
  evidence: CareRecommendationEvidence[];
  relatedMetric?: string | null;
  relatedActionDefinitionId?: number | null;
  relatedTemplateId?: number | null;
  generatedAtUtc: string;
}

export interface CarePlanningSuggestion {
  templateId: number;
  code: string;
  title: string;
  description?: string | null;
  matchScore: number;
  matchedTags: string[];
  reason: string;
  itemsCount: number;
}

export interface CareConsultationResult {
  summary: CarePatientSummary;
  recommendations: CareRecommendation[];
  suggestedTemplates: CarePlanningSuggestion[];
  dataLimitations: string[];
  generatedAtUtc: string;
}

export interface GenerateRecommendationsDto {
  careRecipientId: number;
  carePlanId?: number | null;
  persist: boolean;
}

export interface HandleRecommendationDto {
  status: CareRecommendationStatus;
  note?: string | null;
}

// ======================= برچسب‌ها و رنگ‌ها =======================

export const recommendationTypeLabels: Record<CareRecommendationType, string> = {
  [CareRecommendationType.TemplateSuggestion]: "پیشنهاد تمپلیت",
  [CareRecommendationType.ActionSuggestion]: "پیشنهاد اقدام",
  [CareRecommendationType.MonitoringNeed]: "نیاز به پایش بیشتر",
  [CareRecommendationType.MissingAction]: "اقدام ثبت‌نشده",
  [CareRecommendationType.VitalTrend]: "روند علائم حیاتی",
  [CareRecommendationType.LabChange]: "تغییر آزمایش",
  [CareRecommendationType.MobilityReview]: "ارزیابی تحرک",
  [CareRecommendationType.FallRiskReview]: "خطر سقوط",
  [CareRecommendationType.SkinWoundReview]: "پوست و زخم",
  [CareRecommendationType.PlanReview]: "بازبینی برنامه",
  [CareRecommendationType.DataConflict]: "تناقض اطلاعات",
};

export const recommendationSeverityLabels: Record<CareRecommendationSeverity, string> = {
  [CareRecommendationSeverity.Info]: "اطلاع",
  [CareRecommendationSeverity.Low]: "کم",
  [CareRecommendationSeverity.Medium]: "متوسط",
  [CareRecommendationSeverity.High]: "بالا",
  [CareRecommendationSeverity.Critical]: "بحرانی",
};

export const recommendationSeverityClasses: Record<CareRecommendationSeverity, string> = {
  [CareRecommendationSeverity.Info]: "border-slate-200 bg-slate-50 text-slate-600",
  [CareRecommendationSeverity.Low]: "border-sky-200 bg-sky-50 text-sky-700",
  [CareRecommendationSeverity.Medium]: "border-amber-200 bg-amber-50 text-amber-700",
  [CareRecommendationSeverity.High]: "border-orange-200 bg-orange-50 text-orange-700",
  [CareRecommendationSeverity.Critical]: "border-rose-200 bg-rose-50 text-rose-700",
};

export const recommendationStatusLabels: Record<CareRecommendationStatus, string> = {
  [CareRecommendationStatus.New]: "جدید",
  [CareRecommendationStatus.Acknowledged]: "بررسی‌شده",
  [CareRecommendationStatus.Accepted]: "تأییدشده",
  [CareRecommendationStatus.Dismissed]: "رد‌شده",
};

/** ترتیب نمایش اولویت پیشنهاد (بحرانی به اطلاع). */
export const recommendationSeverityOrder: CareRecommendationSeverity[] = [
  CareRecommendationSeverity.Critical,
  CareRecommendationSeverity.High,
  CareRecommendationSeverity.Medium,
  CareRecommendationSeverity.Low,
  CareRecommendationSeverity.Info,
];
