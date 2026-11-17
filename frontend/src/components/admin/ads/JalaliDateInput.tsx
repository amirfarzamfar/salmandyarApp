'use client';

import React, { useMemo, useRef, useState } from 'react';
import DatePicker from 'react-multi-date-picker';
import { Calendar, X as XIcon } from 'lucide-react';
import DateObjectImport from 'react-date-object';
import persianCalendar from 'react-date-object/calendars/persian';
import persianFaLocale from 'react-date-object/locales/persian_fa';
import { parse as jalaliParse, isValid as jalaliIsValid, format as jalaliFormat } from 'date-fns-jalali';
import { cn } from '@/lib/utils';

const DateObject = ((DateObjectImport as any)?.default ?? DateObjectImport) as any;

function normalizeDigits(value: unknown): string {
  if (value === null || value === undefined) return '';
  return String(value).replace(/[۰-۹]/g, (digit) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(digit)));
}

/** الگوی مقدار ورودی/خروجی: تاریخ میلادی «ساعت دیواری» و اختیاراً ساعت. */
const WALL_CLOCK_RE = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2}))?/;

/** مقدار ساعت دیواری میلادی → نمایش شمسی. */
function wallClockToJalaliDisplay(value: string, includeTime: boolean): string {
  if (!value) return '';
  const m = WALL_CLOCK_RE.exec(value.trim());
  if (!m) return '';
  const g = new Date(
    parseInt(m[1], 10),
    parseInt(m[2], 10) - 1,
    parseInt(m[3], 10),
    m[4] ? parseInt(m[4], 10) : 0,
    m[5] ? parseInt(m[5], 10) : 0,
    0,
    0,
  );
  if (isNaN(g.getTime())) return '';
  try {
    return jalaliFormat(g, includeTime ? 'yyyy/MM/dd HH:mm' : 'yyyy/MM/dd') || '';
  } catch {
    return '';
  }
}

/** نمایش شمسی → مقدار ساعت دیواری میلادی مورد انتظار backend. */
function jalaliDisplayToWallClock(display: string, includeTime: boolean): string | null {
  const clean = normalizeDigits(display.trim());
  if (!clean) return null;
  const [datePart, timePart] = clean.split(/\s+/);
  if (!datePart) return null;
  try {
    const parsed = jalaliParse(datePart, 'yyyy/MM/dd', new Date());
    if (!jalaliIsValid(parsed)) return null;
    const pad = (n: number) => String(n).padStart(2, '0');
    const dateStr = `${parsed.getFullYear()}-${pad(parsed.getMonth() + 1)}-${pad(parsed.getDate())}`;
    if (!includeTime) return dateStr;
    let hh = 0;
    let mm = 0;
    if (timePart && timePart.includes(':')) {
      const [hStr, mStr] = timePart.split(':');
      hh = parseInt(normalizeDigits(hStr || '0'), 10) || 0;
      mm = parseInt(normalizeDigits(mStr || '0'), 10) || 0;
    }
    return `${dateStr}T${pad(hh)}:${pad(mm)}`;
  } catch {
    return null;
  }
}

/** مقدار ساعت دیواری میلادی → DateObject شمسی برای DatePicker. */
function wallClockToJalaliDateObject(value: string): any | null {
  const disp = wallClockToJalaliDisplay(value, true);
  if (!disp) return null;
  const [datePart, timePart] = normalizeDigits(disp).split(' ');
  const segs = (datePart || '').split('/');
  if (segs.length !== 3) return null;
  const jy = parseInt(segs[0], 10);
  const jm = parseInt(segs[1], 10);
  const jd = parseInt(segs[2], 10);
  if (!jy || !jm || !jd) return null;
  const [hhStr, mmStr] = (timePart || '0:0').split(':');
  return new DateObject({
    calendar: persianCalendar,
    locale: persianFaLocale,
    year: jy,
    month: jm,
    day: jd,
    hour: parseInt(normalizeDigits(hhStr || '0'), 10) || 0,
    minute: parseInt(normalizeDigits(mmStr || '0'), 10) || 0,
    second: 0,
  });
}

type Props = {
  /** مقدار میلادی به‌صورت ساعت دیواری: برای تاریخ `YYYY-MM-DD` و برای تاریخ‌وساعت `YYYY-MM-DDTHH:mm`. */
  value: string;
  onChange: (value: string) => void;
  /** نمایش و انتخاب ساعت در کنار تاریخ. */
  includeTime?: boolean;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
  id?: string;
};

/** انتخاب‌گر تاریخ (و اختیاراً ساعت) شمسی با حفظ قالب مقدار میلادی «ساعت دیواری». */
export default function JalaliDateInput({
  value,
  onChange,
  includeTime = false,
  placeholder = 'انتخاب تاریخ...',
  disabled = false,
  className,
  id,
}: Props) {
  const [isOpen, setIsOpen] = useState(false);
  const datePickerRef = useRef<any>(null);

  const displayValue = useMemo(
    () => (value ? wallClockToJalaliDisplay(value, includeTime) : ''),
    [value, includeTime],
  );

  const pickerValue = useMemo(() => wallClockToJalaliDateObject(value), [value]);

  const handlePickerChange = (dateObjArray: any) => {
    const dateObj = Array.isArray(dateObjArray) ? dateObjArray[0] : dateObjArray;
    if (!dateObj) {
      onChange('');
      return;
    }
    try {
      const formatted = normalizeDigits(
        typeof dateObj.format === 'function'
          ? dateObj.format(includeTime ? 'YYYY/MM/DD HH:mm' : 'YYYY/MM/DD')
          : '',
      );
      onChange(jalaliDisplayToWallClock(formatted, includeTime) ?? '');
    } catch {
      // ignore
    }
    try {
      datePickerRef.current?.closeCalendar?.();
    } catch {
      // ignore
    }
  };

  const handleClear = (e: React.MouseEvent) => {
    e.stopPropagation();
    onChange('');
  };

  const handleTrigger = () => {
    if (disabled) return;
    try {
      if (!isOpen) datePickerRef.current?.openCalendar?.();
      else datePickerRef.current?.closeCalendar?.();
    } catch {
      // ignore
    }
  };

  const handleContainerKeyDown = (e: React.KeyboardEvent) => {
    if (disabled) return;
    if (e.key === 'Enter' || e.key === ' ' || e.key === 'Spacebar') {
      e.preventDefault();
      handleTrigger();
    } else if (e.key === 'Escape') {
      try {
        datePickerRef.current?.closeCalendar?.();
      } catch {
        // ignore
      }
    }
  };

  return (
    <div className={cn('w-full', className)}>
      <DatePicker
        ref={datePickerRef}
        value={pickerValue}
        onChange={handlePickerChange}
        calendar={persianCalendar}
        locale={persianFaLocale}
        format={includeTime ? 'YYYY/MM/DD HH:mm' : 'YYYY/MM/DD'}
        onOpen={() => setIsOpen(true)}
        onClose={() => setIsOpen(false)}
        portal
        inputClass="!hidden"
        containerStyle={{ display: 'inline-block', width: '0', height: '0', overflow: 'hidden' }}
        style={{ display: 'none' }}
      />

      <div
        id={id}
        role="combobox"
        aria-expanded={isOpen}
        aria-haspopup="dialog"
        tabIndex={disabled ? -1 : 0}
        onKeyDown={handleContainerKeyDown}
        onClick={handleTrigger}
        className={cn(
          'flex items-stretch overflow-hidden rounded-xl border border-slate-200 bg-white transition-all select-none',
          !disabled && 'cursor-pointer hover:border-teal-300 focus-within:border-teal-500 focus-within:ring-4 focus-within:ring-teal-500/10',
          disabled && 'cursor-not-allowed bg-slate-50 opacity-60',
          isOpen && 'border-teal-500 ring-4 ring-teal-500/10',
        )}
      >
        <button
          type="button"
          tabIndex={-1}
          disabled={disabled}
          onClick={(e) => {
            e.stopPropagation();
            handleTrigger();
          }}
          className={cn(
            'flex items-center border-r border-slate-200 bg-slate-50 px-3 text-slate-500 transition-colors',
            !disabled && 'hover:bg-slate-100',
          )}
          aria-label="باز کردن انتخاب‌گر تاریخ"
        >
          <Calendar className="h-4 w-4 text-teal-600" />
        </button>
        <div className="flex flex-1 items-center px-4 py-2.5">
          <span
            dir="ltr"
            className={cn(
              'flex-1 text-center text-sm tracking-wide',
              displayValue ? 'text-slate-700' : 'text-slate-400',
            )}
          >
            {displayValue || placeholder}
          </span>
        </div>
        {!disabled && displayValue && (
          <button
            type="button"
            onClick={handleClear}
            tabIndex={-1}
            className="flex items-center px-3 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600"
            aria-label="پاک کردن تاریخ"
          >
            <XIcon className="h-4 w-4" />
          </button>
        )}
      </div>
    </div>
  );
}
