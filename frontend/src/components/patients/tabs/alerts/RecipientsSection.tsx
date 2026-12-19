'use client';

import { useMemo, useState } from 'react';
import { Mail, Pencil, Phone, Plus, Trash2, UserPlus, Users } from 'lucide-react';
import toast from 'react-hot-toast';
import { patientAlertsService } from '@/services/patient-alerts.service';
import { cn } from '@/lib/utils';
import { Field, inputClass } from '@/components/admin/care-plans/care-plan-shared';
import {
  severityLabels,
  relationshipLabels,
  relationshipOptions,
  consentStatusOptions,
  channelOptions,
  severityOptions,
} from '@/lib/patient-alerts';
import {
  ChannelChips,
  ConsentBadge,
  DemoNotice,
  Card,
  EmptyState,
  Pill,
  SectionTitle,
  ModalShell,
  Toggle,
  useAlertQuery,
} from './ui';
import { mockRecipients } from './mock-data';
import type { AlertRecipient } from '@/types/patient-alerts';
import type {
  ServiceNotificationRecipientCandidateDto,
  ServiceNotificationRecipientCandidatesDto,
} from '@/types/patient-service';
import { ServiceNotificationRecipientType } from '@/types/patient-service';
import { Relationship, ConsentStatus, Severity, NotificationChannel } from '@/lib/patient-alerts';

type Draft = {
  displayName: string;
  relationship: Relationship;
  userId: string | null;
  phoneNumber: string;
  email: string;
  priority: number;
  escalationOrder: number;
  escalationTimeoutMinutes: number;
  allowedChannels: number[];
  allowedSeverities: number[];
  consentStatus: ConsentStatus;
  isActive: boolean;
  notes: string;
};

function emptyDraft(order: number): Draft {
  return {
    displayName: '',
    relationship: Relationship.FamilyMember,
    userId: null,
    phoneNumber: '',
    email: '',
    priority: order,
    escalationOrder: order,
    escalationTimeoutMinutes: 15,
    // کانال «درون‌برنامه» به‌صورت پیش‌فرض روشن است و فقط با خاموش‌کردن صریح غیرفعال می‌شود.
    allowedChannels: [NotificationChannel.InApp],
    allowedSeverities: [Severity.High, Severity.Critical],
    consentStatus: ConsentStatus.Unknown,
    isActive: true,
    notes: '',
  };
}

function draftFromRecipient(r: AlertRecipient): Draft {
  return {
    displayName: r.displayName,
    relationship: r.relationship,
    userId: r.userId ?? null,
    phoneNumber: r.phoneNumber ?? '',
    email: r.email ?? '',
    priority: r.priority,
    escalationOrder: r.escalationOrder,
    escalationTimeoutMinutes: r.escalationTimeoutMinutes,
    allowedChannels: r.allowedChannels,
    allowedSeverities: r.allowedSeverities,
    consentStatus: r.consentStatus,
    isActive: r.isActive,
    notes: r.notes ?? '',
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

export default function RecipientsSection({ patientId }: { patientId: number }) {
  const fallback = useMemo(() => mockRecipients(), []);
  const query = useAlertQuery<AlertRecipient[]>(
    ['patient-alerts', patientId, 'recipients'],
    () => patientAlertsService.getRecipients(patientId),
    fallback
  );

  // مخاطبان مرتبط با بیمار (پرستار شیفت جاری، مالک سازمان، مدیر ارشد، سوپروایزر…)
  const emptyCandidateList = useMemo(() => emptyCandidates(), []);
  const candidatesQuery = useAlertQuery<ServiceNotificationRecipientCandidatesDto>(
    ['patient-alerts', patientId, 'recipient-candidates'],
    () => patientAlertsService.getRecipientCandidates(patientId),
    emptyCandidateList
  );

  const [localRecipients, setLocalRecipients] = useState<AlertRecipient[] | null>(null);
  const [editing, setEditing] = useState<AlertRecipient | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [draft, setDraft] = useState<Draft>(() => emptyDraft(1));
  const [saving, setSaving] = useState(false);

  const recipients = localRecipients ?? query.data;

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
    setDraft((prev) => ({
      ...prev,
      displayName: candidate.name,
      relationship: relationshipForCandidate(candidate.recipientType),
      userId: candidate.userId ?? null,
      phoneNumber: candidate.phoneNumber ?? '',
      email: candidate.email ?? '',
    }));
  };

  const openCreate = () => {
    setEditing(null);
    setDraft(emptyDraft(recipients.length + 1));
    setFormOpen(true);
  };

  const openEdit = (recipient: AlertRecipient) => {
    setEditing(recipient);
    setDraft(draftFromRecipient(recipient));
    setFormOpen(true);
  };

  const toggleActive = (recipient: AlertRecipient) => {
    const updated = { ...recipient, isActive: !recipient.isActive };
    setLocalRecipients((prev) => (prev ?? query.data).map((r) => (r.id === recipient.id ? updated : r)));
    patientAlertsService
      .updateRecipient(patientId, recipient.id, updated)
      .catch(() => toast.error('تغییر وضعیت در سرور ذخیره نشد — به‌صورت محلی اعمال شد'));
  };

  const removeRecipient = (recipient: AlertRecipient) => {
    setLocalRecipients((prev) => (prev ?? query.data).filter((r) => r.id !== recipient.id));
    patientAlertsService
      .deleteRecipient(patientId, recipient.id)
      .then(() => toast.success('گیرنده حذف شد'))
      .catch(() => toast.error('حذف در سرور انجام نشد — به‌صورت محلی اعمال شد'));
  };

  const submit = () => {
    if (!draft.displayName.trim()) {
      toast.error('نام گیرنده را وارد کنید');
      return;
    }
    const payload: AlertRecipient = {
      id: editing?.id ?? Date.now(),
      relationship: draft.relationship,
      userId: draft.userId,
      displayName: draft.displayName.trim(),
      phoneNumber: draft.phoneNumber.trim() || null,
      email: draft.email.trim() || null,
      priority: draft.priority,
      escalationOrder: draft.escalationOrder,
      escalationTimeoutMinutes: draft.escalationTimeoutMinutes,
      allowedChannels: draft.allowedChannels,
      allowedSeverities: draft.allowedSeverities,
      consentStatus: draft.consentStatus,
      isActive: draft.isActive,
      notes: draft.notes.trim() || null,
    };

    const isEdit = Boolean(editing);
    setSaving(true);
    setLocalRecipients((prev) => {
      const base = prev ?? query.data;
      return isEdit ? base.map((r) => (r.id === payload.id ? payload : r)) : [...base, payload];
    });

    const request = isEdit
      ? patientAlertsService.updateRecipient(patientId, payload.id, payload)
      : patientAlertsService.createRecipient(patientId, payload);

    request
      // پاسخ سرور شامل شناسهٔ واقعی است؛ جایگزینی ورودی موقت (Date.now) ضروری است
      // وگرنه ویرایش/حذف بعدی همین رکورد به شناسهٔ ناموجود سرور (۴۰۴) برخورد می‌کند.
      .then((saved) => {
        setLocalRecipients((prev) => {
          const base = prev ?? query.data;
          return base.map((r) => (r.id === payload.id ? saved : r));
        });
        toast.success(isEdit ? 'گیرنده ویرایش شد' : 'گیرنده افزوده شد');
      })
      .catch(() => toast.error('ذخیره در سرور انجام نشد — تغییر به‌صورت محلی اعمال شد'))
      .finally(() => {
        setSaving(false);
        setFormOpen(false);
        setEditing(null);
      });
  };

  const toggleInDraft = (key: 'allowedChannels' | 'allowedSeverities', value: number) =>
    setDraft((prev) => ({
      ...prev,
      [key]: prev[key].includes(value) ? prev[key].filter((v) => v !== value) : [...prev[key], value],
    }));

  return (
    <div className="space-y-4">
      <DemoNotice show={query.isFallback} />

      <Card>
        <SectionTitle
          title="گیرندگان هشدار"
          icon={<Users className="h-4 w-4 text-teal-600" />}
          action={
            <button
              type="button"
              onClick={openCreate}
              className="flex items-center gap-1.5 rounded-xl bg-teal-600 px-3 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-teal-700"
            >
              <Plus className="h-4 w-4" /> افزودن گیرنده
            </button>
          }
        />

        {query.isPending ? (
          <div className="space-y-2">
            {[0, 1].map((i) => <div key={i} className="h-24 animate-pulse rounded-2xl bg-slate-50" />)}
          </div>
        ) : recipients.length === 0 ? (
          <EmptyState title="گیرنده‌ای ثبت نشده" description="برای دریافت هشدارها، گیرنده اضافه کنید." icon={<Users className="h-8 w-8" />} />
        ) : (
          <ul className="space-y-3">
            {recipients.map((recipient) => (
              <li key={recipient.id} className={cn('rounded-2xl border p-3 sm:p-4', recipient.isActive ? 'border-slate-100 bg-white' : 'border-slate-100 bg-slate-50/60')}>
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-black text-slate-800">{recipient.displayName}</span>
                      <Pill className="border-slate-200 bg-slate-50 text-slate-600">{relationshipLabels[recipient.relationship]}</Pill>
                      <ConsentBadge status={recipient.consentStatus} />
                      {!recipient.isActive && <Pill className="border-slate-200 bg-slate-100 text-slate-500">غیرفعال</Pill>}
                    </div>
                    <div className="mt-1.5 flex flex-wrap items-center gap-3 text-[11px] text-slate-500">
                      {recipient.phoneNumber && <span className="flex items-center gap-1"><Phone className="h-3 w-3" /> <span dir="ltr">{recipient.phoneNumber}</span></span>}
                      {recipient.email && <span className="flex items-center gap-1"><Mail className="h-3 w-3" /> <span dir="ltr">{recipient.email}</span></span>}
                    </div>
                  </div>
                  <Toggle checked={recipient.isActive} onChange={() => toggleActive(recipient)} />
                </div>

                <dl className="mt-3 grid grid-cols-2 gap-2 text-[11px] sm:grid-cols-4">
                  <MiniStat label="اولویت" value={String(recipient.priority)} />
                  <MiniStat label="ترتیب ارجاع" value={String(recipient.escalationOrder)} />
                  <MiniStat label="مهلت ارجاع" value={`${recipient.escalationTimeoutMinutes} دقیقه`} />
                  <MiniStat label="شدت‌های مجاز" value={recipient.allowedSeverities.map((s) => severityLabels[s]).join('، ') || '—'} />
                </dl>

                <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                  <span>کانال‌های مجاز:</span>
                  <ChannelChips channels={recipient.allowedChannels} />
                </div>

                <div className="mt-3 flex justify-end gap-2">
                  <button type="button" onClick={() => openEdit(recipient)} className="flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-[11px] font-bold text-slate-700 transition hover:border-teal-300 hover:text-teal-700">
                    <Pencil className="h-3.5 w-3.5" /> ویرایش
                  </button>
                  <button type="button" onClick={() => removeRecipient(recipient)} className="flex items-center gap-1 rounded-xl border border-red-100 bg-white px-3 py-1.5 text-[11px] font-bold text-red-600 transition hover:bg-red-50">
                    <Trash2 className="h-3.5 w-3.5" /> حذف
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>

      {formOpen && (
        <ModalShell
          title={editing ? 'ویرایش گیرنده' : 'افزودن گیرنده'}
          subtitle="تنظیم نسبت، کانال‌ها، شدت‌های مجاز و مسیر ارجاع"
          onClose={() => setFormOpen(false)}
          size="lg"
          footer={
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setFormOpen(false)} className="rounded-xl px-4 py-2 text-sm font-medium text-gray-600 hover:bg-gray-200">انصراف</button>
              <button type="button" onClick={submit} disabled={saving} className="rounded-xl bg-teal-600 px-6 py-2 text-sm font-bold text-white transition hover:bg-teal-700 disabled:opacity-70">
                {saving ? 'در حال ذخیره...' : 'ذخیره گیرنده'}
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
                <input className={inputClass} value={draft.displayName} onChange={(e) => setDraft((p) => ({ ...p, displayName: e.target.value }))} placeholder="نام و نام خانوادگی" />
              </Field>
              <Field label="نسبت با بیمار">
                <select className={inputClass} value={draft.relationship} onChange={(e) => setDraft((p) => ({ ...p, relationship: Number(e.target.value) as Relationship }))}>
                  {relationshipOptions.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                </select>
              </Field>
              <Field label="شماره تماس">
                <input className={inputClass} dir="ltr" value={draft.phoneNumber} onChange={(e) => setDraft((p) => ({ ...p, phoneNumber: e.target.value }))} placeholder="09xxxxxxxxx" />
              </Field>
              <Field label="ایمیل">
                <input className={inputClass} dir="ltr" value={draft.email} onChange={(e) => setDraft((p) => ({ ...p, email: e.target.value }))} placeholder="name@example.com" />
              </Field>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <Field label="اولویت">
                <input type="number" className={inputClass} value={draft.priority} onChange={(e) => setDraft((p) => ({ ...p, priority: Number(e.target.value) }))} />
              </Field>
              <Field label="ترتیب ارجاع">
                <input type="number" className={inputClass} value={draft.escalationOrder} onChange={(e) => setDraft((p) => ({ ...p, escalationOrder: Number(e.target.value) }))} />
              </Field>
              <Field label="مهلت ارجاع (دقیقه)">
                <input type="number" className={inputClass} value={draft.escalationTimeoutMinutes} onChange={(e) => setDraft((p) => ({ ...p, escalationTimeoutMinutes: Number(e.target.value) }))} />
              </Field>
            </div>

            <Field label="کانال‌های مجاز">
              <div className="flex flex-wrap gap-2">
                {channelOptions.map((o) => (
                  <ChipToggle key={o.value} active={draft.allowedChannels.includes(o.value)} onClick={() => toggleInDraft('allowedChannels', o.value)}>
                    {o.label}
                  </ChipToggle>
                ))}
              </div>
            </Field>

            <Field label="شدت‌های مجاز">
              <div className="flex flex-wrap gap-2">
                {severityOptions.map((o) => (
                  <ChipToggle key={o.value} active={draft.allowedSeverities.includes(o.value)} onClick={() => toggleInDraft('allowedSeverities', o.value)}>
                    {o.label}
                  </ChipToggle>
                ))}
              </div>
            </Field>

            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="وضعیت رضایت">
                <select className={inputClass} value={draft.consentStatus} onChange={(e) => setDraft((p) => ({ ...p, consentStatus: Number(e.target.value) as ConsentStatus }))}>
                  {consentStatusOptions.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                </select>
              </Field>
              <div className="flex items-end">
                <Toggle checked={draft.isActive} onChange={(v) => setDraft((p) => ({ ...p, isActive: v }))} label={draft.isActive ? 'گیرنده فعال' : 'گیرنده غیرفعال'} />
              </div>
            </div>

            <Field label="یادداشت">
              <textarea className={cn(inputClass, 'min-h-20')} value={draft.notes} onChange={(e) => setDraft((p) => ({ ...p, notes: e.target.value }))} />
            </Field>
          </div>
        </ModalShell>
      )}
    </div>
  );
}

function MiniStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-slate-100 bg-slate-50/60 p-2">
      <dt className="text-[10px] font-bold text-slate-400">{label}</dt>
      <dd className="mt-0.5 font-bold text-slate-700">{value}</dd>
    </div>
  );
}

function ChipToggle({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'rounded-full border px-3 py-1.5 text-[11px] font-bold transition',
        active ? 'border-teal-400 bg-teal-50 text-teal-700' : 'border-slate-200 bg-white text-slate-500 hover:border-slate-300'
      )}
    >
      {children}
    </button>
  );
}
