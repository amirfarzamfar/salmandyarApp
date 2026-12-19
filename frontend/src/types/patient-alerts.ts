// انواع داده‌ی «مرکز مدیریت هشدار و ارتباطات بیمار»
// نکته: تمام مقادیر عددی به‌صورت enum عددی نگه‌داری می‌شوند و برچسب‌های فارسی
// در `@/lib/patient-alerts` تعریف شده‌اند.

import type {
  SourceType,
  AlertMetric,
  ComparisonOperator,
  Severity,
  NotificationChannel,
  Relationship,
  ConsentStatus,
  AlertEventStatus,
  DeliveryStatus,
  ApprovalStatus,
  TemplateCategory,
  MessageCategory,
} from '@/lib/patient-alerts';
import type { MedicationNotificationDto } from '@/types/medication';

/** یک بازه‌ی پایه‌ی بالینی برای یک شاخص بیمار. */
export interface BaselineRange {
  id: number;
  metric: AlertMetric;
  measurementType?: number | null;
  unit: string;
  targetLower?: number | null;
  targetUpper?: number | null;
  alertLower?: number | null;
  alertUpper?: number | null;
  criticalLower?: number | null;
  criticalUpper?: number | null;
  baselineValue?: number | null;
  isClinicallyApproved: boolean;
  approvedByUserId?: string | null;
  approvedAtUtc?: string | null;
  notes?: string | null;
}

/** تخصیص یک الگوی هشدار (سراسری/سازمانی) به این بیمار. */
export interface TemplateAssignment {
  id: number;
  templateId: number;
  templateName: string;
  category: TemplateCategory;
  priority: number;
  isActive: boolean;
  version: number;
}

/** پروفایل هشدار بیمار. */
export interface AlertProfile {
  careRecipientId: number;
  isEnabled: boolean;
  inheritOrganizationSettings: boolean;
  /** کلید کلی ارسال اعلان درون‌برنامه‌ای برای این بیمار. */
  inAppEnabled: boolean;
  /** کلید کلی ارسال پیامک برای این بیمار. */
  smsEnabled: boolean;
  /** کلید کلی ارسال ایمیل برای این بیمار. */
  emailEnabled: boolean;
  consentStatus: ConsentStatus;
  notes?: string | null;
  templateAssignments: TemplateAssignment[];
  baselineRanges: BaselineRange[];
}

/** خلاصه‌ی وضعیت مرکز هشدار برای بیمار (داشبورد مدیریتی یکپارچه). */
export interface AlertOverview {
  careRecipientId: number;
  profileExists: boolean;
  isEnabled: boolean;
  /** کلید کلی ارسال اعلان درون‌برنامه‌ای برای این بیمار. */
  inAppEnabled: boolean;
  /** کلید کلی ارسال پیامک برای این بیمار. */
  smsEnabled: boolean;
  /** کلید کلی ارسال ایمیل برای این بیمار. */
  emailEnabled: boolean;
  consentStatus: ConsentStatus;
  activeRuleCount: number;
  assignedTemplateCount: number;
  activeRecipientCount: number;
  openEventCount: number;
  /** تعداد اعلان‌های خدماتی فعال بیمار (در انتظار ارسال). */
  activeServiceNotificationCount: number;
  /** تعداد قواعد فعال هشدار علائم حیاتی. */
  activeVitalSignRuleCount: number;
  /** تعداد قواعد فعال اعلان دارو (عمومی بیمار + اختصاصی داروها). */
  activeMedicationNotificationCount: number;
  /** آیا قاعده‌ی عمومی اعلان داروی بیمار فعال است؟ */
  globalMedicationNotificationsEnabled: boolean;
  /** وضعیت کلی تنظیمات ارتباطی: unconfigured | partial | configured | disabled. */
  communicationStatus: CommunicationStatus;
  /** کانال‌های ارتباطی درگیر (نام شمارشی سرور، مثل "InApp" / "Sms" / "Email"). */
  communicationChannels: string[];
  recentEvents: AlertEvent[];
  recentDeliveries: AlertDelivery[];
  conflicts: AlertConflict[];
}

export type CommunicationStatus = 'unconfigured' | 'partial' | 'configured' | 'disabled';

/**
 * قاعده‌ی عمومی اعلان دارو برای تمام داروهای بیمار.
 * تنها برای داروهایی اعمال می‌شود که قاعده‌ی اختصاصی برای همان رویداد ندارند.
 */
export interface GlobalMedicationNotificationRule {
  careRecipientId: number;
  isEnabled: boolean;
  notifications: MedicationNotificationDto[];
  /** مهلت تاخیر مجاز پیش‌فرض (دقیقه) برای همه داروهایی که قاعده اختصاصی ندارند. */
  gracePeriodMinutes: number | null;
  /** فعال بودن «تجمیع پیامک‌های هشدار دارو»؛ داروهای هم‌بازه در یک پیامک واحد ارسال می‌شوند. */
  batchingEnabled: boolean;
  /** بازه‌ی تجمیع (دقیقه). خالی یعنی پیش‌فرض (۶۰ دقیقه). */
  batchingWindowMinutes: number | null;
  /** تأخیر ارسال (دقیقه) پس از پایان بازه‌ی تجمیع. خالی یعنی بدون تأخیر. */
  batchingDelayMinutes: number | null;
  /** قالب سفارشی پیامک تجمیعی. خالی یعنی قالب پیش‌فرض سامانه. */
  batchingTemplate: string | null;
}

/** یکی از طرف‌های درگیر در تعارض تنظیمات هشدار. */
export interface AlertConflictCandidate {
  origin: string;
  value: string;
  severity: Severity;
}

/**
 * تعارض تنظیمات هشدار — مطابق شکل واقعی پاسخ سرور
 * (`sourceType`، `metricOrEventKey`، `message`، `candidates`).
 */
export interface AlertConflict {
  sourceType: SourceType;
  metricOrEventKey?: string | null;
  message: string;
  candidates: AlertConflictCandidate[];
}

/** قانون هشدار بیمار. */
export interface AlertRule {
  id: number;
  title: string;
  sourceType: SourceType;
  eventKey: string;
  /** فقط برای قواعد علائم حیاتی مقدار دارد؛ هشدارهای دارو/مراقبتی شاخص عددی ندارند. */
  metric: AlertMetric | null;
  measurementType?: number | null;
  comparisonOperator: ComparisonOperator;
  thresholdLow?: number | null;
  thresholdHigh?: number | null;
  baselineValue?: number | null;
  unit: string;
  severity: Severity;
  sustainedMinutes?: number | null;
  confirmationCount?: number | null;
  cooldownMinutes?: number | null;
  repeatIntervalMinutes?: number | null;
  activeFromTime?: string | null;
  activeToTime?: string | null;
  channels: NotificationChannel[];
  messageTemplateId?: number | null;
  messageTemplateName?: string | null;
  isActive: boolean;
  isCriticalSafety: boolean;
  approvalStatus: ApprovalStatus;
  updatedAtUtc?: string | null;
}

/** گیرنده‌ی هشدار. */
export interface AlertRecipient {
  id: number;
  relationship: Relationship;
  userId?: string | null;
  displayName: string;
  phoneNumber?: string | null;
  email?: string | null;
  priority: number;
  escalationOrder: number;
  escalationTimeoutMinutes: number;
  allowedChannels: NotificationChannel[];
  allowedSeverities: Severity[];
  consentStatus: ConsentStatus;
  isActive: boolean;
  notes?: string | null;
}

/** یک تلاش ارسال در سطح کانال. */
export interface DeliveryAttempt {
  attemptNumber: number;
  status: DeliveryStatus;
  providerMessageId?: string | null;
  errorMessage?: string | null;
  attemptedAtUtc?: string | null;
}

/** وضعیت ارسال یک پیام در یک کانال خاص. */
export interface AlertDelivery {
  id: number;
  channel: NotificationChannel;
  status: DeliveryStatus;
  recipient?: string | null;
  recipientName?: string | null;
  subject?: string | null;
  message?: string | null;
  severity: Severity;
  attemptCount: number;
  maxAttempts: number;
  sentAtUtc?: string | null;
  failedAtUtc?: string | null;
  provider?: string | null;
  providerMessageId?: string | null;
  errorMessage?: string | null;
  createdAtUtc?: string | null;
  attempts?: DeliveryAttempt[];
}

/** رخداد هشدار (تاریخچه). */
export interface AlertEvent {
  id: number;
  careRecipientId: number;
  sourceType: SourceType;
  eventKey: string;
  /** فقط برای رخدادهای علائم حیاتی مقدار دارد. */
  metric: AlertMetric | null;
  measuredValue?: number | null;
  unit?: string | null;
  severity: Severity;
  title: string;
  message?: string | null;
  status: AlertEventStatus;
  escalationLevel?: number | null;
  triggeredAtUtc: string;
  acknowledgedAtUtc?: string | null;
  acknowledgedByUserId?: string | null;
  escalatedAtUtc?: string | null;
  resolvedAtUtc?: string | null;
  referenceId?: string | null;
  link?: string | null;
  ruleId?: number | null;
  deliveries: AlertDelivery[];
}

/** گیرنده‌ی یک پیام خانواده. */
export interface FamilyMessageRecipient {
  id: number;
  userId?: string | null;
  displayName: string;
  phoneNumber?: string | null;
  email?: string | null;
  status: DeliveryStatus;
  sentAtUtc?: string | null;
  providerMessageId?: string | null;
  errorMessage?: string | null;
}

/** پیام ارسالی به خانواده. */
export interface FamilyMessage {
  id: number;
  careRecipientId: number;
  senderUserId?: string | null;
  senderName?: string | null;
  channel: NotificationChannel;
  subject?: string | null;
  body: string;
  status: DeliveryStatus;
  scheduledAtUtc?: string | null;
  sentAtUtc?: string | null;
  errorMessage?: string | null;
  createdAtUtc?: string | null;
  recipients: FamilyMessageRecipient[];
}

/**
 * یک قلم از تاریخچه‌ی یکپارچه‌ی اعلان‌های بیمار.
 * این نما، هشدارهای موتور، پیام‌های خانواده و ارسال‌های مستقل را در یک فهرست ادغام می‌کند.
 */
export interface UnifiedHistoryItem {
  /** کلید یکتای منطقی قلم؛ مثلاً `event:12` یا `family:5` یا `delivery:9`. */
  id: string;
  /** نوع قلم: alert (هشدار) | family (پیام خانواده) | delivery (ارسال مستقل). */
  entryType: string;
  careRecipientId: number;
  title: string;
  message?: string | null;
  sourceType?: SourceType | null;
  /** توضیح انسانی منبع تولیدکننده؛ مثلاً «هشدار از تنظیمات عدم مصرف دارو در Kardex». */
  sourceLabel?: string | null;
  eventKey?: string | null;
  category: MessageCategory;
  severity?: Severity | null;
  metric?: AlertMetric | null;
  measuredValue?: number | null;
  unit?: string | null;
  recipient?: string | null;
  recipientName?: string | null;
  channel?: NotificationChannel | null;
  channels: NotificationChannel[];
  createdAtUtc: string;
  sentAtUtc?: string | null;
  deliveryStatus?: DeliveryStatus | null;
  deliveryCount: number;
  failedCount: number;
  eventStatus?: AlertEventStatus | null;
  acknowledgedByUserId?: string | null;
  acknowledgedAtUtc?: string | null;
  eventId?: number | null;
  referenceId?: string | null;
  link?: string | null;
  deliveries: AlertDelivery[];
}

/** یک قاعده‌ی شاخص درون یک الگوی هشدار (سراسری/سازمانی). */
export interface AlertTemplateItem {
  id: number;
  sourceType: SourceType;
  eventKey?: string | null;
  metric: AlertMetric;
  measurementType?: string | null;
  comparisonOperator: ComparisonOperator;
  thresholdLow?: number | null;
  thresholdHigh?: number | null;
  baselineValue?: number | null;
  unit: string;
  severity: Severity;
  sustainedMinutes: number;
  confirmationCount: number;
  cooldownMinutes: number;
  repeatIntervalMinutes?: number | null;
  alertInstruction?: string | null;
  isCriticalSafety: boolean;
  sortOrder: number;
}

/**
 * الگوی هشدار (قالب گروهی سراسری/سازمانی).
 * نکته: شکل این مدل با DTO بک‌اند (`AlertRuleTemplateDto`) هم‌راستاست؛
 * هر الگو می‌تواند چند «قاعده» (`items`) داشته باشد.
 */
export interface AlertTemplate {
  id: number;
  templateGroupKey: string;
  organizationId?: number | null;
  code: string;
  name: string;
  description?: string | null;
  category: TemplateCategory;
  diseaseTag?: string | null;
  version: number;
  isLatest: boolean;
  isActive: boolean;
  isGlobal: boolean;
  approvalStatus: ApprovalStatus;
  approvedByUserId?: string | null;
  updatedAtUtc?: string | null;
  items: AlertTemplateItem[];
}

/** الگوی متن پیام. */
export interface AlertMessageTemplate {
  id: number;
  name: string;
  category: MessageCategory;
  eventKey?: string | null;
  severity?: Severity | null;
  channel?: NotificationChannel | null;
  /** مخاطب هدف الگو؛ null یعنی برای همهٔ نقش‌ها. */
  targetRelationship?: Relationship | null;
  sourceType: SourceType;
  subject?: string | null;
  body: string;
  isGlobal: boolean;
  approvalStatus: ApprovalStatus;
  updatedAtUtc?: string | null;
}

export interface TemplateListFilters {
  category?: TemplateCategory | '';
  includeGlobal?: boolean;
}

export interface MessageTemplateListFilters {
  eventKey?: string;
  severity?: Severity | '';
  channel?: NotificationChannel | '';
  sourceType?: SourceType | '';
}
