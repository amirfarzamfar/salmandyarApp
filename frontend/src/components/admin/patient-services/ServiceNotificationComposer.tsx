'use client';

import React, { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import {
  Bell,
  Mail,
  MessageSquare,
  Smartphone,
  Trash2,
  Plus,
  Eye,
  ChevronDown,
  ChevronUp,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Loader2,
  Clock,
  Sparkles,
  Save,
  User,
} from 'lucide-react';

import DatePicker from 'react-multi-date-picker';
import DateObjectImport from 'react-date-object';
import persianCalendar from 'react-date-object/calendars/persian';
import persianFaLocale from 'react-date-object/locales/persian_fa';
import gregorianCalendar from 'react-date-object/calendars/gregorian';
import gregorianEnLocale from 'react-date-object/locales/gregorian_en';

import { patientServicesService } from '@/services/patient-services.service';
import { serviceNotificationTemplateService } from '@/services/service-notification-template.service';

import {
  ServiceNotificationChannel,
  ServiceNotificationRecipientType,
  type CustomServiceNotificationDto,
  type ServiceNotificationRecipientDto,
  type ServiceNotificationRecipientCandidateDto,
  type ServiceNotificationTemplateDto,
  type ServiceNotificationPreviewDto,
  type ServiceNotificationRecordDto,
} from '@/types/patient-service';

import { cn } from '@/lib/utils';

const DateObject = ((DateObjectImport as any)?.default ?? DateObjectImport) as any;

/* =========================================================
   Types
========================================================= */

/** A recipient augmented with a client-side selection key. */
export type ComposerRecipient = ServiceNotificationRecipientDto & { _key?: string };

export type ComposerNotification = Omit<CustomServiceNotificationDto, 'recipients'> & {
  recipients: ComposerRecipient[];
};

export type NotificationScheduleMode = 'immediate' | 'relative' | 'absolute';

export interface ServiceNotificationValidationIssue {
  index: number;
  messages: string[];
}

export interface ServiceNotificationValidationContext {
  serviceDate: string | null;
  serviceStartTime: string;
  now?: Date;
}

/**
 * Draft values for a free-form recipient (e.g. the patient's son) that is not a
 * system user but must still receive SMS/Email alerts.
 */
export interface CustomRecipientDraft {
  name: string;
  relation: string;
  phone: string;
  email: string;
}

export const EMPTY_CUSTOM_RECIPIENT: CustomRecipientDraft = {
  name: '',
  relation: '',
  phone: '',
  email: '',
};

/* =========================================================
   Constants & helpers
========================================================= */

export const DELIVERY_CHANNELS: {
  value: ServiceNotificationChannel;
  label: string;
  description: string;
}[] = [
  { value: ServiceNotificationChannel.Sms, label: 'پیامک', description: 'ارسال پیامک به شماره موبایل' },
  { value: ServiceNotificationChannel.InApp, label: 'اعلان داخل برنامه', description: 'نمایش در پنل کاربر' },
  { value: ServiceNotificationChannel.Email, label: 'ایمیل', description: 'ارسال ایمیل به آدرس ثبت‌شده' },
];

export const SERVICE_EVENT_OPTIONS: { value: string; label: string }[] = [
  { value: 'service_notification', label: 'اعلان خدمت بیمار (پیش‌فرض)' },
  { value: 'service_reminder', label: 'یادآوری خدمات' },
];

export function getChannelLabel(channel: ServiceNotificationChannel): string {
  switch (channel) {
    case ServiceNotificationChannel.Sms:
      return 'پیامک';
    case ServiceNotificationChannel.Email:
      return 'ایمیل';
    case ServiceNotificationChannel.InApp:
      return 'اعلان داخل برنامه';
    case ServiceNotificationChannel.Push:
      return 'نوتیف پوش';
    default:
      return 'نامشخص';
  }
}

export function getChannelIcon(channel: ServiceNotificationChannel, className = 'w-4 h-4') {
  switch (channel) {
    case ServiceNotificationChannel.Sms:
      return <Smartphone className={className} />;
    case ServiceNotificationChannel.Email:
      return <Mail className={className} />;
    default:
      return <MessageSquare className={className} />;
  }
}

export function getNotificationChannels(notif: CustomServiceNotificationDto): ServiceNotificationChannel[] {
  const list = (notif.channels ?? []).filter((c) => c != null);
  if (list.length > 0) return Array.from(new Set(list));
  return notif.channel != null ? [notif.channel] : [];
}

export function getScheduleMode(notif: CustomServiceNotificationDto): NotificationScheduleMode {
  if (notif.reminderOffsetMinutes != null) return 'relative';
  if (notif.scheduledSendAt) return 'absolute';
  return 'immediate';
}

function recipientKey(r: ComposerRecipient): string {
  if (r._key) return r._key;
  if (r.userId) return `user:${r.userId}`;
  if (r.phoneNumber) return `phone:${r.phoneNumber}`;
  if (r.email) return `email:${r.email}`;
  return `name:${r.name}|${r.role ?? ''}`;
}

function candidateToRecipient(c: ServiceNotificationRecipientCandidateDto): ComposerRecipient {
  return {
    _key: c.key,
    name: c.name,
    role: c.role ?? undefined,
    phoneNumber: c.phoneNumber ?? undefined,
    email: c.email ?? undefined,
    userId: c.userId ?? undefined,
    recipientType: c.recipientType,
  };
}

/**
 * Builds a free-form recipient (patient's relative, neighbour, …) from the draft
 * values. Returns null when no name was provided. Custom recipients are persisted
 * with the service notification and, once saved as a template, reused later.
 */
export function buildCustomRecipient(draft: CustomRecipientDraft): ComposerRecipient | null {
  const name = draft.name.trim();
  if (!name) return null;

  const relation = draft.relation.trim() || undefined;
  const phone = draft.phone.trim() || undefined;
  const email = draft.email.trim() || undefined;

  return {
    _key: `custom:${name}|${relation ?? ''}|${phone ?? ''}|${email ?? ''}`,
    name,
    role: relation,
    phoneNumber: phone,
    email,
    recipientType: ServiceNotificationRecipientType.PatientFamily,
  };
}

/** Ensures a free-form recipient can actually receive on the selected channels. */
export function validateCustomRecipient(
  draft: CustomRecipientDraft,
  channels: ServiceNotificationChannel[]
): string | null {
  if (!draft.name.trim()) return 'نام مخاطب را وارد کنید.';

  if (channels.includes(ServiceNotificationChannel.Sms) && !draft.phone.trim()) {
    return 'برای ارسال پیامک، شماره موبایل مخاطب را وارد کنید.';
  }

  if (channels.includes(ServiceNotificationChannel.Email) && !draft.email.trim()) {
    return 'برای ارسال ایمیل، آدرس ایمیل مخاطب را وارد کنید.';
  }

  if (!draft.phone.trim() && !draft.email.trim()) {
    return 'حداقل شماره موبایل یا ایمیل مخاطب را وارد کنید.';
  }

  return null;
}

/**
 * Free-form recipients (the patient's relatives, neighbours, …) are not tied to
 * a system user account, so their details can be viewed and edited inline.
 * Recipients derived from the system (patient, provider, staff) stay read-only.
 */
export function isFreeFormRecipient(recipient: ComposerRecipient): boolean {
  if (recipient.userId) return false;
  return (
    recipient.recipientType === ServiceNotificationRecipientType.PatientFamily ||
    recipient.recipientType === ServiceNotificationRecipientType.Other
  );
}

/** Reads a selected recipient back into an editable draft. */
export function recipientToDraft(recipient: ComposerRecipient): CustomRecipientDraft {
  return {
    name: recipient.name ?? '',
    relation: recipient.role ?? '',
    phone: recipient.phoneNumber ?? '',
    email: recipient.email ?? '',
  };
}

/** Strips client-only fields before sending to the API. */
export function toApiNotifications(
  notifications: ComposerNotification[]
): CustomServiceNotificationDto[] {
  return notifications.map((n) => {
    const channels = getNotificationChannels(n);
    return {
      channel: channels[0] ?? ServiceNotificationChannel.InApp,
      channels,
      title: n.title?.trim() ? n.title.trim() : null,
      message: n.message?.trim() ? n.message.trim() : null,
      emailSubject: n.emailSubject?.trim() ? n.emailSubject.trim() : null,
      eventKey: n.eventKey ?? null,
      templateId: n.templateId ?? null,
      reminderOffsetMinutes: n.reminderOffsetMinutes ?? null,
      scheduledSendAt: n.reminderOffsetMinutes != null ? null : n.scheduledSendAt ?? null,
      note: n.note?.trim() ? n.note.trim() : null,
      idempotencyKey: n.idempotencyKey ?? null,
      recipients: n.recipients.map((r) => ({
        name: r.name,
        role: r.role ?? null,
        phoneNumber: r.phoneNumber ?? null,
        email: r.email ?? null,
        userId: r.userId ?? null,
        recipientType: r.recipientType,
      })),
    };
  });
}

/**
 * Groups the flat per-channel × per-recipient notification records of a service
 * back into editable composer entries. Shared by the create/edit drawer and the
 * central alert center so a multi-channel notification loads back as one card.
 */
export function groupServiceNotifications(
  records: ServiceNotificationRecordDto[]
): ComposerNotification[] {
  const grouped = new Map<string, ComposerNotification>();

  for (const n of records) {
    const key = `${n.title}|${n.message}|${n.emailSubject ?? ''}`;
    if (!grouped.has(key)) {
      grouped.set(key, {
        channel: n.channel,
        channels: [n.channel],
        title: n.title,
        emailSubject: n.emailSubject ?? undefined,
        message: n.message,
        recipients: [],
        scheduledSendAt: n.scheduledSendAt ?? undefined,
      });
    }

    const entry = grouped.get(key)!;
    if (!entry.channels) entry.channels = [];
    if (!entry.channels.includes(n.channel)) entry.channels.push(n.channel);
    if (!entry.scheduledSendAt && n.scheduledSendAt) entry.scheduledSendAt = n.scheduledSendAt;

    const rk = n.recipientUserId
      ? `user:${n.recipientUserId}`
      : n.recipientPhoneNumber
        ? `phone:${n.recipientPhoneNumber}`
        : n.recipientEmail
          ? `email:${n.recipientEmail}`
          : `name:${n.recipientDisplayName}|${n.recipientRole ?? ''}`;

    if (entry.recipients.some((r) => (r._key ?? '') === rk)) continue;

    entry.recipients.push({
      _key: rk,
      name: n.recipientDisplayName,
      role: n.recipientRole ?? undefined,
      phoneNumber: n.recipientPhoneNumber ?? undefined,
      email: n.recipientEmail ?? undefined,
      userId: n.recipientUserId ?? undefined,
      recipientType: n.recipientType,
    });
  }

  return Array.from(grouped.values());
}

/** Formats a Jalali wall-clock from Gregorian components, shifted by minutes. */
function formatJalaliShifted(
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
  offsetMinutes: number
): string {
  try {
    const base = new DateObject({
      calendar: gregorianCalendar,
      locale: gregorianEnLocale,
      year,
      month,
      day,
      hour,
      minute,
    });
    const shifted = new Date(base.toDate().getTime() - offsetMinutes * 60000);
    return new DateObject(shifted)
      .convert(persianCalendar, persianFaLocale)
      .format('YYYY/MM/DD HH:mm');
  } catch {
    return '';
  }
}

/** Computes the Jalali label for a relative reminder. */
export function computeRelativeSendLabel(
  serviceDate: string | null,
  serviceStartTime: string,
  offsetMinutes: number
): string {
  if (!serviceDate) return '';
  const parts = serviceDate.slice(0, 10).split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) return '';
  const [y, m, d] = parts;
  const [hh, mm] = (serviceStartTime || '09:00').split(':').map(Number);
  return formatJalaliShifted(y, m, d, hh || 0, mm || 0, offsetMinutes);
}

/** Extracts the service start instant as a JS Date using Iran wall-clock semantics. */
export function resolveServiceStartDate(
  serviceDate: string | null,
  serviceStartTime: string
): Date | null {
  if (!serviceDate) return null;
  const parts = serviceDate.slice(0, 10).split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) return null;
  const [y, m, d] = parts;
  const [hh, mm] = (serviceStartTime || '09:00').split(':').map(Number);
  const date = new Date(y, m - 1, d, hh || 0, mm || 0, 0, 0);
  return Number.isNaN(date.getTime()) ? null : date;
}

/**
 * Validates every notification definition before submit. Shared by the composer
 * (inline display) and the drawer (submit guard) so both stay in sync.
 */
export function validateServiceNotifications(
  notifications: ComposerNotification[],
  ctx: ServiceNotificationValidationContext
): ServiceNotificationValidationIssue[] {
  const now = ctx.now ?? new Date();
  const issues: ServiceNotificationValidationIssue[] = [];

  notifications.forEach((notif, index) => {
    const messages: string[] = [];
    const channels = getNotificationChannels(notif);

    if (channels.length === 0) {
      messages.push('حداقل یک روش ارسال انتخاب کنید.');
    }

    if (notif.recipients.length === 0) {
      messages.push('حداقل یک گیرنده انتخاب کنید.');
    }

    if (channels.includes(ServiceNotificationChannel.Sms)) {
      for (const r of notif.recipients) {
        if (!r.phoneNumber || !r.phoneNumber.trim()) {
          messages.push(`برای ارسال پیامک، شماره موبایل گیرنده «${r.name}» ثبت نشده است.`);
        }
      }
    }

    if (channels.includes(ServiceNotificationChannel.Email)) {
      for (const r of notif.recipients) {
        if (!r.email || !r.email.trim()) {
          messages.push(`برای ارسال ایمیل، آدرس ایمیل گیرنده «${r.name}» ثبت نشده است.`);
        }
      }
    }

    if (
      channels.includes(ServiceNotificationChannel.InApp) ||
      channels.includes(ServiceNotificationChannel.Push)
    ) {
      // A recipient without a user account simply will not receive the in-app
      // channel (they may be a temporary contact such as the patient's son), so
      // an account is not mandatory. We only block the case where the selected
      // channels cannot reach the recipient at all, to avoid a silent no-op.
      for (const r of notif.recipients) {
        if (r.userId) continue;
        const reachableByOtherChannel =
          (channels.includes(ServiceNotificationChannel.Sms) && !!r.phoneNumber?.trim()) ||
          (channels.includes(ServiceNotificationChannel.Email) && !!r.email?.trim());
        if (!reachableByOtherChannel) {
          messages.push(
            `گیرنده «${r.name}» حساب کاربری ندارد و با روش‌های انتخاب‌شده هم قابل ارسال نیست؛ شماره موبایل یا ایمیل او را ثبت کنید.`
          );
        }
      }
    }

    const mode = getScheduleMode(notif);
    if (mode === 'relative') {
      const offset = notif.reminderOffsetMinutes ?? 0;
      if (offset <= 0) {
        messages.push('فاصله زمانی قبل از خدمت باید بزرگ‌تر از صفر باشد.');
      }
      const start = resolveServiceStartDate(ctx.serviceDate, ctx.serviceStartTime);
      if (!start) {
        messages.push('برای زمان‌بندی نسبی، ابتدا تاریخ و ساعت خدمت را مشخص کنید.');
      } else if (new Date(start.getTime() - offset * 60000).getTime() <= now.getTime()) {
        messages.push('زمان محاسبه‌شده برای ارسال در گذشته است؛ فاصله زمانی کمتری انتخاب کنید.');
      }
    }

    if (mode === 'absolute') {
      const at = notif.scheduledSendAt ? new Date(notif.scheduledSendAt) : null;
      if (!at || Number.isNaN(at.getTime())) {
        messages.push('تاریخ و ساعت ارسال را مشخص کنید.');
      } else if (at.getTime() <= now.getTime()) {
        messages.push('تاریخ ارسال باید در آینده باشد.');
      }
    }

    // De-duplicate identical messages while keeping the order stable.
    const unique = Array.from(new Set(messages));
    if (unique.length > 0) {
      issues.push({ index, messages: unique });
    }
  });

  return issues;
}

const CUSTOM_INPUT_CLASS =
  'w-full rounded-lg border border-gray-200 px-2 py-1.5 text-xs outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-500/10';

/** Shared inputs for adding or editing a free-form recipient. */
function CustomRecipientFields({
  draft,
  onChange,
}: {
  draft: CustomRecipientDraft;
  onChange: (patch: Partial<CustomRecipientDraft>) => void;
}) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
      <input
        type="text"
        value={draft.name}
        onChange={(e) => onChange({ name: e.target.value })}
        placeholder="نام و نام خانوادگی (مثلاً محمد محمدی)"
        aria-label="نام مخاطب"
        className={CUSTOM_INPUT_CLASS}
      />
      <input
        type="text"
        value={draft.relation}
        onChange={(e) => onChange({ relation: e.target.value })}
        placeholder="نسبت (مثلاً پسر)"
        aria-label="نسبت مخاطب"
        className={CUSTOM_INPUT_CLASS}
      />
      <input
        type="tel"
        inputMode="tel"
        dir="ltr"
        value={draft.phone}
        onChange={(e) => onChange({ phone: e.target.value.replace(/[^\d+]/g, '') })}
        placeholder="شماره موبایل 09xxxxxxxxx"
        aria-label="شماره موبایل مخاطب"
        className={CUSTOM_INPUT_CLASS}
      />
      <input
        type="email"
        dir="ltr"
        value={draft.email}
        onChange={(e) => onChange({ email: e.target.value })}
        placeholder="ایمیل (اختیاری)"
        aria-label="ایمیل مخاطب"
        className={CUSTOM_INPUT_CLASS}
      />
    </div>
  );
}

/* =========================================================
   Props
========================================================= */

interface ServiceNotificationComposerProps {
  enabled: boolean;
  onEnabledChange: (value: boolean) => void;
  value: ComposerNotification[];
  onChange: (next: ComposerNotification[]) => void;
  careRecipientId: number | null;
  serviceId?: number | null;
  /** Provider selected in the service form — restricts the assigned-provider list. */
  performerId?: string | null;
  serviceDate: string | null;
  serviceStartTime: string;
  errors?: ServiceNotificationValidationIssue[];
}

/* =========================================================
   Component
========================================================= */

export default function ServiceNotificationComposer({
  enabled,
  onEnabledChange,
  value,
  onChange,
  careRecipientId,
  serviceId,
  performerId,
  serviceDate,
  serviceStartTime,
  errors = [],
}: ServiceNotificationComposerProps) {
  const [expanded, setExpanded] = useState<number | null>(0);
  const [previews, setPreviews] = useState<Record<number, ServiceNotificationPreviewDto | null>>({});
  const [previewLoading, setPreviewLoading] = useState<number | null>(null);
  const [savingTemplateIndex, setSavingTemplateIndex] = useState<number | null>(null);
  const [templateName, setTemplateName] = useState('');
  const [customDrafts, setCustomDrafts] = useState<Record<number, CustomRecipientDraft>>({});
  const [editingRecipient, setEditingRecipient] = useState<{ index: number; key: string } | null>(null);
  const [customEditDraft, setCustomEditDraft] = useState<CustomRecipientDraft>(EMPTY_CUSTOM_RECIPIENT);

  const candidatesQuery = useQuery({
    queryKey: ['service-notification-recipients', careRecipientId, serviceId, performerId ?? null],
    queryFn: () =>
      patientServicesService.getNotificationRecipientCandidates(careRecipientId, serviceId, performerId),
    enabled: enabled && (Boolean(careRecipientId) || Boolean(serviceId)),
  });

  const templatesQuery = useQuery({
    queryKey: ['service-notification-templates-all'],
    queryFn: () =>
      serviceNotificationTemplateService.getAll(true).catch(() => [] as ServiceNotificationTemplateDto[]),
    enabled,
  });

  const candidates = candidatesQuery.data;
  const templates = templatesQuery.data ?? [];

  const recipientGroups = useMemo(() => {
    const groups: { key: string; title: string; items: ServiceNotificationRecipientCandidateDto[] }[] = [
      { key: 'providers', title: 'خدمت‌دهنده تخصیص‌یافته', items: candidates?.assignedProviders ?? [] },
      { key: 'patient', title: 'خود بیمار', items: candidates?.patient ? [candidates.patient] : [] },
      { key: 'family', title: 'خانواده بیمار', items: candidates?.patientFamily ? [candidates.patientFamily] : [] },
      { key: 'admins', title: 'مدیران', items: candidates?.admins ?? [] },
      { key: 'supervisors', title: 'سوپروایزرها', items: candidates?.supervisors ?? [] },
    ];
    return groups.filter((g) => g.items.length > 0);
  }, [candidates]);

  const hasCandidates = recipientGroups.length > 0;

  /* ---------- mutation helpers ---------- */

  const patchNotification = (index: number, patch: Partial<ComposerNotification>) => {
    onChange(value.map((n, i) => (i === index ? { ...n, ...patch } : n)));
  };

  const addNotification = () => {
    onChange([
      ...value,
      {
        channel: ServiceNotificationChannel.InApp,
        channels: [ServiceNotificationChannel.InApp],
        title: '',
        message: '',
        recipients: [],
        eventKey: 'service_notification',
      },
    ]);
    setExpanded(value.length);
  };

  const removeNotification = (index: number) => {
    onChange(value.filter((_, i) => i !== index));
    setPreviews((prev) => {
      const next: Record<number, ServiceNotificationPreviewDto | null> = {};
      Object.entries(prev).forEach(([k, v]) => {
        const n = Number(k);
        if (n < index) next[n] = v;
        else if (n > index) next[n - 1] = v;
      });
      return next;
    });
    setExpanded(null);
  };

  const toggleChannel = (index: number, channel: ServiceNotificationChannel) => {
    const notif = value[index];
    if (!notif) return;
    const current = getNotificationChannels(notif);
    const next = current.includes(channel)
      ? current.filter((c) => c !== channel)
      : [...current, channel];
    patchNotification(index, { channels: next, channel: next[0] ?? ServiceNotificationChannel.InApp });
    setPreviews((prev) => ({ ...prev, [index]: null }));
  };

  const toggleRecipient = (index: number, candidate: ServiceNotificationRecipientCandidateDto) => {
    const notif = value[index];
    if (!notif) return;
    const key = candidate.key;
    const exists = notif.recipients.some((r) => recipientKey(r) === key);
    const recipients = exists
      ? notif.recipients.filter((r) => recipientKey(r) !== key)
      : [...notif.recipients, candidateToRecipient(candidate)];
    patchNotification(index, { recipients });
  };

  const isRecipientSelected = (index: number, candidate: ServiceNotificationRecipientCandidateDto) =>
    value[index]?.recipients.some((r) => recipientKey(r) === candidate.key) ?? false;

  /* ---------- free-form recipients (relatives, neighbours, …) ---------- */

  const customDraft = (index: number): CustomRecipientDraft =>
    customDrafts[index] ?? EMPTY_CUSTOM_RECIPIENT;

  const patchCustomDraft = (index: number, patch: Partial<CustomRecipientDraft>) => {
    setCustomDrafts((prev) => ({
      ...prev,
      [index]: { ...(prev[index] ?? EMPTY_CUSTOM_RECIPIENT), ...patch },
    }));
  };

  const addCustomRecipient = (index: number) => {
    const notif = value[index];
    if (!notif) return;

    const draft = customDraft(index);
    const error = validateCustomRecipient(draft, getNotificationChannels(notif));
    if (error) {
      toast.error(error);
      return;
    }

    const recipient = buildCustomRecipient(draft);
    if (!recipient) {
      toast.error('نام مخاطب را وارد کنید.');
      return;
    }

    if (notif.recipients.some((r) => recipientKey(r) === recipientKey(recipient))) {
      toast.error('این مخاطب قبلاً افزوده شده است.');
      return;
    }

    patchNotification(index, { recipients: [...notif.recipients, recipient] });
    setCustomDrafts((prev) => ({ ...prev, [index]: EMPTY_CUSTOM_RECIPIENT }));
  };

  const removeRecipient = (index: number, key: string) => {
    const notif = value[index];
    if (!notif) return;
    patchNotification(index, {
      recipients: notif.recipients.filter((r) => recipientKey(r) !== key),
    });
    if (editingRecipient?.index === index && editingRecipient.key === key) {
      setEditingRecipient(null);
    }
  };

  /** Toggles the inline details/editor panel of a free-form recipient. */
  const openRecipientEditor = (index: number, recipient: ComposerRecipient) => {
    const key = recipientKey(recipient);
    if (editingRecipient?.index === index && editingRecipient.key === key) {
      setEditingRecipient(null);
      return;
    }
    setCustomEditDraft(recipientToDraft(recipient));
    setEditingRecipient({ index, key });
  };

  const cancelRecipientEdit = () => {
    setEditingRecipient(null);
    setCustomEditDraft(EMPTY_CUSTOM_RECIPIENT);
  };

  /** Persists the edited details on the existing recipient (keeping its key). */
  const saveRecipientEdit = (index: number) => {
    const notif = value[index];
    if (!notif) return;

    const error = validateCustomRecipient(customEditDraft, getNotificationChannels(notif));
    if (error) {
      toast.error(error);
      return;
    }

    const key = editingRecipient?.key;
    if (!key) return;

    patchNotification(index, {
      recipients: notif.recipients.map((r) =>
        recipientKey(r) === key
          ? {
              ...r,
              name: customEditDraft.name.trim(),
              role: customEditDraft.relation.trim() || undefined,
              phoneNumber: customEditDraft.phone.trim() || undefined,
              email: customEditDraft.email.trim() || undefined,
            }
          : r
      ),
    });
    toast.success('اطلاعات مخاطب به‌روزرسانی شد.');
    cancelRecipientEdit();
  };

  const applyTemplate = (index: number, templateId: number) => {
    const tpl = templates.find((t) => t.id === templateId);
    if (!tpl) return;
    patchNotification(index, {
      channels: [tpl.channel],
      channel: tpl.channel,
      title: tpl.title,
      message: tpl.message,
      emailSubject: tpl.emailSubject ?? undefined,
      templateId: tpl.id,
      recipients: tpl.recipients.map((r) => ({
        _key: r.userId ? `user:${r.userId}` : `name:${r.name}|${r.role ?? ''}`,
        name: r.name,
        role: r.role ?? undefined,
        phoneNumber: r.phoneNumber ?? undefined,
        email: r.email ?? undefined,
        userId: r.userId ?? undefined,
        recipientType: r.recipientType,
      })),
    });
    setPreviews((prev) => ({ ...prev, [index]: null }));
  };

  const saveAsTemplate = async (index: number) => {
    const notif = value[index];
    if (!notif) return;
    const name = templateName.trim();
    if (!name) {
      toast.error('نام الگو را وارد کنید.');
      return;
    }
    if (!notif.title?.trim() || !notif.message?.trim()) {
      toast.error('عنوان و متن اعلان برای ذخیره الگو الزامی است.');
      return;
    }
    const channels = getNotificationChannels(notif);
    if (channels.length === 0) {
      toast.error('ابتدا روش ارسال را انتخاب کنید.');
      return;
    }
    try {
      await serviceNotificationTemplateService.create({
        name,
        channel: channels[0],
        title: notif.title.trim(),
        message: notif.message.trim(),
        emailSubject: notif.emailSubject ?? null,
        isActive: true,
        recipients: notif.recipients.map((r) => ({
          name: r.name,
          role: r.role ?? null,
          phoneNumber: r.phoneNumber ?? null,
          email: r.email ?? null,
          userId: r.userId ?? null,
          recipientType: r.recipientType,
        })),
      });
      toast.success('الگوی اعلان با موفقیت ذخیره شد.');
      await templatesQuery.refetch();
      setTemplateName('');
      setSavingTemplateIndex(null);
    } catch {
      toast.error('ذخیره الگو ناموفق بود.');
    }
  };

  const loadPreview = async (index: number) => {
    const notif = value[index];
    if (!notif) return;
    const channels = getNotificationChannels(notif);
    if (channels.length === 0) {
      toast.error('ابتدا روش ارسال را انتخاب کنید.');
      return;
    }
    setPreviewLoading(index);
    try {
      const result = await patientServicesService.previewNotification({
        eventKey: notif.eventKey ?? 'service_notification',
        channels,
        customTitle: notif.title ?? null,
        customMessage: notif.message ?? null,
        emailSubject: notif.emailSubject ?? null,
        note: notif.note ?? null,
        careRecipientId,
        serviceId,
      });
      setPreviews((prev) => ({ ...prev, [index]: result }));
    } catch {
      toast.error('دریافت پیش‌نمایش ناموفق بود.');
    } finally {
      setPreviewLoading(null);
    }
  };

  const notificationErrors = (index: number) => errors.find((e) => e.index === index)?.messages ?? [];

  /* ---------- render ---------- */

  return (
    <div className="bg-white rounded-2xl border border-gray-200 overflow-hidden">
      {/* Header + toggle */}
      <div className="bg-gradient-to-l from-teal-600 to-emerald-500 px-4 py-3 flex items-center justify-between text-white">
        <div className="flex items-center gap-2">
          <div className="bg-white/20 p-2 rounded-lg backdrop-blur-sm">
            <Bell className="w-4 h-4" />
          </div>
          <div>
            <div className="text-sm font-bold">ایجاد اعلان برای خدمت</div>
            <div className="text-[11px] text-teal-50">
              پیامک، اعلان داخل برنامه و ایمیل — چند گیرنده و زمان‌بندی پیشرفته
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onEnabledChange(!enabled)}
          className={cn(
            'relative w-12 h-6 rounded-full transition-colors',
            enabled ? 'bg-white/90' : 'bg-white/30'
          )}
          aria-pressed={enabled}
        >
          <span
            className={cn(
              'absolute top-0.5 w-5 h-5 rounded-full shadow transition-all',
              enabled ? 'right-0.5 bg-teal-600' : 'right-6 bg-white'
            )}
          />
        </button>
      </div>

      {enabled && (
        <div className="p-4 space-y-4">
          {!hasCandidates && (
            <div className="flex items-start gap-2 text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">
              <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
              <span>
                {careRecipientId || serviceId
                  ? 'گیرنده‌ای برای این خدمت یافت نشد. از تخصیص خدمت‌دهنده یا اطلاعات تماس بیمار مطمئن شوید.'
                  : 'برای مشاهده فهرست گیرندگان، ابتدا بیمار را انتخاب کنید.'}
              </span>
            </div>
          )}

          {candidates?.warnings?.map((warning) => (
            <div
              key={warning}
              className="flex items-start gap-2 text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2"
            >
              <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
              <span>{warning}</span>
            </div>
          ))}

          {value.map((notif, ni) => {
            const channels = getNotificationChannels(notif);
            const mode = getScheduleMode(notif);
            const issues = notificationErrors(ni);
            const isOpen = expanded === ni;
            const preview = previews[ni];

            return (
              <div key={ni} className="border border-gray-200 rounded-2xl bg-gray-50/60 overflow-hidden">
                {/* Card header */}
                <div className="flex items-center justify-between px-3 py-2 bg-white border-b border-gray-100">
                  <button
                    type="button"
                    onClick={() => setExpanded(isOpen ? null : ni)}
                    className="flex items-center gap-2 text-xs font-bold text-gray-700"
                  >
                    {isOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                    اعلان {ni + 1}
                    <span className="flex items-center gap-1 text-[11px] font-medium text-gray-500">
                      {channels.map((c) => (
                        <span key={c} className="flex items-center gap-0.5">
                          {getChannelIcon(c, 'w-3.5 h-3.5')}
                          {getChannelLabel(c)}
                        </span>
                      ))}
                      {channels.length === 0 && <span className="text-red-500">بدون روش ارسال</span>}
                    </span>
                  </button>

                  <div className="flex items-center gap-2">
                    {savingTemplateIndex === ni ? (
                      <>
                        <input
                          type="text"
                          autoFocus
                          placeholder="نام الگو"
                          value={templateName}
                          onChange={(e) => setTemplateName(e.target.value)}
                          className="px-2 py-1 border border-gray-300 rounded text-xs w-28"
                        />
                        <button
                          type="button"
                          onClick={() => void saveAsTemplate(ni)}
                          className="text-green-600 hover:text-green-800"
                          title="ذخیره الگو"
                        >
                          <Save className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setSavingTemplateIndex(null);
                            setTemplateName('');
                          }}
                          className="text-gray-400 hover:text-gray-600"
                        >
                          <XCircle className="w-4 h-4" />
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setSavingTemplateIndex(ni);
                          setTemplateName('');
                        }}
                        className="text-indigo-500 hover:text-indigo-700"
                        title="ذخیره به‌عنوان الگو"
                      >
                        <Save className="w-4 h-4" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => removeNotification(ni)}
                      className="text-red-500 hover:text-red-700"
                      title="حذف اعلان"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {isOpen && (
                  <div className="p-3 space-y-4">
                    {/* 1. Channels */}
                    <section className="space-y-2">
                      <div className="text-xs font-bold text-gray-700">روش‌های ارسال</div>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        {DELIVERY_CHANNELS.map((c) => {
                          const selected = channels.includes(c.value);
                          return (
                            <button
                              key={c.value}
                              type="button"
                              onClick={() => toggleChannel(ni, c.value)}
                              className={cn(
                                'flex items-start gap-2 p-2.5 rounded-xl border text-right transition-all',
                                selected
                                  ? 'border-teal-500 bg-teal-50 ring-1 ring-teal-400/40'
                                  : 'border-gray-200 bg-white hover:border-teal-300'
                              )}
                            >
                              <span
                                className={cn(
                                  'mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border',
                                  selected ? 'border-teal-600 bg-teal-600 text-white' : 'border-gray-300 bg-white'
                                )}
                              >
                                {selected && <CheckCircle2 className="w-3 h-3" />}
                              </span>
                              <span className="flex flex-col">
                                <span className="flex items-center gap-1 text-xs font-bold text-gray-800">
                                  {getChannelIcon(c.value, 'w-3.5 h-3.5')}
                                  {c.label}
                                </span>
                                <span className="text-[10px] text-gray-500">{c.description}</span>
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </section>

                    {/* 2. Recipients */}
                    <section className="space-y-2">
                      <div className="flex items-center justify-between">
                        <div className="text-xs font-bold text-gray-700">
                          گیرندگان ({notif.recipients.length})
                        </div>
                        {notif.recipients.length > 0 && (
                          <button
                            type="button"
                            onClick={() => patchNotification(ni, { recipients: [] })}
                            className="text-[11px] text-gray-400 hover:text-red-500"
                          >
                            پاک کردن انتخاب‌ها
                          </button>
                        )}
                      </div>

                      {/* Selected recipients — system users and free-form contacts */}
                      {notif.recipients.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {notif.recipients.map((r) => {
                            const key = recipientKey(r);
                            const editable = isFreeFormRecipient(r);
                            const isEditing =
                              editingRecipient?.index === ni && editingRecipient?.key === key;
                            return (
                              <span
                                key={key}
                                className={cn(
                                  'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px]',
                                  isEditing
                                    ? 'border-teal-500 bg-teal-100 text-teal-900'
                                    : 'border-teal-200 bg-teal-50 text-teal-800'
                                )}
                              >
                                {editable ? (
                                  <button
                                    type="button"
                                    onClick={() => openRecipientEditor(ni, r)}
                                    title="مشاهده و ویرایش اطلاعات مخاطب"
                                    className="inline-flex min-w-0 items-center gap-1"
                                  >
                                    <User className="w-3 h-3 shrink-0" />
                                    <span className="truncate max-w-[12rem]">
                                      {r.name}
                                      {r.role ? ` (${r.role})` : ''}
                                    </span>
                                    {isEditing ? (
                                      <ChevronUp className="w-3 h-3 shrink-0" />
                                    ) : (
                                      <ChevronDown className="w-3 h-3 shrink-0" />
                                    )}
                                  </button>
                                ) : (
                                  <>
                                    <User className="w-3 h-3 shrink-0" />
                                    <span className="truncate max-w-[12rem]">
                                      {r.name}
                                      {r.role ? ` (${r.role})` : ''}
                                    </span>
                                  </>
                                )}
                                <button
                                  type="button"
                                  onClick={() => removeRecipient(ni, key)}
                                  className="text-teal-500 hover:text-red-500"
                                  title="حذف گیرنده"
                                >
                                  <XCircle className="w-3.5 h-3.5" />
                                </button>
                              </span>
                            );
                          })}
                        </div>
                      )}

                      {/* Inline viewer/editor for the selected free-form recipient */}
                      {editingRecipient?.index === ni && (
                        <div className="space-y-2 rounded-xl border border-teal-200 bg-teal-50/60 p-2">
                          <div className="flex items-center justify-between text-[11px] font-bold text-teal-800">
                            <span className="flex items-center gap-1.5">
                              <User className="w-3.5 h-3.5" />
                              مشاهده و ویرایش مخاطب
                            </span>
                            <button
                              type="button"
                              onClick={cancelRecipientEdit}
                              className="text-gray-400 hover:text-gray-600"
                              title="بستن"
                            >
                              <XCircle className="w-3.5 h-3.5" />
                            </button>
                          </div>
                          <CustomRecipientFields
                            draft={customEditDraft}
                            onChange={(patch) =>
                              setCustomEditDraft((prev) => ({ ...prev, ...patch }))
                            }
                          />
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => saveRecipientEdit(ni)}
                              className="inline-flex items-center gap-1 rounded-lg bg-teal-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-teal-700 transition-colors"
                            >
                              <Save className="w-3.5 h-3.5" />
                              ذخیره تغییرات
                            </button>
                            <button
                              type="button"
                              onClick={cancelRecipientEdit}
                              className="rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-xs font-bold text-gray-600 hover:bg-gray-50 transition-colors"
                            >
                              انصراف
                            </button>
                          </div>
                          <p className="text-[10px] text-teal-700/80">
                            برای ویرایش، مقادیر را تغییر دهید و «ذخیره تغییرات» را بزنید. حذف مخاطب از دکمه × روی چیپ انجام می‌شود.
                          </p>
                        </div>
                      )}

                      {/* Free-form recipient — e.g. the patient's son who has no user account */}
                      <div className="rounded-xl border border-gray-200 bg-white p-2 space-y-2">
                        <div className="flex items-center gap-1.5 text-[11px] font-bold text-gray-500">
                          <Plus className="w-3.5 h-3.5" />
                          افزودن مخاطب دلخواه بیمار (نام، نسبت، شماره موبایل)
                        </div>
                        <CustomRecipientFields
                          draft={customDraft(ni)}
                          onChange={(patch) => patchCustomDraft(ni, patch)}
                        />
                        <button
                          type="button"
                          onClick={() => addCustomRecipient(ni)}
                          className="inline-flex items-center gap-1 rounded-lg bg-teal-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-teal-700 transition-colors"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          افزودن مخاطب
                        </button>
                      </div>

                      {hasCandidates ? (
                        <div className="space-y-2">
                          {recipientGroups.map((group) => (
                            <div key={group.key} className="rounded-xl border border-gray-200 bg-white p-2">
                              <div className="mb-1.5 text-[11px] font-bold text-gray-500">{group.title}</div>
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                                {group.items.map((candidate) => {
                                  const selected = isRecipientSelected(ni, candidate);
                                  return (
                                    <button
                                      key={candidate.key}
                                      type="button"
                                      onClick={() => toggleRecipient(ni, candidate)}
                                      className={cn(
                                        'flex items-center justify-between gap-2 rounded-lg border px-2 py-1.5 text-right transition-all',
                                        selected ? 'border-teal-500 bg-teal-50' : 'border-gray-200 hover:border-teal-300'
                                      )}
                                    >
                                      <span className="flex items-center gap-2 min-w-0">
                                        <span
                                          className={cn(
                                            'flex h-4 w-4 shrink-0 items-center justify-center rounded border',
                                            selected
                                              ? 'border-teal-600 bg-teal-600 text-white'
                                              : 'border-gray-300 bg-white'
                                          )}
                                        >
                                          {selected && <CheckCircle2 className="w-3 h-3" />}
                                        </span>
                                        <User className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                                        <span className="truncate text-xs text-gray-800">
                                          {candidate.name}
                                          {candidate.role ? ` (${candidate.role})` : ''}
                                        </span>
                                      </span>
                                      <span className="flex items-center gap-1 shrink-0">
                                        <span
                                          title={candidate.hasPhone ? candidate.phoneNumber ?? 'دارد' : 'شماره ثبت نشده'}
                                          className={cn(
                                            'rounded px-1 py-0.5 text-[10px]',
                                            candidate.hasPhone ? 'bg-emerald-50 text-emerald-600' : 'bg-red-50 text-red-500'
                                          )}
                                        >
                                          پیامک
                                        </span>
                                        <span
                                          title={candidate.hasEmail ? candidate.email ?? 'دارد' : 'ایمیل ثبت نشده'}
                                          className={cn(
                                            'rounded px-1 py-0.5 text-[10px]',
                                            candidate.hasEmail ? 'bg-emerald-50 text-emerald-600' : 'bg-red-50 text-red-500'
                                          )}
                                        >
                                          ایمیل
                                        </span>
                                        <span
                                          title={candidate.userId ? 'حساب کاربری فعال' : 'بدون حساب کاربری'}
                                          className={cn(
                                            'rounded px-1 py-0.5 text-[10px]',
                                            candidate.userId ? 'bg-emerald-50 text-emerald-600' : 'bg-red-50 text-red-500'
                                          )}
                                        >
                                          پنل
                                        </span>
                                      </span>
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div className="rounded-xl border border-dashed border-gray-200 p-3 text-center text-[11px] text-gray-400">
                          گیرنده‌ای در دسترس نیست.
                        </div>
                      )}
                    </section>

                    {/* 3. Content */}
                    <section className="space-y-2">
                      <div className="text-xs font-bold text-gray-700">محتوای اعلان</div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <label className="space-y-1">
                          <span className="text-[11px] text-gray-500">قالب رویداد (تنظیمات پیام)</span>
                          <select
                            value={notif.eventKey ?? 'service_notification'}
                            onChange={(e) => {
                              patchNotification(ni, { eventKey: e.target.value });
                              setPreviews((prev) => ({ ...prev, [ni]: null }));
                            }}
                            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs bg-white"
                          >
                            {SERVICE_EVENT_OPTIONS.map((o) => (
                              <option key={o.value} value={o.value}>
                                {o.label}
                              </option>
                            ))}
                          </select>
                        </label>

                        {templates.length > 0 && (
                          <label className="space-y-1">
                            <span className="text-[11px] text-gray-500">استفاده از الگوی ذخیره‌شده</span>
                            <select
                              value=""
                              onChange={(e) => {
                                const val = e.target.value;
                                if (val) applyTemplate(ni, Number(val));
                              }}
                              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs bg-white"
                            >
                              <option value="">انتخاب الگو...</option>
                              {templates.map((t) => (
                                <option key={t.id} value={t.id}>
                                  {t.name} ({getChannelLabel(t.channel)})
                                </option>
                              ))}
                            </select>
                          </label>
                        )}
                      </div>

                      <input
                        type="text"
                        placeholder="عنوان سفارشی (اختیاری — در صورت خالی بودن از قالب استفاده می‌شود)"
                        value={notif.title ?? ''}
                        onChange={(e) => {
                          patchNotification(ni, { title: e.target.value });
                          setPreviews((prev) => ({ ...prev, [ni]: null }));
                        }}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs"
                      />

                      {channels.includes(ServiceNotificationChannel.Email) && (
                        <input
                          type="text"
                          placeholder="موضوع ایمیل سفارشی (اختیاری)"
                          value={notif.emailSubject ?? ''}
                          onChange={(e) => patchNotification(ni, { emailSubject: e.target.value })}
                          className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs"
                        />
                      )}

                      <textarea
                        rows={2}
                        placeholder="متن سفارشی (اختیاری — در صورت خالی بودن از قالب استفاده می‌شود)"
                        value={notif.message ?? ''}
                        onChange={(e) => {
                          patchNotification(ni, { message: e.target.value });
                          setPreviews((prev) => ({ ...prev, [ni]: null }));
                        }}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs resize-none"
                      />

                      <input
                        type="text"
                        placeholder="یادداشت برای متغیر {Note} (اختیاری)"
                        value={notif.note ?? ''}
                        onChange={(e) => patchNotification(ni, { note: e.target.value })}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs"
                      />

                      <div className="rounded-lg bg-slate-50 border border-slate-200 px-3 py-2 text-[11px] text-slate-500 leading-5">
                        متغیرهای پشتیبانی‌شده: <span dir="ltr" className="font-mono">{'{PatientName}'}</span>،{' '}
                        <span dir="ltr" className="font-mono">{'{ServiceTitle}'}</span>،{' '}
                        <span dir="ltr" className="font-mono">{'{ScheduledTime}'}</span>،{' '}
                        <span dir="ltr" className="font-mono">{'{Date}'}</span>،{' '}
                        <span dir="ltr" className="font-mono">{'{Time}'}</span>،{' '}
                        <span dir="ltr" className="font-mono">{'{Note}'}</span>
                      </div>

                      <button
                        type="button"
                        onClick={() => void loadPreview(ni)}
                        disabled={previewLoading === ni}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-50 px-3 py-1.5 text-xs font-bold text-indigo-700 hover:bg-indigo-100 disabled:opacity-60"
                      >
                        {previewLoading === ni ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Eye className="w-3.5 h-3.5" />
                        )}
                        پیش‌نمایش پیام
                      </button>

                      {preview && (
                        <div className="space-y-2 rounded-xl border border-indigo-100 bg-indigo-50/40 p-2.5">
                          <div className="flex items-center gap-1.5 text-[11px] font-bold text-indigo-700">
                            <Sparkles className="w-3.5 h-3.5" />
                            پیش‌نمایش نهایی — {preview.eventDisplayName ?? preview.eventKey}
                          </div>
                          {preview.channels.map((cp) => (
                            <div key={cp.channel} className="rounded-lg border border-indigo-100 bg-white p-2">
                              <div className="flex items-center gap-1.5 text-[11px] font-bold text-gray-600">
                                {getChannelIcon(cp.channel, 'w-3.5 h-3.5')}
                                {getChannelLabel(cp.channel)}
                                {!cp.isConfigured && (
                                  <span className="flex items-center gap-1 text-red-500">
                                    <AlertTriangle className="w-3 h-3" />
                                    {cp.warning ?? 'قالب تعریف نشده است.'}
                                  </span>
                                )}
                              </div>
                              {cp.subject && (
                                <div className="mt-1 text-[11px] text-gray-500">
                                  موضوع: {cp.subject}
                                </div>
                              )}
                              {cp.title && cp.channel !== ServiceNotificationChannel.Email && (
                                <div className="mt-1 text-xs font-semibold text-gray-800">{cp.title}</div>
                              )}
                              <div className="mt-1 whitespace-pre-wrap text-[11px] leading-5 text-gray-700">
                                {cp.body || <span className="text-gray-400">(متن خالی)</span>}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </section>

                    {/* 4. Scheduling */}
                    <section className="space-y-2">
                      <div className="text-xs font-bold text-gray-700">زمان‌بندی ارسال</div>

                      <div className="flex flex-wrap gap-1.5">
                        {(
                          [
                            { value: 'immediate', label: 'فوری / هنگام رویداد' },
                            { value: 'relative', label: 'چند روز و ساعت قبل از خدمت' },
                            { value: 'absolute', label: 'تاریخ و ساعت مشخص' },
                          ] as { value: NotificationScheduleMode; label: string }[]
                        ).map((opt) => (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() => {
                              if (opt.value === 'immediate') {
                                patchNotification(ni, { reminderOffsetMinutes: null, scheduledSendAt: null });
                              } else if (opt.value === 'relative') {
                                const existing = notif.reminderOffsetMinutes ?? 60;
                                patchNotification(ni, { reminderOffsetMinutes: existing, scheduledSendAt: null });
                              } else {
                                const base = resolveServiceStartDate(serviceDate, serviceStartTime) ?? new Date(Date.now() + 3600000);
                                patchNotification(ni, { reminderOffsetMinutes: null, scheduledSendAt: base.toISOString() });
                              }
                            }}
                            className={cn(
                              'rounded-lg border px-2.5 py-1.5 text-[11px] font-bold transition-all',
                              mode === opt.value
                                ? 'border-teal-500 bg-teal-50 text-teal-700'
                                : 'border-gray-200 bg-white text-gray-600 hover:border-teal-300'
                            )}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>

                      {mode === 'relative' && (
                        <div className="space-y-2 rounded-xl border border-gray-200 bg-white p-2.5">
                          <div className="grid grid-cols-2 gap-2">
                            <label className="space-y-1">
                              <span className="text-[11px] text-gray-500">روز قبل از خدمت</span>
                              <input
                                type="number"
                                min={0}
                                value={Math.floor((notif.reminderOffsetMinutes ?? 0) / 1440)}
                                onChange={(e) => {
                                  const days = Math.max(0, Number(e.target.value) || 0);
                                  const hours = Math.floor(((notif.reminderOffsetMinutes ?? 0) % 1440) / 60);
                                  patchNotification(ni, { reminderOffsetMinutes: days * 1440 + hours * 60 });
                                }}
                                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs"
                              />
                            </label>
                            <label className="space-y-1">
                              <span className="text-[11px] text-gray-500">ساعت قبل از خدمت</span>
                              <input
                                type="number"
                                min={0}
                                max={23}
                                value={Math.floor(((notif.reminderOffsetMinutes ?? 0) % 1440) / 60)}
                                onChange={(e) => {
                                  const days = Math.floor((notif.reminderOffsetMinutes ?? 0) / 1440);
                                  const hours = Math.min(23, Math.max(0, Number(e.target.value) || 0));
                                  patchNotification(ni, { reminderOffsetMinutes: days * 1440 + hours * 60 });
                                }}
                                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs"
                              />
                            </label>
                          </div>
                          <div className="flex items-center gap-1.5 text-[11px] text-teal-700">
                            <Clock className="w-3.5 h-3.5" />
                            {serviceDate
                              ? `زمان ارسال: ${computeRelativeSendLabel(
                                  serviceDate,
                                  serviceStartTime,
                                  notif.reminderOffsetMinutes ?? 0
                                )}`
                              : 'برای محاسبه زمان ارسال، تاریخ خدمت را مشخص کنید.'}
                          </div>
                        </div>
                      )}

                      {mode === 'absolute' && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 rounded-xl border border-gray-200 bg-white p-2.5">
                          <label className="space-y-1">
                            <span className="text-[11px] text-gray-500">تاریخ ارسال (شمسی)</span>
                            <DatePicker
                              calendar={persianCalendar}
                              locale={persianFaLocale}
                              format="YYYY/MM/DD"
                              portal
                              value={notif.scheduledSendAt ? new Date(notif.scheduledSendAt) : null}
                              onChange={(date: any) => {
                                if (!date) {
                                  patchNotification(ni, { scheduledSendAt: null });
                                  return;
                                }
                                const d: Date = date.toDate();
                                const prev = notif.scheduledSendAt ? new Date(notif.scheduledSendAt) : null;
                                d.setHours(prev ? prev.getHours() : 9, prev ? prev.getMinutes() : 0, 0, 0);
                                patchNotification(ni, { scheduledSendAt: d.toISOString() });
                              }}
                              inputClass="w-full !px-3 !py-2 !rounded-lg !border !border-gray-300 !text-xs"
                              containerStyle={{ width: '100%', display: 'block' }}
                            />
                          </label>
                          <label className="space-y-1">
                            <span className="text-[11px] text-gray-500">ساعت ارسال</span>
                            <input
                              type="time"
                              value={
                                notif.scheduledSendAt
                                  ? `${String(new Date(notif.scheduledSendAt).getHours()).padStart(2, '0')}:${String(
                                      new Date(notif.scheduledSendAt).getMinutes()
                                    ).padStart(2, '0')}`
                                  : '09:00'
                              }
                              onChange={(e) => {
                                const [hh, mm] = e.target.value.split(':').map(Number);
                                const d = notif.scheduledSendAt ? new Date(notif.scheduledSendAt) : new Date();
                                d.setHours(hh || 0, mm || 0, 0, 0);
                                patchNotification(ni, { scheduledSendAt: d.toISOString() });
                              }}
                              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs"
                            />
                          </label>
                          <div className="sm:col-span-2 flex items-center gap-1.5 text-[11px] text-teal-700">
                            <Clock className="w-3.5 h-3.5" />
                            {notif.scheduledSendAt
                              ? `زمان ارسال: ${new DateObject(new Date(notif.scheduledSendAt))
                                  .convert(persianCalendar, persianFaLocale)
                                  .format('YYYY/MM/DD HH:mm')}`
                              : 'تاریخ و ساعت ارسال را انتخاب کنید.'}
                          </div>
                        </div>
                      )}

                      {mode === 'immediate' && (
                        <div className="flex items-center gap-1.5 text-[11px] text-gray-500">
                          <Clock className="w-3.5 h-3.5" />
                          اعلان بلافاصله پس از ثبت خدمت ارسال می‌شود.
                        </div>
                      )}
                    </section>

                    {/* Validation issues */}
                    {issues.length > 0 && (
                      <div className="space-y-1 rounded-xl border border-red-200 bg-red-50 p-2.5">
                        {issues.map((msg) => (
                          <div key={msg} className="flex items-start gap-1.5 text-[11px] text-red-600">
                            <XCircle className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                            <span>{msg}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}

          {value.length === 0 && (
            <div className="rounded-xl border border-dashed border-gray-200 p-4 text-center text-[11px] text-gray-400">
              هنوز اعلانی تعریف نشده است. برای شروع، «افزودن اعلان» را انتخاب کنید.
            </div>
          )}

          <button
            type="button"
            onClick={addNotification}
            className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-teal-300 bg-teal-50/50 px-3 py-2 text-xs font-bold text-teal-700 hover:bg-teal-50"
          >
            <Plus className="w-3.5 h-3.5" />
            افزودن اعلان
          </button>

          {/* 5. Summary */}
          {value.length > 0 && (
            <div className="rounded-2xl border border-gray-200 bg-slate-50 p-3">
              <div className="mb-2 text-xs font-bold text-gray-700">خلاصه نهایی</div>
              <div className="space-y-2">
                {value.map((notif, ni) => {
                  const channels = getNotificationChannels(notif);
                  const mode = getScheduleMode(notif);
                  let scheduleText = 'ارسال فوری';
                  if (mode === 'relative') {
                    scheduleText = serviceDate
                      ? computeRelativeSendLabel(serviceDate, serviceStartTime, notif.reminderOffsetMinutes ?? 0)
                      : `${notif.reminderOffsetMinutes ?? 0} دقیقه قبل از خدمت`;
                  } else if (mode === 'absolute' && notif.scheduledSendAt) {
                    scheduleText = new DateObject(new Date(notif.scheduledSendAt))
                      .convert(persianCalendar, persianFaLocale)
                      .format('YYYY/MM/DD HH:mm');
                  }

                  return (
                    <div key={ni} className="rounded-xl border border-gray-200 bg-white p-2.5 text-[11px]">
                      <div className="flex flex-wrap items-center gap-1.5 font-bold text-gray-700">
                        <span>اعلان {ni + 1}</span>
                        <span className="text-gray-300">|</span>
                        {channels.length > 0 ? (
                          channels.map((c) => (
                            <span key={c} className="flex items-center gap-0.5 text-gray-600">
                              {getChannelIcon(c, 'w-3 h-3')}
                              {getChannelLabel(c)}
                            </span>
                          ))
                        ) : (
                          <span className="text-red-500">بدون روش ارسال</span>
                        )}
                      </div>
                      <div className="mt-1 text-gray-500">
                        گیرندگان: {notif.recipients.length > 0
                          ? notif.recipients.map((r) => `${r.name}${r.role ? ` (${r.role})` : ''}`).join('، ')
                          : 'انتخاب نشده'}
                      </div>
                      <div className="mt-1 flex items-center gap-1 text-gray-500">
                        <Clock className="w-3 h-3" />
                        {scheduleText}
                      </div>
                      <div className="mt-1 text-gray-500">
                        محتوا: {notif.title?.trim() || notif.message?.trim()
                          ? 'محتوای سفارشی'
                          : 'از قالب رویداد تنظیمات استفاده می‌شود'}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
