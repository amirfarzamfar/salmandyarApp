'use client';

import {
  createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode,
} from 'react';
import { AlertTriangle, CheckCircle2, HelpCircle } from 'lucide-react';
import { cn } from '@/lib/utils';

/** لحن مودال تأیید؛ رنگ آیکن و دکمهٔ اصلی را تعیین می‌کند. */
export type MediaConfirmTone = 'danger' | 'warning' | 'primary' | 'success';

export interface MediaConfirmOptions {
  /** عنوان مودال (الزامی). */
  title: string;
  /** توضیح تکمیلی زیر عنوان. */
  description?: ReactNode;
  /** برچسب دکمهٔ تأیید. پیش‌فرض «تأیید». */
  confirmText?: string;
  /** برچسب دکمهٔ انصراف. پیش‌فرض «انصراف». */
  cancelText?: string;
  /** لحن مودال. پیش‌فرض «primary». */
  tone?: MediaConfirmTone;
}

type ConfirmFn = (options: MediaConfirmOptions) => Promise<boolean>;

const MediaConfirmContext = createContext<ConfirmFn>(() => Promise.resolve(false));

/** هوک دسترسی به تابع تأیید (promise-based) در بخش رسانه. */
export function useMediaConfirm() {
  return useContext(MediaConfirmContext);
}

const toneMap: Record<MediaConfirmTone, {
  icon: ReactNode;
  iconWrap: string;
  button: string;
}> = {
  danger: {
    icon: <AlertTriangle className="h-6 w-6" />,
    iconWrap: 'bg-rose-100 text-rose-600',
    button: 'bg-rose-600 hover:bg-rose-700 focus:ring-rose-500',
  },
  warning: {
    icon: <AlertTriangle className="h-6 w-6" />,
    iconWrap: 'bg-amber-100 text-amber-600',
    button: 'bg-amber-500 hover:bg-amber-600 focus:ring-amber-500',
  },
  success: {
    icon: <CheckCircle2 className="h-6 w-6" />,
    iconWrap: 'bg-emerald-100 text-emerald-600',
    button: 'bg-emerald-600 hover:bg-emerald-700 focus:ring-emerald-500',
  },
  primary: {
    icon: <HelpCircle className="h-6 w-6" />,
    iconWrap: 'bg-teal-100 text-teal-600',
    button: 'bg-teal-600 hover:bg-teal-700 focus:ring-teal-500',
  },
};

/**
 * فراهم‌کنندهٔ مودال تأیید زیبا و ریسپانسیو (Tailwind) برای بخش مدیریت رسانه.
 * جایگزین `window.confirm` بومی مرورگر می‌شود.
 */
export function MediaConfirmProvider({ children }: { children: ReactNode }) {
  const [options, setOptions] = useState<MediaConfirmOptions | null>(null);
  const resolverRef = useRef<((value: boolean) => void) | null>(null);

  const close = useCallback((value: boolean) => {
    resolverRef.current?.(value);
    resolverRef.current = null;
    setOptions(null);
  }, []);

  const confirm = useCallback<ConfirmFn>((opts) => {
    return new Promise<boolean>((resolve) => {
      resolverRef.current?.(false);
      resolverRef.current = resolve;
      setOptions(opts);
    });
  }, []);

  // بستن با کلید Escape و قفل اسکرول بدنه.
  useEffect(() => {
    if (!options) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close(false); };
    window.addEventListener('keydown', onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [options, close]);

  const tone = options?.tone ?? 'primary';
  const style = toneMap[tone];

  return (
    <MediaConfirmContext.Provider value={confirm}>
      {children}

      {options && (
        <div
          className="fixed inset-0 z-[100] flex items-end justify-center p-4 sm:items-center"
          dir="rtl"
          role="dialog"
          aria-modal="true"
          aria-labelledby="media-confirm-title"
        >
          <div
            className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm animate-in fade-in-0"
            onClick={() => close(false)}
          />
          <div className="relative w-full max-w-md overflow-hidden rounded-3xl bg-white shadow-2xl ring-1 ring-black/5 animate-in fade-in-0 zoom-in-95 slide-in-from-bottom-4 sm:slide-in-from-bottom-0">
            <div className="flex items-start gap-4 p-5 sm:p-6">
              <span className={cn('flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl', style.iconWrap)}>
                {style.icon}
              </span>
              <div className="min-w-0 flex-1 pt-0.5">
                <h3 id="media-confirm-title" className="text-base font-black text-slate-800">
                  {options.title}
                </h3>
                {options.description != null && (
                  <div className="mt-1.5 text-sm leading-6 text-slate-500">{options.description}</div>
                )}
              </div>
            </div>

            <div className="flex flex-col-reverse gap-2 border-t border-slate-100 bg-slate-50/70 p-4 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => close(false)}
                className="inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-bold text-slate-600 transition-colors hover:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-slate-300"
              >
                {options.cancelText ?? 'انصراف'}
              </button>
              <button
                type="button"
                autoFocus
                onClick={() => close(true)}
                className={cn(
                  'inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold text-white shadow-sm transition-colors focus:outline-none focus:ring-2 focus:ring-offset-1',
                  style.button,
                )}
              >
                {options.confirmText ?? 'تأیید'}
              </button>
            </div>
          </div>
        </div>
      )}
    </MediaConfirmContext.Provider>
  );
}
