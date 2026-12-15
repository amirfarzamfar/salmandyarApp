'use client';

import { useMemo, useState } from 'react';
import { Check, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Field, inputClass } from '@/components/admin/care-plans/care-plan-shared';
import { AlertSeverityBadge, ChannelChips } from './ui';
import {
  sourceTypeOptions,
  metricOptions,
  metricUnits,
  comparisonOperatorOptions,
  severityOptions,
  channelOptions,
  sourceTypeLabels,
  comparisonOperatorLabels,
  eventOptionsForSource,
  vitalSignEventKey,
} from '@/lib/patient-alerts';
import {
  SourceType,
  ComparisonOperator,
  Severity,
  AlertMetric,
  NotificationChannel,
} from '@/lib/patient-alerts';
import type { AlertRule, AlertRecipient, AlertMessageTemplate } from '@/types/patient-alerts';

interface Draft {
  title: string;
  sourceType: SourceType;
  eventKey: string;
  metric: AlertMetric;
  comparisonOperator: ComparisonOperator;
  thresholdLow: number | null;
  thresholdHigh: number | null;
  severity: Severity;
  sustainedMinutes: number;
  confirmationCount: number;
  cooldownMinutes: number;
  repeatIntervalMinutes: number;
  allDay: boolean;
  activeFromTime: string;
  activeToTime: string;
  recipientIds: number[];
  channels: number[];
  messageTemplateId: number | null;
}

/**
 * کلید هر مرحله از ویزارد. فهرست مراحل بر اساس «نوع رویداد» انتخاب می‌شود تا
 * هشدارهای دارو و برنامه مراقبتی مراحل و فیلدهای مختص خود را داشته باشند و
 * فیلدهای نامرتبط (مثل شاخص فشار خون) نمایش داده نشوند.
 */
type StepKey =
  | 'source'
  | 'metric'
  | 'condition'
  | 'eventType'
  | 'severity'
  | 'timing'
  | 'recipients'
  | 'channels'
  | 'message'
  | 'preview';

function stepKeysFor(sourceType: SourceType): { key: StepKey; label: string }[] {
  const common = { key: 'source' as StepKey, label: 'نوع رویداد' };
  const tail: { key: StepKey; label: string }[] = [
    { key: 'severity', label: 'شدت هشدار' },
    { key: 'timing', label: 'تکرار و زمان انتظار' },
    { key: 'recipients', label: 'گیرندگان' },
    { key: 'channels', label: 'کانال‌های ارسال' },
    { key: 'message', label: 'الگوی پیام' },
    { key: 'preview', label: 'پیش‌نمایش و ذخیره' },
  ];

  if (sourceType === SourceType.VitalSign) {
    return [
      common,
      { key: 'metric', label: 'شاخص پایش' },
      { key: 'condition', label: 'شرط و بازه' },
      ...tail,
    ];
  }

  return [common, { key: 'eventType', label: 'نوع هشدار' }, ...tail];
}

/** کلید رویداد پیش‌فرض متناسب با نوع منبع هشدار. */
function defaultEventKey(sourceType: SourceType): string {
  if (sourceType === SourceType.VitalSign) return vitalSignEventKey;
  return eventOptionsForSource(sourceType)[0]?.value ?? 'custom_message';
}

function buildDraft(initial: AlertRule | null | undefined, activeRecipientIds: number[]): Draft {
  const sourceType = initial?.sourceType ?? SourceType.VitalSign;
  return {
    title: initial?.title ?? '',
    sourceType,
    eventKey: initial?.eventKey ?? defaultEventKey(sourceType),
    metric: initial?.metric ?? AlertMetric.SystolicBP,
    comparisonOperator: initial?.comparisonOperator ?? ComparisonOperator.GreaterOrEqual,
    thresholdLow: initial?.thresholdLow ?? null,
    thresholdHigh: initial?.thresholdHigh ?? null,
    severity: initial?.severity ?? Severity.Medium,
    sustainedMinutes: initial?.sustainedMinutes ?? 0,
    confirmationCount: initial?.confirmationCount ?? 1,
    cooldownMinutes: initial?.cooldownMinutes ?? 30,
    repeatIntervalMinutes: initial?.repeatIntervalMinutes ?? 30,
    allDay: !(initial?.activeFromTime && initial?.activeToTime),
    activeFromTime: initial?.activeFromTime ?? '08:00',
    activeToTime: initial?.activeToTime ?? '22:00',
    recipientIds: activeRecipientIds,
    // کانال «درون‌برنامه» به‌صورت پیش‌فرض روشن است؛ کاربر فقط در صورت نیاز آن را خاموش می‌کند.
    channels: initial?.channels ?? [NotificationChannel.InApp],
    messageTemplateId: initial?.messageTemplateId ?? null,
  };
}

export default function RuleWizard({
  recipients,
  messageTemplates,
  initialRule,
  onClose,
  onSave,
  saving,
}: {
  patientId: number;
  recipients: AlertRecipient[];
  messageTemplates: AlertMessageTemplate[];
  initialRule?: AlertRule | null;
  onClose: () => void;
  onSave: (rule: AlertRule) => void;
  saving?: boolean;
}) {
  const activeRecipientIds = useMemo(
    () => recipients.filter((r) => r.isActive).map((r) => r.id),
    [recipients]
  );
  const [step, setStep] = useState(0);
  const [draft, setDraft] = useState<Draft>(() => buildDraft(initialRule, activeRecipientIds));

  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => setDraft((prev) => ({ ...prev, [key]: value }));

  const steps = useMemo(() => stepKeysFor(draft.sourceType), [draft.sourceType]);
  const stepIndex = Math.min(step, steps.length - 1);
  const currentKey = steps[stepIndex].key;
  const isVital = draft.sourceType === SourceType.VitalSign;

  const toggleChannel = (channel: number) =>
    setDraft((prev) => ({
      ...prev,
      channels: prev.channels.includes(channel) ? prev.channels.filter((c) => c !== channel) : [...prev.channels, channel],
    }));

  const toggleRecipient = (id: number) =>
    setDraft((prev) => ({
      ...prev,
      recipientIds: prev.recipientIds.includes(id) ? prev.recipientIds.filter((r) => r !== id) : [...prev.recipientIds, id],
    }));

  // با تغییر نوع رویداد، مرحله به ابتدا برمی‌گردد و کلید رویداد متناسب با همان نوع تنظیم می‌شود.
  const selectSource = (value: SourceType) => {
    setDraft((prev) => ({
      ...prev,
      sourceType: value,
      eventKey: defaultEventKey(value),
    }));
    setStep(0);
  };

  const needsRange =
    draft.comparisonOperator === ComparisonOperator.OutsideRange ||
    draft.comparisonOperator === ComparisonOperator.InsideRange;
  const needsLow =
    needsRange ||
    draft.comparisonOperator === ComparisonOperator.LessThan ||
    draft.comparisonOperator === ComparisonOperator.LessOrEqual;
  const needsHigh =
    needsRange ||
    draft.comparisonOperator === ComparisonOperator.GreaterThan ||
    draft.comparisonOperator === ComparisonOperator.GreaterOrEqual;

  const unit = metricUnits[draft.metric] ?? '';
  const eventLabel =
    eventOptionsForSource(draft.sourceType).find((o) => o.value === draft.eventKey)?.label ?? '—';
  const isLast = stepIndex === steps.length - 1;

  const canNext = (() => {
    if (currentKey === 'condition') return draft.title.trim().length > 0;
    if (currentKey === 'eventType') return draft.title.trim().length > 0 && draft.eventKey.length > 0;
    if (currentKey === 'channels') return draft.channels.length > 0;
    return true;
  })();

  const handleSave = () => {
    const rule: AlertRule = {
      id: initialRule?.id ?? Date.now(),
      title: draft.title.trim() || 'قاعده بدون عنوان',
      sourceType: draft.sourceType,
      eventKey: isVital ? vitalSignEventKey : draft.eventKey || defaultEventKey(draft.sourceType),
      metric: isVital ? draft.metric : null,
      comparisonOperator: isVital ? draft.comparisonOperator : ComparisonOperator.GreaterOrEqual,
      thresholdLow: isVital && needsLow ? draft.thresholdLow : null,
      thresholdHigh: isVital && needsHigh ? draft.thresholdHigh : null,
      unit: isVital ? unit : '',
      severity: draft.severity,
      sustainedMinutes: draft.sustainedMinutes,
      confirmationCount: draft.confirmationCount,
      cooldownMinutes: draft.cooldownMinutes,
      repeatIntervalMinutes: draft.repeatIntervalMinutes,
      activeFromTime: draft.allDay ? null : draft.activeFromTime,
      activeToTime: draft.allDay ? null : draft.activeToTime,
      channels: draft.channels,
      messageTemplateId: draft.messageTemplateId,
      messageTemplateName: messageTemplates.find((m) => m.id === draft.messageTemplateId)?.name ?? null,
      isActive: initialRule?.isActive ?? true,
      isCriticalSafety: draft.severity === Severity.Critical,
      approvalStatus: initialRule?.approvalStatus ?? 0,
    };
    onSave(rule);
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-black/50 backdrop-blur-sm" role="dialog" aria-modal="true">
      <div className="flex min-h-full justify-center p-3 sm:p-4">
        <div className="my-auto flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl bg-white shadow-xl">
          <div className="flex items-start justify-between gap-3 bg-gradient-to-l from-teal-600 to-teal-700 p-4 text-white sm:p-5">
            <div>
              <h3 className="text-base font-black sm:text-lg">{initialRule ? 'ویرایش قاعده هشدار' : 'ساخت قاعده هشدار بیمار'}</h3>
              <p className="mt-1 text-xs text-teal-50">گام {stepIndex + 1} از {steps.length}: {steps[stepIndex].label}</p>
            </div>
            <button type="button" onClick={onClose} className="rounded-full bg-white/10 p-1.5 transition hover:bg-white/20" aria-label="بستن">
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="h-1 w-full bg-gray-100">
            <div className="h-full bg-teal-500 transition-all duration-500" style={{ width: `${((stepIndex + 1) / steps.length) * 100}%` }} />
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-6">
            {currentKey === 'source' && (
              <StepBlock title="نوع رویداد را انتخاب کنید" hint="هر نوع هشدار مراحل و فیلدهای اختصاصی خود را دارد.">
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {sourceTypeOptions.map((option) => (
                    <PillButton key={option.value} active={draft.sourceType === option.value} onClick={() => selectSource(option.value as SourceType)}>
                      {option.label}
                    </PillButton>
                  ))}
                </div>
              </StepBlock>
            )}

            {currentKey === 'metric' && (
              <StepBlock title="شاخص پایش" hint="شاخص علائم حیاتی که مقدار آن بررسی می‌شود.">
                <Field label="شاخص">
                  <select className={inputClass} value={draft.metric} onChange={(e) => set('metric', Number(e.target.value))}>
                    {metricOptions.map((option) => (
                      <option key={option.value} value={option.value}>{option.label}</option>
                    ))}
                  </select>
                </Field>
                <p className="text-[11px] text-slate-400">واحد پیش‌فرض: {unit || '—'}</p>
              </StepBlock>
            )}

            {currentKey === 'condition' && (
              <StepBlock title="عنوان، شرط و بازه" hint="عنوان کوتاه و شرط عددی فعال‌شدن هشدار علائم حیاتی.">
                <Field label="عنوان قاعده">
                  <input className={inputClass} value={draft.title} onChange={(e) => set('title', e.target.value)} placeholder="مثلاً فشار سیستول بالا" />
                </Field>
                <Field label="عملگر مقایسه">
                  <select className={inputClass} value={draft.comparisonOperator} onChange={(e) => set('comparisonOperator', Number(e.target.value) as ComparisonOperator)}>
                    {comparisonOperatorOptions.map((option) => (
                      <option key={option.value} value={option.value}>{option.label}</option>
                    ))}
                  </select>
                </Field>
                {(needsLow || needsHigh) && (
                  <div className="grid grid-cols-2 gap-3">
                    {needsLow && (
                      <Field label="حد پایین" hint={unit}>
                        <input type="number" className={inputClass} value={draft.thresholdLow ?? ''} onChange={(e) => set('thresholdLow', e.target.value === '' ? null : Number(e.target.value))} />
                      </Field>
                    )}
                    {needsHigh && (
                      <Field label="حد بالا" hint={unit}>
                        <input type="number" className={inputClass} value={draft.thresholdHigh ?? ''} onChange={(e) => set('thresholdHigh', e.target.value === '' ? null : Number(e.target.value))} />
                      </Field>
                    )}
                  </div>
                )}
              </StepBlock>
            )}

            {currentKey === 'eventType' && (
              <StepBlock title="عنوان و نوع هشدار" hint="رویدادی که این قاعده به آن پاسخ می‌دهد.">
                <Field label="عنوان قاعده">
                  <input className={inputClass} value={draft.title} onChange={(e) => set('title', e.target.value)} placeholder="مثلاً یادآور عدم ثبت مصرف دارو" />
                </Field>
                <Field label="نوع هشدار">
                  <select className={inputClass} value={draft.eventKey} onChange={(e) => set('eventKey', e.target.value)}>
                    {eventOptionsForSource(draft.sourceType).map((option) => (
                      <option key={option.value} value={option.value}>{option.label}</option>
                    ))}
                  </select>
                </Field>
                <p className="rounded-xl border border-slate-100 bg-slate-50 p-2.5 text-[11px] leading-5 text-slate-500">
                  {draft.sourceType === SourceType.Medication
                    ? 'این قاعده به رویدادهای واقعی دارو متصل می‌شود و زمانی فعال می‌گردد که موتور دارو همان رویداد را ثبت کند.'
                    : draft.sourceType === SourceType.CarePlan
                      ? 'این قاعده بر اساس وضعیت واقعی وظایف برنامهٔ مراقبتی فعال می‌شود.'
                      : 'این مسیر برای پیام و اطلاع‌رسانی اختصاصی تیم درمان به بیمار یا خانواده است.'}
                </p>
              </StepBlock>
            )}

            {currentKey === 'severity' && (
              <StepBlock title="شدت هشدار" hint="شدت تعیین‌کننده‌ی اولویت و مسیر ارجاع است.">
                <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
                  {severityOptions.map((option) => (
                    <button
                      key={option.value}
                      type="button"
                      onClick={() => set('severity', option.value as Severity)}
                      className={cn(
                        'rounded-xl border px-2 py-3 text-center transition',
                        draft.severity === option.value ? 'border-teal-400 bg-teal-50 ring-1 ring-teal-300' : 'border-slate-200 bg-white hover:border-slate-300'
                      )}
                    >
                      <AlertSeverityBadge severity={option.value} />
                      <p className="mt-1.5 text-[11px] font-bold text-slate-600">{option.label}</p>
                    </button>
                  ))}
                </div>
                {draft.severity === Severity.Critical && (
                  <p className="rounded-xl border border-red-100 bg-red-50 p-2.5 text-[11px] font-bold text-red-700">
                    هشدار بحرانی به‌عنوان «ایمنی حیاتی» علامت‌گذاری و از کانال‌های اضطراری ارسال می‌شود.
                  </p>
                )}
              </StepBlock>
            )}

            {currentKey === 'timing' && (
              <StepBlock title="تکرار و زمان انتظار" hint="مدت پایداری، تعداد تأیید و بازه‌ی فعال‌بودن قاعده.">
                <div className="grid grid-cols-2 gap-3">
                  <Field label="مدت پایداری (دقیقه)">
                    <input type="number" className={inputClass} value={draft.sustainedMinutes} onChange={(e) => set('sustainedMinutes', Number(e.target.value))} />
                  </Field>
                  <Field label="تعداد تأیید متوالی">
                    <input type="number" className={inputClass} value={draft.confirmationCount} onChange={(e) => set('confirmationCount', Number(e.target.value))} />
                  </Field>
                  <Field label="فاصله‌ی خنک‌شدن (دقیقه)">
                    <input type="number" className={inputClass} value={draft.cooldownMinutes} onChange={(e) => set('cooldownMinutes', Number(e.target.value))} />
                  </Field>
                  <Field label="فاصله‌ی تکرار (دقیقه)">
                    <input type="number" className={inputClass} value={draft.repeatIntervalMinutes} onChange={(e) => set('repeatIntervalMinutes', Number(e.target.value))} />
                  </Field>
                </div>
                <label className="flex items-center gap-2 text-xs font-bold text-slate-600">
                  <input type="checkbox" checked={draft.allDay} onChange={(e) => set('allDay', e.target.checked)} />
                  فعال در تمام ساعات شبانه‌روز
                </label>
                {!draft.allDay && (
                  <div className="grid grid-cols-2 gap-3">
                    <Field label="از ساعت">
                      <input type="time" className={inputClass} value={draft.activeFromTime} onChange={(e) => set('activeFromTime', e.target.value)} />
                    </Field>
                    <Field label="تا ساعت">
                      <input type="time" className={inputClass} value={draft.activeToTime} onChange={(e) => set('activeToTime', e.target.value)} />
                    </Field>
                  </div>
                )}
              </StepBlock>
            )}

            {currentKey === 'recipients' && (
              <StepBlock title="گیرندگان" hint="گیرندگانی که این قاعده برایشان ارسال می‌شود.">
                {recipients.length === 0 ? (
                  <p className="text-xs text-slate-500">گیرنده‌ای ثبت نشده است. ابتدا از بخش «مدیریت گیرندگان» گیرنده اضافه کنید.</p>
                ) : (
                  <ul className="space-y-2">
                    {recipients.map((recipient) => (
                      <li key={recipient.id}>
                        <label className="flex items-center justify-between gap-2 rounded-xl border border-slate-100 bg-white p-3">
                          <span>
                            <span className="block text-xs font-bold text-slate-800">{recipient.displayName}</span>
                            <span className="block text-[11px] text-slate-500">{recipient.phoneNumber ?? recipient.email ?? '—'}</span>
                          </span>
                          <input type="checkbox" checked={draft.recipientIds.includes(recipient.id)} onChange={() => toggleRecipient(recipient.id)} />
                        </label>
                      </li>
                    ))}
                  </ul>
                )}
              </StepBlock>
            )}

            {currentKey === 'channels' && (
              <StepBlock title="کانال‌های ارسال" hint="حداقل یک کانال انتخاب کنید.">
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {channelOptions.map((option) => (
                    <PillButton key={option.value} active={draft.channels.includes(option.value)} onClick={() => toggleChannel(option.value)}>
                      {option.label}
                    </PillButton>
                  ))}
                </div>
              </StepBlock>
            )}

            {currentKey === 'message' && (
              <StepBlock title="الگوی پیام" hint="متن پیام ارسالی هنگام فعال‌شدن هشدار.">
                <Field label="الگوی متن پیام">
                  <select className={inputClass} value={draft.messageTemplateId ?? ''} onChange={(e) => set('messageTemplateId', e.target.value === '' ? null : Number(e.target.value))}>
                    <option value="">بدون الگو</option>
                    {messageTemplates.map((template) => (
                      <option key={template.id} value={template.id}>{template.name}</option>
                    ))}
                  </select>
                </Field>
                {draft.messageTemplateId != null && (
                  <div className="rounded-xl border border-slate-100 bg-slate-50 p-3 text-xs leading-6 text-slate-600">
                    {messageTemplates.find((m) => m.id === draft.messageTemplateId)?.body ?? '—'}
                  </div>
                )}
              </StepBlock>
            )}

            {currentKey === 'preview' && (
              <StepBlock title="پیش‌نمایش قاعده" hint="پیش از ذخیره، خلاصه‌ی قاعده را بررسی کنید.">
                <div className="rounded-2xl border border-slate-100 bg-slate-50/60 p-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-black text-slate-800">{draft.title || 'قاعده بدون عنوان'}</span>
                    <AlertSeverityBadge severity={draft.severity} />
                  </div>
                  <dl className="mt-3 grid grid-cols-2 gap-3 text-[11px]">
                    <SummaryRow label="نوع رویداد" value={sourceTypeLabels[draft.sourceType]} />
                    {isVital ? (
                      <>
                        <SummaryRow label="شاخص" value={metricOptions.find((m) => m.value === draft.metric)?.label ?? '—'} />
                        <SummaryRow label="شرط" value={comparisonOperatorLabels[draft.comparisonOperator]} />
                        <SummaryRow label="بازه" value={describeRange(draft, needsLow, needsHigh, unit)} />
                      </>
                    ) : (
                      <SummaryRow label="نوع هشدار" value={eventLabel} />
                    )}
                    <SummaryRow label="تکرار" value={`هر ${draft.repeatIntervalMinutes} دقیقه · خنک‌شدن ${draft.cooldownMinutes} دقیقه`} />
                    <SummaryRow label="زمان فعال" value={draft.allDay ? 'تمام شبانه‌روز' : `${draft.activeFromTime} – ${draft.activeToTime}`} />
                    <SummaryRow label="تعداد گیرنده" value={`${draft.recipientIds.length} نفر`} />
                  </dl>
                  <div className="mt-3">
                    <p className="mb-1 text-[10px] font-bold text-slate-400">کانال‌ها</p>
                    <ChannelChips channels={draft.channels} />
                  </div>
                </div>
              </StepBlock>
            )}
          </div>

          <div className="flex flex-col-reverse gap-2 border-t bg-gray-50 p-3 sm:flex-row sm:items-center sm:justify-between sm:p-4">
            <button
              type="button"
              onClick={() => setStep((s) => Math.max(0, s - 1))}
              disabled={stepIndex === 0}
              className="flex items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-sm font-medium text-gray-600 transition hover:bg-gray-200 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <ChevronRight className="h-4 w-4" />
              بازگشت
            </button>
            {isLast ? (
              <button
                type="button"
                onClick={handleSave}
                disabled={saving}
                className="flex items-center justify-center gap-2 rounded-xl bg-teal-600 px-6 py-2.5 text-sm font-bold text-white shadow-lg shadow-teal-200 transition hover:bg-teal-700 disabled:opacity-70"
              >
                {saving ? (
                  <>
                    <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                    در حال ذخیره...
                  </>
                ) : (
                  <>
                    <Check className="h-4 w-4" />
                    {initialRule ? 'ثبت ویرایش' : 'ذخیره قاعده'}
                  </>
                )}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setStep((s) => Math.min(steps.length - 1, s + 1))}
                disabled={!canNext}
                className="flex items-center justify-center gap-2 rounded-xl bg-teal-600 px-6 py-2.5 text-sm font-bold text-white shadow-lg shadow-teal-200 transition hover:bg-teal-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                مرحله بعد
                <ChevronLeft className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function StepBlock({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="space-y-4">
      <div>
        <h4 className="text-sm font-black text-slate-800">{title}</h4>
        {hint && <p className="mt-1 text-[11px] text-slate-400">{hint}</p>}
      </div>
      {children}
    </div>
  );
}

function PillButton({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'rounded-xl border px-3 py-2.5 text-xs font-bold transition',
        active ? 'border-teal-400 bg-teal-50 text-teal-700 ring-1 ring-teal-300' : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
      )}
    >
      {children}
    </button>
  );
}

function SummaryRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-slate-100 bg-white p-2">
      <dt className="text-[10px] font-bold text-slate-400">{label}</dt>
      <dd className="mt-0.5 font-bold text-slate-700">{value}</dd>
    </div>
  );
}

function describeRange(draft: Draft, needsLow: boolean, needsHigh: boolean, unit: string): string {
  const parts: string[] = [];
  if (needsLow && draft.thresholdLow != null) parts.push(`از ${draft.thresholdLow}`);
  if (needsHigh && draft.thresholdHigh != null) parts.push(`تا ${draft.thresholdHigh}`);
  if (parts.length === 0) return '—';
  return `${parts.join(' ')} ${unit}`.trim();
}
