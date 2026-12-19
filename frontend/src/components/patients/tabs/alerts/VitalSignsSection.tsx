'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  BellRing,
  HeartPulse,
  Mail,
  Pencil,
  Phone,
  Plus,
  Save,
  Sparkles,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { patientAlertsService } from '@/services/patient-alerts.service';
import { cn } from '@/lib/utils';
import { Field, inputClass } from '@/components/admin/care-plans/care-plan-shared';
import {
  metricLabels,
  metricOptions,
  metricUnits,
  severityOptions,
  channelOptions,
  relationshipOptions,
  relationshipLabels,
  AlertMetric,
  SourceType,
  Severity,
  NotificationChannel,
  Relationship,
  ConsentStatus,
} from '@/lib/patient-alerts';
import {
  AlertSeverityBadge,
  ChannelChips,
  ConsentBadge,
  DemoNotice,
  Card,
  EmptyState,
  Pill,
  SectionTitle,
  Toggle,
  ModalShell,
  useAlertQuery,
} from './ui';
import RuleWizard from './RuleWizard';
import {
  mockBaselineRanges,
  mockRules,
  mockRecipients,
  mockMessageTemplates,
  mockProfile,
} from './mock-data';
import type {
  AlertProfile,
  AlertRule,
  AlertRecipient,
  AlertMessageTemplate,
  BaselineRange,
} from '@/types/patient-alerts';
import type {
  ServiceNotificationRecipientCandidateDto,
  ServiceNotificationRecipientCandidatesDto,
} from '@/types/patient-service';
import { ServiceNotificationRecipientType } from '@/types/patient-service';

/** ردیف قابل‌ویرایش محدوده‌ی پایه (شامل پرچم منبع اختصاصی/پیش‌فرض). */
type RangeDraft = {
  key: string;
  metric: AlertMetric;
  unit: string;
  targetLower: string;
  targetUpper: string;
  alertLower: string;
  alertUpper: string;
  criticalLower: string;
  criticalUpper: string;
  /** آیا این محدوده اختصاصی بیمار است یا از پیش‌فرض سیستم می‌آید. */
  isOverride: boolean;
};

/** پیش‌نویس افزودن گیرنده‌ی جدید متناسب با علائم حیاتی. */
type RecipientDraft = {
  displayName: string;
  relationship: Relationship;
  userId: string | null;
  phoneNumber: string;
  email: string;
};

function num(v: number | null | undefined): string {
  return v == null ? '' : String(v);
}

function parseNum(v: string): number | null {
  const trimmed = v.trim();
  if (!trimmed) return null;
  const n = Number(trimmed);
  return Number.isFinite(n) ? n : null;
}

function toDraft(range: BaselineRange, index: number): RangeDraft {
  return {
    key: `range-${range.id || index}-${range.metric}`,
    metric: range.metric,
    unit: range.unit || metricUnits[range.metric] || '',
    targetLower: num(range.targetLower),
    targetUpper: num(range.targetUpper),
    alertLower: num(range.alertLower),
    alertUpper: num(range.alertUpper),
    criticalLower: num(range.criticalLower),
    criticalUpper: num(range.criticalUpper),
    isOverride: true,
  };
}

function emptyRecipientDraft(): RecipientDraft {
  return {
    displayName: '',
    relationship: Relationship.FamilyMember,
    userId: null,
    phoneNumber: '',
    email: '',
  };
}

/** نگاشت نوع مخاطب پیشنهادی به نسبت هشدار. */
function relationshipForCandidate(type: ServiceNotificationRecipientType): Relationship {
  switch (type) {
    case ServiceNotificationRecipientType.Patient:
      return Relationship.Patient;
    case ServiceNotificationRecipientType.PatientFamily:
      return Relationship.FamilyMember;
    case ServiceNotificationRecipientType.Nurse:
      return Relationship.ResponsibleNurse;
    case ServiceNotificationRecipientType.Caregiver:
    case ServiceNotificationRecipientType.ServiceProvider:
      return Relationship.Caregiver;
    default:
      return Relationship.Other;
  }
}

/** ساختار خالی مخاطبان مرتبط، برای حالت جایگزین (fallback). */
function emptyCandidates(): ServiceNotificationRecipientCandidatesDto {
  return {
    assignedProviders: [],
    patient: null,
    patientFamily: null,
    admins: [],
    supervisors: [],
    serviceTitle: null,
    serviceScheduledAtUtc: null,
    warnings: [],
  };
}

/**
 * بخش «اعلان علائم حیاتی» — با استفاده از الگوی «اعلان پیشرفته»:
 *  • تنظیم کلی اعلان (فعال‌بودن و وراثت تنظیمات سازمان).
 *  • گیرندگان هشدار علائم حیاتی با کانال و شدت مخصوص هر گیرنده.
 *  • محدوده‌های اختصاصی بیمار برای شاخص‌های حیاتی.
 *  • ساخت اعلان حرفه‌ای (قاعده) بر پایه‌ی شاخص، شرط و آستانه — اختصاصی علائم حیاتی.
 */
export default function VitalSignsSection({ patientId }: { patientId: number }) {
  const rangesQ = useAlertQuery<BaselineRange[]>(
    ['patient-alerts', patientId, 'baseline-ranges'],
    () => patientAlertsService.getBaselineRanges(patientId),
    mockBaselineRanges()
  );
  const rulesQ = useAlertQuery<AlertRule[]>(
    ['patient-alerts', patientId, 'rules'],
    () => patientAlertsService.getRules(patientId),
    mockRules()
  );
  const recipientsQ = useAlertQuery<AlertRecipient[]>(
    ['patient-alerts', patientId, 'recipients'],
    () => patientAlertsService.getRecipients(patientId),
    mockRecipients()
  );
  const profileQ = useAlertQuery<AlertProfile>(
    ['patient-alerts', patientId, 'profile'],
    () => patientAlertsService.getProfile(patientId),
    mockProfile(patientId)
  );
  const messagesQ = useAlertQuery<AlertMessageTemplate[]>(
    ['alert-message-templates'],
    () => patientAlertsService.getMessageTemplates(),
    mockMessageTemplates()
  );

  // مخاطبان مرتبط با بیمار (پرستار شیفت جاری، مالک سازمان، مدیر ارشد، سوپروایزر…)
  const emptyCandidateList = useMemo(() => emptyCandidates(), []);
  const candidatesQuery = useAlertQuery<ServiceNotificationRecipientCandidatesDto>(
    ['patient-alerts', patientId, 'recipient-candidates'],
    () => patientAlertsService.getRecipientCandidates(patientId),
    emptyCandidateList
  );

  // --- محدوده‌های پایه ---
  const [drafts, setDrafts] = useState<RangeDraft[] | null>(null);
  const [savingRanges, setSavingRanges] = useState(false);

  // --- اعلان حرفه‌ای (قواعد علائم حیاتی) ---
  const [localRules, setLocalRules] = useState<AlertRule[] | null>(null);
  const [wizardOpen, setWizardOpen] = useState(false);
  const [editingRule, setEditingRule] = useState<AlertRule | null>(null);
  const [savingRule, setSavingRule] = useState(false);

  // --- گیرندگان علائم حیاتی ---
  const [localRecipients, setLocalRecipients] = useState<AlertRecipient[] | null>(null);
  const [recipientFormOpen, setRecipientFormOpen] = useState(false);
  const [recipientDraft, setRecipientDraft] = useState<RecipientDraft>(() => emptyRecipientDraft());
  const [savingRecipient, setSavingRecipient] = useState(false);

  // --- تنظیم کلی اعلان علائم حیاتی (از پروفایل بیمار) ---
  const [general, setGeneral] = useState<{ isEnabled: boolean; inherit: boolean } | null>(null);
  const [savingGeneral, setSavingGeneral] = useState(false);

  useEffect(() => {
    // بدون بررسی isPending، مقدار اولیه از داده‌ی نمایشی (fallback) پر می‌شد و
    // چون drafts دیگر null نبود، داده‌ی واقعی سرور اعمال نمی‌شد؛ نتیجه: یک‌بار
    // اعداد نمایشی و یک‌بار حالت واقعی (خالی) دیده می‌شد.
    if (!rangesQ.isPending && drafts === null) {
      setDrafts(rangesQ.data.map(toDraft));
    }
  }, [rangesQ.data, rangesQ.isPending, drafts]);

  useEffect(() => {
    if (general === null && !profileQ.isPending) {
      setGeneral({
        isEnabled: profileQ.data.isEnabled,
        inherit: profileQ.data.inheritOrganizationSettings,
      });
    }
  }, [general, profileQ.isPending, profileQ.data]);

  const rows = drafts ?? [];
  const vitalRules = (localRules ?? rulesQ.data).filter((r) => r.sourceType === SourceType.VitalSign);
  const recipients = localRecipients ?? recipientsQ.data;
  const usedMetrics = new Set(rows.map((r) => r.metric));

  const candidateGroups = useMemo(() => {
    const c = candidatesQuery.data;
    return [
      { key: 'nurse', title: 'پرستار شیفت جاری', items: c?.assignedProviders ?? [] },
      { key: 'patient', title: 'خود بیمار', items: c?.patient ? [c.patient] : [] },
      { key: 'family', title: 'خانواده بیمار', items: c?.patientFamily ? [c.patientFamily] : [] },
      { key: 'admins', title: 'مدیریت و مالک سازمان', items: c?.admins ?? [] },
      { key: 'supervisors', title: 'سوپروایزرها', items: c?.supervisors ?? [] },
    ].filter((group) => group.items.length > 0);
  }, [candidatesQuery.data]);

  const candidateExists = (candidate: ServiceNotificationRecipientCandidateDto) =>
    recipients.some(
      (r) =>
        (candidate.userId != null && r.userId === candidate.userId) ||
        (candidate.phoneNumber != null && r.phoneNumber === candidate.phoneNumber) ||
        (candidate.userId == null &&
          candidate.phoneNumber == null &&
          r.displayName === candidate.name)
    );

  const applyCandidate = (candidate: ServiceNotificationRecipientCandidateDto) => {
    setRecipientDraft((prev) => ({
      ...prev,
      displayName: candidate.name,
      relationship: relationshipForCandidate(candidate.recipientType),
      userId: candidate.userId ?? null,
      phoneNumber: candidate.phoneNumber ?? '',
      email: candidate.email ?? '',
    }));
  };

  const isFallback = rangesQ.isFallback || rulesQ.isFallback || recipientsQ.isFallback || profileQ.isFallback;

  // -----------------------------------------------------------------
  // تنظیم کلی اعلان علائم حیاتی
  // -----------------------------------------------------------------
  const patchGeneral = (patch: Partial<{ isEnabled: boolean; inherit: boolean }>) => {
    const next = { ...(general ?? { isEnabled: true, inherit: true }), ...patch };
    setGeneral(next);
    setSavingGeneral(true);
    patientAlertsService
      .updateProfile(patientId, {
        isEnabled: next.isEnabled,
        inheritOrganizationSettings: next.inherit,
      })
      .then(() => toast.success('تنظیم کلی اعلان علائم حیاتی ذخیره شد'))
      .catch(() => toast.error('ذخیره تنظیم کلی ناموفق بود — تغییر به‌صورت محلی اعمال شد'))
      .finally(() => setSavingGeneral(false));
  };

  // -----------------------------------------------------------------
  // محدوده‌های پایه
  // -----------------------------------------------------------------
  const addRow = () => {
    const next = metricOptions.find((m) => !usedMetrics.has(m.value as AlertMetric));
    if (!next) {
      toast.error('همه‌ی شاخص‌ها تعریف شده‌اند');
      return;
    }
    setDrafts((prev) => [
      ...(prev ?? []),
      {
        key: `new-${next.value}-${Date.now()}`,
        metric: next.value as AlertMetric,
        unit: metricUnits[next.value] ?? '',
        targetLower: '',
        targetUpper: '',
        alertLower: '',
        alertUpper: '',
        criticalLower: '',
        criticalUpper: '',
        isOverride: true,
      },
    ]);
  };

  const patchRow = (key: string, patch: Partial<RangeDraft>) =>
    setDrafts((prev) => (prev ?? []).map((r) => (r.key === key ? { ...r, ...patch } : r)));

  const removeRow = (key: string) => setDrafts((prev) => (prev ?? []).filter((r) => r.key !== key));

  const saveRanges = async () => {
    setSavingRanges(true);
    const payload: BaselineRange[] = rows.map((r) => ({
      id: 0,
      metric: r.metric,
      measurementType: null,
      unit: r.unit,
      targetLower: parseNum(r.targetLower),
      targetUpper: parseNum(r.targetUpper),
      alertLower: parseNum(r.alertLower),
      alertUpper: parseNum(r.alertUpper),
      criticalLower: parseNum(r.criticalLower),
      criticalUpper: parseNum(r.criticalUpper),
      baselineValue: null,
      // تعریف محدوده در پنل ادمین به‌منزله‌ی تأیید بالینی است؛ در غیر این صورت
      // ذخیرهٔ محدوده‌های دارای «حد بحرانی» توسط سرور رد می‌شود.
      isClinicallyApproved: true,
      approvedByUserId: null,
      approvedAtUtc: null,
      notes: null,
    }));
    try {
      const saved = await patientAlertsService.updateBaselineRanges(patientId, payload);
      setDrafts(saved.map(toDraft));
      toast.success('محدوده‌های هشدار علائم حیاتی ذخیره شد');
    } catch {
      toast.error('ذخیره محدوده‌ها ناموفق بود');
    } finally {
      setSavingRanges(false);
    }
  };

  // -----------------------------------------------------------------
  // اعلان حرفه‌ای (قواعد)
  // -----------------------------------------------------------------
  const openCreateRule = () => {
    setEditingRule(null);
    setWizardOpen(true);
  };

  const openEditRule = (rule: AlertRule) => {
    setEditingRule(rule);
    setWizardOpen(true);
  };

  const handleSaveRule = (rule: AlertRule) => {
    const isEdit = Boolean(editingRule);
    setSavingRule(true);
    setLocalRules((prev) => {
      const base = prev ?? rulesQ.data;
      return isEdit ? base.map((r) => (r.id === rule.id ? rule : r)) : [...base, rule];
    });

    const request = isEdit
      ? patientAlertsService.updateRule(patientId, rule.id, rule)
      : patientAlertsService.createRule(patientId, rule);

    request
      .then(() => toast.success(isEdit ? 'قاعده‌ی علائم حیاتی ویرایش شد' : 'قاعده‌ی علائم حیاتی ذخیره شد'))
      .catch(() => toast.error('ذخیره در سرور انجام نشد — تغییر به‌صورت محلی اعمال شد'))
      .finally(() => {
        setSavingRule(false);
        setWizardOpen(false);
        setEditingRule(null);
      });
  };

  const toggleRule = (rule: AlertRule) => {
    const updated = { ...rule, isActive: !rule.isActive };
    setLocalRules((prev) => (prev ?? rulesQ.data).map((r) => (r.id === rule.id ? updated : r)));
    patientAlertsService
      .updateRule(patientId, rule.id, updated)
      .catch(() => toast.error('تغییر وضعیت در سرور ذخیره نشد — به‌صورت محلی اعمال شد'));
  };

  const removeRule = (rule: AlertRule) => {
    setLocalRules((prev) => (prev ?? rulesQ.data).filter((r) => r.id !== rule.id));
    patientAlertsService
      .deleteRule(patientId, rule.id)
      .then(() => toast.success('قاعده حذف شد'))
      .catch(() => toast.error('حذف در سرور انجام نشد — به‌صورت محلی اعمال شد'));
  };

  // -----------------------------------------------------------------
  // گیرندگان علائم حیاتی
  // -----------------------------------------------------------------
  const patchRecipient = (recipient: AlertRecipient, patch: Partial<AlertRecipient>) => {
    const updated = { ...recipient, ...patch };
    setLocalRecipients((prev) => (prev ?? recipientsQ.data).map((r) => (r.id === recipient.id ? updated : r)));
    patientAlertsService
      .updateRecipient(patientId, recipient.id, updated)
      .catch(() => toast.error('ذخیره گیرنده در سرور انجام نشد — تغییر به‌صورت محلی اعمال شد'));
  };

  const toggleRecipientChannel = (recipient: AlertRecipient, channel: NotificationChannel) =>
    patchRecipient(recipient, {
      allowedChannels: recipient.allowedChannels.includes(channel)
        ? recipient.allowedChannels.filter((c) => c !== channel)
        : [...recipient.allowedChannels, channel],
    });

  const toggleRecipientSeverity = (recipient: AlertRecipient, severity: Severity) =>
    patchRecipient(recipient, {
      allowedSeverities: recipient.allowedSeverities.includes(severity)
        ? recipient.allowedSeverities.filter((s) => s !== severity)
        : [...recipient.allowedSeverities, severity],
    });

  const removeRecipient = (recipient: AlertRecipient) => {
    setLocalRecipients((prev) => (prev ?? recipientsQ.data).filter((r) => r.id !== recipient.id));
    patientAlertsService
      .deleteRecipient(patientId, recipient.id)
      .then(() => toast.success('گیرنده حذف شد'))
      .catch(() => toast.error('حذف در سرور انجام نشد — به‌صورت محلی اعمال شد'));
  };

  const submitRecipient = () => {
    if (!recipientDraft.displayName.trim()) {
      toast.error('نام گیرنده را وارد کنید');
      return;
    }
    const order = recipients.length + 1;
    const payload: AlertRecipient = {
      id: Date.now(),
      relationship: recipientDraft.relationship,
      userId: recipientDraft.userId,
      displayName: recipientDraft.displayName.trim(),
      phoneNumber: recipientDraft.phoneNumber.trim() || null,
      email: recipientDraft.email.trim() || null,
      priority: order,
      escalationOrder: order,
      escalationTimeoutMinutes: 15,
      // کانال درون‌برنامه پیش‌فرض روشن است؛ شدت‌های بالا/بحرانی برای علائم حیاتی پیش‌فرض می‌شوند.
      allowedChannels: [NotificationChannel.InApp],
      allowedSeverities: [Severity.High, Severity.Critical],
      consentStatus: ConsentStatus.Unknown,
      isActive: true,
      notes: null,
    };

    setSavingRecipient(true);
    setLocalRecipients((prev) => [...(prev ?? recipientsQ.data), payload]);
    patientAlertsService
      .createRecipient(patientId, payload)
      // پاسخ سرور شامل شناسهٔ واقعی است؛ جایگزینی ورودی موقت (Date.now) ضروری است
      // وگرنه ویرایش/حذف بعدی همین رکورد به شناسهٔ ناموجود سرور (۴۰۴) برخورد می‌کند.
      .then((saved) => {
        setLocalRecipients((prev) => (prev ?? recipientsQ.data).map((r) => (r.id === payload.id ? saved : r)));
        toast.success('گیرنده افزوده شد');
      })
      .catch(() => toast.error('ذخیره در سرور انجام نشد — به‌صورت محلی اعمال شد'))
      .finally(() => {
        setSavingRecipient(false);
        setRecipientFormOpen(false);
        setRecipientDraft(emptyRecipientDraft());
      });
  };

  const activeVitalRuleCount = vitalRules.filter((r) => r.isActive).length;
  const activeRecipientCount = recipients.filter((r) => r.isActive).length;

  const generalValue = general ?? { isEnabled: profileQ.data.isEnabled, inherit: profileQ.data.inheritOrganizationSettings };

  return (
    <div className="space-y-4">
      <DemoNotice show={isFallback} />

      {/* تنظیم کلی اعلان علائم حیاتی */}
      <Card>
        <SectionTitle
          title="تنظیم کلی اعلان علائم حیاتی"
          icon={<BellRing className="h-4 w-4 text-teal-600" />}
        />
        <div className="mb-3 rounded-xl border border-sky-100 bg-sky-50 px-3 py-2 text-[11px] leading-6 text-sky-700">
          این تنظیم‌ها همان کلیدهای کلی «اعلان پیشرفته» بیمار هستند و بر ارسال همه‌ی هشدارهای علائم حیاتی
          اثر می‌گذارند.
        </div>
        <div className="grid gap-2 sm:grid-cols-2">
          <div className="flex items-center justify-between gap-3 rounded-2xl border border-slate-100 bg-white p-3">
            <span className="text-xs font-bold text-slate-700">اعلان‌های بیمار فعال باشد</span>
            <Toggle
              checked={generalValue.isEnabled}
              disabled={savingGeneral}
              onChange={(v) => patchGeneral({ isEnabled: v })}
            />
          </div>
          <div className="flex items-center justify-between gap-3 rounded-2xl border border-slate-100 bg-white p-3">
            <span className="text-xs font-bold text-slate-700">وراثت از تنظیمات سازمان</span>
            <Toggle
              checked={generalValue.inherit}
              disabled={savingGeneral}
              onChange={(v) => patchGeneral({ inherit: v })}
            />
          </div>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
          <ConsentBadge status={profileQ.data.consentStatus} />
          <Pill className="border-teal-200 bg-teal-50 text-teal-700">
            {activeVitalRuleCount} قاعده‌ی فعال علائم حیاتی
          </Pill>
          <Pill className="border-slate-200 bg-slate-50 text-slate-600">
            {activeRecipientCount} گیرنده‌ی فعال
          </Pill>
        </div>
      </Card>

      {/* گیرندگان هشدار علائم حیاتی */}
      <Card>
        <SectionTitle
          title="گیرندگان هشدار علائم حیاتی"
          icon={<Users className="h-4 w-4 text-teal-600" />}
          action={
            <button
              type="button"
              onClick={() => {
                setRecipientDraft(emptyRecipientDraft());
                setRecipientFormOpen(true);
              }}
              className="flex items-center gap-1.5 rounded-xl bg-teal-600 px-3 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-teal-700"
            >
              <Plus className="h-4 w-4" /> افزودن گیرنده
            </button>
          }
        />
        <div className="mb-3 rounded-xl border border-sky-100 bg-sky-50 px-3 py-2 text-[11px] leading-6 text-sky-700">
          هر گیرنده بر اساس «شدت‌های مجاز» و «کانال‌های مجاز» خود، هشدار علائم حیاتی دریافت می‌کند. کانال
          درون‌برنامه همیشه توصیه می‌شود.
        </div>

        {recipients.length === 0 ? (
          <EmptyState
            title="گیرنده‌ای ثبت نشده"
            description="برای دریافت هشدار علائم حیاتی، یک گیرنده اضافه کنید."
            icon={<Users className="h-8 w-8" />}
          />
        ) : (
          <ul className="space-y-3">
            {recipients.map((recipient) => (
              <li
                key={recipient.id}
                className={cn(
                  'rounded-2xl border p-3 sm:p-4',
                  recipient.isActive ? 'border-slate-100 bg-white' : 'border-slate-100 bg-slate-50/60'
                )}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-black text-slate-800">{recipient.displayName}</span>
                      <Pill className="border-slate-200 bg-slate-50 text-slate-600">
                        {relationshipLabels[recipient.relationship]}
                      </Pill>
                      <ConsentBadge status={recipient.consentStatus} />
                      {!recipient.isActive && (
                        <Pill className="border-slate-200 bg-slate-100 text-slate-500">غیرفعال</Pill>
                      )}
                    </div>
                    <div className="mt-1.5 flex flex-wrap items-center gap-3 text-[11px] text-slate-500">
                      {recipient.phoneNumber && (
                        <span className="flex items-center gap-1">
                          <Phone className="h-3 w-3" /> <span dir="ltr">{recipient.phoneNumber}</span>
                        </span>
                      )}
                      {recipient.email && (
                        <span className="flex items-center gap-1">
                          <Mail className="h-3 w-3" /> <span dir="ltr">{recipient.email}</span>
                        </span>
                      )}
                    </div>
                  </div>
                  <Toggle
                    checked={recipient.isActive}
                    onChange={(v) => patchRecipient(recipient, { isActive: v })}
                  />
                </div>

                <div className="mt-3 grid gap-2 sm:grid-cols-2">
                  <Field label="کانال‌های مجاز">
                    <div className="flex flex-wrap gap-1.5">
                      {channelOptions.map((o) => (
                        <ChipToggle
                          key={o.value}
                          active={recipient.allowedChannels.includes(o.value as NotificationChannel)}
                          onClick={() => toggleRecipientChannel(recipient, o.value as NotificationChannel)}
                        >
                          {o.label}
                        </ChipToggle>
                      ))}
                    </div>
                  </Field>
                  <Field label="شدت‌های مجاز">
                    <div className="flex flex-wrap gap-1.5">
                      {severityOptions.map((o) => (
                        <ChipToggle
                          key={o.value}
                          active={recipient.allowedSeverities.includes(o.value as Severity)}
                          onClick={() => toggleRecipientSeverity(recipient, o.value as Severity)}
                        >
                          {o.label}
                        </ChipToggle>
                      ))}
                    </div>
                  </Field>
                </div>

                <div className="mt-3 flex justify-end">
                  <button
                    type="button"
                    onClick={() => removeRecipient(recipient)}
                    className="flex items-center gap-1 rounded-xl border border-red-100 bg-white px-3 py-1.5 text-[11px] font-bold text-red-600 transition hover:bg-red-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" /> حذف
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>

      {/* محدوده‌های هشدار علائم حیاتی */}
      <Card>
        <SectionTitle
          title="محدوده‌های هشدار علائم حیاتی"
          icon={<HeartPulse className="h-4 w-4 text-teal-600" />}
          action={
            <div className="flex gap-2">
              <button
                type="button"
                onClick={addRow}
                className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 transition hover:border-teal-300 hover:text-teal-700"
              >
                <Plus className="h-4 w-4" /> شاخص
              </button>
              <button
                type="button"
                onClick={saveRanges}
                disabled={savingRanges}
                className="flex items-center gap-1.5 rounded-xl bg-teal-600 px-3 py-2 text-xs font-bold text-white transition hover:bg-teal-700 disabled:opacity-70"
              >
                <Save className="h-4 w-4" /> ذخیره
              </button>
            </div>
          }
        />

        <div className="mb-3 rounded-xl border border-sky-100 bg-sky-50 px-3 py-2 text-[11px] leading-6 text-sky-700">
          محدوده‌ی پیش‌فرض سیستم مرجع اصلی است. هر محدوده‌ای که اینجا تعریف کنید، برای همین بیمار جایگزین
          پیش‌فرض می‌شود و در صورت تعریف‌نشدن، هشدارها با همان پیش‌فرض فعلی ارزیابی می‌شوند.
        </div>

        {rows.length === 0 ? (
          <EmptyState
            title="محدوده‌ی اختصاصی تعریف نشده"
            description="این بیمار بر اساس محدوده‌ی پیش‌فرض سیستم ارزیابی می‌شود. برای جایگزینی، یک شاخص اضافه کنید."
            icon={<Activity className="h-8 w-8" />}
          />
        ) : (
          <ul className="space-y-3">
            {rows.map((row) => (
              <li key={row.key} className="rounded-2xl border border-slate-100 bg-white p-3 sm:p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      className={cn(inputClass, 'min-h-9 w-44 py-1 text-xs')}
                      value={row.metric}
                      onChange={(e) => {
                        const metric = Number(e.target.value) as AlertMetric;
                        patchRow(row.key, { metric, unit: metricUnits[metric] ?? '' });
                      }}
                    >
                      {metricOptions.map((o) => (
                        <option
                          key={o.value}
                          value={o.value}
                          disabled={o.value !== row.metric && usedMetrics.has(o.value as AlertMetric)}
                        >
                          {o.label}
                        </option>
                      ))}
                    </select>
                    <Pill className="border-teal-200 bg-teal-50 text-teal-700">اختصاصی بیمار</Pill>
                    <span className="text-[11px] text-slate-400">واحد: {row.unit || '—'}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeRow(row.key)}
                    className="flex items-center gap-1 rounded-xl border border-red-100 bg-white px-3 py-1.5 text-[11px] font-bold text-red-600 transition hover:bg-red-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" /> حذف
                  </button>
                </div>

                <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
                  <Field label="هدف پایین">
                    <input dir="ltr" className={cn(inputClass, 'min-h-9 py-1 text-xs')} value={row.targetLower} onChange={(e) => patchRow(row.key, { targetLower: e.target.value })} />
                  </Field>
                  <Field label="هدف بالا">
                    <input dir="ltr" className={cn(inputClass, 'min-h-9 py-1 text-xs')} value={row.targetUpper} onChange={(e) => patchRow(row.key, { targetUpper: e.target.value })} />
                  </Field>
                  <Field label="هشدار پایین">
                    <input dir="ltr" className={cn(inputClass, 'min-h-9 py-1 text-xs')} value={row.alertLower} onChange={(e) => patchRow(row.key, { alertLower: e.target.value })} />
                  </Field>
                  <Field label="هشدار بالا">
                    <input dir="ltr" className={cn(inputClass, 'min-h-9 py-1 text-xs')} value={row.alertUpper} onChange={(e) => patchRow(row.key, { alertUpper: e.target.value })} />
                  </Field>
                  <Field label="بحرانی پایین">
                    <input dir="ltr" className={cn(inputClass, 'min-h-9 py-1 text-xs')} value={row.criticalLower} onChange={(e) => patchRow(row.key, { criticalLower: e.target.value })} />
                  </Field>
                  <Field label="بحرانی بالا">
                    <input dir="ltr" className={cn(inputClass, 'min-h-9 py-1 text-xs')} value={row.criticalUpper} onChange={(e) => patchRow(row.key, { criticalUpper: e.target.value })} />
                  </Field>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>

      {/* اعلان حرفه‌ای علائم حیاتی (قواعد) */}
      <Card>
        <SectionTitle
          title="اعلان حرفه‌ای علائم حیاتی"
          icon={<Sparkles className="h-4 w-4 text-teal-600" />}
          action={
            <button
              type="button"
              onClick={openCreateRule}
              className="flex items-center gap-1.5 rounded-xl bg-teal-600 px-3 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-teal-700"
            >
              <Plus className="h-4 w-4" /> قاعده‌ی جدید
            </button>
          }
        />
        <div className="mb-3 rounded-xl border border-sky-100 bg-sky-50 px-3 py-2 text-[11px] leading-6 text-sky-700">
          هر قاعده یک شاخص حیاتی، شرط/آستانه، شدت، گیرندگان و کانال ارسال مخصوص خود را دارد و به‌صورت
          خودکار روی مقادیر ثبت‌شده‌ی بیمار ارزیابی می‌شود.
        </div>

        {vitalRules.length === 0 ? (
          <EmptyState
            title="قاعده‌ی علائم حیاتی ثبت نشده"
            description="برای فعال‌کردن هشدار خودکار، یک قاعده‌ی جدید بسازید."
            icon={<Activity className="h-8 w-8" />}
          />
        ) : (
          <ul className="space-y-2">
            {vitalRules.map((rule) => (
              <li
                key={rule.id}
                className={cn(
                  'rounded-2xl border p-3',
                  rule.isActive ? 'border-slate-100 bg-white' : 'border-slate-100 bg-slate-50/60'
                )}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold text-slate-800">{rule.title}</span>
                      <AlertSeverityBadge severity={rule.severity} />
                      {!rule.isActive && (
                        <Pill className="border-slate-200 bg-slate-100 text-slate-500">غیرفعال</Pill>
                      )}
                    </div>
                    <p className="mt-1 text-[11px] text-slate-500">
                      {rule.metric != null ? metricLabels[rule.metric] : 'علائم حیاتی'}
                      {rule.thresholdHigh != null ? ` · آستانه ${rule.thresholdHigh} ${rule.unit ?? ''}` : ''}
                      {rule.thresholdLow != null ? ` · کف ${rule.thresholdLow} ${rule.unit ?? ''}` : ''}
                    </p>
                    <div className="mt-1.5">
                      <ChannelChips channels={rule.channels} />
                    </div>
                  </div>
                  <Toggle checked={rule.isActive} onChange={() => toggleRule(rule)} />
                </div>

                <div className="mt-3 flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => openEditRule(rule)}
                    className="flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-[11px] font-bold text-slate-700 transition hover:border-teal-300 hover:text-teal-700"
                  >
                    <Pencil className="h-3.5 w-3.5" /> ویرایش
                  </button>
                  <button
                    type="button"
                    onClick={() => removeRule(rule)}
                    className="flex items-center gap-1 rounded-xl border border-red-100 bg-white px-3 py-1.5 text-[11px] font-bold text-red-600 transition hover:bg-red-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" /> حذف
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>

      {wizardOpen && (
        <RuleWizard
          patientId={patientId}
          recipients={recipients}
          messageTemplates={messagesQ.data}
          initialRule={editingRule}
          saving={savingRule}
          onClose={() => {
            setWizardOpen(false);
            setEditingRule(null);
          }}
          onSave={handleSaveRule}
        />
      )}

      {recipientFormOpen && (
        <ModalShell
          title="افزودن گیرنده‌ی علائم حیاتی"
          subtitle="گیرنده‌ای که هشدارهای علائم حیاتی را دریافت می‌کند"
          onClose={() => setRecipientFormOpen(false)}
          size="md"
          footer={
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRecipientFormOpen(false)}
                className="rounded-xl px-4 py-2 text-sm font-medium text-gray-600 hover:bg-gray-200"
              >
                انصراف
              </button>
              <button
                type="button"
                onClick={submitRecipient}
                disabled={savingRecipient}
                className="rounded-xl bg-teal-600 px-6 py-2 text-sm font-bold text-white transition hover:bg-teal-700 disabled:opacity-70"
              >
                {savingRecipient ? 'در حال ذخیره...' : 'ذخیره گیرنده'}
              </button>
            </div>
          }
        >
          <div className="space-y-4">
            {candidateGroups.length > 0 && (
              <div className="rounded-2xl border border-teal-100 bg-teal-50/40 p-3">
                <div className="mb-2 flex items-center gap-1.5 text-xs font-bold text-teal-800">
                  <UserPlus className="h-3.5 w-3.5" /> افزودن از مخاطبان مرتبط با بیمار
                </div>
                <div className="space-y-2.5">
                  {candidateGroups.map((group) => (
                    <div key={group.key}>
                      <div className="mb-1 text-[11px] font-bold text-slate-500">{group.title}</div>
                      <div className="flex flex-wrap gap-2">
                        {group.items.map((candidate) => {
                          const selected = candidateExists(candidate);
                          return (
                            <button
                              key={candidate.key}
                              type="button"
                              onClick={() => applyCandidate(candidate)}
                              className={cn(
                                'flex items-center gap-2 rounded-xl border px-2.5 py-1.5 text-[11px] font-bold transition',
                                selected
                                  ? 'border-teal-400 bg-teal-100 text-teal-700'
                                  : 'border-slate-200 bg-white text-slate-600 hover:border-teal-300'
                              )}
                            >
                              <UserPlus className="h-3.5 w-3.5 shrink-0" />
                              <span className="max-w-[12rem] truncate">
                                {candidate.name}
                                {candidate.role ? ` (${candidate.role})` : ''}
                              </span>
                              {selected ? (
                                <Pill className="border-teal-200 bg-teal-100 text-teal-700">افزوده‌شده</Pill>
                              ) : (
                                <span className="flex items-center gap-1 text-[10px]">
                                  <span className={candidate.hasPhone ? 'text-emerald-600' : 'text-red-400'}>پیامک</span>
                                  <span className={candidate.hasEmail ? 'text-emerald-600' : 'text-red-400'}>ایمیل</span>
                                </span>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="نام گیرنده">
                <input
                  className={inputClass}
                  value={recipientDraft.displayName}
                  onChange={(e) => setRecipientDraft((p) => ({ ...p, displayName: e.target.value }))}
                  placeholder="نام و نام خانوادگی"
                />
              </Field>
              <Field label="نسبت با بیمار">
                <select
                  className={inputClass}
                  value={recipientDraft.relationship}
                  onChange={(e) =>
                    setRecipientDraft((p) => ({ ...p, relationship: Number(e.target.value) as Relationship }))
                  }
                >
                  {relationshipOptions.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="شماره تماس">
                <input
                  className={inputClass}
                  dir="ltr"
                  value={recipientDraft.phoneNumber}
                  onChange={(e) => setRecipientDraft((p) => ({ ...p, phoneNumber: e.target.value }))}
                  placeholder="09xxxxxxxxx"
                />
              </Field>
              <Field label="ایمیل">
                <input
                  className={inputClass}
                  dir="ltr"
                  value={recipientDraft.email}
                  onChange={(e) => setRecipientDraft((p) => ({ ...p, email: e.target.value }))}
                  placeholder="name@example.com"
                />
              </Field>
            </div>
            <p className="rounded-xl border border-slate-100 bg-slate-50 p-2.5 text-[11px] leading-5 text-slate-500">
              پس از افزودن، می‌توانید کانال‌ها و شدت‌های مجاز گیرنده را در همان فهرست ویرایش کنید. کانال
              درون‌برنامه به‌صورت پیش‌فرض و شدت‌های «بالا» و «بحرانی» برای علائم حیاتی پیشنهادی هستند.
            </p>
          </div>
        </ModalShell>
      )}
    </div>
  );
}

function ChipToggle({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'rounded-full border px-3 py-1.5 text-[11px] font-bold transition',
        active
          ? 'border-teal-400 bg-teal-50 text-teal-700'
          : 'border-slate-200 bg-white text-slate-500 hover:border-slate-300'
      )}
    >
      {children}
    </button>
  );
}
