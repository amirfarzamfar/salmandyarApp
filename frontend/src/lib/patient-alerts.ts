// شمارشی‌ها، برچسب‌های فارسی و گزینه‌های انتخاب برای ماژول «هشدار و اعلان بیمار».

export enum SourceType {
  VitalSign = 0,
  Medication = 1,
  CarePlan = 2,
  Custom = 3,
}

export enum AlertMetric {
  SystolicBP = 0,
  DiastolicBP = 1,
  MAP = 2,
  PulseRate = 3,
  RespiratoryRate = 4,
  BodyTemperature = 5,
  OxygenSaturation = 6,
  BloodSugar = 7,
  Weight = 8,
  GlasgowComaScale = 9,
}

export enum ComparisonOperator {
  GreaterThan = 0,
  LessThan = 1,
  GreaterOrEqual = 2,
  LessOrEqual = 3,
  OutsideRange = 4,
  InsideRange = 5,
  ChangeFromBaseline = 6,
  TrendChange = 7,
}

export enum Severity {
  Info = 0,
  Low = 1,
  Medium = 2,
  High = 3,
  Critical = 4,
}

export enum NotificationChannel {
  InApp = 0,
  Sms = 1,
  Email = 2,
  Bale = 3,
}

export enum Relationship {
  Patient = 0,
  FamilyMember = 1,
  ResponsibleNurse = 2,
  Caregiver = 3,
  HeadNurse = 4,
  Physician = 5,
  OrganizationManager = 6,
  Other = 7,
}

export enum ConsentStatus {
  Unknown = 0,
  Granted = 1,
  Denied = 2,
  Revoked = 3,
}

export enum AlertEventStatus {
  Open = 0,
  Acknowledged = 1,
  Escalated = 2,
  Resolved = 3,
  Expired = 4,
}

export enum DeliveryStatus {
  Pending = 0,
  Queued = 1,
  Succeeded = 2,
  Failed = 3,
  Skipped = 4,
}

export enum ApprovalStatus {
  Draft = 0,
  PendingApproval = 1,
  Approved = 2,
  Retired = 3,
}

export enum TemplateCategory {
  General = 0,
  Elderly = 1,
  Diabetes = 2,
  Hypertension = 3,
  Respiratory = 4,
  PostOperative = 5,
  Organization = 6,
  Custom = 7,
}

export enum MessageCategory {
  VitalSignAlert = 0,
  MedicationAlert = 1,
  CarePlanAlert = 2,
  Reminder = 3,
  CareTeamNotice = 4,
  FamilyMessage = 5,
  Custom = 6,
}

export const sourceTypeLabels: Record<number, string> = {
  0: 'علائم حیاتی',
  1: 'دارو',
  2: 'برنامه مراقبتی',
  3: 'سفارشی',
};

export const metricLabels: Record<number, string> = {
  0: 'فشار خون سیستول',
  1: 'فشار خون دیاستول',
  2: 'فشار خون متوسط (MAP)',
  3: 'ضربان قلب',
  4: 'تعداد تنفس',
  5: 'دمای بدن',
  6: 'اشباع اکسیژن (SpO2)',
  7: 'قند خون',
  8: 'وزن',
  9: 'سطح هوشیاری (GCS)',
};

export const metricUnits: Record<number, string> = {
  0: 'mmHg',
  1: 'mmHg',
  2: 'mmHg',
  3: 'bpm',
  4: '/min',
  5: '°C',
  6: '%',
  7: 'mg/dL',
  8: 'kg',
  9: '',
};

export const comparisonOperatorLabels: Record<number, string> = {
  0: 'بزرگ‌تر از',
  1: 'کوچک‌تر از',
  2: 'بزرگ‌تر یا مساوی',
  3: 'کوچک‌تر یا مساوی',
  4: 'خارج از بازه',
  5: 'داخل بازه',
  6: 'تغییر نسبت به پایه',
  7: 'تغییر روند',
};

export const severityLabels: Record<number, string> = {
  0: 'اطلاع',
  1: 'کم',
  2: 'متوسط',
  3: 'بالا',
  4: 'بحرانی',
};

export const severityBadgeClasses: Record<number, string> = {
  0: 'border-slate-200 bg-slate-50 text-slate-600',
  1: 'border-sky-200 bg-sky-50 text-sky-700',
  2: 'border-amber-200 bg-amber-50 text-amber-700',
  3: 'border-orange-200 bg-orange-50 text-orange-700',
  4: 'border-red-200 bg-red-50 text-red-700',
};

export const channelLabels: Record<number, string> = {
  0: 'درون‌برنامه',
  1: 'پیامک',
  2: 'ایمیل',
  3: 'بله',
};

export const relationshipLabels: Record<number, string> = {
  0: 'خود بیمار',
  1: 'عضو خانواده',
  2: 'پرستار مسئول',
  3: 'مراقب',
  4: 'سرپرستار',
  5: 'پزشک',
  6: 'مدیر سازمان',
  7: 'سایر',
};

export const consentStatusLabels: Record<number, string> = {
  0: 'نامشخص',
  1: 'داده‌شده',
  2: 'رد‌شده',
  3: 'لغو‌شده',
};

export const consentStatusBadgeClasses: Record<number, string> = {
  0: 'border-slate-200 bg-slate-50 text-slate-600',
  1: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  2: 'border-red-200 bg-red-50 text-red-700',
  3: 'border-amber-200 bg-amber-50 text-amber-700',
};

export const eventStatusLabels: Record<number, string> = {
  0: 'باز',
  1: 'تأیید‌شده',
  2: 'ارجاع‌شده',
  3: 'حل‌شده',
  4: 'منقضی',
};

export const eventStatusBadgeClasses: Record<number, string> = {
  0: 'border-red-200 bg-red-50 text-red-700',
  1: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  2: 'border-orange-200 bg-orange-50 text-orange-700',
  3: 'border-sky-200 bg-sky-50 text-sky-700',
  4: 'border-slate-200 bg-slate-50 text-slate-500',
};

export const deliveryStatusLabels: Record<number, string> = {
  0: 'در انتظار',
  1: 'در صف',
  2: 'موفق',
  3: 'ناموفق',
  4: 'نادیده‌گرفته',
};

export const deliveryStatusBadgeClasses: Record<number, string> = {
  0: 'border-slate-200 bg-slate-50 text-slate-600',
  1: 'border-sky-200 bg-sky-50 text-sky-700',
  2: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  3: 'border-red-200 bg-red-50 text-red-700',
  4: 'border-slate-200 bg-slate-50 text-slate-400',
};

export const approvalStatusLabels: Record<number, string> = {
  0: 'پیش‌نویس',
  1: 'در انتظار تأیید',
  2: 'تأیید‌شده',
  3: 'بازنشسته',
};

export const approvalStatusBadgeClasses: Record<number, string> = {
  0: 'border-slate-200 bg-slate-50 text-slate-600',
  1: 'border-amber-200 bg-amber-50 text-amber-700',
  2: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  3: 'border-slate-200 bg-slate-50 text-slate-400',
};

export const templateCategoryLabels: Record<number, string> = {
  0: 'عمومی',
  1: 'سالمندان',
  2: 'دیابت',
  3: 'فشار خون',
  4: 'تنفسی',
  5: 'پس از عمل',
  6: 'سازمانی',
  7: 'سفارشی',
};

export const messageCategoryLabels: Record<number, string> = {
  0: 'هشدار علائم حیاتی',
  1: 'هشدار دارویی',
  2: 'هشدار برنامه مراقبتی',
  3: 'یادآور',
  4: 'اطلاع به تیم مراقبت',
  5: 'پیام خانواده',
  6: 'سفارشی',
};

/** گزینه‌های قابل استفاده در فرم‌ها (value/label). */
export function enumOptions(labels: Record<number, string>): { value: number; label: string }[] {
  return Object.entries(labels)
    .map(([value, label]) => ({ value: Number(value), label }))
    .sort((a, b) => a.value - b.value);
}

export const sourceTypeOptions = enumOptions(sourceTypeLabels);
export const metricOptions = enumOptions(metricLabels);
export const comparisonOperatorOptions = enumOptions(comparisonOperatorLabels);
export const severityOptions = enumOptions(severityLabels);
export const channelOptions = enumOptions(channelLabels);
export const relationshipOptions = enumOptions(relationshipLabels);
export const consentStatusOptions = enumOptions(consentStatusLabels);
export const eventStatusOptions = enumOptions(eventStatusLabels);
export const deliveryStatusOptions = enumOptions(deliveryStatusLabels);
export const approvalStatusOptions = enumOptions(approvalStatusLabels);
export const templateCategoryOptions = enumOptions(templateCategoryLabels);
export const messageCategoryOptions = enumOptions(messageCategoryLabels);

export function labelOf(map: Record<number, string>, value: number | null | undefined): string {
  if (value === null || value === undefined) return '—';
  return map[value] ?? '—';
}

export function channelShortLabel(channel: number): string {
  switch (channel) {
    case NotificationChannel.InApp:
      return 'درون‌برنامه';
    case NotificationChannel.Sms:
      return 'پیامک';
    case NotificationChannel.Email:
      return 'ایمیل';
    case NotificationChannel.Bale:
      return 'بله';
    default:
      return '—';
  }
}

/**
 * رویدادهای قابل انتخاب برای هر نوع هشدار. تنها رویدادهایی که موتور هشدار
 * واقعاً پشتیبانی می‌کند در این فهرست آمده‌اند تا قاعده‌ی بدون عملکرد ساخته نشود.
 */
export interface AlertEventOption {
  value: string;
  label: string;
}

export const vitalSignEventKey = 'vital_sign';

export const medicationEventOptions: AlertEventOption[] = [
  { value: 'medication_missed_dose', label: 'عدم مصرف دارو / عدم ثبت دوز' },
];

export const carePlanEventOptions: AlertEventOption[] = [
  { value: 'care_plan_task_overdue', label: 'تأخیر یا انجام‌نشدن وظیفه' },
  { value: 'care_plan_task_skipped', label: 'رد یا نادیده‌گرفتن وظیفه' },
];

export const customEventOptions: AlertEventOption[] = [
  { value: 'custom_message', label: 'پیام اختصاصی به بیمار یا خانواده' },
];

/** گزینه‌های رویداد متناسب با یک نوع منبع هشدار. */
export function eventOptionsForSource(sourceType: SourceType): AlertEventOption[] {
  switch (sourceType) {
    case SourceType.Medication:
      return medicationEventOptions;
    case SourceType.CarePlan:
      return carePlanEventOptions;
    case SourceType.Custom:
      return customEventOptions;
    default:
      return [];
  }
}

