import { MedicationFrequencyType } from '@/types/medication';
import type { MedicationScheduleSlot } from '@/types/medication';

/**
 * نگاشت لایه نمایش «روش مصرف» دارو از کد/مقدار Backend به معادل فارسی.
 * مقدار اصلی Backend هیچ‌گاه تغییر نمی‌کند؛ این توابع صرفاً برای نمایش هستند.
 */
const ROUTE_LABEL_RULES: { keys: string[]; label: string }[] = [
  { keys: ['oral', 'po'], label: 'خوراکی' },
  { keys: ['iv', 'intravenous'], label: 'تزریق وریدی' },
  { keys: ['im', 'intramuscular'], label: 'تزریق عضلانی' },
  { keys: ['sc', 'subcut', 'subcutaneous'], label: 'تزریق زیرجلدی' },
  { keys: ['sl', 'sublingual'], label: 'زیرزبانی' },
  { keys: ['topical', 'top'], label: 'موضعی' },
  { keys: ['rectal', 'pr'], label: 'مقعدی' },
  { keys: ['inhalation', 'inhaled', 'inh'], label: 'استنشاقی' },
  { keys: ['ophthalmic', 'eye'], label: 'چشمی' },
  { keys: ['otic', 'ear'], label: 'گوشی' },
  { keys: ['nasal', 'nose', 'intranasal'], label: 'داخل بینی' },
  { keys: ['ng tube', 'nasogastric', 'ng'], label: 'از طریق لوله بینی‌ـ‌معده' },
  { keys: ['peg', 'gastrostomy'], label: 'از طریق لوله گاستروستومی' },
];

/** گزینه‌های قابل انتخاب روش مصرف در فرم ویرایش (value ثابت Backend، label فارسی). */
export const ROUTE_DISPLAY_OPTIONS: { value: string; label: string }[] = [
  { value: 'Oral (PO)', label: 'خوراکی' },
  { value: 'IV', label: 'تزریق وریدی' },
  { value: 'IM', label: 'تزریق عضلانی' },
  { value: 'SC', label: 'تزریق زیرجلدی' },
  { value: 'SL', label: 'زیرزبانی' },
  { value: 'Topical', label: 'موضعی' },
  { value: 'Rectal', label: 'مقعدی' },
  { value: 'Inhalation', label: 'استنشاقی' },
  { value: 'Ophthalmic', label: 'چشمی' },
  { value: 'Otic', label: 'گوشی' },
  { value: 'Nasal', label: 'داخل بینی' },
  { value: 'NG Tube', label: 'از طریق لوله بینی‌ـ‌معده' },
  { value: 'PEG', label: 'از طریق لوله گاستروستومی' },
];

/** معادل فارسی روش مصرف؛ در صورت ناشناخته بودن، مقدار اصلی برگردانده می‌شود. */
export function getRouteLabel(route?: string | null): string {
  const raw = (route ?? '').trim();
  if (!raw) return '—';

  const normalized = raw.toLowerCase();
  for (const rule of ROUTE_LABEL_RULES) {
    const matched = rule.keys.some(
      (key) => normalized === key || normalized.startsWith(`${key} `) || normalized.startsWith(`${key}(`) || normalized.includes(key)
    );
    if (matched) return rule.label;
  }

  return raw;
}

/** واحدهای رایج دوز مصرفی برای انتخاب سریع (مشترک بین گام ۱ و ویرایش دوز کاردکس). */
export const DOSE_UNIT_OPTIONS = [
  'قرص',
  'کپسول',
  'عدد',
  'میلی‌گرم',
  'میلی‌لیتر',
  'گرم',
  'میکروگرم',
  'واحد',
  'قطره',
  'پاف',
  'اسپری',
  'بسته',
];

/** تبدیل ارقام فارسی/عربی به لاتین برای پردازش ورودی. */
export function toLatinDigits(value: string): string {
  return value
    .replace(/[۰-۹]/g, (digit) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(digit)))
    .replace(/[٠-٩]/g, (digit) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(digit)));
}

/** جداکردن «مقدار» و «واحد» از رشته دوز ذخیره‌شده (مثل «۵۰۰ میلی‌گرم» یا «500mg»). */
export function parseDosageParts(dosage?: string | null): { amount: string; unit: string } {
  const raw = toLatinDigits((dosage ?? '').trim());
  if (!raw) return { amount: '', unit: '' };

  const match = raw.match(/^([0-9]+(?:[.,][0-9]+)?)\s*(.*)$/);
  if (match) return { amount: match[1], unit: (match[2] ?? '').trim() };

  return { amount: '', unit: raw };
}

/** ساخت رشته دوز نهایی از مقدار و واحد. */
export function composeDosage(amount: string, unit: string): string {
  const a = amount.trim();
  const u = unit.trim();
  if (a && u) return `${a} ${u}`;
  return a || u;
}

/** استخراج ساعات مصرف از frequencyDetail بر اساس الگوی تکرار. */
export function extractScheduledTimes(
  frequencyType: MedicationFrequencyType,
  frequencyDetail?: string | null
): string[] {
  const detail = frequencyDetail ?? '';
  if (frequencyType === MedicationFrequencyType.Weekly) {
    const [, timesPart] = detail.split('|');
    return timesPart ? timesPart.split(',').map((t) => t.trim()).filter(Boolean) : [];
  }
  if (frequencyType === MedicationFrequencyType.Daily) {
    return detail && !detail.includes('|') ? detail.split(',').map((t) => t.trim()).filter(Boolean) : [];
  }
  return [];
}

/** بخش «روزهای هفته» از frequencyDetail برای الگوی هفتگی. */
export function extractWeeklyDaysPart(frequencyDetail?: string | null): string {
  const detail = frequencyDetail ?? '';
  if (!detail.includes('|')) return '';
  return detail.split('|')[0] ?? '';
}

/** تبدیل ارقام لاتین به فارسی برای نمایش. */
export function toPersianDigits(value: string | number): string {
  return String(value).replace(/\d/g, (digit) => '۰۱۲۳۴۵۶۷۸۹'[Number(digit)]);
}

/** نمایش ساعت به‌صورت فارسی. */
export function toPersianTime(time: string): string {
  const [hours, minutes] = time.split(':');
  return toPersianDigits(`${hours}:${minutes}`);
}

/** نمایش تاریخ به‌صورت شمسی فارسی. */
export function formatPersianDate(value?: string | null): string {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  try {
    return new Intl.DateTimeFormat('fa-IR', { year: 'numeric', month: '2-digit', day: '2-digit' }).format(date);
  } catch {
    return '—';
  }
}

/**
 * ساخت اسلات‌های زمان‌بندی (روز هفته × ساعت) با دوز اختصاصی هر نوبت.
 * دوزهای موجود برای همان (روز، ساعت) حفظ می‌شوند و برای اسلات‌های جدید
 * دوز پیش‌فرض (مقدار کسر موجودی هر نوبت در گام ۱) اعمال می‌شود.
 */
export function buildScheduleSlots(
  frequencyType: MedicationFrequencyType | number,
  frequencyDetail: string | null | undefined,
  defaultDose: number,
  existing?: MedicationScheduleSlot[] | null
): MedicationScheduleSlot[] {
  const detail = frequencyDetail ?? '';
  const fallback = defaultDose > 0 ? defaultDose : 1;
  const previous = existing ?? [];

  const doseFor = (dayOfWeek: number | null, time: string) =>
    previous.find((slot) => (slot.dayOfWeek ?? null) === dayOfWeek && slot.time === time)?.doseAmount ?? fallback;

  const build = (days: (number | null)[], times: string[]): MedicationScheduleSlot[] =>
    days.flatMap((dayOfWeek) =>
      times.map((time) => ({ dayOfWeek, time, doseAmount: doseFor(dayOfWeek, time) }))
    );

  if (Number(frequencyType) === MedicationFrequencyType.Daily) {
    const times = detail && !detail.includes('|')
      ? detail.split(',').map((t) => t.trim()).filter(Boolean)
      : [];
    return build([null], times);
  }

  if (
    Number(frequencyType) === MedicationFrequencyType.Weekly ||
    Number(frequencyType) === MedicationFrequencyType.SpecificDays
  ) {
    if (!detail.includes('|')) return [];
    const [daysPart, timesPart] = detail.split('|');
    const days = (daysPart ?? '')
      .split(',')
      .map((d) => Number(d))
      .filter((n) => Number.isInteger(n) && n >= 0 && n <= 6);
    const times = (timesPart ?? '').split(',').map((t) => t.trim()).filter(Boolean);
    return build(days, times);
  }

  return [];
}

/** نمایش عدد دوز بدون صفرهای اضافی و با ارقام فارسی (مثلاً 0.5 → «۰٫۵»). */
export function formatDoseNumber(value: number): string {
  const rounded = Math.round(value * 1000) / 1000;
  return toPersianDigits(String(rounded)).replace('.', '٫');
}

/**
 * توضیح دوز یک ساعت مشخص برای نمایش کنار آن. اگر دوز در روزهای مختلف هفته
 * متفاوت باشد، به‌صورت بازه («۱–۲») نمایش داده می‌شود.
 */
export function describeTimeDose(
  slots: MedicationScheduleSlot[] | null | undefined,
  time: string,
  fallbackDose: number,
  unit?: string | null
): string {
  const unitSuffix = unit ? ` ${unit}` : '';
  const matching = (slots ?? []).filter((slot) => slot.time === time);

  if (matching.length === 0) {
    return `${formatDoseNumber(fallbackDose > 0 ? fallbackDose : 1)}${unitSuffix}`;
  }

  const amounts = matching.map((slot) => slot.doseAmount);
  const min = Math.min(...amounts);
  const max = Math.max(...amounts);
  const value = min === max ? formatDoseNumber(min) : `${formatDoseNumber(min)}–${formatDoseNumber(max)}`;
  return `${value}${unitSuffix}`;
}
