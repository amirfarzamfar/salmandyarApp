'use client';

import { useMemo, useState } from 'react';
import DatePicker from 'react-multi-date-picker';
import DateObject from 'react-date-object';
import persian from 'react-date-object/calendars/persian';
import persian_fa from 'react-date-object/locales/persian_fa';
import { BellOff, ChevronDown, ExternalLink, History, RotateCw } from 'lucide-react';
import toast from 'react-hot-toast';
import { patientAlertsService } from '@/services/patient-alerts.service';
import { cn, formatJalaliDateTime } from '@/lib/utils';
import {
  metricLabels,
  sourceTypeLabels,
  deliveryStatusLabels,
  channelLabels,
  severityOptions,
  AlertEventStatus,
  DeliveryStatus,
  MessageCategory,
  NotificationChannel,
  SourceType,
} from '@/lib/patient-alerts';
import { Field, inputClass } from '@/components/admin/care-plans/care-plan-shared';
import {
  AlertSeverityBadge,
  ChannelChips,
  DeliveryStatusBadge,
  DemoNotice,
  EventStatusBadge,
  Card,
  EmptyState,
  Pill,
  SectionTitle,
  useAlertQuery,
} from './ui';
import { mockUnifiedHistory } from './mock-data';
import type { AlertDelivery, UnifiedHistoryItem } from '@/types/patient-alerts';

type HistoryCategory =
  | 'all'
  | 'vital'
  | 'medication'
  | 'careplan'
  | 'services'
  | 'family'
  | 'internal'
  | 'sms'
  | 'email'
  | 'open'
  | 'acknowledged'
  | 'failed';

type TimeRange = 'all' | 'today' | 'week' | 'month';

const historyCategories: { value: HistoryCategory; label: string }[] = [
  { value: 'all', label: 'همه اعلان‌ها' },
  { value: 'vital', label: 'علائم حیاتی' },
  { value: 'medication', label: 'داروها' },
  { value: 'careplan', label: 'برنامه مراقبتی' },
  { value: 'services', label: 'خدمات بیماران' },
  { value: 'family', label: 'پیام خانواده' },
  { value: 'internal', label: 'اعلان داخلی' },
  { value: 'sms', label: 'پیامک‌ها' },
  { value: 'email', label: 'ایمیل‌ها' },
  { value: 'open', label: 'هشدارهای باز' },
  { value: 'acknowledged', label: 'تأییدشده' },
  { value: 'failed', label: 'ارسال‌های ناموفق' },
];

const timeRangeOptions: { value: TimeRange; label: string }[] = [
  { value: 'all', label: 'همه زمان‌ها' },
  { value: 'today', label: '۲۴ ساعت گذشته' },
  { value: 'week', label: '۷ روز گذشته' },
  { value: 'month', label: '۳۰ روز گذشته' },
];

const entryTypeLabels: Record<string, string> = {
  alert: 'هشدار',
  family: 'پیام خانواده',
  medication: 'اعلان دارو',
  service: 'اعلان خدمت',
  delivery: 'اعلان سامانه',
};

function matchesCategory(item: UnifiedHistoryItem, category: HistoryCategory): boolean {
  switch (category) {
    case 'all':
      return true;
    case 'vital':
      return item.sourceType === SourceType.VitalSign;
    case 'medication':
      return item.sourceType === SourceType.Medication;
    case 'careplan':
      return item.sourceType === SourceType.CarePlan;
    case 'services':
      return item.entryType === 'service';
    case 'family':
      return item.entryType === 'family' || item.category === MessageCategory.FamilyMessage;
    case 'internal':
      return item.channels.includes(NotificationChannel.InApp);
    case 'sms':
      return item.channels.includes(NotificationChannel.Sms);
    case 'email':
      return item.channels.includes(NotificationChannel.Email);
    case 'open':
      return item.eventStatus === AlertEventStatus.Open;
    case 'acknowledged':
      return item.eventStatus === AlertEventStatus.Acknowledged;
    case 'failed':
      return item.failedCount > 0 || item.deliveryStatus === DeliveryStatus.Failed;
    default:
      return true;
  }
}

function withinTimeRange(iso: string, range: TimeRange): boolean {
  if (range === 'all') return true;
  const time = new Date(iso).getTime();
  if (Number.isNaN(time)) return true;
  const days = range === 'today' ? 1 : range === 'week' ? 7 : 30;
  return Date.now() - time <= days * 86_400_000;
}

/** تبدیل تاریخ میلادی به DateObject شمسی برای نمایش در انتخابگر تاریخ. */
function toJalaliDateObject(date: Date) {
  return new DateObject({ date, calendar: persian, locale: persian_fa });
}

/** خلاصهٔ کانال‌های اعلان (پیامک/درون‌برنامه/ایمیل…) برای نمایش در ردیف. */
function channelsSummary(channels: number[]): string {
  if (!channels || channels.length === 0) return 'بدون کانال';
  return channels.map((c) => channelLabels[c] ?? `کانال ${c}`).join('، ');
}

/** خلاصهٔ گیرندهٔ اعلان؛ در نبود مقدار مستقیم، از اولین تحویل استخراج می‌شود. */
function recipientSummary(item: UnifiedHistoryItem): string {
  return (
    item.recipientName ??
    item.recipient ??
    item.deliveries?.[0]?.recipientName ??
    item.deliveries?.[0]?.recipient ??
    '—'
  );
}

export default function HistorySection({ patientId }: { patientId: number }) {
  const fallback = useMemo(() => mockUnifiedHistory(patientId), [patientId]);
  const query = useAlertQuery<UnifiedHistoryItem[]>(
    ['patient-alerts', patientId, 'history'],
    () => patientAlertsService.getHistory(patientId),
    fallback
  );

  const [localItems, setLocalItems] = useState<UnifiedHistoryItem[] | null>(null);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [category, setCategory] = useState<HistoryCategory>('all');
  const [severityFilter, setSeverityFilter] = useState<number | ''>('');
  const [timeRange, setTimeRange] = useState<TimeRange>('all');
  const [customRange, setCustomRange] = useState<{ from: Date; to: Date } | null>(null);
  const [recipientQuery, setRecipientQuery] = useState('');

  const items = localItems ?? query.data;

  const filtered = items.filter((item) => {
    if (severityFilter !== '' && item.severity !== severityFilter) return false;
    if (!matchesCategory(item, category)) return false;
    if (!withinTimeRange(item.createdAtUtc, timeRange)) return false;
    if (customRange) {
      const time = new Date(item.createdAtUtc).getTime();
      if (Number.isNaN(time) || time < customRange.from.getTime() || time > customRange.to.getTime()) return false;
    }
    if (recipientQuery.trim()) {
      const haystack = `${item.recipientName ?? ''} ${item.recipient ?? ''}`;
      if (!haystack.includes(recipientQuery.trim())) return false;
    }
    return true;
  });

  /** اعمال بازهٔ تاریخ شمسی انتخاب‌شده به فیلتر تاریخچه. */
  const handleCustomRangeChange = (dates: DateObject | DateObject[] | null) => {
    if (!Array.isArray(dates) || dates.length < 2) {
      setCustomRange(null);
      return;
    }
    const from = dates[0]?.toDate();
    const to = dates[1]?.toDate();
    if (!from || !to) {
      setCustomRange(null);
      return;
    }
    from.setHours(0, 0, 0, 0);
    to.setHours(23, 59, 59, 999);
    setCustomRange({ from, to });
  };

  const acknowledge = (item: UnifiedHistoryItem) => {
    if (item.eventId == null) return;
    const eventId = item.eventId;
    setLocalItems((prev) =>
      (prev ?? query.data).map((row) =>
        row.id === item.id
          ? { ...row, eventStatus: AlertEventStatus.Acknowledged, acknowledgedAtUtc: new Date().toISOString() }
          : row
      )
    );
    patientAlertsService
      .acknowledgeEvent(patientId, eventId)
      .then(() => toast.success('هشدار تأیید شد'))
      .catch(() => toast.error('تأیید در سرور انجام نشد — به‌صورت محلی اعمال شد'));
  };

  return (
    <div className="space-y-4">
      <DemoNotice show={query.isFallback} />

      <Card>
        <SectionTitle
          title="تاریخچه یکپارچه اعلان‌ها"
          icon={<History className="h-4 w-4 text-teal-600" />}
          action={<Pill className="border-slate-200 bg-slate-50 text-slate-600">{filtered.length} مورد</Pill>}
        />

        {/* فیلتر دسته‌ها — موبایل‌محور و RTL */}
        <div className="-mx-1 mb-3 flex gap-1 overflow-x-auto whitespace-nowrap scrollbar-hide" role="tablist" aria-label="فیلتر دسته‌های تاریخچه">
          {historyCategories.map((option) => {
            const isActive = category === option.value;
            return (
              <button
                key={option.value}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setCategory(option.value)}
                className={cn(
                  'flex-shrink-0 rounded-xl px-3 py-1.5 text-[11px] font-bold transition-colors',
                  isActive ? 'bg-teal-50 text-teal-700' : 'bg-slate-50 text-slate-500 hover:bg-slate-100'
                )}
              >
                {option.label}
              </button>
            );
          })}
        </div>

        <div className="mb-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
          <Field label="شدت">
            <select
              className={inputClass}
              value={severityFilter}
              onChange={(e) => setSeverityFilter(e.target.value === '' ? '' : Number(e.target.value))}
            >
              <option value="">همه</option>
              {severityOptions.map((o) => (
                <option key={o.value} value={o.value}>{o.label}</option>
              ))}
            </select>
          </Field>
          <Field label="بازه زمانی">
            <select className={inputClass} value={timeRange} onChange={(e) => setTimeRange(e.target.value as TimeRange)}>
              {timeRangeOptions.map((o) => (
                <option key={o.value} value={o.value}>{o.label}</option>
              ))}
            </select>
          </Field>
          <Field label="بازه تاریخ (شمسی)">
            <DatePicker
              range
              value={customRange ? [toJalaliDateObject(customRange.from), toJalaliDateObject(customRange.to)] : undefined}
              onChange={handleCustomRangeChange}
              calendar={persian}
              locale={persian_fa}
              format="YYYY/MM/DD"
              calendarPosition="bottom-right"
              containerClassName="w-full"
              inputClass={inputClass}
              placeholder="از تاریخ تا تاریخ"
            />
          </Field>
          <Field label="گیرنده">
            <input
              className={inputClass}
              value={recipientQuery}
              onChange={(e) => setRecipientQuery(e.target.value)}
              placeholder="نام گیرنده…"
            />
          </Field>
        </div>

        {query.isPending ? (
          <div className="space-y-2">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-20 animate-pulse rounded-2xl bg-slate-50" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <EmptyState
            title="اعلانی یافت نشد"
            description="با فیلترهای انتخابی، اعلانی در تاریخچه وجود ندارد."
            icon={<BellOff className="h-8 w-8" />}
          />
        ) : (
          <ul className="space-y-2">
            {filtered.map((item) => {
              const isOpen = expanded === item.id;
              const isOpenAlert = item.entryType === 'alert' && item.eventStatus === AlertEventStatus.Open;
              return (
                <li key={item.id} className="overflow-hidden rounded-2xl border border-slate-100 bg-white">
                  <div className="flex flex-col gap-2 p-3 sm:flex-row sm:items-center sm:justify-between">
                    <button
                      type="button"
                      onClick={() => setExpanded(isOpen ? null : item.id)}
                      aria-expanded={isOpen}
                      className="flex flex-1 items-start gap-2 text-right"
                    >
                      <ChevronDown className={cn('mt-0.5 h-4 w-4 shrink-0 text-slate-400 transition-transform', isOpen && 'rotate-180')} />
                      <span className="flex flex-1 flex-col items-start gap-1">
                        <span className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-black text-slate-800">{item.title}</span>
                          {item.severity != null && <AlertSeverityBadge severity={item.severity} />}
                          {item.eventStatus != null && <EventStatusBadge status={item.eventStatus} />}
                          {item.deliveryStatus != null && <DeliveryStatusBadge status={item.deliveryStatus} />}
                        </span>
                        <span className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                          <span>{entryTypeLabels[item.entryType] ?? item.entryType}</span>
                          <span className="font-bold text-slate-600">· {channelsSummary(item.channels)}</span>
                          <span className="font-bold text-slate-600">· گیرنده: {recipientSummary(item)}</span>
                          {item.sourceType != null && <span>· {sourceTypeLabels[item.sourceType]}</span>}
                          {item.metric != null && <span>· {metricLabels[item.metric]}</span>}
                          {item.measuredValue != null && (
                            <span dir="ltr" className="font-mono text-slate-700">· {item.measuredValue} {item.unit ?? ''}</span>
                          )}
                          <span>· {formatJalaliDateTime(item.createdAtUtc)}</span>
                        </span>
                      </span>
                    </button>
                    {isOpenAlert && (
                      <button
                        type="button"
                        onClick={() => acknowledge(item)}
                        className="flex items-center justify-center gap-1 rounded-xl border border-teal-200 bg-teal-50 px-3 py-1.5 text-[11px] font-bold text-teal-700 transition hover:bg-teal-100"
                      >
                        <RotateCw className="h-3.5 w-3.5" /> تأیید دریافت
                      </button>
                    )}
                  </div>

                  {isOpen && (
                    <div className="border-t border-dashed bg-slate-50/60 p-3">
                      {item.sourceLabel && (
                        <p className="mb-2 rounded-lg border border-teal-100 bg-teal-50/60 px-2 py-1.5 text-[11px] font-medium text-teal-700">
                          منبع اصلی: {item.sourceLabel}
                        </p>
                      )}
                      {item.message && <p className="mb-2 text-[11px] leading-6 text-slate-600">{item.message}</p>}

                      <div className="mb-3 flex items-center gap-2">
                        <span className="text-[10px] font-bold text-slate-400">کانال ارسال:</span>
                        <ChannelChips channels={item.channels} />
                      </div>

                      <dl className="mb-3 grid grid-cols-2 gap-2 text-[11px]">
                        <MiniRow label="نوع اعلان" value={entryTypeLabels[item.entryType] ?? item.entryType} />
                        <MiniRow label="دسته‌بندی" value={item.category != null ? categoryLabel(item.category) : '—'} />
                        <MiniRow label="گیرنده" value={item.recipientName ?? item.recipient ?? '—'} />
                        <MiniRow label="زمان ارسال" value={formatJalaliDateTime(item.sentAtUtc)} />
                        <MiniRow label="تعداد ارسال" value={String(item.deliveryCount)} />
                        <MiniRow label="ارسال ناموفق" value={String(item.failedCount)} />
                        <MiniRow label="زمان تأیید" value={formatJalaliDateTime(item.acknowledgedAtUtc)} />
                        <MiniRow label="تأییدکننده" value={item.acknowledgedByUserId ?? '—'} />
                        <MiniRow label="مرجع رویداد" value={item.referenceId ?? '—'} />
                      </dl>

                      {item.link && (
                        <a
                          href={item.link}
                          className="mb-3 inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-[11px] font-bold text-slate-600 transition hover:bg-slate-50"
                        >
                          <ExternalLink className="h-3.5 w-3.5" /> رفتن به رکورد مرتبط
                        </a>
                      )}

                      <p className="mb-2 text-[11px] font-black text-slate-500">وضعیت ارسال کانال‌ها</p>
                      <div className="space-y-2">
                        {item.deliveries.length === 0 ? (
                          <p className="text-[11px] text-slate-400">جزئیات ارسال در سطح کانال ثبت نشده است.</p>
                        ) : (
                          item.deliveries.map((delivery) => <DeliveryRow key={delivery.id} delivery={delivery} />)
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

function categoryLabel(category: number): string {
  return (
    {
      [MessageCategory.VitalSignAlert]: 'هشدار علائم حیاتی',
      [MessageCategory.MedicationAlert]: 'هشدار دارویی',
      [MessageCategory.CarePlanAlert]: 'هشدار برنامه مراقبتی',
      [MessageCategory.Reminder]: 'یادآور',
      [MessageCategory.CareTeamNotice]: 'اطلاع به تیم مراقبت',
      [MessageCategory.FamilyMessage]: 'پیام خانواده',
      [MessageCategory.Custom]: 'سفارشی',
    }[category] ?? '—'
  );
}

function DeliveryRow({ delivery }: { delivery: AlertDelivery }) {
  return (
    <div className="rounded-xl border border-slate-100 bg-white p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Pill className="border-slate-200 bg-slate-50 text-slate-600">{channelLabel(delivery.channel)}</Pill>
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
        <p className="mt-1.5 rounded-lg border border-red-100 bg-red-50 px-2 py-1 text-[10px] font-medium text-red-600">
          دلیل خطا: {delivery.errorMessage}
        </p>
      )}
      {delivery.attempts && delivery.attempts.length > 0 && (
        <div className="mt-2 border-t border-dashed pt-2">
          <p className="mb-1 text-[10px] font-bold text-slate-400">تاریخچه تلاش‌ها</p>
          <ul className="space-y-1">
            {delivery.attempts.map((attempt) => (
              <li key={attempt.attemptNumber} className="flex flex-wrap items-center gap-2 text-[10px] text-slate-500">
                <span className="font-bold">#{attempt.attemptNumber}</span>
                <span
                  className={cn(
                    'rounded-full border px-1.5 py-0.5 font-bold',
                    attempt.status === DeliveryStatus.Succeeded
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                      : attempt.status === DeliveryStatus.Failed
                        ? 'border-red-200 bg-red-50 text-red-700'
                        : 'border-slate-200 bg-slate-50 text-slate-500'
                  )}
                >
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

function channelLabel(channel: number): string {
  return (
    {
      [NotificationChannel.InApp]: 'درون‌برنامه',
      [NotificationChannel.Sms]: 'پیامک',
      [NotificationChannel.Email]: 'ایمیل',
      [NotificationChannel.Bale]: 'بله',
    }[channel] ?? '—'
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
