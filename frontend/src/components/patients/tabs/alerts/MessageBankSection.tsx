'use client';

import { useMemo, useState } from 'react';
import { BadgeCheck, ChevronDown, Filter, Lock, MessagesSquare, Pencil, Sparkles } from 'lucide-react';
import toast from 'react-hot-toast';
import { patientAlertsService } from '@/services/patient-alerts.service';
import { cn } from '@/lib/utils';
import { Field, inputClass } from '@/components/admin/care-plans/care-plan-shared';
import {
  messageCategoryLabels,
  severityOptions,
  channelOptions,
  sourceTypeOptions,
  severityLabels,
  channelLabels,
  sourceTypeLabels,
  relationshipLabels,
} from '@/lib/patient-alerts';
import {
  AlertSeverityBadge,
  ApprovalBadge,
  DemoNotice,
  Card,
  EmptyState,
  Pill,
  SectionTitle,
  ModalShell,
  useAlertQuery,
} from './ui';
import { mockMessageTemplates, mockRules } from './mock-data';
import type { AlertMessageTemplate, AlertRule } from '@/types/patient-alerts';
import { Severity, NotificationChannel, SourceType, ApprovalStatus } from '@/lib/patient-alerts';

export default function MessageBankSection({ patientId }: { patientId: number }) {
  const messagesFallback = useMemo(() => mockMessageTemplates(), []);
  const rulesFallback = useMemo(() => mockRules(), []);

  const [eventKey, setEventKey] = useState('');
  const [severity, setSeverity] = useState<number | ''>('');
  const [channel, setChannel] = useState<number | ''>('');
  const [sourceType, setSourceType] = useState<number | ''>('');
  const [expanded, setExpanded] = useState<number | null>(null);
  const [editing, setEditing] = useState<AlertMessageTemplate | null>(null);
  const [editBody, setEditBody] = useState('');
  const [editSubject, setEditSubject] = useState('');
  const [saving, setSaving] = useState(false);
  const [localOverrides, setLocalOverrides] = useState<Record<number, { body: string; subject: string; approvalStatus?: number }>>({});

  const query = useAlertQuery<AlertMessageTemplate[]>(
    ['alert-message-templates', eventKey, severity, channel, sourceType],
    () =>
      patientAlertsService.getMessageTemplates({
        eventKey: eventKey || undefined,
        severity: severity === '' ? undefined : (severity as Severity),
        channel: channel === '' ? undefined : (channel as NotificationChannel),
        sourceType: sourceType === '' ? undefined : (sourceType as SourceType),
      }),
    messagesFallback
  );

  const rulesQ = useAlertQuery<AlertRule[]>(
    ['patient-alerts', patientId, 'rules'],
    () => patientAlertsService.getRules(patientId),
    rulesFallback
  );

  const rules = rulesQ.data;
  // گزینه‌های فیلتر رویداد از اجتماع رویدادهای بانک پیام و قوانین بیمار ساخته می‌شود
  // تا همهٔ رویدادهای موجود در بانک قابل فیلتر باشند.
  const eventKeyOptions = Array.from(
    new Set([
      ...query.data.map((m) => m.eventKey),
      ...rules.map((r) => r.eventKey),
    ].filter((key): key is string => Boolean(key)))
  );

  const list = useMemo(() => {
    return query.data
      .map((template) => {
        const override = localOverrides[template.id];
        return override
          ? { ...template, body: override.body, subject: override.subject, approvalStatus: (override.approvalStatus ?? template.approvalStatus) as ApprovalStatus }
          : template;
      })
      .filter((template) => {
        if (eventKey && template.eventKey !== eventKey) return false;
        if (severity !== '' && template.severity !== severity) return false;
        if (channel !== '' && template.channel !== channel) return false;
        if (sourceType !== '' && template.sourceType !== sourceType) return false;
        return true;
      });
  }, [query.data, localOverrides, eventKey, severity, channel, sourceType]);

  const suggestions = useMemo(() => {
    const activeEventKeys = new Set(rules.filter((r) => r.isActive).map((r) => r.eventKey));
    const patientSeverities = new Set(rules.filter((r) => r.isActive).map((r) => r.severity));
    return query.data
      .filter((template) => {
        if (template.eventKey && activeEventKeys.has(template.eventKey)) return true;
        if (template.severity != null && patientSeverities.has(template.severity)) return true;
        return false;
      })
      .slice(0, 4);
  }, [query.data, rules]);

  const openEdit = (template: AlertMessageTemplate) => {
    setEditing(template);
    setEditBody(template.body);
    setEditSubject(template.subject ?? '');
  };

  const saveEdit = () => {
    if (!editing) return;
    setSaving(true);
    setLocalOverrides((prev) => ({ ...prev, [editing.id]: { body: editBody, subject: editSubject } }));
    patientAlertsService
      .updateMessageTemplate(editing.id, { body: editBody, subject: editSubject })
      .then(() => toast.success('الگوی پیام ذخیره شد'))
      .catch(() => toast.error('ذخیره در سرور انجام نشد — تغییر به‌صورت محلی اعمال شد'))
      .finally(() => {
        setSaving(false);
        setEditing(null);
      });
  };

  const approve = (template: AlertMessageTemplate) => {
    setLocalOverrides((prev) => ({ ...prev, [template.id]: { body: template.body, subject: template.subject ?? '', approvalStatus: ApprovalStatus.Approved } }));
    patientAlertsService
      .approveMessageTemplate(template.id)
      .then(() => toast.success('الگوی پیام تأیید شد'))
      .catch(() => toast.error('تأیید در سرور انجام نشد — به‌صورت محلی اعمال شد'));
  };

  const resetFilters = () => {
    setEventKey('');
    setSeverity('');
    setChannel('');
    setSourceType('');
  };

  return (
    <div className="space-y-4">
      <DemoNotice show={query.isFallback} />

      {/* پیشنهاد هوشمند */}
      {suggestions.length > 0 && (
        <Card className="border-teal-100 bg-teal-50/40">
          <SectionTitle title="پیشنهاد هوشمند برای این بیمار" icon={<Sparkles className="h-4 w-4 text-teal-600" />} />
          <p className="mb-3 text-[11px] text-slate-500">الگوهایی که با قوانین فعال یا شدت‌های بیمار هم‌خوانی دارند.</p>
          <ul className="grid gap-2 sm:grid-cols-2">
            {suggestions.map((template) => (
              <li key={template.id} className="rounded-xl border border-teal-100 bg-white p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-800">{template.name}</span>
                  {template.severity != null && <AlertSeverityBadge severity={template.severity} />}
                </div>
                <p className="mt-1 line-clamp-2 text-[11px] text-slate-500">{template.body}</p>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {/* فیلترها */}
      <Card>
        <SectionTitle
          title="بانک پیام‌های بیمار"
          icon={<MessagesSquare className="h-4 w-4 text-teal-600" />}
          action={<Pill className="border-slate-200 bg-slate-50 text-slate-600"><Filter className="ml-1 h-3 w-3" /> {list.length} پیام</Pill>}
        />
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <Field label="رویداد">
            <select className={inputClass} value={eventKey} onChange={(e) => setEventKey(e.target.value)}>
              <option value="">همه</option>
              {eventKeyOptions.map((key) => <option key={key} value={key}>{key}</option>)}
            </select>
          </Field>
          <Field label="شدت">
            <select className={inputClass} value={severity} onChange={(e) => setSeverity(e.target.value === '' ? '' : Number(e.target.value))}>
              <option value="">همه</option>
              {severityOptions.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          </Field>
          <Field label="کانال">
            <select className={inputClass} value={channel} onChange={(e) => setChannel(e.target.value === '' ? '' : Number(e.target.value))}>
              <option value="">همه</option>
              {channelOptions.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          </Field>
          <Field label="منبع">
            <select className={inputClass} value={sourceType} onChange={(e) => setSourceType(e.target.value === '' ? '' : Number(e.target.value))}>
              <option value="">همه</option>
              {sourceTypeOptions.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          </Field>
        </div>
        <div className="mt-2 flex justify-end">
          <button type="button" onClick={resetFilters} className="text-[11px] font-bold text-teal-700 hover:underline">پاک‌کردن فیلترها</button>
        </div>
      </Card>

      {/* فهرست پیام‌ها */}
      <Card>
        {query.isPending ? (
          <div className="space-y-2">{[0, 1, 2].map((i) => <div key={i} className="h-16 animate-pulse rounded-2xl bg-slate-50" />)}</div>
        ) : list.length === 0 ? (
          <EmptyState title="پیامی یافت نشد" description="با فیلترهای انتخابی، الگوی پیامی وجود ندارد." />
        ) : (
          <ul className="space-y-2">
            {list.map((template) => {
              const isOpen = expanded === template.id;
              const canEdit = !template.isGlobal;
              return (
                <li key={template.id} className="overflow-hidden rounded-2xl border border-slate-100 bg-white">
                  <div className="flex items-center justify-between gap-2 p-3">
                    <button type="button" onClick={() => setExpanded(isOpen ? null : template.id)} className="flex flex-1 items-center gap-2 text-right">
                      <ChevronDown className={cn('h-4 w-4 text-slate-400 transition-transform', isOpen && 'rotate-180')} />
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-bold text-slate-800">{template.name}</span>
                          {template.severity != null && <AlertSeverityBadge severity={template.severity} />}
                          <ApprovalBadge status={template.approvalStatus} />
                          {!template.isGlobal && <Pill className="border-violet-200 bg-violet-50 text-violet-700">اختصاصی</Pill>}
                        </div>
                        <p className="mt-0.5 text-[11px] text-slate-500">
                          {messageCategoryLabels[template.category]} · {sourceTypeLabels[template.sourceType]} · {template.channel != null ? channelLabels[template.channel] : 'همه کانال‌ها'}
                          {template.targetRelationship != null && ` · مخاطب: ${relationshipLabels[template.targetRelationship] ?? '—'}`}
                        </p>
                      </div>
                    </button>
                    <div className="flex items-center gap-1">
                      {template.approvalStatus === ApprovalStatus.PendingApproval && (
                        <button type="button" onClick={() => approve(template)} className="rounded-lg p-2 text-emerald-600 transition hover:bg-emerald-50" aria-label="تأیید">
                          <BadgeCheck className="h-4 w-4" />
                        </button>
                      )}
                      {canEdit ? (
                        <button type="button" onClick={() => openEdit(template)} className="rounded-lg p-2 text-slate-600 transition hover:bg-slate-100" aria-label="ویرایش">
                          <Pencil className="h-4 w-4" />
                        </button>
                      ) : (
                        <span className="rounded-lg p-2 text-slate-300" title="الگوی سراسری — فقط مشاهده"><Lock className="h-4 w-4" /></span>
                      )}
                    </div>
                  </div>
                  {isOpen && (
                    <div className="border-t border-dashed bg-slate-50/60 p-3">
                      {template.subject && <p className="mb-1 text-[11px] font-bold text-slate-700">موضوع: {template.subject}</p>}
                      <p className="text-xs leading-6 text-slate-600">{template.body}</p>
                      <div className="mt-2 flex flex-wrap gap-2 text-[10px] text-slate-400">
                        <span>رویداد: {template.eventKey ?? '—'}</span>
                        <span>شدت: {severityLabels[template.severity ?? -1] ?? 'همه'}</span>
                        {template.targetRelationship != null && <span>مخاطب: {relationshipLabels[template.targetRelationship] ?? '—'}</span>}
                      </div>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </Card>

      {editing && (
        <ModalShell
          title="ویرایش الگوی پیام"
          subtitle={editing.name}
          onClose={() => setEditing(null)}
          footer={
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setEditing(null)} className="rounded-xl px-4 py-2 text-sm font-medium text-gray-600 hover:bg-gray-200">انصراف</button>
              <button type="button" onClick={saveEdit} disabled={saving} className="rounded-xl bg-teal-600 px-6 py-2 text-sm font-bold text-white transition hover:bg-teal-700 disabled:opacity-70">
                {saving ? 'در حال ذخیره...' : 'ذخیره'}
              </button>
            </div>
          }
        >
          <div className="space-y-3">
            <Field label="موضوع">
              <input className={inputClass} value={editSubject} onChange={(e) => setEditSubject(e.target.value)} />
            </Field>
            <Field label="متن پیام" hint="می‌توانید از متغیرهایی مانند {{value}} و {{unit}} استفاده کنید.">
              <textarea className={cn(inputClass, 'min-h-32')} value={editBody} onChange={(e) => setEditBody(e.target.value)} />
            </Field>
          </div>
        </ModalShell>
      )}
    </div>
  );
}
