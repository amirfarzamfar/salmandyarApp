import { cache } from 'react';
import { getApiOrigin } from '@/lib/network';
import type {
  AdCategoryDto,
  AdListingListItemDto,
  AdPublicListingDetailDto,
  AdPublicQueryParams,
  AdSitemapItemDto,
} from '@/types/ad';
import type { PagedResponse } from '@/types/guest-request';

/**
 * لایهٔ داده‌ی عمومی آگهی‌ها برای استفاده در Server Components، generateMetadata و sitemap.
 *
 * چرا این لایه لازم است؟ در Next.js، کامپوننت‌های سمت سرور نمی‌توانند از آدرس نسبی
 * (`/api`) استفاده کنند؛ چون «سرور» همان origin سایت نیست و درخواست بی‌مقصد می‌ماند.
 * بنابراین در سمت سرور، بک‌اند از طریق شبکهٔ داخلی داکر (origin مطلق) صدا زده می‌شود و
 * در سمت مرورگر همان مسیر نسبی هم‌دامنه استفاده می‌شود.
 *
 * این فایل آینهٔ همان الگوی اثبات‌شدهٔ `content-api.ts` است تا رفتار SSR در کل پروژه یکدست بماند.
 */
const ADS_PREFIX = '/api/public/ads';

const trimTrailingSlash = (value: string) => value.replace(/\/+$/, '');

/** اگر مقدار با «/api» تمام شود حذف می‌شود؛ چون خودِ مسیر پیشوند `/api` را اضافه می‌کند. */
function normalizeOrigin(value?: string | null): string | null {
  const trimmed = value?.trim();
  if (!trimmed) return null;
  const normalized = trimTrailingSlash(trimmed).replace(/\/api$/i, '');
  return normalized || null;
}

/**
 * ترتیب originها: اگر `getApiOrigin()` مقدار داشت (محیط توسعه با آدرس مطلق) از همان استفاده می‌شود.
 * در مرورگر آدرس نسبی کافی است. در سرور، ابتدا شبکهٔ داخلی داکر و سپس مسیر پشت nginx امتحان می‌شود.
 */
function resolveApiOrigins(): string[] {
  const origin = getApiOrigin();
  if (origin) return [origin];
  if (typeof window !== 'undefined') return [''];

  const candidates: Array<string | undefined> = [
    process.env.API_INTERNAL_ORIGIN,
    process.env.API_FALLBACK_ORIGIN,
    process.env.NEXT_PUBLIC_DEV_API_ORIGIN,
    'http://nginx',
    'http://localhost:5100',
  ];

  const origins: string[] = [];
  for (const candidate of candidates) {
    const normalized = normalizeOrigin(candidate);
    if (normalized && !origins.includes(normalized)) origins.push(normalized);
  }

  return origins.length > 0 ? origins : [''];
}

function apiUrl(origin: string, path: string) {
  const normalized = path === '' || path.startsWith('/') || path.startsWith('?') ? path : `/${path}`;
  return `${origin}${ADS_PREFIX}${normalized}`;
}

function toCamelCaseKey(key: string): string {
  if (!key) return key;
  if (key.length <= 1) return key.toLowerCase();
  return key.charAt(0).toLowerCase() + key.slice(1);
}

function deepCamelize(obj: unknown): unknown {
  if (obj === null || obj === undefined) return obj;
  if (Array.isArray(obj)) return obj.map(deepCamelize);
  if (typeof obj !== 'object') return obj;
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(obj as Record<string, unknown>)) {
    out[toCamelCaseKey(key)] = deepCamelize(value);
  }
  return out;
}

/**
 * نامک را برای استفاده در مسیر URL نرمال می‌کند.
 * پارامتر مسیر در Next.js ممکن است percent-encoded برگردد؛ اگر دوباره کدگذاری شود،
 * نامک‌های فارسی دو بار کدگذاری می‌شوند و API آگهی را پیدا نمی‌کند. پس ابتدا یک بار
 * decode و سپس یک بار encode می‌کنیم تا همیشه دقیقاً یک‌بار کدگذاری شود.
 */
export function normalizeAdSlugParam(slug: string): string {
  const raw = (slug || '').trim();
  if (!raw) return '';
  try {
    return encodeURIComponent(decodeURIComponent(raw));
  } catch {
    return encodeURIComponent(raw);
  }
}

type JsonOutcome =
  | { kind: 'ok'; json: unknown }
  | { kind: 'notFound' }
  | { kind: 'gone' }
  | { kind: 'error' };

/** یک درخواست با timeout. هر پاسخی (حتی خطا) به‌صورت outcome برگردانده می‌شود و استثنا پرتاب نمی‌کند. */
async function requestJson(origin: string, path: string, timeoutMs: number): Promise<JsonOutcome> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(apiUrl(origin, path), {
      signal: controller.signal,
      headers: { 'Content-Type': 'application/json' },
      // داده‌ها باید همیشه تازه از API خوانده شوند تا تغییرات وضعیت آگهی بلافاصله دیده شود.
      cache: 'no-store',
    });
    if (res.status === 404) return { kind: 'notFound' };
    if (res.status === 410) return { kind: 'gone' };
    if (!res.ok) return { kind: 'error' };
    return { kind: 'ok', json: await res.json() };
  } catch {
    return { kind: 'error' };
  } finally {
    clearTimeout(timeout);
  }
}

export type AdDetailResult =
  | { kind: 'ok'; data: AdPublicListingDetailDto }
  | { kind: 'notFound' }
  | { kind: 'gone' };

/**
 * دریافت جزئیات یک آگهی عمومی.
 * - 200 → دادهٔ آگهی
 * - 404 → آگهی وجود ندارد/حذف‌شده/منتشرنشده
 * - 410 → آگهی منقضی‌شده (باید از ایندکس حذف شود)
 *
 * اگر هیچ‌کدام از originها پاسخ ندهند (خطای گذرا/قطعی شبکه) استثنا پرتاب می‌شود تا صفحه
 * با ۵۰۰ نمایش داده شود؛ نه با ۴۰۴ اشتباه که آگهی معتبر را از ایندکس گوگل حذف می‌کند.
 *
 * با React `cache` هم‌پوشانی می‌شود تا `generateMetadata` و بدنهٔ صفحه در یک درخواست،
 * فقط یک بار API را صدا بزنند.
 */
async function fetchAdDetail(slug: string): Promise<AdDetailResult> {
  const safeSlug = normalizeAdSlugParam(slug);
  if (!safeSlug) return { kind: 'notFound' };

  for (const origin of resolveApiOrigins()) {
    const outcome = await requestJson(origin, `/${safeSlug}`, 15000);
    if (outcome.kind === 'ok') {
      return { kind: 'ok', data: deepCamelize(outcome.json) as AdPublicListingDetailDto };
    }
    if (outcome.kind === 'notFound') return { kind: 'notFound' };
    if (outcome.kind === 'gone') return { kind: 'gone' };
    // error → origin بعدی امتحان می‌شود
  }

  throw new Error('ads-api: public ad detail is unreachable');
}

export const getPublicAdBySlug = cache(fetchAdDetail);

/** درخواست با بازگشت به مقدار پیش‌فرض در صورت خطا (برای فهرست‌ها و نقشهٔ سایت). */
async function fetchWithFallback<T>(path: string, fallback: T, timeoutMs: number): Promise<T> {
  for (const origin of resolveApiOrigins()) {
    const outcome = await requestJson(origin, path, timeoutMs);
    if (outcome.kind === 'ok') return deepCamelize(outcome.json ?? fallback) as T;
    if (outcome.kind === 'notFound' || outcome.kind === 'gone') return fallback;
    // error → origin بعدی
  }
  return fallback;
}

function toQueryString(params: AdPublicQueryParams): string {
  const qs = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === '') continue;
    qs.set(key, String(value));
  }
  return qs.toString();
}

/** دسته‌بندی‌های عمومی آگهی‌ها (درخت والد/فرزند). در صورت خطا آرایهٔ خالی. */
export async function getPublicAdCategories(): Promise<AdCategoryDto[]> {
  const data = await fetchWithFallback<AdCategoryDto[]>('/categories', [], 8000);
  return Array.isArray(data) ? data : [];
}

/** فهرست صفحه‌بندی‌شدهٔ آگهی‌های منتشرشده. در صورت خطا `null`. */
export async function getPublicAdListings(
  params: AdPublicQueryParams = {},
): Promise<PagedResponse<AdListingListItemDto> | null> {
  const qs = toQueryString(params);
  const path = qs ? `?${qs}` : '';
  const data = await fetchWithFallback<PagedResponse<AdListingListItemDto> | null>(path, null, 10000);
  return data && Array.isArray(data.items) ? data : null;
}

/** آگهی‌های منتشرشده برای نقشهٔ سایت (بدون آگهی منقضی/حذف‌شده؛ فیلتر در بک‌اند انجام می‌شود). */
export async function getPublicAdSitemap(maxItems = 5000): Promise<AdSitemapItemDto[]> {
  const data = await fetchWithFallback<AdSitemapItemDto[]>(
    `/sitemap?maxItems=${maxItems}`,
    [],
    8000,
  );
  return Array.isArray(data) ? data : [];
}

/** پیمایش بازگشتی درخت دسته‌بندی‌ها و یافتن یک دسته بر اساس نامک. */
export function findAdCategoryBySlug(
  categories: AdCategoryDto[],
  slug: string,
): AdCategoryDto | null {
  for (const category of categories) {
    if (category.slug === slug) return category;
    const found = findAdCategoryBySlug(category.children ?? [], slug);
    if (found) return found;
  }
  return null;
}

/** یافتن یک دسته بر اساس شناسه در کل درخت دسته‌بندی‌ها. */
export function findAdCategoryById(
  categories: AdCategoryDto[],
  id: number,
): AdCategoryDto | null {
  for (const category of categories) {
    if (category.id === id) return category;
    const found = findAdCategoryById(category.children ?? [], id);
    if (found) return found;
  }
  return null;
}

/** دستهٔ والد یک دسته (بر اساس ParentId) یا null اگر دستهٔ اصلی باشد. */
export function findAdCategoryParent(
  categories: AdCategoryDto[],
  category: AdCategoryDto,
): AdCategoryDto | null {
  return category.parentId != null ? findAdCategoryById(categories, category.parentId) : null;
}

/** مسیر درخت دو سطحی دسته‌ها به flatten (والدها به‌ترتیب و سپس فرزندان آن‌ها). */
export function flattenAdCategories(categories: AdCategoryDto[]): AdCategoryDto[] {
  const out: AdCategoryDto[] = [];
  for (const category of categories) {
    out.push(category);
    out.push(...flattenAdCategories(category.children ?? []));
  }
  return out;
}

/**
 * مسیر عمومی یک دسته مطابق ساختار URL تأییدشده:
 * دستهٔ اصلی → `/ads/{slug}` و زیردسته → `/ads/{والد}/{زیردسته}`.
 */
export function buildAdCategoryPath(
  categories: AdCategoryDto[],
  category: AdCategoryDto,
): string {
  const parent = findAdCategoryParent(categories, category);
  return parent ? `/ads/${parent.slug}/${category.slug}` : `/ads/${category.slug}`;
}
