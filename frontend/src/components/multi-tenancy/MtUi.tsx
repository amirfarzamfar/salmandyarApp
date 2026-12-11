'use client';

import type { ReactNode } from 'react';
import { AlertTriangle, Loader2, Inbox, type LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

/** سرصفحهٔ صفحات پنل پلتفرم/سازمان. */
export function PageHeader({
  title,
  description,
  actions,
  icon: Icon,
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
  icon?: LucideIcon;
}) {
  return (
    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-start gap-3">
        {Icon ? (
          <span className="mt-0.5 inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-teal-500 to-emerald-500 text-white shadow-sm shadow-teal-500/30">
            <Icon className="h-5.5 w-5.5" />
          </span>
        ) : null}
        <div>
          <h1 className="text-xl font-bold text-slate-900 sm:text-2xl">{title}</h1>
          {description ? <p className="mt-1 text-sm text-slate-500">{description}</p> : null}
        </div>
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}

/** کارت آماری. */
export function StatCard({
  label,
  value,
  hint,
  icon: Icon,
  tone = 'default',
}: {
  label: string;
  value: ReactNode;
  hint?: string;
  icon?: LucideIcon;
  tone?: 'default' | 'success' | 'warning' | 'danger' | 'info';
}) {
  const tones: Record<string, string> = {
    default: 'bg-slate-100 text-slate-600',
    success: 'bg-emerald-50 text-emerald-600',
    warning: 'bg-amber-50 text-amber-600',
    danger: 'bg-rose-50 text-rose-600',
    info: 'bg-sky-50 text-sky-600',
  };

  return (
    <div className="group rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition-all hover:-translate-y-0.5 hover:border-teal-200 hover:shadow-md">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm text-slate-500">{label}</p>
        {Icon ? (
          <span
            className={cn(
              'inline-flex h-9 w-9 items-center justify-center rounded-xl transition-transform group-hover:scale-105',
              tones[tone]
            )}
          >
            <Icon className="h-4.5 w-4.5" />
          </span>
        ) : null}
      </div>
      <p className="mt-2 text-2xl font-bold text-slate-900">{value}</p>
      {hint ? <p className="mt-1 text-xs text-slate-400">{hint}</p> : null}
    </div>
  );
}

/** کارت بخش با عنوان. */
export function SectionCard({
  title,
  description,
  actions,
  children,
  className,
}: {
  title?: string;
  description?: string;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={cn('rounded-2xl border border-slate-200 bg-white shadow-sm', className)}>
      {title || actions ? (
        <header className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-3.5">
          <div>
            {title ? <h2 className="text-sm font-semibold text-slate-800">{title}</h2> : null}
            {description ? <p className="mt-0.5 text-xs text-slate-400">{description}</p> : null}
          </div>
          {actions ? <div className="flex items-center gap-2">{actions}</div> : null}
        </header>
      ) : null}
      <div className="p-5">{children}</div>
    </section>
  );
}

/** برچسب رنگی وضعیت. */
export function Badge({
  children,
  tone = 'default',
  className,
}: {
  children: ReactNode;
  tone?: 'default' | 'success' | 'warning' | 'danger' | 'info' | 'muted';
  className?: string;
}) {
  const tones: Record<string, string> = {
    default: 'bg-slate-100 text-slate-700',
    success: 'bg-emerald-100 text-emerald-700',
    warning: 'bg-amber-100 text-amber-700',
    danger: 'bg-rose-100 text-rose-700',
    info: 'bg-sky-100 text-sky-700',
    muted: 'bg-slate-100 text-slate-500',
  };

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium',
        tones[tone],
        className
      )}
    >
      {children}
    </span>
  );
}

export interface DataColumn<T> {
  /** کلید یکتا برای ستون. */
  key: string;
  /** عنوان ستون (در دسکتاپ سرستون و در موبایل برچسب). */
  header: string;
  /** محتوای سلول. */
  cell: (row: T) => ReactNode;
  /** پنهان‌کردن این ستون در کارت موبایل. */
  mobileHidden?: boolean;
  /** ستون اصلی؛ در کارت موبایل به‌صورت برجسته نمایش داده می‌شود. */
  primary?: boolean;
  /** کلاس اضافی برای سلول. */
  cellClassName?: string;
  /** کلاس اضافی برای سرستون. */
  headClassName?: string;
}

/**
 * جدول دادهٔ ریسپانسیو.
 * در دسکتاپ به‌صورت جدول و در موبایل به‌صورت کارت‌های عمودی نمایش داده می‌شود.
 */
export function ResponsiveTable<T>({
  columns,
  rows,
  rowKey,
  renderActions,
  actionsHeader = 'عملیات',
  emptyText = 'موردی برای نمایش وجود ندارد.',
}: {
  columns: DataColumn<T>[];
  rows: T[];
  rowKey: (row: T) => string | number;
  renderActions?: (row: T) => ReactNode;
  actionsHeader?: string;
  emptyText?: string;
}) {
  if (rows.length === 0) {
    return <EmptyState text={emptyText} />;
  }

  const mobileColumns = columns.filter((c) => !c.mobileHidden);
  const primaryColumn = columns.find((c) => c.primary) ?? mobileColumns[0];
  const secondaryColumns = mobileColumns.filter((c) => c !== primaryColumn);

  return (
    <>
      {/* دسکتاپ / تبلت */}
      <div className="hidden overflow-x-auto md:block">
        <table className="w-full text-right text-sm">
          <thead>
            <tr className="border-b border-slate-100 text-xs text-slate-400">
              {columns.map((col) => (
                <th key={col.key} className={cn('px-3 py-2.5 font-medium', col.headClassName)}>
                  {col.header}
                </th>
              ))}
              {renderActions ? <th className="px-3 py-2.5 font-medium">{actionsHeader}</th> : null}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr
                key={rowKey(row)}
                className="border-b border-slate-50 transition-colors last:border-0 hover:bg-slate-50/70"
              >
                {columns.map((col) => (
                  <td key={col.key} className={cn('px-3 py-2.5 align-middle', col.cellClassName)}>
                    {col.cell(row)}
                  </td>
                ))}
                {renderActions ? (
                  <td className="px-3 py-2.5 align-middle">
                    <div className="flex flex-wrap items-center gap-1">{renderActions(row)}</div>
                  </td>
                ) : null}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* موبایل */}
      <div className="space-y-3 md:hidden">
        {rows.map((row) => (
          <div
            key={rowKey(row)}
            className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-sm"
          >
            {primaryColumn ? <div className="mb-2">{primaryColumn.cell(row)}</div> : null}
            {secondaryColumns.length > 0 ? (
              <div className="space-y-1.5 border-t border-slate-100 pt-2">
                {secondaryColumns.map((col) => (
                  <div key={col.key} className="flex items-start justify-between gap-3">
                    <span className="shrink-0 text-xs text-slate-400">{col.header}</span>
                    <span className="min-w-0 flex-1 text-left text-sm text-slate-700">{col.cell(row)}</span>
                  </div>
                ))}
              </div>
            ) : null}
            {renderActions ? (
              <div className="mt-3 flex flex-wrap items-center justify-end gap-1.5 border-t border-slate-100 pt-2.5">
                {renderActions(row)}
              </div>
            ) : null}
          </div>
        ))}
      </div>
    </>
  );
}

/** حالت خالی. */
export function EmptyState({ text, icon: Icon = Inbox }: { text: string; icon?: LucideIcon }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 py-12 text-center">
      <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-50 text-slate-300">
        <Icon className="h-6 w-6" />
      </span>
      <p className="text-sm text-slate-400">{text}</p>
    </div>
  );
}

/** نمایش وضعیت بارگذاری/خطا/خالی. */
export function StateBlock({
  loading,
  error,
  empty,
  emptyText = 'موردی برای نمایش وجود ندارد.',
  onRetry,
  children,
}: {
  loading?: boolean;
  error?: string | null;
  empty?: boolean;
  emptyText?: string;
  onRetry?: () => void;
  children?: ReactNode;
}) {
  if (loading) {
    return (
      <div className="flex items-center justify-center gap-2 py-12 text-slate-400">
        <Loader2 className="h-5 w-5 animate-spin" />
        <span className="text-sm">در حال بارگذاری…</span>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex flex-col items-center gap-3 rounded-xl border border-rose-200 bg-rose-50 py-8 text-center">
        <AlertTriangle className="h-6 w-6 text-rose-500" />
        <p className="text-sm text-rose-700">{error}</p>
        {onRetry ? (
          <button
            type="button"
            onClick={onRetry}
            className="rounded-full border border-rose-300 px-4 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-100"
          >
            تلاش مجدد
          </button>
        ) : null}
      </div>
    );
  }

  if (empty) {
    return <EmptyState text={emptyText} />;
  }

  return <>{children}</>;
}

/** استخراج پیام خطای API. */
export function extractApiError(error: unknown, fallback = 'خطا در انجام عملیات'): string {
  const anyError = error as {
    response?: { data?: { error?: string; message?: string; errors?: unknown } };
    message?: string;
  };
  const data = anyError?.response?.data;

  // بدنهٔ اعتبارسنجی می‌تواند آرایه‌ای از پیام‌ها (`errors: string[]`) یا نگاشتی از
  // نام فیلد به پیام‌ها (`errors: { field: string[] }`) باشد؛ هر دو حالت پوشش داده می‌شود.
  const validationMessage = (() => {
    const errors = data?.errors;
    if (!errors) return '';
    const parts = Array.isArray(errors)
      ? errors
      : typeof errors === 'object'
        ? Object.values(errors as Record<string, unknown>).flatMap((value) => (Array.isArray(value) ? value : [value]))
        : [];
    return parts.filter((part): part is string => typeof part === 'string' && part.trim().length > 0).join('، ');
  })();

  return (
    validationMessage ||
    data?.error ||
    data?.message ||
    anyError?.message ||
    fallback
  );
}
