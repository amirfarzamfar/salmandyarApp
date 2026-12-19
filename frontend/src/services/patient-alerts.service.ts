import api from '@/lib/axios';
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
  TemplateListFilters,
  MessageTemplateListFilters,
  GlobalMedicationNotificationRule,
} from '@/types/patient-alerts';
import type { ServiceNotificationRecipientCandidatesDto } from '@/types/patient-service';
import { NotificationChannel, Severity } from '@/lib/patient-alerts';

const base = (patientId: number) => `/patient-alerts/${patientId}`;

// ---------------------------------------------------------------
// سرور کانال/شدت را به‌صورت «نام شمارشی» (رشته مثل "InApp") مبادله می‌کند،
// در حالی که کلاینت از مقادیر عددی استفاده می‌کند. این نقشه‌ها تبدیل را در مرز
// سرویس انجام می‌دهند تا قرارداد سرور دست‌نخورده بماند.
// ---------------------------------------------------------------
const channelNames: Record<number, string> = {
  [NotificationChannel.InApp]: 'InApp',
  [NotificationChannel.Sms]: 'Sms',
  [NotificationChannel.Email]: 'Email',
  [NotificationChannel.Bale]: 'Bale',
};

const severityNames: Record<number, string> = {
  [Severity.Info]: 'Info',
  [Severity.Low]: 'Low',
  [Severity.Medium]: 'Medium',
  [Severity.High]: 'High',
  [Severity.Critical]: 'Critical',
};

function nameToValue(names: Record<number, string>, raw: unknown): number | null {
  if (typeof raw === 'number') return raw;
  if (typeof raw !== 'string') return null;
  const hit = Object.entries(names).find(([, name]) => name.toLowerCase() === raw.toLowerCase());
  return hit ? Number(hit[0]) : null;
}

/** نام‌های رشته‌ای سرور → مقادیر عددی کلاینت (برای پاسخ‌های GET). */
function namesToValues(names: Record<number, string>, values: unknown): number[] {
  if (!Array.isArray(values)) return [];
  const out: number[] = [];
  for (const value of values) {
    const parsed = nameToValue(names, value);
    if (parsed !== null) out.push(parsed);
  }
  return out;
}

/** مقادیر عددی کلاینت → نام‌های رشته‌ای سرور (برای ارسال POST/PUT). */
function valuesToNames(names: Record<number, string>, values: unknown): string[] {
  if (!Array.isArray(values)) return [];
  const out: string[] = [];
  for (const value of values) {
    const parsed = nameToValue(names, value);
    if (parsed !== null && names[parsed]) out.push(names[parsed]);
  }
  return out;
}

function normalizeRecipient(raw: AlertRecipient): AlertRecipient {
  return {
    ...raw,
    allowedChannels: namesToValues(channelNames, raw.allowedChannels) as NotificationChannel[],
    allowedSeverities: namesToValues(severityNames, raw.allowedSeverities) as Severity[],
  };
}

function normalizeRule(raw: AlertRule): AlertRule {
  return { ...raw, channels: namesToValues(channelNames, raw.channels) as NotificationChannel[] };
}

function recipientBody(data: Partial<AlertRecipient>) {
  return {
    ...data,
    allowedChannels: valuesToNames(channelNames, data.allowedChannels),
    allowedSeverities: valuesToNames(severityNames, data.allowedSeverities),
  };
}

function ruleBody(data: Partial<AlertRule>) {
  return { ...data, channels: valuesToNames(channelNames, data.channels) };
}

export const patientAlertsService = {
  // --- پروفایل و نمای کلی ---
  getProfile: async (patientId: number): Promise<AlertProfile> => {
    const response = await api.get<AlertProfile>(`${base(patientId)}/profile`);
    return response.data;
  },
  updateProfile: async (patientId: number, data: Partial<AlertProfile>): Promise<AlertProfile> => {
    const response = await api.put<AlertProfile>(`${base(patientId)}/profile`, data);
    return response.data;
  },
  getOverview: async (patientId: number): Promise<AlertOverview> => {
    const response = await api.get<AlertOverview>(`${base(patientId)}/overview`);
    return response.data;
  },

  // --- قوانین مؤثر ---
  getEffectiveRules: async (patientId: number): Promise<AlertRule[]> => {
    const response = await api.get<AlertRule[]>(`${base(patientId)}/effective-rules`);
    return response.data;
  },

  // --- تخصیص الگوها ---
  getAssignments: async (patientId: number) => {
    const response = await api.get(`${base(patientId)}/assignments`);
    return response.data;
  },
  createAssignment: async (patientId: number, data: Record<string, unknown>) => {
    const response = await api.post(`${base(patientId)}/assignments`, data);
    return response.data;
  },
  deleteAssignment: async (patientId: number, assignmentId: number) => {
    await api.delete(`${base(patientId)}/assignments/${assignmentId}`);
  },

  // --- قوانین ---
  getRules: async (patientId: number): Promise<AlertRule[]> => {
    const response = await api.get<AlertRule[]>(`${base(patientId)}/rules`);
    return response.data.map(normalizeRule);
  },
  createRule: async (patientId: number, data: Partial<AlertRule>): Promise<AlertRule> => {
    const response = await api.post<AlertRule>(`${base(patientId)}/rules`, ruleBody(data));
    return normalizeRule(response.data);
  },
  updateRule: async (patientId: number, ruleId: number, data: Partial<AlertRule>): Promise<AlertRule> => {
    const response = await api.put<AlertRule>(`${base(patientId)}/rules/${ruleId}`, ruleBody(data));
    return normalizeRule(response.data);
  },
  deleteRule: async (patientId: number, ruleId: number) => {
    await api.delete(`${base(patientId)}/rules/${ruleId}`);
  },

  // --- گیرندگان ---
  getRecipients: async (patientId: number): Promise<AlertRecipient[]> => {
    const response = await api.get<AlertRecipient[]>(`${base(patientId)}/recipients`);
    return response.data.map(normalizeRecipient);
  },
  createRecipient: async (patientId: number, data: Partial<AlertRecipient>): Promise<AlertRecipient> => {
    const response = await api.post<AlertRecipient>(`${base(patientId)}/recipients`, recipientBody(data));
    return normalizeRecipient(response.data);
  },
  updateRecipient: async (
    patientId: number,
    recipientId: number,
    data: Partial<AlertRecipient>
  ): Promise<AlertRecipient> => {
    const response = await api.put<AlertRecipient>(
      `${base(patientId)}/recipients/${recipientId}`,
      recipientBody(data)
    );
    return normalizeRecipient(response.data);
  },
  deleteRecipient: async (patientId: number, recipientId: number) => {
    await api.delete(`${base(patientId)}/recipients/${recipientId}`);
  },
  getRecipientCandidates: async (patientId: number): Promise<ServiceNotificationRecipientCandidatesDto> => {
    const response = await api.get<ServiceNotificationRecipientCandidatesDto>(
      `${base(patientId)}/recipient-candidates`
    );
    return response.data;
  },

  // --- بازه‌های پایه ---
  getBaselineRanges: async (patientId: number): Promise<BaselineRange[]> => {
    const response = await api.get<BaselineRange[]>(`${base(patientId)}/baseline-ranges`);
    return response.data;
  },
  updateBaselineRanges: async (patientId: number, data: BaselineRange[]): Promise<BaselineRange[]> => {
    // سرور بدنه را در قالب { ranges: [...] } می‌پذیرد (SaveBaselineRangesRequest).
    const response = await api.put<BaselineRange[]>(`${base(patientId)}/baseline-ranges`, { ranges: data });
    return response.data;
  },

  // --- قاعده‌ی عمومی اعلان دارو (کل داروهای بیمار) ---
  getGlobalMedicationNotifications: async (patientId: number): Promise<GlobalMedicationNotificationRule> => {
    const response = await api.get<GlobalMedicationNotificationRule>(`${base(patientId)}/medication-notifications`);
    return response.data;
  },
  updateGlobalMedicationNotifications: async (
    patientId: number,
    data: GlobalMedicationNotificationRule
  ): Promise<GlobalMedicationNotificationRule> => {
    const response = await api.put<GlobalMedicationNotificationRule>(
      `${base(patientId)}/medication-notifications`,
      data
    );
    return response.data;
  },

  // --- رخدادها ---
  getEvents: async (patientId: number): Promise<AlertEvent[]> => {
    const response = await api.get<AlertEvent[]>(`${base(patientId)}/events`);
    return response.data;
  },
  acknowledgeEvent: async (patientId: number, eventId: number, note?: string) => {
    const response = await api.post(`${base(patientId)}/events/${eventId}/acknowledge`, { note });
    return response.data;
  },

  // --- ارسال‌ها ---
  getDeliveries: async (patientId: number): Promise<AlertDelivery[]> => {
    const response = await api.get<AlertDelivery[]>(`${base(patientId)}/deliveries`);
    return response.data;
  },

  // --- تاریخچهٔ یکپارچه (هشدارها + پیام‌های خانواده + ارسال‌های مستقل) ---
  getHistory: async (patientId: number, take = 100): Promise<UnifiedHistoryItem[]> => {
    const response = await api.get<UnifiedHistoryItem[]>(`${base(patientId)}/history`, {
      params: { take },
    });
    return response.data;
  },

  // --- پیام‌های خانواده ---
  getFamilyMessages: async (patientId: number): Promise<FamilyMessage[]> => {
    const response = await api.get<FamilyMessage[]>(`${base(patientId)}/family-messages`);
    return response.data;
  },
  createFamilyMessage: async (patientId: number, data: Record<string, unknown>): Promise<FamilyMessage> => {
    const response = await api.post<FamilyMessage>(`${base(patientId)}/family-messages`, data);
    return response.data;
  },

  // --- الگوهای هشدار ---
  getAlertTemplates: async (filters: TemplateListFilters = {}): Promise<AlertTemplate[]> => {
    const response = await api.get<AlertTemplate[]>('/alert-templates', {
      params: {
        category: filters.category === '' ? undefined : filters.category,
        includeGlobal: filters.includeGlobal,
      },
    });
    return response.data;
  },
  createAlertTemplate: async (data: Partial<AlertTemplate>): Promise<AlertTemplate> => {
    const response = await api.post<AlertTemplate>('/alert-templates', data);
    return response.data;
  },
  updateAlertTemplate: async (id: number, data: Partial<AlertTemplate>): Promise<AlertTemplate> => {
    const response = await api.put<AlertTemplate>(`/alert-templates/${id}`, data);
    return response.data;
  },
  getAlertTemplateVersions: async (groupKey: string) => {
    const response = await api.get(`/alert-templates/${groupKey}/versions`);
    return response.data;
  },
  cloneAlertTemplate: async (id: number) => {
    const response = await api.post(`/alert-templates/${id}/clone`, {});
    return response.data;
  },
  approveAlertTemplate: async (id: number) => {
    const response = await api.post(`/alert-templates/${id}/approve`, {});
    return response.data;
  },

  // --- الگوهای متن پیام ---
  getMessageTemplates: async (filters: MessageTemplateListFilters = {}): Promise<AlertMessageTemplate[]> => {
    const response = await api.get<AlertMessageTemplate[]>('/alert-message-templates', {
      params: {
        eventKey: filters.eventKey || undefined,
        severity: filters.severity === '' ? undefined : filters.severity,
        channel: filters.channel === '' ? undefined : filters.channel,
        sourceType: filters.sourceType === '' ? undefined : filters.sourceType,
      },
    });
    return response.data;
  },
  createMessageTemplate: async (data: Partial<AlertMessageTemplate>): Promise<AlertMessageTemplate> => {
    const response = await api.post<AlertMessageTemplate>('/alert-message-templates', data);
    return response.data;
  },
  updateMessageTemplate: async (
    id: number,
    data: Partial<AlertMessageTemplate>
  ): Promise<AlertMessageTemplate> => {
    const response = await api.put<AlertMessageTemplate>(`/alert-message-templates/${id}`, data);
    return response.data;
  },
  approveMessageTemplate: async (id: number) => {
    const response = await api.post(`/alert-message-templates/${id}/approve`, {});
    return response.data;
  },
};
