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
  consentStatus: ConsentStatus;
  notes?: string | null;
  templateAssignments: TemplateAssignment[];
  baselineRanges: BaselineRange[];
}

/** خلاصه‌ی وضعیت مرکز هشدار برای بیمار. */
export interface AlertOverview {
  careRecipientId: number;
  profileExists: boolean;
  isEnabled: boolean;
  consentStatus: ConsentStatus;
  activeRuleCount: number;
  assignedTemplateCount: number;
  activeRecipientCount: number;
  openEventCount: number;
  recentEvents: AlertEvent[];
  recentDeliveries: AlertDelivery[];
  conflicts: AlertConflict[];
}

export interface AlertConflict {
  id: string;
  severity: Severity;
  title: string;
  description?: string | null;
  relatedRuleId?: number | null;
}

/** قانون هشدار بیمار. */
export interface AlertRule {
  id: number;
  title: string;
  sourceType: SourceType;
  eventKey: string;
  metric: AlertMetric;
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
  metric: AlertMetric;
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

/** الگوی هشدار (قالب گروهی سراسری/سازمانی). */
export interface AlertTemplate {
  id: number;
  groupKey: string;
  name: string;
  description?: string | null;
  category: TemplateCategory;
  sourceType: SourceType;
  eventKey?: string | null;
  metric?: AlertMetric | null;
  unit?: string | null;
  lowerBound?: number | null;
  upperBound?: number | null;
  criticalLower?: number | null;
  criticalUpper?: number | null;
  version: number;
  isGlobal: boolean;
  approvalStatus: ApprovalStatus;
  updatedAtUtc?: string | null;
}

/** الگوی متن پیام. */
export interface AlertMessageTemplate {
  id: number;
  name: string;
  category: MessageCategory;
  eventKey?: string | null;
  severity?: Severity | null;
  channel?: NotificationChannel | null;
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
