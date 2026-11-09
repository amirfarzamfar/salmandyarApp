import DateObject from "react-date-object";
import persian from "react-date-object/calendars/persian";
import persian_fa from "react-date-object/locales/persian_fa";

export type VitalRangePreset = "week" | "month" | "3months" | "custom";

export interface VitalDateRange {
  from: Date;
  to: Date;
}

type VitalRangeQuickPreset = Exclude<VitalRangePreset, "custom">;

export const VITAL_RANGE_PRESET_OPTIONS: { id: VitalRangeQuickPreset; label: string }[] = [
  { id: "week", label: "۷ روز اخیر" },
  { id: "month", label: "۱ ماه اخیر" },
  { id: "3months", label: "۳ ماه اخیر" },
];

function createPersianDateObject(date: Date) {
  return new DateObject({ date, calendar: persian, locale: persian_fa });
}

export function getVitalPresetRange(
  preset: VitalRangeQuickPreset,
  now: Date = new Date()
): VitalDateRange {
  const from = new Date(now);
  from.setHours(0, 0, 0, 0);

  const to = new Date(now);
  to.setHours(23, 59, 59, 999);

  switch (preset) {
    case "week":
      from.setDate(from.getDate() - 7);
      break;
    case "month":
      from.setMonth(from.getMonth() - 1);
      break;
    case "3months":
      from.setMonth(from.getMonth() - 3);
      break;
  }

  return { from, to };
}

export function isWithinVitalRange(
  date: string | Date | null | undefined,
  range: VitalDateRange
): boolean {
  if (!date) return false;
  const time = new Date(date).getTime();
  if (Number.isNaN(time)) return false;
  return time >= range.from.getTime() && time <= range.to.getTime();
}

export function filterVitalsByRange<T>(
  vitals: T[],
  range: VitalDateRange,
  getDate: (vital: T) => string | Date | null | undefined
): T[] {
  return vitals.filter((vital) => isWithinVitalRange(getDate(vital), range));
}

/** برچسب محور نمودار؛ در بازه‌های چندروزه تاریخ هم نمایش داده می‌شود */
export function shouldShowVitalDate(range: VitalDateRange): boolean {
  const twoDays = 2 * 24 * 60 * 60 * 1000;
  return range.to.getTime() - range.from.getTime() > twoDays;
}

export function formatVitalAxisLabel(
  date: string | Date,
  includeDate: boolean
): string {
  const dateObject = createPersianDateObject(new Date(date));
  return includeDate ? dateObject.format("MM/DD HH:mm") : dateObject.format("HH:mm");
}

export function formatVitalRange(range: VitalDateRange): string {
  const from = createPersianDateObject(range.from).format("YYYY/MM/DD");
  const to = createPersianDateObject(range.to).format("YYYY/MM/DD");
  return `${from} تا ${to}`;
}
