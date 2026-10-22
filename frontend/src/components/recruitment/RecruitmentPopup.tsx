'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { X, Handshake, Sparkles } from 'lucide-react';

const STORAGE_KEY = 'salmandyar_recruitment_popup_seen';
const DELAY_MS = 10000;

type Props = {
  /** فقط در صفحه‌ی مقاله‌ی مرتبط با همکاری نمایش داده می‌شود. */
  enabled?: boolean;
};

/**
 * پاپ‌آپ جذب نیرو برای صفحه مقاله.
 * - ۱۰ ثانیه پس از باز شدن صفحه نمایش داده می‌شود.
 * - در همان نشست مرورگر فقط یک‌بار ظاهر می‌شود.
 * - دسترس‌پذیری: فوکوس، بستن با Escape، نقش dialog و مسدودسازی اسکرول.
 */
export default function RecruitmentPopup({ enabled = false }: Props) {
  const [open, setOpen] = useState(false);
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const lastFocusedRef = useRef<HTMLElement | null>(null);

  // زمان‌بندی نمایش پس از بارگذاری مقاله
  useEffect(() => {
    if (!enabled || typeof window === 'undefined') return;

    let alreadySeen = false;
    try {
      alreadySeen = window.sessionStorage.getItem(STORAGE_KEY) === '1';
    } catch {
      alreadySeen = false;
    }
    if (alreadySeen) return;

    const timer = window.setTimeout(() => setOpen(true), DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [enabled]);

  const close = useCallback(() => {
    setOpen(false);
    try {
      window.sessionStorage.setItem(STORAGE_KEY, '1');
    } catch {
      /* ignore storage errors */
    }
  }, []);

  // مدیریت فوکوس، Escape و مسدودسازی اسکرول هنگام باز بودن
  useEffect(() => {
    if (!open) return;

    lastFocusedRef.current = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const dialog = dialogRef.current;
    dialog?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        close();
        return;
      }
      if (event.key === 'Tab' && dialog) {
        const focusable = dialog.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])'
        );
        if (focusable.length === 0) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = previousOverflow;
      lastFocusedRef.current?.focus?.();
    };
  }, [open, close]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-200"
      onClick={close}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="recruitment-popup-title"
        aria-describedby="recruitment-popup-desc"
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
        className="relative w-full sm:max-w-lg bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl overflow-hidden outline-none animate-in slide-in-from-bottom-4 sm:zoom-in-95 duration-300"
      >
        {/* Close */}
        <button
          type="button"
          onClick={close}
          aria-label="بستن پاپ‌آپ"
          className="absolute top-3 left-3 z-10 w-9 h-9 rounded-full bg-white/85 hover:bg-white text-gray-600 hover:text-gray-900 border border-gray-200 shadow flex items-center justify-center transition"
        >
          <X size={18} />
        </button>

        {/* Header */}
        <div className="relative bg-gradient-to-br from-emerald-600 via-teal-600 to-teal-700 px-6 pt-8 pb-7 text-white text-center overflow-hidden">
          <div className="absolute -top-16 -right-10 w-48 h-48 rounded-full bg-white/10 blur-3xl" />
          <div className="absolute -bottom-16 -left-10 w-44 h-44 rounded-full bg-amber-300/20 blur-3xl" />
          <div className="relative">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-white/15 border border-white/25 flex items-center justify-center mb-4">
              <Handshake size={26} />
            </div>
            <h2 id="recruitment-popup-title" className="text-xl sm:text-2xl font-black leading-snug">
              به خانواده سالمندیار بپیوندید
            </h2>
            <div className="inline-flex items-center gap-1.5 mt-4 px-3 py-1.5 rounded-full bg-amber-300 text-amber-950 text-xs sm:text-sm font-black shadow">
              <Sparkles size={13} />
              فرصت همکاری با درآمد تا ۶۰ میلیون تومان
            </div>
          </div>
        </div>

        {/* Body */}
        <div className="px-6 py-6">
          <p id="recruitment-popup-desc" className="text-gray-700 leading-loose text-center mb-6">
            با همکاری در سالمندیار، متناسب با مهارت، نوع خدمات و شرایط کاری خود فرصت کسب درآمد داشته باشید.
          </p>
          <div className="flex flex-col gap-2.5">
            <Link
              href="/cooperation"
              onClick={close}
              className="inline-flex items-center justify-center gap-2 w-full py-3.5 rounded-xl bg-gradient-to-l from-emerald-500 to-teal-600 text-white font-black shadow-lg shadow-teal-500/25 hover:shadow-xl transition"
            >
              <Handshake size={18} />
              استخدام در سالمندیار
            </Link>
            <button
              type="button"
              onClick={close}
              className="w-full py-3 rounded-xl text-gray-500 hover:text-gray-700 hover:bg-gray-50 font-bold text-sm transition"
            >
              فعلاً نه
            </button>
          </div>
          <p className="mt-4 text-[11px] text-gray-400 text-center leading-relaxed">
            مبلغ ذکرشده سقف تقریبی و وابسته به شرایط همکاری است و به‌صورت حقوق قطعی یا تضمین‌شده ارائه نمی‌شود.
          </p>
        </div>
      </div>
    </div>
  );
}
