'use client';

import { ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Info, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Card, EmptyState, Pill, StatCard, SectionTitle } from '@/components/admin/care-plans/care-plan-shared';
import {
  severityLabels,
  severityBadgeClasses,
  channelLabels,
  consentStatusLabels,
  consentStatusBadgeClasses,
  approvalStatusLabels,
  approvalStatusBadgeClasses,
  eventStatusLabels,
  eventStatusBadgeClasses,
  deliveryStatusLabels,
  deliveryStatusBadgeClasses,
} from '@/lib/patient-alerts';

export { Card, EmptyState, Pill, StatCard, SectionTitle };

/**
 * یک کوئری امن که در صورت خطای سرویس، به‌صورت شفاف به داده‌ی نمایشی برمی‌گردد.
 * `isFallback` برای نمایش برچسب «حالت نمایشی» استفاده می‌شود.
 */
export function useAlertQuery<T>(
  key: readonly unknown[],
  loader: () => Promise<T>,
  fallback: T
) {
  const query = useQuery({
    queryKey: key,
    queryFn: async (): Promise<{ data: T; isFallback: boolean }> => {
      try {
        return { data: await loader(), isFallback: false };
      } catch {
        return { data: fallback, isFallback: true };
      }
    },
  });

  return {
    data: query.data?.data ?? fallback,
    isFallback: query.data?.isFallback ?? false,
    isPending: query.isPending,
    refetch: query.refetch,
  };
}

export function AlertSeverityBadge({ severity }: { severity: number }) {
  return (
    <span className={cn('inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-bold', severityBadgeClasses[severity])}>
      {severityLabels[severity] ?? '—'}
    </span>
  );
}

export function ConsentBadge({ status }: { status: number }) {
  return (
    <span className={cn('inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-bold', consentStatusBadgeClasses[status])}>
      رضایت: {consentStatusLabels[status] ?? '—'}
    </span>
  );
}

export function ApprovalBadge({ status }: { status: number }) {
  return (
    <span className={cn('inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-bold', approvalStatusBadgeClasses[status])}>
      {approvalStatusLabels[status] ?? '—'}
    </span>
  );
}

export function EventStatusBadge({ status }: { status: number }) {
  return (
    <span className={cn('inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-bold', eventStatusBadgeClasses[status])}>
      {eventStatusLabels[status] ?? '—'}
    </span>
  );
}

export function DeliveryStatusBadge({ status }: { status: number }) {
  return (
    <span className={cn('inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-bold', deliveryStatusBadgeClasses[status])}>
      {deliveryStatusLabels[status] ?? '—'}
    </span>
  );
}

export function ChannelChips({ channels }: { channels: number[] }) {
  if (!channels || channels.length === 0) {
    return <span className="text-[11px] text-slate-400">بدون کانال</span>;
  }
  return (
    <span className="flex flex-wrap gap-1">
      {channels.map((c) => (
        <span key={c} className="inline-flex items-center rounded-full border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-medium text-slate-600">
          {channelLabels[c] ?? `کانال ${c}`}
        </span>
      ))}
    </span>
  );
}

export function DemoNotice({ show }: { show: boolean }) {
  if (!show) return null;
  return (
    <div className="flex items-center gap-2 rounded-2xl border border-sky-100 bg-sky-50 px-3 py-2 text-[11px] font-medium text-sky-700">
      <Info className="h-3.5 w-3.5 flex-shrink-0" />
      حالت نمایشی — اتصال به سرویس هشدار برقرار نشد و داده‌های نمونه نمایش داده می‌شود.
    </div>
  );
}

export function Toggle({
  checked,
  onChange,
  label,
  disabled,
}: {
  checked: boolean;
  onChange: (value: boolean) => void;
  label?: string;
  disabled?: boolean;
}) {
  return (
    <label className={cn('inline-flex cursor-pointer items-center gap-2 select-none', disabled && 'cursor-not-allowed opacity-60')}>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={cn(
          'relative h-6 w-11 flex-shrink-0 rounded-full transition-colors',
          checked ? 'bg-teal-600' : 'bg-slate-300'
        )}
      >
        <span className={cn('absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all', checked ? 'right-0.5' : 'right-[22px]')} />
      </button>
      {label && <span className="text-xs font-bold text-slate-700">{label}</span>}
    </label>
  );
}

/** پوسته‌ی مودال/پنل — موبایل‌محور و RTL. */
export function ModalShell({
  title,
  subtitle,
  onClose,
  children,
  footer,
  size = 'md',
}: {
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  size?: 'md' | 'lg' | 'xl';
}) {
  const width = size === 'xl' ? 'max-w-4xl' : size === 'lg' ? 'max-w-3xl' : 'max-w-xl';
  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-black/50 backdrop-blur-sm" role="dialog" aria-modal="true">
      <div className="flex min-h-full justify-center p-3 sm:p-4">
        <div className={cn('my-auto flex max-h-[92vh] w-full flex-col overflow-hidden rounded-2xl bg-white shadow-xl', width)}>
          <div className="flex items-start justify-between gap-3 bg-gradient-to-l from-teal-600 to-teal-700 p-4 text-white sm:p-5">
            <div>
              <h3 className="text-base font-black sm:text-lg">{title}</h3>
              {subtitle && <p className="mt-1 text-xs text-teal-50">{subtitle}</p>}
            </div>
            <button type="button" onClick={onClose} className="rounded-full bg-white/10 p-1.5 transition hover:bg-white/20" aria-label="بستن">
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-6">{children}</div>
          {footer && <div className="border-t bg-gray-50 p-3 sm:p-4">{footer}</div>}
        </div>
      </div>
    </div>
  );
}
