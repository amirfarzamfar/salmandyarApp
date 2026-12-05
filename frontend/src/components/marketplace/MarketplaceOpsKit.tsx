'use client';

import type { ReactNode } from 'react';
import { ChevronLeft, ChevronRight, Star } from 'lucide-react';
import { cn } from '@/lib/utils';

/** کلاس استاندارد ورودی‌های فرم در صفحات عملیات بازار. */
export const opsInputClass =
  'w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-800 outline-none focus:border-teal-400';

/** بستهٔ برچسب + کنترل فرم. */
export function OpsField({
  label,
  children,
  className,
}: {
  label: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <label className={cn('block', className)}>
      <span className="mb-1 block text-xs font-medium text-slate-500">{label}</span>
      {children}
    </label>
  );
}

/** نمایش/ورود امتیاز ستاره‌ای (۱ تا ۵). */
export function Stars({
  value,
  onChange,
  readOnly = false,
  size = 18,
}: {
  value: number;
  onChange?: (value: number) => void;
  readOnly?: boolean;
  size?: number;
}) {
  return (
    <div className="flex items-center gap-0.5" dir="ltr">
      {[1, 2, 3, 4, 5].map((star) => {
        const filled = star <= value;
        if (readOnly) {
          return (
            <Star
              key={star}
              size={size}
              className={filled ? 'text-amber-400' : 'text-slate-200'}
              fill={filled ? 'currentColor' : 'none'}
            />
          );
        }
        return (
          <button
            key={star}
            type="button"
            onClick={() => onChange?.(star)}
            className="rounded p-0.5 transition hover:scale-110"
            aria-label={`امتیاز ${star}`}
          >
            <Star
              size={size}
              className={filled ? 'text-amber-400' : 'text-slate-300'}
              fill={filled ? 'currentColor' : 'none'}
            />
          </button>
        );
      })}
    </div>
  );
}

/** کنترل صفحه‌بندی ساده. */
export function Pager({
  page,
  totalPages,
  onPage,
  totalCount,
}: {
  page: number;
  totalPages: number;
  onPage: (page: number) => void;
  totalCount?: number;
}) {
  if (!totalPages || totalPages <= 1) {
    return totalCount != null ? (
      <p className="py-2 text-xs text-slate-400">تعداد نتایج: {totalCount}</p>
    ) : null;
  }
  return (
    <div className="flex items-center justify-between gap-3 py-2">
      <span className="text-xs text-slate-400">
        صفحهٔ {page} از {totalPages}
        {totalCount != null ? ` — ${totalCount} نتیجه` : ''}
      </span>
      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={() => onPage(page - 1)}
          disabled={page <= 1}
          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs text-slate-600 transition hover:bg-slate-50 disabled:opacity-40"
        >
          <ChevronRight size={14} />
          قبلی
        </button>
        <button
          type="button"
          onClick={() => onPage(page + 1)}
          disabled={page >= totalPages}
          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs text-slate-600 transition hover:bg-slate-50 disabled:opacity-40"
        >
          بعدی
          <ChevronLeft size={14} />
        </button>
      </div>
    </div>
  );
}

/** تبدیل تاریخ ISO به نمایش تاریخ/ساعت خوانا. */
export function formatDateTime(value?: string | null): string {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString('fa-IR', { dateStyle: 'short', timeStyle: 'short' });
}
