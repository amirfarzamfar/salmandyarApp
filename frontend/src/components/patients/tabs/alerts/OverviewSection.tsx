'use client';

import { ReactNode } from 'react';
import {
  AlertTriangle,
  BellRing,
  ChevronLeft,
  ClipboardList,
  HeartPulse,
  History,
  Layers,
  Mail,
  MessageSquare,
  MessagesSquare,
  Pill,
  Radio,
  Send,
  ShieldCheck,
  SlidersHorizontal,
  UserCheck,
  Users,
} from 'lucide-react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { patientAlertsService } from '@/services/patient-alerts.service';
import { cn, formatJalaliDateTime } from '@/lib/utils';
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
  SectionTitle,
  Toggle,
  useAlertQuery,
} from './ui';
import { mockOverview } from './mock-data';
import type {
  AlertOverview,
  AlertProfile,
  AlertConflict,
  AlertConflictCandidate,
  CommunicationStatus,
} from '@/types/patient-alerts';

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

/** برچسب فارسی کانال ارتباطی بر اساس نام شمارشی سرور. */
const communicationChannelLabels: Record<string, string> = {
  InApp: 'درون‌برنامه',
  Push: 'پوش',
  Sms: 'پیامک',
  Email: 'ایمیل',
  Bale: 'بله',
};

/** وضعیت کلی تنظیمات ارتباطی بیمار → برچسب و رنگ. */
const communicationStatusMeta: Record<CommunicationStatus, { label: string; tone: string; dot: string }> = {
  unconfigured: { label: 'تنظیم‌نشده', tone: 'text-slate-500', dot: 'bg-slate-300' },
  partial: { label: 'ناقص', tone: 'text-amber-600', dot: 'bg-amber-400' },
  configured: { label: 'تنظیم‌شده', tone: 'text-emerald-600', dot: 'bg-emerald-500' },
  disabled: { label: 'غیرفعال', tone: 'text-slate-400', dot: 'bg-slate-300' },
};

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

/** کارت شمارنده‌ی داشبورد با ورود سریع به بخش مربوطه. */
function DashboardCard({
  title,
  value,
  icon,
  hint,
  valueClassName,
  iconClassName,
  onClick,
}: {
  title: string;
  value: ReactNode;
  icon: ReactNode;
  hint?: string;
  valueClassName?: string;
  iconClassName?: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="group flex flex-col gap-3 rounded-2xl border border-slate-100 bg-white p-4 text-right shadow-sm transition hover:border-teal-300 hover:shadow-md"
    >
      <div className="flex items-start justify-between gap-2">
        <span className={cn('rounded-xl p-2', iconClassName ?? 'bg-teal-50 text-teal-600')}>{icon}</span>
        <span className={cn('text-2xl font-black tabular-nums', valueClassName ?? 'text-slate-900')}>{value}</span>
      </div>
      <div className="min-w-0">
        <p className="text-xs font-bold text-slate-700">{title}</p>
        <p className="mt-0.5 flex items-center gap-1 text-[11px] font-bold text-teal-700">
          {hint ?? 'مدیریت'}
          <ChevronLeft className="h-3 w-3 transition-transform group-hover:-translate-x-0.5" />
        </p>
      </div>
    </button>
  );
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
    mutationFn: (
      patch: Partial<Pick<AlertProfile, 'isEnabled' | 'inAppEnabled' | 'smsEnabled' | 'emailEnabled'>>
    ) => patientAlertsService.updateProfile(patientId, patch),
    onSuccess: () => {
      toast.success('تنظیمات اعلان‌های بیمار به‌روزرسانی شد');
      void refetch();
      void queryClient.invalidateQueries({ queryKey: ['patient-alerts', patientId] });
    },
    onError: () => toast.error('به‌روزرسانی ممکن نشد'),
  });

  const conflicts = overview.conflicts ?? [];
  const communication = communicationStatusMeta[overview.communicationStatus] ?? communicationStatusMeta.unconfigured;
  const channels = overview.communicationChannels ?? [];

  return (
    <div className="space-y-4">
      <DemoNotice show={isFallback} />

      {/* وضعیت پایه‌ی اعلان بیمار + تنظیمات ارتباطی */}
      <Card>
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-3">
            <span className="rounded-xl bg-teal-50 p-2 text-teal-600"><BellRing className="h-5 w-5" /></span>
            <div>
              <p className="text-sm font-black text-slate-800">اعلان‌های این بیمار</p>
              <p className="text-[11px] text-slate-500">با غیرفعال‌کردن، هیچ هشداری برای بیمار ارسال نمی‌شود.</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <ConsentBadge status={overview.consentStatus} />
            <span className="flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1 text-[11px] font-bold text-slate-600">
              <span className={cn('h-2 w-2 rounded-full', communication.dot)} />
              وضعیت ارتباطی: <span className={communication.tone}>{communication.label}</span>
            </span>
            <Toggle
              checked={overview.isEnabled}
              disabled={toggleMutation.isPending}
              onChange={(v) => toggleMutation.mutate({ isEnabled: v })}
              label={overview.isEnabled ? 'فعال' : 'غیرفعال'}
            />
          </div>
        </div>

        {/* کلیدهای کلی هر نوع اعلان (پیامک / درون‌برنامه / ایمیل) */}
        <div className="mt-3 grid gap-2 border-t border-dashed pt-3 sm:grid-cols-3">
          <div className="flex items-center justify-between gap-3 rounded-2xl border border-slate-100 bg-white p-3">
            <span className="flex items-center gap-1.5 text-xs font-bold text-slate-700">
              <MessageSquare className="h-4 w-4 text-slate-400" /> پیامک
            </span>
            <Toggle
              checked={overview.smsEnabled}
              disabled={toggleMutation.isPending}
              onChange={(v) => toggleMutation.mutate({ smsEnabled: v })}
            />
          </div>
          <div className="flex items-center justify-between gap-3 rounded-2xl border border-slate-100 bg-white p-3">
            <span className="flex items-center gap-1.5 text-xs font-bold text-slate-700">
              <BellRing className="h-4 w-4 text-slate-400" /> درون‌برنامه
            </span>
            <Toggle
              checked={overview.inAppEnabled}
              disabled={toggleMutation.isPending}
              onChange={(v) => toggleMutation.mutate({ inAppEnabled: v })}
            />
          </div>
          <div className="flex items-center justify-between gap-3 rounded-2xl border border-slate-100 bg-white p-3">
            <span className="flex items-center gap-1.5 text-xs font-bold text-slate-700">
              <Mail className="h-4 w-4 text-slate-400" /> ایمیل
            </span>
            <Toggle
              checked={overview.emailEnabled}
              disabled={toggleMutation.isPending}
              onChange={(v) => toggleMutation.mutate({ emailEnabled: v })}
            />
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-dashed pt-3">
          <span className="text-[11px] font-bold text-slate-500">کانال‌های درگیر:</span>
          {channels.length === 0 ? (
            <span className="text-[11px] text-slate-400">هیچ کانالی فعال نیست</span>
          ) : (
            channels.map((c) => (
              <span key={c} className="rounded-full border border-teal-200 bg-teal-50 px-2 py-0.5 text-[11px] font-bold text-teal-700">
                {communicationChannelLabels[c] ?? c}
              </span>
            ))
          )}
        </div>
      </Card>

      {/* داشبورد یکپارچه‌ی شمارنده‌ها */}
      <div>
        <SectionTitle title="نمای یکپارچه‌ی اعلان‌ها" icon={<ShieldCheck className="h-4 w-4 text-teal-600" />} />
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-3">
          <DashboardCard
            title="قوانین فعال اعلان خدمات"
            value={overview.activeServiceNotificationCount}
            icon={<ClipboardList className="h-5 w-5" />}
            iconClassName="bg-sky-50 text-sky-600"
            hint="مدیریت اعلان خدمات"
            onClick={() => onNavigate('services')}
          />
          <DashboardCard
            title="قوانین فعال علائم حیاتی"
            value={overview.activeVitalSignRuleCount}
            icon={<HeartPulse className="h-5 w-5" />}
            iconClassName="bg-rose-50 text-rose-600"
            hint="مدیریت علائم حیاتی"
            onClick={() => onNavigate('vitalSigns')}
          />
          <DashboardCard
            title="قوانین فعال اعلان دارو"
            value={overview.activeMedicationNotificationCount}
            icon={<Pill className="h-5 w-5" />}
            iconClassName="bg-violet-50 text-violet-600"
            hint={overview.globalMedicationNotificationsEnabled ? 'قاعده عمومی فعال است' : 'مدیریت اعلان داروها'}
            onClick={() => onNavigate('medications')}
          />
          <DashboardCard
            title="هشدارهای فعال"
            value={overview.openEventCount}
            icon={<AlertTriangle className="h-5 w-5" />}
            iconClassName={overview.openEventCount > 0 ? 'bg-red-50 text-red-600' : 'bg-slate-100 text-slate-500'}
            valueClassName={overview.openEventCount > 0 ? 'text-red-600' : undefined}
            hint="تاریخچه اعلان‌ها"
            onClick={() => onNavigate('history')}
          />
          <DashboardCard
            title="مخاطبان فعال"
            value={overview.activeRecipientCount}
            icon={<Users className="h-5 w-5" />}
            iconClassName="bg-emerald-50 text-emerald-600"
            hint="مدیریت گیرندگان"
            onClick={() => onNavigate('recipients')}
          />
          <DashboardCard
            title="قوانین فعال (کل)"
            value={overview.activeRuleCount}
            icon={<SlidersHorizontal className="h-5 w-5" />}
            iconClassName="bg-indigo-50 text-indigo-600"
            hint={`${overview.assignedTemplateCount} الگوی تخصیص‌یافته`}
            onClick={() => onNavigate('rules')}
          />
        </div>
      </div>

      {/* ورود سریع به همه‌ی بخش‌ها */}
      <Card>
        <SectionTitle title="ورود سریع به بخش‌ها" icon={<Layers className="h-4 w-4 text-teal-600" />} />
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
          {[
            { id: 'services', label: 'اعلان خدمات', icon: ClipboardList },
            { id: 'vitalSigns', label: 'اعلان علائم حیاتی', icon: HeartPulse },
            { id: 'medications', label: 'اعلان داروها', icon: Pill },
            { id: 'templates', label: 'الگوهای بیمار', icon: Layers },
            { id: 'rules', label: 'تنظیم قوانین', icon: SlidersHorizontal },
            { id: 'recipients', label: 'مدیریت گیرندگان', icon: Users },
            { id: 'messages', label: 'بانک پیام‌ها', icon: MessagesSquare },
            { id: 'family', label: 'ارسال پیام به خانواده', icon: Send },
            { id: 'history', label: 'تاریخچه اعلان‌ها', icon: History },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-bold text-slate-700 transition hover:border-teal-300 hover:text-teal-700"
              >
                <Icon className="h-4 w-4 text-slate-400" />
                {item.label}
              </button>
            );
          })}
        </div>
      </Card>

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
    </div>
  );
}
