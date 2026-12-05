import { cache } from 'react';
import { getApiOrigin } from '@/lib/network';
import type { PagedResponse } from '@/types/guest-request';
import type {
  MarketplaceCategoryDto,
  MarketplaceCategoryOptionDto,
  MarketplaceHomeDto,
  MarketplaceProviderPublicDto,
  MarketplacePublicQueryParams,
  MarketplaceSitemapItemDto,
  ServiceListingPublicDetailDto,
  ServiceListingPublicDto,
} from '@/types/marketplace';

/**
 * لایهٔ داده‌ی عمومی بازار خدمات برای Server Components، generateMetadata و sitemap.
 *
 * در سمت سرور، کامپوننت‌های Next.js نمی‌توانند از آدرس نسبی (`/api`) استفاده کنند؛ چون
 * origin سرور همان origin سایت نیست. پس بک‌اند از طریق شبکهٔ داخلی داکر (origin مطلق)
 * صدا زده می‌شود و در سمت مرورگر همان مسیر نسبی هم‌دامنه. این فایل آینهٔ الگوی اثبات‌شدهٔ
 * `ads-api.ts` است تا رفتار SSR در کل پروژه یکدست بماند.
 */
const MARKETPLACE_PREFIX = '/api/public/marketplace';

const trimTrailingSlash = (value: string) => value.replace(/\/+$/, '');

/** اگر مقدار با «/api» تمام شود حذف می‌شود؛ چون خودِ مسیر پیشوند `/api` را اضافه می‌کند. */
function normalizeOrigin(value?: string | null): string | null {
  const trimmed = value?.trim();
  if (!trimmed) return null;
  const normalized = trimTrailingSlash(trimmed).replace(/\/api$/i, '');
  return normalized || null;
}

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
  return `${origin}${MARKETPLACE_PREFIX}${normalized}`;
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
 * نامک‌های فارسی دو بار کدگذاری می‌شوند و API مورد را پیدا نمی‌کند. پس ابتدا یک بار decode
 * و سپس یک بار encode می‌کنیم تا همیشه دقیقاً یک‌بار کدگذاری شود.
 */
export function normalizeMarketplaceSlug(slug: string): string {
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
  | { kind: 'error' };

/** یک درخواست با timeout. هر پاسخی (حتی خطا) به‌صورت outcome برگردانده می‌شود و استثنا پرتاب نمی‌کند. */
async function requestJson(origin: string, path: string, timeoutMs: number): Promise<JsonOutcome> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(apiUrl(origin, path), {
      signal: controller.signal,
      headers: { 'Content-Type': 'application/json' },
      // داده‌ها باید همیشه تازه از API خوانده شوند تا تغییرات وضعیت خدمات بلافاصله دیده شود.
      cache: 'no-store',
    });
    if (res.status === 404) return { kind: 'notFound' };
    if (!res.ok) return { kind: 'error' };
    return { kind: 'ok', json: await res.json() };
  } catch {
    return { kind: 'error' };
  } finally {
    clearTimeout(timeout);
  }
}

/** درخواست با بازگشت به مقدار پیش‌فرض در صورت خطا (برای فهرست‌ها و نقشهٔ سایت). */
async function fetchWithFallback<T>(path: string, fallback: T, timeoutMs: number): Promise<T> {
  for (const origin of resolveApiOrigins()) {
    const outcome = await requestJson(origin, path, timeoutMs);
    if (outcome.kind === 'ok') return deepCamelize(outcome.json ?? fallback) as T;
    if (outcome.kind === 'notFound') return fallback;
    // error → origin بعدی
  }
  return fallback;
}

function toQueryString(params: MarketplacePublicQueryParams): string {
  const qs = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === '') continue;
    qs.set(key, String(value));
  }
  return qs.toString();
}

/** دادهٔ صفحهٔ اصلی بازار (دسته‌بندی‌ها، خدمات ویژه/جدید و آمار). در صورت خطا مقدار خالی. */
export async function getMarketplaceHome(): Promise<MarketplaceHomeDto> {
  return fetchWithFallback<MarketplaceHomeDto>(
    '/home',
    { categories: [], featuredListings: [], latestListings: [], stats: { publishedListingsCount: 0, verifiedProvidersCount: 0, categoriesCount: 0, citiesCount: 0 } },
    10000,
  );
}

/** دسته‌بندی‌های عمومی بازار (درخت والد/فرزند). در صورت خطا آرایهٔ خالی. */
export async function getMarketplaceCategories(): Promise<MarketplaceCategoryDto[]> {
  const data = await fetchWithFallback<MarketplaceCategoryDto[]>('/categories', [], 8000);
  return Array.isArray(data) ? data : [];
}

/** گزینه‌های سادهٔ دسته‌بندی برای انتخابگرها. */
export async function getMarketplaceCategoryOptions(): Promise<MarketplaceCategoryOptionDto[]> {
  const data = await fetchWithFallback<MarketplaceCategoryOptionDto[]>('/categories/options', [], 8000);
  return Array.isArray(data) ? data : [];
}

/** فهرست صفحه‌بندی‌شدهٔ خدمات منتشرشده. در صورت خطا `null`. */
export async function getMarketplaceListings(
  params: MarketplacePublicQueryParams = {},
): Promise<PagedResponse<ServiceListingPublicDto> | null> {
  const qs = toQueryString(params);
  const path = qs ? `?${qs}` : '';
  const data = await fetchWithFallback<PagedResponse<ServiceListingPublicDto> | null>(path, null, 10000);
  return data && Array.isArray(data.items) ? data : null;
}

export type MarketplaceListingResult =
  | { kind: 'ok'; data: ServiceListingPublicDetailDto }
  | { kind: 'notFound' };

/**
 * دریافت جزئیات یک خدمت عمومی بر اساس نامک.
 * اگر هیچ‌کدام از originها پاسخ ندهند (خطای گذرا/قطعی شبکه) استثنا پرتاب می‌شود تا صفحه
 * با ۵۰۰ نمایش داده شود؛ نه با ۴۰۴ اشتباه که خدمت معتبر را از ایندکس گوگل حذف می‌کند.
 */
async function fetchListingBySlug(slug: string): Promise<MarketplaceListingResult> {
  const safeSlug = normalizeMarketplaceSlug(slug);
  if (!safeSlug) return { kind: 'notFound' };

  for (const origin of resolveApiOrigins()) {
    const outcome = await requestJson(origin, `/listings/${safeSlug}`, 15000);
    if (outcome.kind === 'ok') {
      return { kind: 'ok', data: deepCamelize(outcome.json) as ServiceListingPublicDetailDto };
    }
    if (outcome.kind === 'notFound') return { kind: 'notFound' };
  }

  throw new Error('marketplace-api: public listing detail is unreachable');
}

export const getMarketplaceListingBySlug = cache(fetchListingBySlug);

/** دریافت پروفایل عمومی یک ارائه‌دهنده بر اساس نامک. مقدار `null` یعنی یافت نشد. */
export async function getMarketplaceProviderBySlug(
  slug: string,
): Promise<MarketplaceProviderPublicDto | null> {
  const safeSlug = normalizeMarketplaceSlug(slug);
  if (!safeSlug) return null;
  return fetchWithFallback<MarketplaceProviderPublicDto | null>(`/providers/${safeSlug}`, null, 10000);
}

/** خدمات منتشرشده برای نقشهٔ سایت. */
export async function getMarketplaceSitemap(maxItems = 3000): Promise<MarketplaceSitemapItemDto[]> {
  const data = await fetchWithFallback<MarketplaceSitemapItemDto[]>(
    `/sitemap?maxItems=${maxItems}`,
    [],
    8000,
  );
  return Array.isArray(data) ? data : [];
}
