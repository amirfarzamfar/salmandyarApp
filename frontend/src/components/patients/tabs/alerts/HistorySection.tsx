'use client';

import { useMemo, useState } from 'react';
import { BellOff, History, RotateCw } from 'lucide-react';
import toast from 'react-hot-toast';
import { patientAlertsService } from '@/services/patient-alerts.service';
import { cn, formatJalaliDateTime } from '@/lib/utils';
import {
  metricLabels,
  sourceTypeLabels,
  channelLabels,
  deliveryStatusLabels,
  severityOptions,
  eventStatusOptions,
} from '@/lib/patient-alerts';
import { Field, inputClass } from '@/components/admin/care-plans/care-plan-shared';
import {
  AlertSeverityBadge,
  DeliveryStatusBadge,
  DemoNotice,
  EventStatusBadge,
  Card,
  EmptyState,
  Pill,
  SectionTitle,
  useAlertQuery,
} from './ui';
import { mockEvents } from './mock-data';
import type { AlertEvent, AlertDelivery } from '@/types/patient-alerts';
import { AlertEventStatus } from '@/lib/patient-alerts';

export default function HistorySection({ patientId }: { patientId: number }) {
  const fallback = useMemo(() => mockEvents(patientId), [patientId]);
  const query = useAlertQuery<AlertEvent[]>(
    ['patient-alerts', patientId, 'events'],
    () => patientAlertsService.getEvents(patientId),
    fallback
  );

  const [localEvents, setLocalEvents] = useState<AlertEvent[] | null>(null);
  const [expanded, setExpanded] = useState<number | null>(null);
  const [severityFilter, setSeverityFilter] = useState<number | ''>('');
  const [statusFilter, setStatusFilter] = useState<number | ''>('');

  const events = localEvents ?? query.data;

  const filtered = events.filter((event) => {
    if (severityFilter !== '' && event.severity !== severityFilter) return false;
    if (statusFilter !== '' && event.status !== statusFilter) return false;
    return true;
  });

  const acknowledge = (event: AlertEvent) => {
    const updated = { ...event, status: AlertEventStatus.Acknowledged, acknowledgedAtUtc: new Date().toISOString(), acknowledgedByUserId: 'me' };
    setLocalEvents((prev) => (prev ?? query.data).map((e) => (e.id === event.id ? updated : e)));
    patientAlertsService
      .acknowledgeEvent(patientId, event.id)
      .then(() => toast.success('هشدار تأیید شد'))
      .catch(() => toast.error('تأیید در سرور انجام نشد — به‌صورت محلی اعمال شد'));
  };

  return (
    <div className="space-y-4">
      <DemoNotice show={query.isFallback} />

      <Card>
        <SectionTitle
          title="تاریخچه اعلان‌ها"
          icon={<History className="h-4 w-4 text-teal-600" />}
          action={<Pill className="border-slate-200 bg-slate-50 text-slate-600">{filtered.length} رخداد</Pill>}
        />

        <div className="mb-3 grid grid-cols-2 gap-2 sm:max-w-md">
          <Field label="شدت">
            <select className={inputClass} value={severityFilter} onChange={(e) => setSeverityFilter(e.target.value === '' ? '' : Number(e.target.value))}>
              <option value="">همه</option>
              {severityOptions.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          </Field>
          <Field label="وضعیت">
            <select className={inputClass} value={statusFilter} onChange={(e) => setStatusFilter(e.target.value === '' ? '' : Number(e.target.value))}>
              <option value="">همه</option>
              {eventStatusOptions.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          </Field>
        </div>

        {query.isPending ? (
          <div className="space-y-2">{[0, 1, 2].map((i) => <div key={i} className="h-20 animate-pulse rounded-2xl bg-slate-50" />)}</div>
        ) : filtered.length === 0 ? (
          <EmptyState title="رخدادی ثبت نشده" description="با فیلترهای انتخابی، هشداری وجود ندارد." icon={<BellOff className="h-8 w-8" />} />
        ) : (
          <ul className="space-y-2">
            {filtered.map((event) => {
              const isOpen = expanded === event.id;
              return (
                <li key={event.id} className="overflow-hidden rounded-2xl border border-slate-100 bg-white">
                  <div className="flex flex-col gap-2 p-3 sm:flex-row sm:items-center sm:justify-between">
                    <button type="button" onClick={() => setExpanded(isOpen ? null : event.id)} className="flex flex-1 flex-col items-start gap-1 text-right">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-black text-slate-800">{event.title}</span>
                        <AlertSeverityBadge severity={event.severity} />
                        <EventStatusBadge status={event.status} />
                      </div>
                      <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                        <span>{sourceTypeLabels[event.sourceType]}</span>
                        <span>· {metricLabels[event.metric]}</span>
                        {event.measuredValue != null && <span dir="ltr" className="font-mono text-slate-700">· {event.measuredValue} {event.unit ?? ''}</span>}
                        <span>· {formatJalaliDateTime(event.triggeredAtUtc)}</span>
                      </div>
                    </button>
                    {event.status === AlertEventStatus.Open && (
                      <button
                        type="button"
                        onClick={() => acknowledge(event)}
                        className="flex items-center justify-center gap-1 rounded-xl border border-teal-200 bg-teal-50 px-3 py-1.5 text-[11px] font-bold text-teal-700 transition hover:bg-teal-100"
                      >
                        <RotateCw className="h-3.5 w-3.5" /> تأیید دریافت
                      </button>
                    )}
                  </div>

                  {isOpen && (
                    <div className="border-t border-dashed bg-slate-50/60 p-3">
                      {event.message && <p className="mb-2 text-[11px] leading-6 text-slate-600">{event.message}</p>}
                      <dl className="mb-3 grid grid-cols-2 gap-2 text-[11px]">
                        <MiniRow label="قاعده‌ی فعال‌کننده" value={event.ruleId ? `#${event.ruleId}` : '—'} />
                        <MiniRow label="سطح ارجاع" value={String(event.escalationLevel ?? 0)} />
                        <MiniRow label="زمان تأیید" value={formatJalaliDateTime(event.acknowledgedAtUtc)} />
                        <MiniRow label="تأییدکننده" value={event.acknowledgedByUserId ?? '—'} />
                        <MiniRow label="زمان ارجاع" value={formatJalaliDateTime(event.escalatedAtUtc)} />
                        <MiniRow label="زمان حل" value={formatJalaliDateTime(event.resolvedAtUtc)} />
                      </dl>

                      <p className="mb-2 text-[11px] font-black text-slate-500">وضعیت ارسال کانال‌ها</p>
                      <div className="space-y-2">
                        {event.deliveries.length === 0 ? (
                          <p className="text-[11px] text-slate-400">ارسالی ثبت نشده است.</p>
                        ) : (
                          event.deliveries.map((delivery) => <DeliveryRow key={delivery.id} delivery={delivery} />)
                        )}
                      </div>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </div>
  );
}

function DeliveryRow({ delivery }: { delivery: AlertDelivery }) {
  return (
    <div className="rounded-xl border border-slate-100 bg-white p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Pill className="border-slate-200 bg-slate-50 text-slate-600">{channelLabels[delivery.channel]}</Pill>
          <span className="text-[11px] font-bold text-slate-700">{delivery.recipientName ?? delivery.recipient ?? '—'}</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[10px] text-slate-400">تلاش {delivery.attemptCount}/{delivery.maxAttempts}</span>
          <DeliveryStatusBadge status={delivery.status} />
        </div>
      </div>
      {delivery.message && <p className="mt-1.5 text-[11px] leading-5 text-slate-500">{delivery.message}</p>}
      <div className="mt-1.5 flex flex-wrap gap-3 text-[10px] text-slate-400">
        {delivery.sentAtUtc && <span>ارسال: {formatJalaliDateTime(delivery.sentAtUtc)}</span>}
        {delivery.failedAtUtc && <span className="text-red-500">شکست: {formatJalaliDateTime(delivery.failedAtUtc)}</span>}
        {delivery.provider && <span>سرویس‌دهنده: {delivery.provider}</span>}
      </div>
      {delivery.errorMessage && (
        <p className="mt-1.5 rounded-lg border border-red-100 bg-red-50 px-2 py-1 text-[10px] font-medium text-red-600">دلیل خطا: {delivery.errorMessage}</p>
      )}
      {delivery.attempts && delivery.attempts.length > 0 && (
        <div className="mt-2 border-t border-dashed pt-2">
          <p className="mb-1 text-[10px] font-bold text-slate-400">تاریخچه تلاش‌ها</p>
          <ul className="space-y-1">
            {delivery.attempts.map((attempt) => (
              <li key={attempt.attemptNumber} className="flex flex-wrap items-center gap-2 text-[10px] text-slate-500">
                <span className="font-bold">#{attempt.attemptNumber}</span>
                <span className={cn(
                  'rounded-full border px-1.5 py-0.5 font-bold',
                  attempt.status === 2 ? 'border-emerald-200 bg-emerald-50 text-emerald-700' : attempt.status === 3 ? 'border-red-200 bg-red-50 text-red-700' : 'border-slate-200 bg-slate-50 text-slate-500'
                )}>
                  {deliveryStatusLabels[attempt.status]}
                </span>
                {attempt.attemptedAtUtc && <span>{formatJalaliDateTime(attempt.attemptedAtUtc)}</span>}
                {attempt.errorMessage && <span className="text-red-500">· {attempt.errorMessage}</span>}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

function MiniRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-slate-100 bg-white p-2">
      <dt className="text-[10px] font-bold text-slate-400">{label}</dt>
      <dd className="mt-0.5 truncate text-[11px] font-bold text-slate-700" dir="auto">{value}</dd>
    </div>
  );
}
