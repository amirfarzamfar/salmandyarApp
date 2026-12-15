'use client';

import { AlertTriangle, BellRing, Radio, ShieldCheck, UserCheck } from 'lucide-react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { patientAlertsService } from '@/services/patient-alerts.service';
import { formatJalaliDateTime } from '@/lib/utils';
import {
  metricLabels,
  channelLabels,
  sourceTypeLabels,
  severityLabels,
  medicationEventOptions,
  carePlanEventOptions,
  customEventOptions,
  SourceType,
  Severity,
} from '@/lib/patient-alerts';
import {
  AlertSeverityBadge,
  ConsentBadge,
  DeliveryStatusBadge,
  DemoNotice,
  EventStatusBadge,
  Card,
  EmptyState,
  StatCard,
  Toggle,
  useAlertQuery,
} from './ui';
import { mockOverview } from './mock-data';
import type { AlertOverview, AlertConflict, AlertConflictCandidate } from '@/types/patient-alerts';

/** نام انگلیسی شاخص علائم حیاتی (خروجی سرور) → اندیس شمارشی برای برچسب فارسی. */
const backendMetricIndex: Record<string, number> = {
  SystolicBloodPressure: 0,
  DiastolicBloodPressure: 1,
  MeanArterialPressure: 2,
  PulseRate: 3,
  RespiratoryRate: 4,
  BodyTemperature: 5,
  OxygenSaturation: 6,
  BloodSugar: 7,
  Weight: 8,
  GlasgowComaScale: 9,
};

const eventKeyLabels: Record<string, string> = Object.fromEntries(
  [...medicationEventOptions, ...carePlanEventOptions, ...customEventOptions].map((o) => [o.value, o.label])
);

/** برچسب خوانا برای شاخص/رویداد هدفِ تعارض. */
function conflictTargetLabel(conflict: AlertConflict): string {
  const sourceLabel = sourceTypeLabels[conflict.sourceType] ?? 'تنظیمات هشدار';
  const key = conflict.metricOrEventKey;
  if (!key) return sourceLabel;
  if (conflict.sourceType === SourceType.VitalSign) {
    const metricIndex = backendMetricIndex[key];
    if (metricIndex !== undefined) return `${sourceLabel} · ${metricLabels[metricIndex]}`;
  }
  return `${sourceLabel} · ${eventKeyLabels[key] ?? key}`;
}

/** بالاترین شدت میان طرف‌های درگیر در تعارض. */
function maxConflictSeverity(candidates: AlertConflictCandidate[]): Severity {
  return candidates.reduce<Severity>((max, c) => (c.severity > max ? c.severity : max), Severity.Info);
}

export default function OverviewSection({
  patientId,
  onNavigate,
}: {
  patientId: number;
  onNavigate: (section: string) => void;
}) {
  const queryClient = useQueryClient();
  const { data: overview, isFallback, refetch } = useAlertQuery<AlertOverview>(
    ['patient-alerts', patientId, 'overview'],
    () => patientAlertsService.getOverview(patientId),
    mockOverview(patientId)
  );

  const toggleMutation = useMutation({
    mutationFn: (isEnabled: boolean) => patientAlertsService.updateProfile(patientId, { isEnabled }),
    onSuccess: () => {
      toast.success('وضعیت اعلان‌های بیمار به‌روزرسانی شد');
      void refetch();
      void queryClient.invalidateQueries({ queryKey: ['patient-alerts', patientId] });
    },
    onError: () => toast.error('به‌روزرسانی ممکن نشد'),
  });

  const conflicts = overview.conflicts ?? [];

  return (
    <div className="space-y-4">
      <DemoNotice show={isFallback} />

      {conflicts.length > 0 && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4">
          <div className="flex items-center gap-2 text-sm font-black text-amber-800">
            <AlertTriangle className="h-4 w-4" />
            {conflicts.length} تعارض در تنظیمات هشدار شناسایی شد
          </div>
          <ul className="mt-3 space-y-2">
            {conflicts.map((conflict, index) => (
              <li
                key={`${conflict.sourceType}-${conflict.metricOrEventKey ?? 'x'}-${index}`}
                className="flex flex-col gap-1.5 rounded-xl border border-amber-100 bg-white/70 p-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-amber-900">{conflictTargetLabel(conflict)}</span>
                  <AlertSeverityBadge severity={maxConflictSeverity(conflict.candidates)} />
                </div>
                {conflict.message && <p className="text-[11px] leading-6 text-amber-800/90">{conflict.message}</p>}
                {conflict.candidates.length > 0 && (
                  <ul className="flex flex-wrap gap-1.5">
                    {conflict.candidates.map((candidate, ci) => (
                      <li
                        key={`${candidate.origin}-${ci}`}
                        className="rounded-lg bg-amber-100/70 px-2 py-0.5 text-[10px] font-bold text-amber-900"
                      >
                        {candidate.origin}: {candidate.value} · {severityLabels[candidate.severity] ?? ''}
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* کارت‌های وضعیت */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        <StatCard
          label="وضعیت اعلان"
          value={overview.isEnabled ? 'فعال' : 'غیرفعال'}
          tone={overview.isEnabled ? 'text-emerald-600' : 'text-slate-400'}
        />
        <StatCard label="قوانین فعال" value={overview.activeRuleCount} />
        <StatCard label="الگوهای تخصیص‌یافته" value={overview.assignedTemplateCount} />
        <StatCard label="گیرندگان فعال" value={overview.activeRecipientCount} />
        <StatCard label="هشدارهای باز" value={overview.openEventCount} tone={overview.openEventCount > 0 ? 'text-red-600' : undefined} />
      </div>

      {/* تنظیمات پایه */}
      <Card>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <span className="rounded-xl bg-teal-50 p-2 text-teal-600"><BellRing className="h-5 w-5" /></span>
            <div>
              <p className="text-sm font-black text-slate-800">اعلان‌های این بیمار</p>
              <p className="text-[11px] text-slate-500">با غیرفعال‌کردن، هیچ هشداری برای بیمار ارسال نمی‌شود.</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <ConsentBadge status={overview.consentStatus} />
            <Toggle
              checked={overview.isEnabled}
              disabled={toggleMutation.isPending}
              onChange={(v) => toggleMutation.mutate(v)}
              label={overview.isEnabled ? 'فعال' : 'غیرفعال'}
            />
          </div>
        </div>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        {/* رخدادهای اخیر */}
        <Card>
          <div className="mb-3 flex items-center justify-between">
            <h3 className="flex items-center gap-2 text-sm font-black text-slate-900">
              <Radio className="h-4 w-4 text-teal-600" /> رخدادهای اخیر
            </h3>
            <button type="button" onClick={() => onNavigate('history')} className="text-[11px] font-bold text-teal-700 hover:underline">
              مشاهده تاریخچه
            </button>
          </div>
          {overview.recentEvents.length === 0 ? (
            <EmptyState title="رخدادی ثبت نشده" description="هیچ هشداری در بازه‌ی اخیر برای این بیمار رخ نداده است." />
          ) : (
            <ul className="space-y-2">
              {overview.recentEvents.map((event) => (
                <li key={event.id} className="rounded-xl border border-slate-100 bg-slate-50/60 p-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-800">{event.title}</span>
                    <AlertSeverityBadge severity={event.severity} />
                  </div>
                  <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                    <EventStatusBadge status={event.status} />
                    {event.metric != null && <span>{metricLabels[event.metric] ?? '—'}</span>}
                    {event.measuredValue != null && (
                      <span dir="ltr" className="font-mono text-slate-700">{event.measuredValue} {event.unit ?? ''}</span>
                    )}
                    <span>{formatJalaliDateTime(event.triggeredAtUtc)}</span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>

        {/* وضعیت ارسال‌های اخیر */}
        <Card>
          <h3 className="mb-3 flex items-center gap-2 text-sm font-black text-slate-900">
            <ShieldCheck className="h-4 w-4 text-teal-600" /> وضعیت ارسال‌های اخیر
          </h3>
          {overview.recentDeliveries.length === 0 ? (
            <EmptyState title="ارسالی ثبت نشده" description="هنوز پیامی ارسال نشده است." />
          ) : (
            <ul className="space-y-2">
              {overview.recentDeliveries.map((delivery) => (
                <li key={delivery.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50/60 p-3">
                  <div className="flex items-center gap-2">
                    <UserCheck className="h-4 w-4 text-slate-400" />
                    <div>
                      <p className="text-xs font-bold text-slate-800">{delivery.recipientName ?? delivery.recipient ?? 'گیرنده'}</p>
                      <p className="text-[11px] text-slate-500">
                        {channelLabels[delivery.channel] ?? '—'} · تلاش {delivery.attemptCount}/{delivery.maxAttempts}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <DeliveryStatusBadge status={delivery.status} />
                  </div>
                </li>
              ))}
            </ul>
          )}
          <div className="mt-3 border-t border-dashed pt-3">
            <button type="button" onClick={() => onNavigate('templates')} className="text-[11px] font-bold text-teal-700 hover:underline">
              مدیریت الگوهای تخصیص‌یافته
            </button>
          </div>
        </Card>
      </div>

      {/* اقدامات سریع */}
      <Card>
        <h3 className="mb-3 text-sm font-black text-slate-900">اقدامات سریع</h3>
        <div className="flex flex-wrap gap-2">
          {[
            { id: 'rules', label: 'ساخت قاعده جدید' },
            { id: 'recipients', label: 'افزودن گیرنده' },
            { id: 'messages', label: 'بانک پیام‌ها' },
            { id: 'family', label: 'ارسال پیام به خانواده' },
          ].map((action) => (
            <button
              key={action.id}
              type="button"
              onClick={() => onNavigate(action.id)}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 transition hover:border-teal-300 hover:text-teal-700"
            >
              {action.label}
            </button>
          ))}
        </div>
      </Card>
    </div>
  );
}
