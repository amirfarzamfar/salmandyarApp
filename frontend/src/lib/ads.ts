import {
  AdBaleDeliveryStatus,
  AdStatus,
  AdType,
  AdTypeShortLabels,
} from '@/types/ad';

/**
 * تعداد آگهی در هر صفحهٔ فهرست عمومی.
 * مشترک بین رندر سمت سرور (`app/ads/page.tsx`) و کلاینت تا صفحهٔ اول SSR
 * دقیقاً با هماندازهٔ صفحه‌بندی کلاینت واکشی شود.
 */
export const ADS_LIST_PAGE_SIZE = 15;

/** تبدیل ارقام لاتین به فارسی. */
export function toFaDigits(value: string | number): string {
  return String(value).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[Number(d)]);
}

const PERSIAN_DIGITS = '۰۱۲۳۴۵۶۷۸۹';
const ARABIC_DIGITS = '٠١٢٣٤٥٦٧٨٩';

/** تبدیل ارقام فارسی/عربی به لاتین (برای تطبیق و مقایسه). */
export function toLatinDigits(input: string): string {
  return input
    .replace(/[۰-۹]/g, (d) => String(PERSIAN_DIGITS.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String(ARABIC_DIGITS.indexOf(d)));
}

/**
 * نرمال‌سازی متن فارسی صرفاً برای فرایند «تطبیق جست‌وجو».
 * دادهٔ اصلی آگهی هرگز با این تابع نمایش داده نمی‌شود؛ فقط دو طرف مقایسه یکسان‌سازی می‌شوند.
 * موارد پوشش‌داده‌شده: ی/ي/ى، ک/ك، ه/ة، ا/آ/أ/إ، اعراب و کشیدگی، نیم‌فاصله و فاصله‌های تکراری، ارقام فارسی/عربی.
 */
export function normalizeFaSearch(input: string): string {
  if (!input) return '';
  return toLatinDigits(input)
    .replace(/[يىئ]/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/[ةۀ]/g, 'ه')
    .replace(/[أإآ]/g, 'ا')
    .replace(/[ؤ]/g, 'و')
    .replace(/[\u064B-\u0652\u0670\u0640]/g, '') // اعراب و کشیدگی
    .replace(/[\u200B-\u200F]/g, ' ') // نیم‌فاصله و کنترل‌های جهت
    .replace(/\s+/g, ' ')
    .trim();
}

/** آیا متن مقصد شامل عبارت جست‌وجو (با نرمال‌سازی فارسی) هست؟ */
export function faMatches(haystack: string | null | undefined, needle: string): boolean {
  const n = normalizeFaSearch(needle);
  if (!n) return true;
  return normalizeFaSearch(haystack ?? '').includes(n);
}

/** عدد با جداکننده هزارگان و ارقام فارسی. */
export function formatFaNumber(value: number | null | undefined): string {
  if (value === null || value === undefined) return '—';
  return toFaDigits(value.toLocaleString('en-US'));
}

/** مبلغ به تومان با ارقام فارسی. */
export function formatToman(value: number | null | undefined): string {
  if (value === null || value === undefined) return '—';
  return `${formatFaNumber(value)} تومان`;
}

/** تاریخ شمسی کوتاه. */
export function formatFaDate(value?: string | null): string {
  if (!value) return '—';
  try {
    return new Intl.DateTimeFormat('fa-IR-u-ca-persian', { dateStyle: 'medium' }).format(new Date(value));
  } catch {
    return value;
  }
}

/** تاریخ و ساعت شمسی. */
export function formatFaDateTime(value?: string | null): string {
  if (!value) return '—';
  try {
    return new Intl.DateTimeFormat('fa-IR-u-ca-persian', { dateStyle: 'medium', timeStyle: 'short' }).format(
      new Date(value),
    );
  } catch {
    return value;
  }
}

/** کلاس رنگ نشان وضعیت آگهی. */
export function adStatusBadgeClass(status: AdStatus): string {
  switch (status) {
    case AdStatus.Published:
      return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    case AdStatus.Approved:
      return 'bg-teal-50 text-teal-700 border-teal-200';
    case AdStatus.PendingApproval:
      return 'bg-amber-50 text-amber-700 border-amber-200';
    case AdStatus.Rejected:
      return 'bg-rose-50 text-rose-700 border-rose-200';
    case AdStatus.Expired:
      return 'bg-orange-50 text-orange-700 border-orange-200';
    case AdStatus.Archived:
    case AdStatus.Cancelled:
      return 'bg-slate-100 text-slate-600 border-slate-200';
    case AdStatus.Draft:
    default:
      return 'bg-slate-100 text-slate-700 border-slate-200';
  }
}

/** کلاس رنگ نشان وضعیت انتشار بله. */
export function adBaleStatusBadgeClass(status: AdBaleDeliveryStatus): string {
  switch (status) {
    case AdBaleDeliveryStatus.Sent:
      return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    case AdBaleDeliveryStatus.Scheduled:
    case AdBaleDeliveryStatus.Queued:
      return 'bg-blue-50 text-blue-700 border-blue-200';
    case AdBaleDeliveryStatus.Sending:
      return 'bg-teal-50 text-teal-700 border-teal-200';
    case AdBaleDeliveryStatus.Failed:
      return 'bg-rose-50 text-rose-700 border-rose-200';
    case AdBaleDeliveryStatus.ReadyForSchedule:
      return 'bg-amber-50 text-amber-700 border-amber-200';
    case AdBaleDeliveryStatus.Cancelled:
    case AdBaleDeliveryStatus.None:
    default:
      return 'bg-slate-100 text-slate-600 border-slate-200';
  }
}

/** کلاس رنگ نشان نوع آگهی. */
export function adTypeBadgeClass(type: AdType): string {
  switch (type) {
    case AdType.Employment:
      return 'bg-blue-50 text-blue-700 border-blue-200';
    case AdType.Care:
      return 'bg-pink-50 text-pink-700 border-pink-200';
    case AdType.MedicalService:
      return 'bg-teal-50 text-teal-700 border-teal-200';
    case AdType.Equipment:
      return 'bg-violet-50 text-violet-700 border-violet-200';
    case AdType.Cooperation:
    default:
      return 'bg-amber-50 text-amber-700 border-amber-200';
  }
}

/** برچسب کوتاه نوع آگهی. */
export function adTypeShort(type: AdType): string {
  return AdTypeShortLabels[type] ?? '—';
}

/** نرمال‌سازی نام کاربری بله (حذف @، آدرس کامل یا اسپیس‌های اضافی). */
export function normalizeBaleUsername(value?: string | null): string | null {
  if (!value) return null;
  let handle = value.trim();
  const atIndex = handle.lastIndexOf('@');
  if (atIndex >= 0) handle = handle.slice(atIndex + 1);
  handle = handle.replace(/\/+$/, '');
  const slashIndex = handle.lastIndexOf('/');
  if (slashIndex >= 0) handle = handle.slice(slashIndex + 1);
  handle = handle.replace(/^@+/, '');
  return handle ? handle : null;
}

/** ساخت لینک گفت‌وگوی مستقیم در بله به‌صورت پویا از نام کاربری همان آگهی. */
export function buildBaleLink(username?: string | null): string | null {
  const handle = normalizeBaleUsername(username);
  return handle ? `https://ble.ir/${encodeURIComponent(handle)}` : null;
}

/** سگمنت پیش‌فرض شهر برای آگهی‌های بدون شهر، تا ساختار دوسگمنتی آدرس همیشه حفظ شود. */
export const AD_CITY_SEGMENT_FALLBACK = 'iran';

/**
 * ساخت مسیر عمومی آگهی مطابق ساختار دوسگمنتی `/ads/{شهر-انگلیسی}/{نامک}`.
 *
 * سگمنت نخست نام انگلیسی شهر است (نقش سئویی/خوانا) و سگمنت دوم نامک یکتای آگهی
 * (شامل کد آگهی) است. اگر شهر مشخص نباشد، از سگمنت پیش‌فرض استفاده می‌شود تا آدرس
 * هرگز تک‌سگمنتی نشود.
 */
export function buildAdPath(slug: string, cityEnglishSlug?: string | null): string {
  const safeSlug = (slug || '').trim().replace(/^\/+|\/+$/g, '');
  if (!safeSlug) return '/ads';
  const citySegment =
    (cityEnglishSlug || '').trim().replace(/^\/+|\/+$/g, '') || AD_CITY_SEGMENT_FALLBACK;
  return `/ads/${citySegment}/${safeSlug}`;
}
