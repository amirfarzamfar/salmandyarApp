'use client';

import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import {
  Bell,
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
  Info,
  Pill,
  PackageMinus,
} from 'lucide-react';

import DatePicker from 'react-multi-date-picker';
import DateObjectImport from 'react-date-object';
import persianCalendar from 'react-date-object/calendars/persian';
import persianFaLocale from 'react-date-object/locales/persian_fa';

import { medicationService } from '@/services/medication.service';

import {
  ServiceNotificationChannel,
  type ServiceNotificationRecipientCandidateDto,
  type ServiceNotificationPreviewDto,
} from '@/types/patient-service';

import {
  // Shared, medication-agnostic helpers — deliberately reused from the service
  // composer so channel / recipient / scheduling behaviour stays identical.
  DELIVERY_CHANNELS,
  getChannelLabel,
  getChannelIcon,
  getNotificationChannels,
  getScheduleMode,
  buildCustomRecipient,
  validateCustomRecipient,
  isFreeFormRecipient,
  recipientToDraft,
  toApiNotifications,
  computeRelativeSendLabel,
  resolveServiceStartDate,
  validateServiceNotifications,
  EMPTY_CUSTOM_RECIPIENT,
  type ComposerRecipient,
  type ComposerNotification,
  type NotificationScheduleMode,
  type CustomRecipientDraft,
  type ServiceNotificationValidationIssue,
} from '@/components/admin/patient-services/ServiceNotificationComposer';

import { cn } from '@/lib/utils';

const DateObject = ((DateObjectImport as any)?.default ?? DateObjectImport) as any;

/**
 * The two jobs an advanced medication notification exists for — plus missed-dose
 * escalation which shares the same adherence scheduling.
 */
const MEDICATION_PURPOSES: {
  value: string;
  label: string;
  description: string;
  icon: 'pill' | 'missed' | 'stock';
}[] = [
  {
    value: 'medication_notification',
    label: 'مدیریت مصرف دارو',
    description: 'یادآوری و پیگیری مصرف دارو پیش از موعد',
    icon: 'pill',
  },
  {
    value: 'medication_missed_dose',
    label: 'هشدار فراموشی دوز',
    description: 'اگر دوز تا پایان مهلت مجاز تاخیر ثبت نشود',
    icon: 'missed',
  },
  {
    value: 'medication_low_stock',
    label: 'هشدار اتمام موجودی',
    description: 'اطلاع‌رسانی کمبود و اتمام موجودی دارو',
    icon: 'stock',
  },
];

/**
 * Reminder offsets and the allowed delay are always expressed in minutes —
 * never hours or days — so "X minutes before the dose" stays precise.
 */
function formatMinutesLabel(minutes: number): string {
  return `${minutes} دقیقه قبل`;
}

const MINUTE_PRESETS = [10, 15, 30, 60, 120, 360];

/**
 * مهلت‌های رایج «تاخیر مجاز» برای هشدار فراموشی دوز. این مقدار روی خود دارو
 * (gracePeriodMinutes) ذخیره می‌شود و همان موتور دارو را هدایت می‌کند.
 */
const GRACE_PERIOD_PRESETS = [15, 30, 45, 60, 90, 120];

/**
 * Derives the medication's start time (HH:mm) from the frequency detail so the
 * composer can compute relative reminders. Falls back to 09:00 when the pattern
 * carries no explicit clock time (e.g. interval-based dosing).
 */
export function resolveMedicationStartTime(
  frequencyDetail: string | null | undefined
): string {
  const detail = (frequencyDetail ?? '').trim();
  if (!detail) return '09:00';
  const timesPart = detail.includes('|') ? detail.split('|')[1] ?? '' : detail;
  const first = timesPart
    .split(',')
    .map((t) => t.trim())
    .filter(Boolean)[0];
  return first && /^\d{1,2}:\d{2}$/.test(first) ? first : '09:00';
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

const CUSTOM_INPUT_CLASS =
  'w-full rounded-lg border border-gray-200 px-2 py-1.5 text-xs outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-500/10';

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

interface MedicationNotificationComposerProps {
  enabled: boolean;
  onEnabledChange: (value: boolean) => void;
  value: ComposerNotification[];
  onChange: (next: ComposerNotification[]) => void;
  careRecipientId: number | null;
  medicationId?: number | null;
  /** ISO start date of the medication (used for relative scheduling). */
  medicationDate: string | null;
  /** HH:mm start time of the medication (used for relative scheduling). */
  medicationStartTime: string;
  /**
   * مهلت تاخیر مجاز دارو (دقیقه). در کارت «هشدار فراموشی دوز» نمایش داده می‌شود
   * و مقدارش روی خود دارو ذخیره می‌شود. اگر کنترل تغییر داده نشود فقط خواندنی است.
   */
  gracePeriodMinutes?: number | null;
  onGracePeriodChange?: (minutes: number) => void;
  errors?: ServiceNotificationValidationIssue[];
}

export default function MedicationNotificationComposer({
  enabled,
  onEnabledChange,
  value,
  onChange,
  careRecipientId,
  medicationId,
  medicationDate,
  medicationStartTime,
  gracePeriodMinutes,
  onGracePeriodChange,
  errors = [],
}: MedicationNotificationComposerProps) {
  const [expanded, setExpanded] = useState<number | null>(0);
  const [previews, setPreviews] = useState<Record<number, ServiceNotificationPreviewDto | null>>({});
  const [previewLoading, setPreviewLoading] = useState<number | null>(null);
  const [customDrafts, setCustomDrafts] = useState<Record<number, CustomRecipientDraft>>({});
  const [editingRecipient, setEditingRecipient] = useState<{ index: number; key: string } | null>(null);
  const [customEditDraft, setCustomEditDraft] = useState<CustomRecipientDraft>(EMPTY_CUSTOM_RECIPIENT);

  const candidatesQuery = useQuery({
    queryKey: ['medication-notification-recipients', careRecipientId, medicationId ?? null],
    queryFn: () => medicationService.getNotificationRecipientCandidates(careRecipientId, medicationId),
    enabled: enabled && Boolean(careRecipientId),
  });

  const candidates = candidatesQuery.data;

  const recipientGroups = useMemo(() => {
    const groups: { key: string; title: string; items: ServiceNotificationRecipientCandidateDto[] }[] = [
      { key: 'nurse', title: 'پرستار مسئول', items: candidates?.assignedProviders ?? [] },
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
        eventKey: 'medication_notification',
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

  /* ---------- free-form recipients ---------- */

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
      const result = await medicationService.previewNotification({
        eventKey: notif.eventKey ?? 'medication_notification',
        channels,
        customTitle: notif.title ?? null,
        customMessage: notif.message ?? null,
        emailSubject: notif.emailSubject ?? null,
        note: notif.note ?? null,
        careRecipientId,
        medicationId,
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

  const handleToggleEnabled = () => {
    const next = !enabled;
    // Starting from an empty state, seed one notification so the admin lands on
    // a ready-to-fill card instead of an empty panel.
    if (next && value.length === 0) {
      onChange([
        {
          channel: ServiceNotificationChannel.InApp,
          channels: [ServiceNotificationChannel.InApp],
          title: '',
          message: '',
          recipients: [],
          eventKey: 'medication_notification',
        },
      ]);
      setExpanded(0);
    }
    onEnabledChange(next);
  };

  return (
    <div className="bg-white rounded-2xl border border-gray-200 overflow-hidden">
      {/* Header + toggle */}
      <div className="bg-gradient-to-l from-teal-600 to-emerald-500 px-4 py-3 text-white">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <div className="bg-white/20 p-2 rounded-lg backdrop-blur-sm shrink-0">
              <Bell className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="text-sm font-bold">ایجاد اعلان دارو (پیشرفته)</div>
              <div className="text-[11px] text-teal-50">
                پیامک، اعلان داخل برنامه و ایمیل — چند گیرنده و زمان‌بندی دقیقه‌ای
              </div>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <span
              className={cn(
                'rounded-full px-2 py-0.5 text-[11px] font-bold',
                enabled ? 'bg-white text-teal-700' : 'bg-white/25 text-white'
              )}
            >
              {enabled ? 'فعال' : 'غیرفعال'}
            </span>
            <button
              type="button"
              role="switch"
              aria-checked={enabled}
              aria-label="فعال یا غیرفعال کردن اعلان پیشرفته دارو"
              onClick={handleToggleEnabled}
              className={cn(
                'relative h-7 w-14 shrink-0 rounded-full border-2 transition-colors',
                enabled ? 'border-white bg-white' : 'border-white/50 bg-black/25'
              )}
            >
              <span
                className={cn(
                  'absolute top-0.5 h-5 w-5 rounded-full shadow-md transition-all duration-200',
                  enabled ? 'right-7 bg-teal-600' : 'right-0.5 bg-white'
                )}
              />
            </button>
          </div>
        </div>
      </div>

      {!enabled && (
        <div className="flex items-start gap-2 px-4 py-3 text-[11px] text-gray-500">
          <Info className="w-4 h-4 mt-0.5 shrink-0 text-gray-400" />
          <span>
            این بخش اختیاری است. در صورت غیرفعال بودن، اعلان‌ها با همان سیستم ساده قبلی
            (گیرندگان یادآوری مصرف، مهلت مجاز تاخیر و هشدار اتمام موجودی) ارسال می‌شوند.
          </span>
        </div>
      )}

      {enabled && (
        <div className="p-4 space-y-4">
          {!hasCandidates && (
            <div className="flex items-start gap-2 text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">
              <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
              <span>
                {careRecipientId
                  ? 'گیرنده‌ای برای این بیمار یافت نشد. از اطلاعات تماس بیمار یا پرستار مسئول مطمئن شوید.'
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
            const purpose = notif.eventKey ?? 'medication_notification';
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

                      <div className="space-y-1">
                        <span className="text-[11px] text-gray-500">هدف اعلان (قالب پیام)</span>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                          {MEDICATION_PURPOSES.map((p) => {
                            const selected = purpose === p.value;
                            const Icon =
                              p.icon === 'pill' ? Pill : p.icon === 'missed' ? AlertTriangle : PackageMinus;
                            return (
                              <button
                                key={p.value}
                                type="button"
                                onClick={() => {
                                  // Event-driven purposes have no clock: they fire on the
                                  // stock threshold / grace period, so drop any schedule.
                                  const eventDriven =
                                    p.value === 'medication_low_stock' ||
                                    p.value === 'medication_missed_dose';
                                  patchNotification(ni, {
                                    eventKey: p.value,
                                    ...(eventDriven
                                      ? { reminderOffsetMinutes: null, scheduledSendAt: null }
                                      : {}),
                                  });
                                  setPreviews((prev) => ({ ...prev, [ni]: null }));
                                }}
                                className={cn(
                                  'flex items-start gap-2 rounded-xl border p-2.5 text-right transition-all',
                                  selected
                                    ? 'border-teal-500 bg-teal-50 ring-1 ring-teal-400/40'
                                    : 'border-gray-200 bg-white hover:border-teal-300'
                                )}
                              >
                                <span
                                  className={cn(
                                    'mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border',
                                    selected
                                      ? 'border-teal-600 bg-teal-600 text-white'
                                      : 'border-gray-300 bg-white'
                                  )}
                                >
                                  {selected && <CheckCircle2 className="w-3 h-3" />}
                                </span>
                                <span className="flex flex-col">
                                  <span className="flex items-center gap-1 text-xs font-bold text-gray-800">
                                    <Icon className="w-3.5 h-3.5 text-teal-600" />
                                    {p.label}
                                  </span>
                                  <span className="text-[10px] text-gray-500">{p.description}</span>
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {purpose === 'medication_missed_dose' && (
                        <div className="space-y-2 rounded-xl border border-amber-200 bg-amber-50 p-2.5">
                          <div className="flex items-start gap-1.5 text-[11px] text-amber-700">
                            <Info className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                            <span>
                              این هشدار در صورت ثبت‌نشدن دوز، پس از گذشت «مهلت تاخیر مجاز» از زمان مقرر
                              مصرف ارسال می‌شود. مقدار مهلت روی خود دارو ذخیره می‌شود و همین موتور را هدایت
                              می‌کند.
                            </span>
                          </div>

                          {onGracePeriodChange ? (
                            <>
                              <label className="block space-y-1">
                                <span className="text-[11px] font-bold text-amber-800">
                                  چند دقیقه بعد از زمان مقرر مصرف (مهلت تاخیر مجاز)
                                </span>
                                <input
                                  type="number"
                                  min={0}
                                  inputMode="numeric"
                                  value={gracePeriodMinutes ?? 30}
                                  onChange={(e) =>
                                    onGracePeriodChange(Math.max(0, Number(e.target.value) || 0))
                                  }
                                  className="w-full rounded-lg border border-amber-300 bg-white px-3 py-2 text-xs"
                                />
                              </label>

                              <div className="flex flex-wrap gap-1.5">
                                {GRACE_PERIOD_PRESETS.map((minutes) => {
                                  const selected = (gracePeriodMinutes ?? 30) === minutes;
                                  return (
                                    <button
                                      key={minutes}
                                      type="button"
                                      onClick={() => onGracePeriodChange(minutes)}
                                      className={cn(
                                        'rounded-lg border px-2 py-1 text-[11px] font-bold transition-all',
                                        selected
                                          ? 'border-amber-500 bg-amber-100 text-amber-800'
                                          : 'border-amber-200 bg-white text-amber-700 hover:border-amber-400'
                                      )}
                                    >
                                      {minutes} دقیقه
                                    </button>
                                  );
                                })}
                              </div>

                              <p className="text-[10px] text-amber-600">
                                {gracePeriodMinutes
                                  ? `حدود ${gracePeriodMinutes} دقیقه بعد از زمان مقرر مصرف هشدار ارسال می‌شود.`
                                  : 'در صورت خالی بودن، مقدار پیش‌فرض دارو (۳۰ دقیقه) اعمال می‌شود.'}
                              </p>
                            </>
                          ) : (
                            <div className="flex items-center gap-1.5 rounded-lg border border-amber-200 bg-white px-2.5 py-2 text-[11px] text-amber-700">
                              <Clock className="w-3.5 h-3.5 shrink-0" />
                              <span>
                                مهلت تاخیر مجاز:{' '}
                                <span className="font-bold">
                                  {gracePeriodMinutes ? `${gracePeriodMinutes} دقیقه` : 'پیش‌فرض دارو (۳۰ دقیقه)'}
                                </span>{' '}
                                — این مقدار در فهرست داروهای بیمار تنظیم می‌شود.
                              </span>
                            </div>
                          )}
                        </div>
                      )}

                      {purpose === 'medication_low_stock' && (
                        <div className="flex items-start gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-2 text-[11px] text-amber-700">
                          <Info className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                          <span>
                            این اعلان با رسیدن موجودی دارو به «آستانه هشدار» (بخش موجودی و هشدار اتمام دارو
                            در پایین همین مرحله) ارسال می‌شود و به زمان‌بندی مصرف وابسته نیست.
                          </span>
                        </div>
                      )}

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
                        <span dir="ltr" className="font-mono">{'{MedicationName}'}</span>،{' '}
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

                    {/* 4. Scheduling — stock and missed-dose alerts have no clock. */}
                    {purpose !== 'medication_low_stock' && purpose !== 'medication_missed_dose' && (
                    <section className="space-y-2">
                      <div className="text-xs font-bold text-gray-700">زمان‌بندی ارسال</div>

                      <div className="flex flex-wrap gap-1.5">
                        {(
                          [
                            { value: 'immediate', label: 'فوری / هنگام رویداد' },
                            { value: 'relative', label: 'مدت مشخص قبل از مصرف دارو' },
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
                                const base = resolveServiceStartDate(medicationDate, medicationStartTime) ?? new Date(Date.now() + 3600000);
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
                          <div className="flex flex-wrap gap-1.5">
                            {MINUTE_PRESETS.map((minutes) => {
                              const selected = (notif.reminderOffsetMinutes ?? 0) === minutes;
                              return (
                                <button
                                  key={minutes}
                                  type="button"
                                  onClick={() => patchNotification(ni, { reminderOffsetMinutes: minutes })}
                                  className={cn(
                                    'rounded-lg border px-2 py-1 text-[11px] font-bold transition-all',
                                    selected
                                      ? 'border-teal-500 bg-teal-50 text-teal-700'
                                      : 'border-gray-200 bg-white text-gray-600 hover:border-teal-300'
                                  )}
                                >
                                  {minutes} دقیقه
                                </button>
                              );
                            })}
                          </div>

                          <label className="space-y-1 block">
                            <span className="text-[11px] text-gray-500">
                              مدت مشخص قبل از مصرف دارو (دقیقه)
                            </span>
                            <input
                              type="number"
                              min={0}
                              inputMode="numeric"
                              value={notif.reminderOffsetMinutes ?? 0}
                              onChange={(e) =>
                                patchNotification(ni, {
                                  reminderOffsetMinutes: Math.max(0, Number(e.target.value) || 0),
                                })
                              }
                              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs"
                            />
                          </label>

                          <div className="flex items-center gap-1.5 text-[11px] text-teal-700">
                            <Clock className="w-3.5 h-3.5" />
                            {formatMinutesLabel(notif.reminderOffsetMinutes ?? 0)}
                            {medicationDate
                              ? ` — زمان ارسال: ${computeRelativeSendLabel(
                                  medicationDate,
                                  medicationStartTime,
                                  notif.reminderOffsetMinutes ?? 0
                                )}`
                              : ' — برای محاسبه زمان دقیق، تاریخ شروع دارو را مشخص کنید.'}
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
                          اعلان بلافاصله پس از ثبت دارو ارسال می‌شود.
                        </div>
                      )}
                    </section>
                    )}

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
                  const purpose =
                    MEDICATION_PURPOSES.find((p) => p.value === (notif.eventKey ?? 'medication_notification'))?.label ??
                    'مدیریت مصرف دارو';
                  const notifPurpose = notif.eventKey ?? 'medication_notification';
                  let scheduleText = 'ارسال فوری';
                  if (notifPurpose === 'medication_low_stock') {
                    scheduleText = 'هنگام رسیدن موجودی به آستانه هشدار';
                  } else if (notifPurpose === 'medication_missed_dose') {
                    scheduleText = 'پس از گذشت مهلت تاخیر مجاز از زمان مقرر مصرف';
                  } else if (mode === 'relative') {
                    scheduleText = `${notif.reminderOffsetMinutes ?? 0} دقیقه قبل از مصرف`;
                    if (medicationDate) {
                      scheduleText += ` (${computeRelativeSendLabel(
                        medicationDate,
                        medicationStartTime,
                        notif.reminderOffsetMinutes ?? 0
                      )})`;
                    }
                  } else if (mode === 'absolute' && notif.scheduledSendAt) {
                    scheduleText = new DateObject(new Date(notif.scheduledSendAt))
                      .convert(persianCalendar, persianFaLocale)
                      .format('YYYY/MM/DD HH:mm');
                  }

                  return (
                    <div key={ni} className="rounded-xl border border-gray-200 bg-white p-2.5 text-[11px]">
                      <div className="flex flex-wrap items-center gap-1.5 font-bold text-gray-700">
                        <span>اعلان {ni + 1}</span>
                        <span className="rounded bg-teal-50 px-1.5 py-0.5 text-[10px] font-medium text-teal-700">
                          {purpose}
                        </span>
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

/** Re-exported so the wizard can build & validate the payload without duplicating logic. */
export { toApiNotifications, validateServiceNotifications };
