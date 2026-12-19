// داده‌ی نمایشی (Demo) — زمانی استفاده می‌شود که درخواست به سرویس واقعی ناموفق باشد
// تا کل رابط کاربری قابل نمایش و آزمایش باشد.

import {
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
import type {
  AlertProfile,
  AlertOverview,
  AlertRule,
  AlertRecipient,
  AlertEvent,
  AlertDelivery,
  FamilyMessage,
  UnifiedHistoryItem,
  AlertTemplate,
  AlertMessageTemplate,
  BaselineRange,
} from '@/types/patient-alerts';

const hoursAgo = (h: number) => new Date(Date.now() - h * 3600_000).toISOString();
const daysAgo = (d: number) => new Date(Date.now() - d * 86_400_000).toISOString();

export function mockProfile(patientId: number): AlertProfile {
  return {
    careRecipientId: patientId,
    isEnabled: true,
    inheritOrganizationSettings: true,
    inAppEnabled: true,
    smsEnabled: true,
    emailEnabled: true,
    consentStatus: ConsentStatus.Granted,
    notes: 'بیمار با فشار خون بالا و دیابت نوع ۲ — پایش روزانه علائم حیاتی.',
    templateAssignments: [
      {
        id: 501,
        templateId: 12,
        templateName: 'پایش فشار خون سالمندان',
        category: TemplateCategory.Hypertension,
        priority: 1,
        isActive: true,
        version: 3,
      },
      {
        id: 502,
        templateId: 18,
        templateName: 'کنترل قند خون دیابت',
        category: TemplateCategory.Diabetes,
        priority: 2,
        isActive: true,
        version: 2,
      },
    ],
    baselineRanges: mockBaselineRanges(),
  };
}

export function mockBaselineRanges(): BaselineRange[] {
  return [
    {
      id: 1,
      metric: AlertMetric.SystolicBP,
      measurementType: null,
      unit: 'mmHg',
      targetLower: 100,
      targetUpper: 140,
      alertLower: 90,
      alertUpper: 160,
      criticalLower: 80,
      criticalUpper: 180,
      baselineValue: 125,
      isClinicallyApproved: true,
      approvedByUserId: 'dr-1',
      approvedAtUtc: daysAgo(12),
      notes: 'تصویب‌شده توسط پزشک معالج',
    },
    {
      id: 2,
      metric: AlertMetric.DiastolicBP,
      measurementType: null,
      unit: 'mmHg',
      targetLower: 60,
      targetUpper: 90,
      alertLower: 55,
      alertUpper: 100,
      criticalLower: 50,
      criticalUpper: 110,
      baselineValue: 82,
      isClinicallyApproved: true,
      approvedByUserId: 'dr-1',
      approvedAtUtc: daysAgo(12),
    },
    {
      id: 3,
      metric: AlertMetric.BloodSugar,
      measurementType: 0,
      unit: 'mg/dL',
      targetLower: 70,
      targetUpper: 180,
      alertLower: 60,
      alertUpper: 250,
      criticalLower: 50,
      criticalUpper: 300,
      baselineValue: 140,
      isClinicallyApproved: false,
      approvedByUserId: null,
      approvedAtUtc: null,
      notes: 'نیازمند تأیید بالینی',
    },
    {
      id: 4,
      metric: AlertMetric.OxygenSaturation,
      measurementType: null,
      unit: '%',
      targetLower: 94,
      targetUpper: 100,
      alertLower: 92,
      alertUpper: null,
      criticalLower: 88,
      criticalUpper: null,
      baselineValue: 97,
      isClinicallyApproved: true,
      approvedByUserId: 'dr-1',
      approvedAtUtc: daysAgo(10),
    },
  ];
}

export function mockRules(): AlertRule[] {
  return [
    {
      id: 101,
      title: 'فشار سیستول بالا',
      sourceType: SourceType.VitalSign,
      eventKey: 'vital.systolic.high',
      metric: AlertMetric.SystolicBP,
      comparisonOperator: ComparisonOperator.GreaterOrEqual,
      thresholdHigh: 160,
      thresholdLow: null,
      baselineValue: 125,
      unit: 'mmHg',
      severity: Severity.High,
      sustainedMinutes: 5,
      confirmationCount: 2,
      cooldownMinutes: 60,
      repeatIntervalMinutes: 30,
      activeFromTime: '00:00',
      activeToTime: '23:59',
      channels: [NotificationChannel.InApp, NotificationChannel.Sms],
      messageTemplateId: 9001,
      messageTemplateName: 'هشدار فشار خون بالا',
      isActive: true,
      isCriticalSafety: false,
      approvalStatus: ApprovalStatus.Approved,
      updatedAtUtc: daysAgo(4),
    },
    {
      id: 102,
      title: 'افت اشباع اکسیژن',
      sourceType: SourceType.VitalSign,
      eventKey: 'vital.spo2.low',
      metric: AlertMetric.OxygenSaturation,
      comparisonOperator: ComparisonOperator.LessThan,
      thresholdLow: 92,
      thresholdHigh: null,
      baselineValue: 97,
      unit: '%',
      severity: Severity.Critical,
      sustainedMinutes: 2,
      confirmationCount: 1,
      cooldownMinutes: 15,
      repeatIntervalMinutes: 10,
      channels: [NotificationChannel.InApp, NotificationChannel.Sms, NotificationChannel.Email],
      messageTemplateId: 9002,
      messageTemplateName: 'هشدار بحرانی افت اکسیژن',
      isActive: true,
      isCriticalSafety: true,
      approvalStatus: ApprovalStatus.Approved,
      updatedAtUtc: daysAgo(2),
    },
    {
      id: 103,
      title: 'قند خون ناشتای بالا',
      sourceType: SourceType.VitalSign,
      eventKey: 'vital.glucose.high',
      metric: AlertMetric.BloodSugar,
      comparisonOperator: ComparisonOperator.GreaterThan,
      thresholdHigh: 250,
      thresholdLow: null,
      baselineValue: 140,
      unit: 'mg/dL',
      severity: Severity.Medium,
      sustainedMinutes: 0,
      confirmationCount: 1,
      cooldownMinutes: 120,
      repeatIntervalMinutes: 60,
      channels: [NotificationChannel.InApp],
      messageTemplateId: null,
      messageTemplateName: null,
      isActive: false,
      isCriticalSafety: false,
      approvalStatus: ApprovalStatus.Draft,
      updatedAtUtc: daysAgo(1),
    },
  ];
}

export function mockRecipients(): AlertRecipient[] {
  return [
    {
      id: 301,
      relationship: Relationship.ResponsibleNurse,
      userId: 'nurse-1',
      displayName: 'سارا محمدی',
      phoneNumber: '09121234567',
      email: 'sara.m@example.com',
      priority: 1,
      escalationOrder: 1,
      escalationTimeoutMinutes: 10,
      allowedChannels: [NotificationChannel.InApp, NotificationChannel.Sms],
      allowedSeverities: [Severity.Low, Severity.Medium, Severity.High, Severity.Critical],
      consentStatus: ConsentStatus.Granted,
      isActive: true,
      notes: 'پرستار شیفت روز',
    },
    {
      id: 302,
      relationship: Relationship.FamilyMember,
      userId: 'family-1',
      displayName: 'مریم رضایی',
      phoneNumber: '09359876543',
      email: 'maryam.r@example.com',
      priority: 2,
      escalationOrder: 2,
      escalationTimeoutMinutes: 20,
      allowedChannels: [NotificationChannel.Sms],
      allowedSeverities: [Severity.High, Severity.Critical],
      consentStatus: ConsentStatus.Granted,
      isActive: true,
      notes: 'دختر بیمار',
    },
    {
      id: 303,
      relationship: Relationship.Physician,
      userId: 'dr-1',
      displayName: 'دکتر علی کریمی',
      phoneNumber: '09121112233',
      email: 'dr.karimi@example.com',
      priority: 3,
      escalationOrder: 3,
      escalationTimeoutMinutes: 30,
      allowedChannels: [NotificationChannel.Sms, NotificationChannel.Email],
      allowedSeverities: [Severity.Critical],
      consentStatus: ConsentStatus.Granted,
      isActive: true,
      notes: null,
    },
    {
      id: 304,
      relationship: Relationship.Caregiver,
      userId: null,
      displayName: 'حسن نوری',
      phoneNumber: '09365554433',
      email: null,
      priority: 4,
      escalationOrder: 4,
      escalationTimeoutMinutes: 45,
      allowedChannels: [NotificationChannel.Sms],
      allowedSeverities: [Severity.Medium, Severity.High],
      consentStatus: ConsentStatus.Unknown,
      isActive: false,
      notes: 'مراقب شبانه — رضایت نامشخص',
    },
  ];
}

function buildDeliveries(eventId: number): AlertDelivery[] {
  return [
    {
      id: eventId * 10 + 1,
      channel: NotificationChannel.InApp,
      status: DeliveryStatus.Succeeded,
      recipient: 'nurse-1',
      recipientName: 'سارا محمدی',
      subject: 'هشدار علائم حیاتی',
      message: 'فشار خون سیستول بیمار ۱۷۲ ثبت شد.',
      severity: Severity.High,
      attemptCount: 1,
      maxAttempts: 3,
      sentAtUtc: hoursAgo(3),
      failedAtUtc: null,
      provider: 'inapp',
      providerMessageId: `ia-${eventId}`,
      errorMessage: null,
      createdAtUtc: hoursAgo(3),
      attempts: [
        { attemptNumber: 1, status: DeliveryStatus.Succeeded, providerMessageId: `ia-${eventId}`, errorMessage: null, attemptedAtUtc: hoursAgo(3) },
      ],
    },
    {
      id: eventId * 10 + 2,
      channel: NotificationChannel.Sms,
      status: DeliveryStatus.Failed,
      recipient: '09359876543',
      recipientName: 'مریم رضایی',
      subject: null,
      message: 'هشدار: فشار خون بیمار بالا است.',
      severity: Severity.High,
      attemptCount: 3,
      maxAttempts: 3,
      sentAtUtc: null,
      failedAtUtc: hoursAgo(2),
      provider: 'sms.ir',
      providerMessageId: null,
      errorMessage: 'اعتبار پنل پیامک کافی نیست',
      createdAtUtc: hoursAgo(3),
      attempts: [
        { attemptNumber: 1, status: DeliveryStatus.Failed, providerMessageId: null, errorMessage: 'timeout', attemptedAtUtc: hoursAgo(3) },
        { attemptNumber: 2, status: DeliveryStatus.Failed, providerMessageId: null, errorMessage: 'timeout', attemptedAtUtc: hoursAgo(2) },
        { attemptNumber: 3, status: DeliveryStatus.Failed, providerMessageId: null, errorMessage: 'اعتبار پنل پیامک کافی نیست', attemptedAtUtc: hoursAgo(2) },
      ],
    },
  ];
}

export function mockEvents(patientId: number): AlertEvent[] {
  return [
    {
      id: 701,
      careRecipientId: patientId,
      sourceType: SourceType.VitalSign,
      eventKey: 'vital.systolic.high',
      metric: AlertMetric.SystolicBP,
      measuredValue: 172,
      unit: 'mmHg',
      severity: Severity.High,
      title: 'فشار خون سیستول بالا',
      message: 'مقدار ۱۷۲ mmHg از آستانه ۱۶۰ عبور کرد.',
      status: AlertEventStatus.Acknowledged,
      escalationLevel: 1,
      triggeredAtUtc: hoursAgo(3),
      acknowledgedAtUtc: hoursAgo(2),
      acknowledgedByUserId: 'nurse-1',
      escalatedAtUtc: hoursAgo(2),
      resolvedAtUtc: null,
      referenceId: 'vital-8891',
      link: null,
      ruleId: 101,
      deliveries: buildDeliveries(701),
    },
    {
      id: 702,
      careRecipientId: patientId,
      sourceType: SourceType.VitalSign,
      eventKey: 'vital.spo2.low',
      metric: AlertMetric.OxygenSaturation,
      measuredValue: 89,
      unit: '%',
      severity: Severity.Critical,
      title: 'افت بحرانی اشباع اکسیژن',
      message: 'SpO2 به ۸۹٪ رسید.',
      status: AlertEventStatus.Open,
      escalationLevel: 0,
      triggeredAtUtc: hoursAgo(1),
      acknowledgedAtUtc: null,
      acknowledgedByUserId: null,
      escalatedAtUtc: null,
      resolvedAtUtc: null,
      referenceId: 'vital-8902',
      link: null,
      ruleId: 102,
      deliveries: [
        {
          id: 70201,
          channel: NotificationChannel.InApp,
          status: DeliveryStatus.Succeeded,
          recipient: 'nurse-1',
          recipientName: 'سارا محمدی',
          subject: 'هشدار بحرانی',
          message: 'SpO2 بیمار پایین است.',
          severity: Severity.Critical,
          attemptCount: 1,
          maxAttempts: 3,
          sentAtUtc: hoursAgo(1),
          provider: 'inapp',
          providerMessageId: 'ia-702',
          errorMessage: null,
          createdAtUtc: hoursAgo(1),
          attempts: [
            { attemptNumber: 1, status: DeliveryStatus.Succeeded, providerMessageId: 'ia-702', errorMessage: null, attemptedAtUtc: hoursAgo(1) },
          ],
        },
        {
          id: 70202,
          channel: NotificationChannel.Sms,
          status: DeliveryStatus.Queued,
          recipient: '09121112233',
          recipientName: 'دکتر علی کریمی',
          subject: null,
          message: 'هشدار بحرانی SpO2',
          severity: Severity.Critical,
          attemptCount: 1,
          maxAttempts: 3,
          sentAtUtc: null,
          failedAtUtc: null,
          provider: 'sms.ir',
          providerMessageId: null,
          errorMessage: null,
          createdAtUtc: hoursAgo(1),
          attempts: [
            { attemptNumber: 1, status: DeliveryStatus.Queued, providerMessageId: null, errorMessage: null, attemptedAtUtc: hoursAgo(1) },
          ],
        },
      ],
    },
    {
      id: 703,
      careRecipientId: patientId,
      sourceType: SourceType.Medication,
      eventKey: 'medication.missed',
      metric: AlertMetric.SystolicBP,
      measuredValue: null,
      unit: null,
      severity: Severity.Medium,
      title: 'مصرف نشدن دارو',
      message: 'دوز مت‌فورمین ساعت ۱۴:۰۰ ثبت نشد.',
      status: AlertEventStatus.Resolved,
      escalationLevel: 0,
      triggeredAtUtc: daysAgo(1),
      acknowledgedAtUtc: daysAgo(1),
      acknowledgedByUserId: 'nurse-1',
      escalatedAtUtc: null,
      resolvedAtUtc: daysAgo(1),
      referenceId: 'med-4410',
      link: null,
      ruleId: null,
      deliveries: [
        {
          id: 70301,
          channel: NotificationChannel.InApp,
          status: DeliveryStatus.Succeeded,
          recipient: 'nurse-1',
          recipientName: 'سارا محمدی',
          subject: 'یادآور دارو',
          message: 'دوز دارو ثبت نشده است.',
          severity: Severity.Medium,
          attemptCount: 1,
          maxAttempts: 3,
          sentAtUtc: daysAgo(1),
          provider: 'inapp',
          providerMessageId: 'ia-703',
          errorMessage: null,
          createdAtUtc: daysAgo(1),
          attempts: [],
        },
      ],
    },
  ];
}

export function mockDeliveries(patientId: number): AlertDelivery[] {
  return mockEvents(patientId).flatMap((e) => e.deliveries);
}

export function mockFamilyMessages(patientId: number): FamilyMessage[] {
  return [
    {
      id: 801,
      careRecipientId: patientId,
      senderUserId: 'nurse-1',
      senderName: 'سارا محمدی',
      channel: NotificationChannel.Sms,
      subject: 'وضعیت امروز بیمار',
      body: 'وضعیت عمومی بیمار پایدار است. فشار خون تحت کنترل و مصرف داروها منظم بوده است.',
      status: DeliveryStatus.Succeeded,
      scheduledAtUtc: null,
      sentAtUtc: hoursAgo(6),
      errorMessage: null,
      createdAtUtc: hoursAgo(6),
      recipients: [
        {
          id: 8011,
          userId: 'family-1',
          displayName: 'مریم رضایی',
          phoneNumber: '09359876543',
          email: null,
          status: DeliveryStatus.Succeeded,
          sentAtUtc: hoursAgo(6),
          providerMessageId: 'sms-801',
          errorMessage: null,
        },
      ],
    },
    {
      id: 802,
      careRecipientId: patientId,
      senderUserId: 'nurse-1',
      senderName: 'سارا محمدی',
      channel: NotificationChannel.Email,
      subject: 'زمان ویزیت پزشک',
      body: 'ویزیت پزشک برای روز پنجشنبه ساعت ۱۰ صبح هماهنگ شد.',
      status: DeliveryStatus.Pending,
      scheduledAtUtc: hoursAgo(-20),
      sentAtUtc: null,
      errorMessage: null,
      createdAtUtc: hoursAgo(2),
      recipients: [
        {
          id: 8021,
          userId: 'family-1',
          displayName: 'مریم رضایی',
          phoneNumber: null,
          email: 'maryam.r@example.com',
          status: DeliveryStatus.Pending,
          sentAtUtc: null,
          providerMessageId: null,
          errorMessage: null,
        },
      ],
    },
  ];
}

export function mockUnifiedHistory(patientId: number): UnifiedHistoryItem[] {
  const events: UnifiedHistoryItem[] = mockEvents(patientId).map((e) => {
    const sentTimes = e.deliveries
      .map((d) => d.sentAtUtc)
      .filter((v): v is string => Boolean(v));
    const category =
      e.sourceType === SourceType.VitalSign
        ? MessageCategory.VitalSignAlert
        : e.sourceType === SourceType.Medication
          ? MessageCategory.MedicationAlert
          : MessageCategory.CarePlanAlert;
    const sourceLabel =
      e.sourceType === SourceType.VitalSign
        ? 'هشدار خودکار از پایش علائم حیاتی بیمار'
        : e.sourceType === SourceType.Medication
          ? 'هشدار از تنظیمات عدم مصرف دارو در Kardex'
          : 'اعلان از برنامه مراقبتی';
    return {
      id: `event:${e.id}`,
      entryType: 'alert',
      careRecipientId: e.careRecipientId,
      title: e.title,
      message: e.message,
      sourceType: e.sourceType,
      sourceLabel,
      eventKey: e.eventKey,
      category,
      severity: e.severity,
      metric: e.metric,
      measuredValue: e.measuredValue,
      unit: e.unit,
      recipient: e.deliveries[0]?.recipient ?? null,
      recipientName: e.deliveries[0]?.recipientName ?? null,
      channel: e.deliveries[0]?.channel ?? null,
      channels: Array.from(new Set(e.deliveries.map((d) => d.channel))),
      createdAtUtc: e.triggeredAtUtc,
      sentAtUtc: sentTimes.length ? sentTimes.reduce((a, b) => (a > b ? a : b)) : null,
      deliveryStatus: e.deliveries.some((d) => d.status === DeliveryStatus.Failed)
        ? DeliveryStatus.Failed
        : e.deliveries.length > 0 && e.deliveries.every((d) => d.status === DeliveryStatus.Succeeded)
          ? DeliveryStatus.Succeeded
          : (e.deliveries[0]?.status ?? null),
      deliveryCount: e.deliveries.length,
      failedCount: e.deliveries.filter((d) => d.status === DeliveryStatus.Failed).length,
      eventStatus: e.status,
      acknowledgedByUserId: e.acknowledgedByUserId,
      acknowledgedAtUtc: e.acknowledgedAtUtc,
      eventId: e.id,
      referenceId: e.referenceId,
      link: e.link,
      deliveries: e.deliveries,
    };
  });

  const family: UnifiedHistoryItem[] = mockFamilyMessages(patientId).map((m) => ({
    id: `family:${m.id}`,
    entryType: 'family',
    careRecipientId: m.careRecipientId,
    title: m.subject ?? 'پیام تیم درمان به خانواده',
    message: m.body,
    sourceType: SourceType.Custom,
    sourceLabel: `پیام اختصاصی تیم درمان — فرستنده: ${m.senderName ?? '—'}`,
    eventKey: 'family_message',
    category: MessageCategory.FamilyMessage,
    severity: Severity.Info,
    recipient: m.recipients[0]?.displayName ?? null,
    recipientName: m.recipients[0]?.displayName ?? null,
    channel: m.channel,
    channels: [m.channel],
    createdAtUtc: m.createdAtUtc ?? new Date().toISOString(),
    sentAtUtc: m.sentAtUtc ?? null,
    deliveryStatus: m.status,
    deliveryCount: m.recipients.length,
    failedCount: m.recipients.filter((r) => r.status === DeliveryStatus.Failed).length,
    eventStatus: null,
    referenceId: `family:${m.id}`,
    link: `/dashboard/patients/${m.careRecipientId}?tab=alerts`,
    deliveries: [],
  }));

  return [...events, ...family].sort((a, b) => (a.createdAtUtc < b.createdAtUtc ? 1 : -1));
}

export function mockAlertTemplates(): AlertTemplate[] {
  return [
    {
      id: 12, templateGroupKey: 'bp-elderly', organizationId: null, code: 'alert_tpl_hypertension',
      name: 'پایش فشار خون سالمندان', description: 'آستانه‌های فشار خون برای بیماران سالمند',
      category: TemplateCategory.Hypertension, diseaseTag: 'hypertension', version: 3, isLatest: true,
      isActive: true, isGlobal: true, approvalStatus: ApprovalStatus.Approved, approvedByUserId: 'dr-1',
      updatedAtUtc: daysAgo(5),
      items: [
        { id: 1, sourceType: SourceType.VitalSign, eventKey: null, metric: AlertMetric.SystolicBP, measurementType: null, comparisonOperator: ComparisonOperator.GreaterOrEqual, thresholdHigh: 160, unit: 'mmHg', severity: Severity.High, sustainedMinutes: 0, confirmationCount: 1, cooldownMinutes: 60, isCriticalSafety: false, sortOrder: 1 },
        { id: 2, sourceType: SourceType.VitalSign, eventKey: null, metric: AlertMetric.SystolicBP, measurementType: null, comparisonOperator: ComparisonOperator.GreaterOrEqual, thresholdHigh: 180, unit: 'mmHg', severity: Severity.Critical, sustainedMinutes: 0, confirmationCount: 1, cooldownMinutes: 15, isCriticalSafety: true, sortOrder: 2 },
      ],
    },
    {
      id: 18, templateGroupKey: 'glucose-diabetes', organizationId: null, code: 'alert_tpl_diabetes',
      name: 'کنترل قند خون دیابت', description: 'بازه‌های قند خون ناشتا و تصادفی',
      category: TemplateCategory.Diabetes, diseaseTag: 'diabetes', version: 2, isLatest: true,
      isActive: true, isGlobal: true, approvalStatus: ApprovalStatus.Approved, approvedByUserId: 'dr-1',
      updatedAtUtc: daysAgo(8),
      items: [
        { id: 3, sourceType: SourceType.VitalSign, eventKey: null, metric: AlertMetric.BloodSugar, measurementType: 'Fasting', comparisonOperator: ComparisonOperator.GreaterOrEqual, thresholdHigh: 250, unit: 'mg/dL', severity: Severity.High, sustainedMinutes: 0, confirmationCount: 1, cooldownMinutes: 60, isCriticalSafety: false, sortOrder: 1 },
        { id: 4, sourceType: SourceType.VitalSign, eventKey: null, metric: AlertMetric.BloodSugar, measurementType: 'Fasting', comparisonOperator: ComparisonOperator.LessOrEqual, thresholdLow: 54, unit: 'mg/dL', severity: Severity.Critical, sustainedMinutes: 0, confirmationCount: 1, cooldownMinutes: 15, isCriticalSafety: true, sortOrder: 2 },
      ],
    },
    {
      id: 21, templateGroupKey: 'spo2-resp', organizationId: 7, code: 'alert_tpl_respiratory',
      name: 'پایش تنفسی و اکسیژن', description: 'آستانه افت SpO2',
      category: TemplateCategory.Respiratory, diseaseTag: 'respiratory', version: 1, isLatest: true,
      isActive: true, isGlobal: false, approvalStatus: ApprovalStatus.PendingApproval, approvedByUserId: null,
      updatedAtUtc: daysAgo(2),
      items: [
        { id: 5, sourceType: SourceType.VitalSign, eventKey: null, metric: AlertMetric.OxygenSaturation, measurementType: null, comparisonOperator: ComparisonOperator.LessThan, thresholdLow: 92, unit: '%', severity: Severity.High, sustainedMinutes: 0, confirmationCount: 1, cooldownMinutes: 30, isCriticalSafety: false, sortOrder: 1 },
      ],
    },
    {
      id: 35, templateGroupKey: 'org-general', organizationId: 7, code: 'alert_tpl_org_general',
      name: 'قواعد عمومی سازمان', description: 'هشدارهای پایه‌ی سازمانی',
      category: TemplateCategory.Organization, diseaseTag: null, version: 1, isLatest: true,
      isActive: true, isGlobal: false, approvalStatus: ApprovalStatus.Draft, approvedByUserId: null,
      updatedAtUtc: daysAgo(1),
      items: [],
    },
  ];
}

export function mockMessageTemplates(): AlertMessageTemplate[] {
  return [
    { id: 9001, name: 'هشدار فشار خون بالا', category: MessageCategory.VitalSignAlert, eventKey: 'vital.systolic.high', severity: Severity.High, channel: NotificationChannel.Sms, sourceType: SourceType.VitalSign, subject: 'هشدار فشار خون', body: 'فشار خون سیستول بیمار {{value}} {{unit}} است که از حد مجاز عبور کرده است. لطفاً بررسی کنید.', isGlobal: true, approvalStatus: ApprovalStatus.Approved, updatedAtUtc: daysAgo(6) },
    { id: 9002, name: 'هشدار بحرانی افت اکسیژن', category: MessageCategory.VitalSignAlert, eventKey: 'vital.spo2.low', severity: Severity.Critical, channel: NotificationChannel.Sms, sourceType: SourceType.VitalSign, subject: 'هشدار بحرانی', body: 'هشدار بحرانی: اشباع اکسیژن بیمار {{value}}٪ است. اقدام فوری لازم است.', isGlobal: true, approvalStatus: ApprovalStatus.Approved, updatedAtUtc: daysAgo(3) },
    { id: 9003, name: 'یادآور مصرف دارو', category: MessageCategory.Reminder, eventKey: 'medication.due', severity: Severity.Info, channel: NotificationChannel.InApp, sourceType: SourceType.Medication, subject: 'یادآور دارو', body: 'زمان مصرف داروی {{medicationName}} فرا رسیده است.', isGlobal: true, approvalStatus: ApprovalStatus.Approved, updatedAtUtc: daysAgo(9) },
    { id: 9004, name: 'اطلاع به خانواده', category: MessageCategory.FamilyMessage, eventKey: 'family.update', severity: Severity.Low, channel: NotificationChannel.Sms, sourceType: SourceType.Custom, subject: null, body: 'وضعیت {{patientName}} امروز پایدار است.', isGlobal: false, approvalStatus: ApprovalStatus.Approved, updatedAtUtc: daysAgo(4) },
    { id: 9005, name: 'هشدار قند خون', category: MessageCategory.VitalSignAlert, eventKey: 'vital.glucose.high', severity: Severity.Medium, channel: NotificationChannel.Email, sourceType: SourceType.VitalSign, subject: 'هشدار قند خون', body: 'قند خون بیمار {{value}} {{unit}} ثبت شد.', isGlobal: true, approvalStatus: ApprovalStatus.PendingApproval, updatedAtUtc: daysAgo(2) },
    { id: 9006, name: 'اعلان برنامه مراقبتی', category: MessageCategory.CarePlanAlert, eventKey: 'careplan.update', severity: Severity.Info, channel: NotificationChannel.InApp, sourceType: SourceType.CarePlan, subject: null, body: 'برنامه مراقبتی بیمار به‌روزرسانی شد.', isGlobal: false, approvalStatus: ApprovalStatus.Draft, updatedAtUtc: daysAgo(1) },
  ];
}

export function mockOverview(patientId: number): AlertOverview {
  const events = mockEvents(patientId);
  const profile = mockProfile(patientId);
  return {
    careRecipientId: patientId,
    profileExists: true,
    isEnabled: true,
    inAppEnabled: true,
    smsEnabled: true,
    emailEnabled: true,
    consentStatus: ConsentStatus.Granted,
    activeRuleCount: mockRules().filter((r) => r.isActive).length,
    assignedTemplateCount: profile.templateAssignments.filter((a) => a.isActive).length,
    activeRecipientCount: mockRecipients().filter((r) => r.isActive).length,
    openEventCount: events.filter((e) => e.status === AlertEventStatus.Open).length,
    activeServiceNotificationCount: 2,
    activeVitalSignRuleCount: mockRules().filter((r) => r.isActive && r.sourceType === SourceType.VitalSign).length,
    activeMedicationNotificationCount: 3,
    globalMedicationNotificationsEnabled: true,
    communicationStatus: 'configured',
    communicationChannels: ['InApp', 'Sms', 'Email'],
    recentEvents: events.slice(0, 3),
    recentDeliveries: events.flatMap((e) => e.deliveries).slice(0, 4),
    conflicts: [
      {
        sourceType: SourceType.VitalSign,
        metricOrEventKey: 'SystolicBloodPressure',
        message: 'چند قاعده با آستانه/شدت متفاوت یک شاخص یکسان را هدف گرفته‌اند؛ لطفاً تعارض را برطرف کنید.',
        candidates: [
          { origin: 'قاعده بیمار', value: 'سیستول ≥ ۱۶۰ (بالا)', severity: Severity.High },
          { origin: 'الگوی سازمانی', value: 'سیستول ≥ ۱۵۰ (متوسط)', severity: Severity.Medium },
        ],
      },
      {
        sourceType: SourceType.Medication,
        metricOrEventKey: 'medication_missed_dose',
        message: 'چند قاعده با آستانه/شدت متفاوت یک شاخص یکسان را هدف گرفته‌اند؛ لطفاً تعارض را برطرف کنید.',
        candidates: [
          { origin: 'قاعده بیمار', value: 'عدم مصرف دارو (بالا)', severity: Severity.High },
          { origin: 'الگوی سازمانی', value: 'عدم مصرف دارو (متوسط)', severity: Severity.Medium },
        ],
      },
    ],
  };
}
