import { safeFormatJalali, safeParseDate } from '@/lib/assignment-status';
import {
  CareApprovalStatus,
  CareGoalStatus,
  CareGoalType,
  CareMedicationStatus,
  CarePlanStatus,
  CareTaskOutputType,
  CareTaskPriority,
  CareTaskRecurrenceType,
  CareTaskStatus,
  CareVitalMetric,
  CognitiveStatus,
  ConsciousnessLevel,
  FallRiskLevel,
  MedicationFrequencyType,
  MobilityStatus,
  NutritionStatus,
  SkinRiskLevel,
} from '@/types/care-plan';

// ======================= برچسب‌های فارسی =======================

export const carePlanStatusLabels: Record<CarePlanStatus, string> = {
  [CarePlanStatus.Draft]: 'پیش‌نویس',
  [CarePlanStatus.Active]: 'فعال',
  [CarePlanStatus.Suspended]: 'متوقف',
  [CarePlanStatus.Completed]: 'تکمیل‌شده',
  [CarePlanStatus.Archived]: 'آرشیو',
};

export const carePlanStatusClasses: Record<CarePlanStatus, string> = {
  [CarePlanStatus.Draft]: 'bg-slate-100 text-slate-700 border-slate-200',
  [CarePlanStatus.Active]: 'bg-teal-100 text-teal-800 border-teal-200',
  [CarePlanStatus.Suspended]: 'bg-amber-100 text-amber-800 border-amber-200',
  [CarePlanStatus.Completed]: 'bg-blue-100 text-blue-800 border-blue-200',
  [CarePlanStatus.Archived]: 'bg-gray-100 text-gray-600 border-gray-200',
};

export const careTaskStatusLabels: Record<CareTaskStatus, string> = {
  [CareTaskStatus.Pending]: 'در انتظار',
  [CareTaskStatus.InProgress]: 'در حال انجام',
  [CareTaskStatus.Completed]: 'انجام‌شده',
  [CareTaskStatus.Skipped]: 'رد‌شده',
  [CareTaskStatus.Cancelled]: 'لغو‌شده',
};

export const careTaskStatusClasses: Record<CareTaskStatus, string> = {
  [CareTaskStatus.Pending]: 'bg-slate-100 text-slate-700 border-slate-200',
  [CareTaskStatus.InProgress]: 'bg-sky-100 text-sky-800 border-sky-200',
  [CareTaskStatus.Completed]: 'bg-teal-100 text-teal-800 border-teal-200',
  [CareTaskStatus.Skipped]: 'bg-amber-100 text-amber-800 border-amber-200',
  [CareTaskStatus.Cancelled]: 'bg-rose-100 text-rose-800 border-rose-200',
};

export const careTaskPriorityLabels: Record<CareTaskPriority, string> = {
  [CareTaskPriority.Low]: 'کم',
  [CareTaskPriority.Normal]: 'عادی',
  [CareTaskPriority.High]: 'بالا',
  [CareTaskPriority.Urgent]: 'فوری',
};

export const careTaskPriorityClasses: Record<CareTaskPriority, string> = {
  [CareTaskPriority.Low]: 'bg-slate-100 text-slate-600 border-slate-200',
  [CareTaskPriority.Normal]: 'bg-blue-50 text-blue-700 border-blue-200',
  [CareTaskPriority.High]: 'bg-orange-100 text-orange-800 border-orange-200',
  [CareTaskPriority.Urgent]: 'bg-rose-100 text-rose-800 border-rose-200',
};

export const careApprovalStatusLabels: Record<CareApprovalStatus, string> = {
  [CareApprovalStatus.NotRequired]: 'نیاز به تأیید ندارد',
  [CareApprovalStatus.Pending]: 'در انتظار تأیید',
  [CareApprovalStatus.Approved]: 'تأیید‌شده',
  [CareApprovalStatus.Rejected]: 'رد‌شده',
};

export const careApprovalStatusClasses: Record<CareApprovalStatus, string> = {
  [CareApprovalStatus.NotRequired]: 'bg-slate-50 text-slate-500 border-slate-200',
  [CareApprovalStatus.Pending]: 'bg-amber-100 text-amber-800 border-amber-200',
  [CareApprovalStatus.Approved]: 'bg-teal-100 text-teal-800 border-teal-200',
  [CareApprovalStatus.Rejected]: 'bg-rose-100 text-rose-800 border-rose-200',
};

export const recurrenceTypeLabels: Record<CareTaskRecurrenceType, string> = {
  [CareTaskRecurrenceType.Once]: 'یک‌بار',
  [CareTaskRecurrenceType.Daily]: 'روزانه',
  [CareTaskRecurrenceType.Weekly]: 'هفتگی',
  [CareTaskRecurrenceType.Monthly]: 'ماهانه',
  [CareTaskRecurrenceType.SelectedWeekDays]: 'روزهای انتخابی هفته',
};

export const outputTypeLabels: Record<CareTaskOutputType, string> = {
  [CareTaskOutputType.None]: 'بدون خروجی',
  [CareTaskOutputType.Number]: 'مقدار عددی',
  [CareTaskOutputType.Text]: 'متن',
  [CareTaskOutputType.Image]: 'تصویر',
  [CareTaskOutputType.File]: 'فایل',
  [CareTaskOutputType.Multiple]: 'چندگانه',
};

export const vitalMetricLabels: Record<CareVitalMetric, string> = {
  [CareVitalMetric.BloodPressure]: 'فشار خون',
  [CareVitalMetric.PulseRate]: 'ضربان قلب',
  [CareVitalMetric.BodyTemperature]: 'دمای بدن',
  [CareVitalMetric.RespiratoryRate]: 'تعداد تنفس',
  [CareVitalMetric.SpO2]: 'اشباع اکسیژن (SpO2)',
  [CareVitalMetric.BloodSugar]: 'قند خون',
  [CareVitalMetric.Weight]: 'وزن',
  [CareVitalMetric.FluidIntake]: 'میزان مایعات دریافتی',
};

export const goalTypeLabels: Record<CareGoalType, string> = {
  [CareGoalType.ShortTerm]: 'کوتاه‌مدت',
  [CareGoalType.LongTerm]: 'بلندمدت',
};

export const goalStatusLabels: Record<CareGoalStatus, string> = {
  [CareGoalStatus.NotStarted]: 'شروع‌نشده',
  [CareGoalStatus.InProgress]: 'در جریان',
  [CareGoalStatus.Achieved]: 'محقق‌شده',
  [CareGoalStatus.NotAchieved]: 'محقق‌نشده',
  [CareGoalStatus.Cancelled]: 'لغو‌شده',
};

export const medicationStatusLabels: Record<CareMedicationStatus, string> = {
  [CareMedicationStatus.Active]: 'فعال',
  [CareMedicationStatus.Discontinued]: 'قطع‌شده',
  [CareMedicationStatus.Completed]: 'تکمیل‌شده',
};

export const medicationFrequencyLabels: Record<MedicationFrequencyType, string> = {
  [MedicationFrequencyType.Daily]: 'روزانه',
  [MedicationFrequencyType.Weekly]: 'هفتگی',
  [MedicationFrequencyType.PRN]: 'در صورت نیاز (PRN)',
  [MedicationFrequencyType.Interval]: 'هر چند ساعت',
  [MedicationFrequencyType.SpecificDays]: 'روزهای مشخص',
};

export const consciousnessLabels: Record<ConsciousnessLevel, string> = {
  [ConsciousnessLevel.Alert]: 'هوشیار',
  [ConsciousnessLevel.Drowsy]: 'خواب‌آلود',
  [ConsciousnessLevel.Confused]: 'گیج',
  [ConsciousnessLevel.Stuporous]: 'بی‌حال',
  [ConsciousnessLevel.Comatose]: 'کما',
};

export const mobilityLabels: Record<MobilityStatus, string> = {
  [MobilityStatus.Independent]: 'مستقل',
  [MobilityStatus.NeedsAssistance]: 'نیازمند کمک',
  [MobilityStatus.WheelchairBound]: 'وابسته به ویلچر',
  [MobilityStatus.BedBound]: 'بستری (وابسته به تخت)',
};

export const fallRiskLabels: Record<FallRiskLevel, string> = {
  [FallRiskLevel.Low]: 'کم',
  [FallRiskLevel.Moderate]: 'متوسط',
  [FallRiskLevel.High]: 'بالا',
};

export const nutritionLabels: Record<NutritionStatus, string> = {
  [NutritionStatus.Normal]: 'طبیعی',
  [NutritionStatus.AtRisk]: 'در معرض خطر',
  [NutritionStatus.Malnourished]: 'سوءتغذیه',
  [NutritionStatus.NPO]: 'منع دهانی (NPO)',
};

export const skinRiskLabels: Record<SkinRiskLevel, string> = {
  [SkinRiskLevel.Low]: 'کم',
  [SkinRiskLevel.Moderate]: 'متوسط',
  [SkinRiskLevel.High]: 'بالا',
  [SkinRiskLevel.HasWound]: 'دارای زخم',
};

export const cognitiveLabels: Record<CognitiveStatus, string> = {
  [CognitiveStatus.Normal]: 'طبیعی',
  [CognitiveStatus.MildImpairment]: 'اختلال خفیف',
  [CognitiveStatus.ModerateImpairment]: 'اختلال متوسط',
  [CognitiveStatus.SevereImpairment]: 'اختلال شدید',
  [CognitiveStatus.Delirium]: 'دلیریوم',
};

export const weekDayLabels: Record<string, string> = {
  Saturday: 'شنبه',
  Sunday: 'یکشنبه',
  Monday: 'دوشنبه',
  Tuesday: 'سه‌شنبه',
  Wednesday: 'چهارشنبه',
  Thursday: 'پنجشنبه',
  Friday: 'جمعه',
};

export const WEEK_DAYS = [
  'Saturday',
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
] as const;

// ======================= ابزارهای ایمن تاریخ =======================

/** نمایش تاریخ و ساعت با فرمت جلالی؛ در صورت مقدار نامعتبر «—» برمی‌گرداند. */
export function formatCareDateTime(value?: string | null): string {
  return safeFormatJalali(safeParseDate(value), 'yyyy/MM/dd - HH:mm');
}

/** نمایش فقط تاریخ جلالی. */
export function formatCareDate(value?: string | null): string {
  return safeFormatJalali(safeParseDate(value), 'yyyy/MM/dd');
}

/** نمایش فقط ساعت محلی (جلالی/۲۴ساعته). */
export function formatCareTime(value?: string | null): string {
  return safeFormatJalali(safeParseDate(value), 'HH:mm', '—');
}

/**
 * ترکیب تاریخ و ساعت به یک ISO string.
 * @param dateValue مقدار تاریخ (ISO یا yyyy-MM-dd)
 * @param timeValue ساعت به فرمت HH:mm
 */
export function combineDateAndTime(dateValue?: string | null, timeValue?: string | null): string | null {
  if (!dateValue) return null;
  const base = dateValue.length <= 10 ? `${dateValue}T00:00:00` : dateValue;
  const parsed = safeParseDate(base);
  if (!parsed) return null;
  if (timeValue && /^\d{1,2}:\d{2}/.test(timeValue)) {
    const [h, m] = timeValue.split(':');
    parsed.setHours(Number(h), Number(m), 0, 0);
  }
  return parsed.toISOString();
}

/** استخراج «HH:mm» از یک مقدار تاریخ/ساعت. */
export function extractTime(value?: string | null): string {
  const d = safeParseDate(value);
  if (!d) return '08:00';
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

/** تبدیل مقدار ISO به فرمت ورودی تاریخ میلادی (yyyy-MM-dd) برای input/datepicker. */
export function toDateInput(value?: string | null): string {
  const d = safeParseDate(value);
  if (!d) return '';
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/** نمایش سرریز نام بیمار در صورت خالی‌بودن. */
export function displayOrDash(value?: string | null): string {
  return value && value.trim().length > 0 ? value : '—';
}
