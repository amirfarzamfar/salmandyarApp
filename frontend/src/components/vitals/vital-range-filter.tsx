"use client";

import { useCallback, useState } from "react";
import DatePicker from "react-multi-date-picker";
import DateObject from "react-date-object";
import persian from "react-date-object/calendars/persian";
import persian_fa from "react-date-object/locales/persian_fa";
import { CalendarDays, History } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  VITAL_RANGE_PRESET_OPTIONS,
  VitalDateRange,
  VitalRangePreset,
  formatVitalRange,
  getVitalPresetRange,
} from "@/utils/vital-range";

type QuickPreset = Exclude<VitalRangePreset, "custom">;

/** نگه‌داری وضعیت بازه زمانی نمودار علائم حیاتی در هر سه پنل */
export function useVitalRange(defaultPreset: QuickPreset = "month") {
  const [preset, setPreset] = useState<VitalRangePreset>(defaultPreset);
  const [range, setRange] = useState<VitalDateRange>(() => getVitalPresetRange(defaultPreset));

  const selectPreset = useCallback((next: VitalRangePreset) => {
    setPreset(next);
    if (next !== "custom") {
      setRange(getVitalPresetRange(next));
    }
  }, []);

  const selectCustomRange = useCallback((next: VitalDateRange) => {
    setPreset("custom");
    setRange(next);
  }, []);

  return { preset, range, selectPreset, selectCustomRange };
}

interface VitalRangeFilterProps {
  preset: VitalRangePreset;
  range: VitalDateRange;
  onSelectPreset: (preset: VitalRangePreset) => void;
  onSelectCustomRange: (range: VitalDateRange) => void;
  className?: string;
}

function toDateObject(date: Date) {
  return new DateObject({ date, calendar: persian, locale: persian_fa });
}

export function VitalRangeFilter({
  preset,
  range,
  onSelectPreset,
  onSelectCustomRange,
  className,
}: VitalRangeFilterProps) {
  const [isCustomOpen, setIsCustomOpen] = useState(preset === "custom");

  const handleCustomToggle = () => {
    setIsCustomOpen((open) => !open);
    if (preset !== "custom") {
      onSelectPreset("custom");
    }
  };

  const handleRangeChange = (dates: DateObject | DateObject[] | null) => {
    if (!Array.isArray(dates) || dates.length < 2) return;

    const from = dates[0]?.toDate();
    const to = dates[1]?.toDate();
    if (!from || !to) return;

    from.setHours(0, 0, 0, 0);
    to.setHours(23, 59, 59, 999);
    onSelectCustomRange({ from, to });
  };

  return (
    <div className={cn("space-y-2", className)}>
      <div className="flex flex-wrap items-center gap-2">
        <History className="h-4 w-4 shrink-0 text-gray-400" />
        {VITAL_RANGE_PRESET_OPTIONS.map((option) => {
          const isActive = preset === option.id;
          return (
            <button
              key={option.id}
              type="button"
              onClick={() => {
                setIsCustomOpen(false);
                onSelectPreset(option.id);
              }}
              className={cn(
                "rounded-full border px-3 py-1.5 text-xs font-bold transition-colors",
                isActive
                  ? "border-medical-500 bg-medical-50 text-medical-700"
                  : "border-gray-200 bg-white text-gray-500 hover:border-gray-300 hover:bg-gray-50 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-300 dark:hover:bg-gray-700"
              )}
            >
              {option.label}
            </button>
          );
        })}
        <button
          type="button"
          onClick={handleCustomToggle}
          className={cn(
            "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-bold transition-colors",
            preset === "custom"
              ? "border-medical-500 bg-medical-50 text-medical-700"
              : "border-gray-200 bg-white text-gray-500 hover:border-gray-300 hover:bg-gray-50 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-300 dark:hover:bg-gray-700"
          )}
        >
          <CalendarDays className="h-3.5 w-3.5" />
          بازه دلخواه
        </button>
      </div>

      <div className="text-[11px] font-medium text-gray-400">
        بازه نمایش: {formatVitalRange(range)}
      </div>

      {isCustomOpen && (
        <div className="max-w-xs pt-1">
          <DatePicker
            range
            value={[toDateObject(range.from), toDateObject(range.to)]}
            onChange={handleRangeChange}
            calendar={persian}
            locale={persian_fa}
            format="YYYY/MM/DD"
            calendarPosition="bottom-right"
            containerClassName="w-full"
            inputClass="h-11 w-full rounded-2xl border border-gray-200 bg-white px-3 text-sm text-gray-700 outline-none transition focus:border-medical-400 focus:ring-4 focus:ring-medical-100 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-200"
            placeholder="از تاریخ تا تاریخ"
          />
        </div>
      )}
    </div>
  );
}
