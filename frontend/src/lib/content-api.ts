import { cache } from "react";
import { getApiOrigin } from '@/lib/network';
import * as mock from '@/lib/data/content-data';
import type {
  Article,
  Author,
  ContentCategory,
  ContentTag,
  Disease,
  City,
  CityAdsResponse,
  CityProviderPublic,
  Guide,
  HealthTool,
  ServiceSeoProfile,
  ServiceSeoSection,
  ServiceBenefit,
  ServiceTargetPatient,
  ServiceCoverageArea,
  ServiceTestimonial,
  FAQItem,
} from '@/lib/types/content';


const API_PREFIX = '/api/public/content';

/**
 * در محیط Production نباید دادهٔ نمونه (mock) جایگزین پاسخ واقعی API شود؛
 * چون شناسه‌ها و نامک‌های ساختگی با رکوردهای واقعی دیتابیس قاطی می‌شوند.
 */
export const MOCK_FALLBACK_ENABLED = process.env.NODE_ENV !== 'production';

const trimTrailingSlash = (value: string) => value.replace(/\/+$/, '');

/**
 * مقدار را برای استفاده به‌عنوان origin نرمال می‌کند.
 * اگر مقدار با «/api» تمام شود حذف می‌شود؛ چون خود `apiUrl` پیشوند API_PREFIX را اضافه می‌کند.
 */
function normalizeOrigin(value?: string | null): string | null {
  const trimmed = value?.trim();
  if (!trimmed) return null;
  const normalized = trimTrailingSlash(trimmed).replace(/\/api$/i, '');
  return normalized || null;
}

/**
 * درخواست‌های سمت سرور (Server Components) نمی‌توانند از آدرس نسبی استفاده کنند؛
 * بنابراین وقتی آدرس پایه API نسبی است، آن را با origin واقعی بک‌اند تکمیل می‌کنیم.
 * سمت مرورگر همان آدرس نسبی استفاده می‌شود تا از طریق پروکسی/ری‌رایت Next.js عبور کند.
 *
 * سمت سرور به‌ترتیب چند origin امتحان می‌شود: ابتدا شبکهٔ داخلی داکر (سریع)، و اگر
 * در دسترس نبود مسیر پشت nginx؛ تا در هر حالتی محتوای پویا از API خوانده شود.
 */
function resolveApiOrigins(): string[] {
  const origin = getApiOrigin();
  if (origin) return [origin];
  if (typeof window !== 'undefined') return [''];

  const candidates: Array<string | undefined> = [
    process.env.API_INTERNAL_ORIGIN, // سرویس بک‌اند در شبکهٔ داخلی داکر
    process.env.API_FALLBACK_ORIGIN, // مسیر جایگزین (قابل تنظیم)
    process.env.NEXT_PUBLIC_DEV_API_ORIGIN,
    'http://nginx', // پیش‌فرض داکر: مسیر API پشت nginx (هم‌شبکه با فرانت‌اند)
    'http://localhost:5100', // پیش‌فرض اجرای محلی بدون داکر
  ];

  const origins: string[] = [];
  for (const candidate of candidates) {
    const normalized = normalizeOrigin(candidate);
    if (normalized && !origins.includes(normalized)) origins.push(normalized);
  }

  return origins.length > 0 ? origins : [''];
}

function apiUrl(origin: string, path: string) {
  const normalized = path.startsWith('/') ? path : `/${path}`;
  return `${origin}${API_PREFIX}${normalized}`;
}

function toCamelCaseKey(k: string): string {
  if (!k) return k;
  if (k.length <= 1) return k.toLowerCase();
  return k.charAt(0).toLowerCase() + k.slice(1);
}

function deepCamelize(obj: unknown): unknown {
  if (obj === null || obj === undefined) return obj;
  if (Array.isArray(obj)) return obj.map(deepCamelize);
  if (typeof obj !== 'object') return obj;
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
    out[toCamelCaseKey(k)] = deepCamelize(v);
  }
  return out;
}

const HEALTH_TOOL_TYPES = ['Calculator', 'Checklist', 'Assessment', 'Converter', 'Tracker'] as const;

/**
 * API عمومی `toolType` را به‌صورت عدد enum برمی‌گرداند (Calculator=0, Checklist=1, ...)
 * ولی رابط کاربری انتظار نام رشته‌ای دارد؛ این تابع هر دو حالت را نرمال می‌کند
 * تا رنگ/آیکون/برچسب ابزارها درست نمایش داده شود.
 */
function normalizeToolType(value: unknown): HealthTool['toolType'] {
  if (typeof value === 'number' && value >= 0 && value < HEALTH_TOOL_TYPES.length) {
    return HEALTH_TOOL_TYPES[value];
  }
  if (typeof value === 'string' && (HEALTH_TOOL_TYPES as readonly string[]).includes(value)) {
    return value as HealthTool['toolType'];
  }
  return 'Calculator';
}

function normalizeTool<T extends { toolType?: unknown }>(tool: T): T {
  if (!tool || typeof tool !== 'object') return tool;
  return { ...tool, toolType: normalizeToolType(tool.toolType) };
}

/**
 * برخی فیلدهای متنی شهر در دیتابیس به‌صورت رشتهٔ JSON ذخیره می‌شوند
 * (`CoveredAreas`, `LocalFAQs`, `SecondaryKeywordsJson`) و API هم آن‌ها را خام
 * برمی‌گرداند. این تابع رشتهٔ JSON را به آرایه تبدیل می‌کند تا سمت نمایش
 * (SSR کارت/صفحهٔ شهر/داده ساختاریافته) نوع دادهٔ درست دریافت کند.
 */
function parseJsonArray(value: unknown): unknown[] {
  if (Array.isArray(value)) return value;
  if (typeof value === 'string' && value.trim()) {
    try {
      const parsed = JSON.parse(value);
      if (Array.isArray(parsed)) return parsed;
    } catch {
      /* رشتهٔ JSON نامعتبر؛ نادیده گرفته می‌شود */
    }
  }
  return [];
}

/** خواندن سوالات متداول شهر؛ هم کلیدهای question/answer و هم q/a پشتیبانی می‌شوند. */
function normalizeCityFaqs(value: unknown): FAQItem[] {
  return parseJsonArray(value)
    .map((item, index) => {
      const raw = (item ?? {}) as Record<string, unknown>;
      const question = raw.question ?? raw.q;
      const answer = raw.answer ?? raw.a;
      if (typeof question !== 'string' || !question.trim()) return null;
      return {
        id: typeof raw.id === 'number' ? raw.id : index + 1,
        question,
        answer: typeof answer === 'string' ? answer : '',
        displayOrder: typeof raw.displayOrder === 'number' ? raw.displayOrder : index + 1,
      } as FAQItem;
    })
    .filter((faq): faq is FAQItem => faq !== null);
}

const asTrimmedString = (value: unknown): string | undefined =>
  typeof value === 'string' && value.trim() ? value : undefined;

/** خروجی API عمومی شهر را به شکل نوع `City` نرمال می‌کند (رشته‌های JSON ← آرایه). */
function normalizeCity(input: unknown): City {
  const city = (input ?? {}) as Record<string, unknown>;
  const coveredAreas = parseJsonArray(city.coveredAreas)
    .map((area) => (typeof area === 'string' ? area : (area as Record<string, unknown>)?.name))
    .filter((area): area is string => typeof area === 'string' && area.trim().length > 0);

  // سوالات متداول ویرایشگر شهر در `LocalFAQs` ذخیره می‌شوند؛ جدول FAQها به‌عنوان جایگزین بررسی می‌شود.
  const faqs = normalizeCityFaqs(city.localFaqs);
  const fallbackFaqs = faqs.length > 0 ? faqs : normalizeCityFaqs(city.faqs);

  return {
    ...city,
    aboutRegion: asTrimmedString(city.aboutRegion) ?? asTrimmedString(city.summary),
    coveredAreas,
    faqs: fallbackFaqs,
    secondaryKeywords: parseJsonArray(city.secondaryKeywordsJson).filter(
      (k): k is string => typeof k === 'string',
    ),
  } as unknown as City;
}

async function requestJson(
  origin: string,
  path: string,
  init?: RequestInit
): Promise<{ ok: boolean; json: unknown }> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);
  try {
    const res = await fetch(apiUrl(origin, path), {
      ...init,
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        ...(init?.headers || {}),
      },
      // همیشه داده‌های تازه از CMS خوانده شود تا تغییرات پنل مدیریت بلافاصله دیده شوند
      cache: 'no-store',
    });
    if (!res.ok) return { ok: false, json: null };
    return { ok: true, json: await res.json() };
  } finally {
    clearTimeout(timeout);
  }
}

async function safeFetch<T>(
  path: string,
  fallback: T,
  init?: RequestInit
): Promise<T> {
  for (const origin of resolveApiOrigins()) {
    try {
      const { ok, json } = await requestJson(origin, path, init);
      if (!ok) continue;
      return deepCamelize(json ?? fallback) as T;
    } catch {
      // این origin در دسترس نیست؛ origin بعدی امتحان می‌شود
    }
  }
  return fallback;
}

export interface PagedResponse<T> {
  total: number;
  page: number;
  pageSize: number;
  items: T[];
}

export interface HomeResponse {
  featuredArticles: Article[];
  featuredServices: Array<{ service: any; seo: any }>;
  featuredDiseases: Disease[];
}

export interface MegamenuResponse {
  categories: Array<ContentCategory & { articles: Article[] }>;
  services: Array<{ id: number; code: string; title: string; slug: string; description?: string; priceRangeText?: string }>;
  diseases: Array<{ id: number; name: string; slug: string }>;
  cities: Array<{ id: number; name: string; slug: string; province?: string }>;
}

/* ============ منوهای داینامیک سایت (مدیریت‌شده از پنل ادمین) ============ */

export type SiteMenuLocation = 'Header' | 'Footer' | 'Mobile';

export interface SiteMenuItem {
  id: number;
  parentId: number | null;
  title: string;
  url: string;
  iconName?: string | null;
  badgeText?: string | null;
  openInNewTab: boolean;
  showOnMobile: boolean;
  showOnTablet: boolean;
  showOnDesktop: boolean;
  children: SiteMenuItem[];
}

export interface SiteMenu {
  id: number;
  key: string;
  title: string;
  location: SiteMenuLocation;
  displayOrder: number;
  showOnMobile: boolean;
  showOnTablet: boolean;
  showOnDesktop: boolean;
  items: SiteMenuItem[];
}

export interface SiteMenusResponse {
  menus: SiteMenu[];
}

/**
 * دریافت منوهای فعال سایت. در صورت در دسترس نبودن API، پاسخ خالی برگردانده می‌شود
 * تا سایت با خطا مواجه نشود و منوی پیش‌فرض فعلی (hardcode) نمایش داده شود.
 */
export async function getSiteMenus(): Promise<SiteMenusResponse> {
  return safeFetch<SiteMenusResponse>('/menus', { menus: [] });
}

/* ============ لینک‌های شبکه‌های اجتماعی (مدیریت‌شده از پنل ادمین) ============ */

export interface SocialLinks {
  instagramUrl?: string | null;
  youtubeUrl?: string | null;
  baleUrl?: string | null;
  telegramUrl?: string | null;
  whatsappUrl?: string | null;
  aparatUrl?: string | null;
}

/**
 * دریافت لینک شبکه‌های اجتماعی برای نمایش در فوتر.
 * در صورت در دسترس نبودن API پاسخ خالی برگردانده می‌شود تا سایت با خطا مواجه نشود.
 */
export async function getSocialLinks(): Promise<SocialLinks> {
  return safeFetch<SocialLinks>('/social-links', {});
}

export async function getHomePageData(): Promise<HomeResponse> {
  const fallback: HomeResponse = {
    featuredArticles: mock.articles
      .filter((a: any) => a.status === 'Published' && a.isFeatured)
      .slice(0, 3) as Article[],
    featuredServices: mock.serviceSeoProfiles
      .slice(0, 4)
      .map((s: any) => ({ service: s.serviceDefinition, seo: s })),
    featuredDiseases: mock.diseases.slice(0, 5) as Disease[],
  };
  return safeFetch<HomeResponse>('/home', fallback);
}

export async function getMegamenu(): Promise<MegamenuResponse> {
  // در Production اگر API در دسترس نباشد، منو باید خالی بماند؛ چون نمایش
  // دسته‌بندی/بیماری ساختگی با چیزی که در پنل ادمین تعریف شده تفاوت دارد.
  const fallback: MegamenuResponse = MOCK_FALLBACK_ENABLED
    ? {
        categories: mock.contentCategories
          .filter((c: any) => !c.parentId)
          .slice(0, 6)
          .map((c: any) => ({
            ...c,
            articles: mock.articles
              .filter((a: any) => a.status === 'Published' && a.categoryId === c.id)
              .slice(0, 5),
          })),
        services: mock.serviceSeoProfiles
          .filter((s: any) => s.serviceDefinition)
          .slice(0, 8)
          .map((s: any) => ({
            id: s.serviceDefinition?.id,
            code: s.serviceDefinition?.code,
            title: s.serviceDefinition?.title,
            slug: s.slug,
          })),
        diseases: mock.diseases.slice(0, 8).map((d: any) => ({ id: d.id, name: d.name, slug: d.slug })),
        cities: mock.cities.slice(0, 8).map((c: any) => ({ id: c.id, name: c.name, slug: c.slug })),
      }
    : { categories: [], services: [], diseases: [], cities: [] };
  return safeFetch<MegamenuResponse>('/megamenu', fallback);
}

export async function listArticles(params?: {
  page?: number;
  pageSize?: number;
  categoryId?: number;
  diseaseId?: number;
  serviceLanding?: string;
  search?: string;
  tagSlug?: string;
}): Promise<PagedResponse<Article>> {
  const { page = 1, pageSize = 9, categoryId, diseaseId, serviceLanding, search, tagSlug } = params || {};
  const qs = new URLSearchParams({
    page: String(page),
    pageSize: String(pageSize),
    ...(categoryId != null ? { categoryId: String(categoryId) } : {}),
    ...(diseaseId != null ? { diseaseId: String(diseaseId) } : {}),
    ...(serviceLanding ? { serviceLanding } : {}),
    ...(search ? { search } : {}),
    ...(tagSlug ? { tagSlug } : {}),
  });

  const allPublished = MOCK_FALLBACK_ENABLED
    ? [...mock.articles].filter((a: any) => a.status === 'Published')
    : [];
  const filtered = allPublished.filter((a: any) => {
    if (categoryId != null && a.categoryId !== categoryId) return false;
    if (diseaseId != null && a.diseaseId !== diseaseId) return false;
    if (serviceLanding && a.serviceLandingSlug !== serviceLanding) return false;
    if (tagSlug && !(a.tags || []).some((t: any) => t?.slug === tagSlug)) return false;
    if (search && !a.title.includes(search) && !(a.excerpt || '').includes(search)) return false;
    return true;
  });
  const start = (page - 1) * pageSize;
  const fallback: PagedResponse<Article> = {
    total: filtered.length,
    page,
    pageSize,
    items: filtered.slice(start, start + pageSize) as Article[],
  };
  const apiResult = await safeFetch<PagedResponse<Article>>(`/articles?${qs.toString()}`, fallback);
  if (!apiResult || !Array.isArray(apiResult.items)) {
    return fallback;
  }
  // در Production فقط پاسخ واقعی API برگردانده می‌شود و دادهٔ نمونه با آن ادغام نمی‌شود.
  if (!MOCK_FALLBACK_ENABLED) {
    return apiResult;
  }
  if (apiResult.items.length === 0) {
    return fallback;
  }
  const seen = new Set<number>((apiResult.items as any[]).map((a: any) => a.id));
  const missingFromApi = fallback.items.filter((a: any) => !seen.has(a.id));
  const mergedItems = [...apiResult.items, ...missingFromApi] as Article[];
  const mergedFiltered = mergedItems.filter((a: any) => {
    if (categoryId != null && a.categoryId !== categoryId) return false;
    if (diseaseId != null && a.diseaseId !== diseaseId) return false;
    if (serviceLanding && a.serviceLandingSlug !== serviceLanding) return false;
    if (tagSlug && !(a.tags || []).some((t: any) => t?.slug === tagSlug)) return false;
    if (search && !a.title.includes(search) && !(a.excerpt || '').includes(search)) return false;
    return true;
  });
  const mergedStart = (page - 1) * pageSize;
  return {
    total: Math.max(apiResult.total ?? 0, mergedFiltered.length, fallback.total),
    page,
    pageSize,
    items: mergedFiltered.slice(mergedStart, mergedStart + pageSize),
  };
}

export async function getRecentArticles(count = 5, excludeId?: number): Promise<Article[]> {
  const qs = new URLSearchParams({ count: String(count) });
  if (excludeId != null) qs.set('excludeId', String(excludeId));
  const fallback = [...mock.articles]
    .filter((a: any) => a.status === 'Published' && (excludeId == null || a.id !== excludeId))
    .sort((a: any, b: any) => +new Date(b.publishedAt || 0) - +new Date(a.publishedAt || 0))
    .slice(0, count) as Article[];
  return safeFetch<Article[]>(`/articles/recent?${qs.toString()}`, fallback);
}

export async function getFeaturedArticles(count = 3): Promise<Article[]> {
  const qs = new URLSearchParams({ count: String(count) });
  const fallback = [...mock.articles]
    .filter((a: any) => a.status === 'Published' && a.isFeatured)
    .sort((a: any, b: any) => +new Date(b.publishedAt || 0) - +new Date(a.publishedAt || 0))
    .slice(0, count) as Article[];
  return safeFetch<Article[]>(`/articles/featured?${qs.toString()}`, fallback);
}

export async function getArticleBySlug(slug: string): Promise<Article | null> {
  const fallback = MOCK_FALLBACK_ENABLED
    ? ((mock.articles.find((a: any) => a.slug === slug) as Article) || null)
    : null;
  return safeFetch<Article | null>(`/articles/${slug}`, fallback);
}

/**
 * نامک را برای استفاده در مسیر URL نرمال می‌کند.
 * پارامتر مسیر در Next.js ممکن است percent-encoded برگردد؛ اگر همان مقدار
 * دوباره کدگذاری شود نامک‌های فارسی دو بار کدگذاری شده و API مقاله را پیدا نمی‌کند.
 * بنابراین ابتدا یک بار decode و سپس یک بار encode می‌کنیم تا همیشه یک‌بار کدگذاری شود.
 */
function normalizeSlugParam(slug: string): string {
  const raw = (slug || '').trim();
  if (!raw) return '';
  try {
    return encodeURIComponent(decodeURIComponent(raw));
  } catch {
    return encodeURIComponent(raw);
  }
}

/**
 * دریافت نسخه‌ی کامل مقاله برای پیش‌نمایش پنل ادمین (شامل پیش‌نویس‌ها و مقالات منتشرنشده).
 * این تابع هیچ‌گاه به داده‌ی نمونه برنمی‌گردد؛ چون هدف نمایش وضعیت واقعی همان مقاله است.
 * در سرور از طریق شبکه‌ی داخلی داکر و در مرورگر از آدرس نسبی همان دامنه فراخوانی می‌شود.
 */
export async function getArticlePreviewBySlug(
  slug: string
): Promise<Record<string, unknown> | null> {
  const safeSlug = normalizeSlugParam(slug);
  if (!safeSlug) return null;

  const path = `/api/admin/content/articles/preview/${safeSlug}`;
  for (const origin of resolveApiOrigins()) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);
    try {
      const res = await fetch(`${origin}${path}`, {
        signal: controller.signal,
        headers: { 'Content-Type': 'application/json' },
        cache: 'no-store',
      });
      // ۴۰۴ یعنی مقاله‌ای با این نامک وجود ندارد؛ این پاسخ نهایی است و origin
      // دیگری امتحان نمی‌شود تا پیش‌نمایش بی‌دلیل معطل نماند.
      if (res.status === 404) return null;
      if (!res.ok) continue;
      const json = await res.json();
      return json ? (deepCamelize(json) as Record<string, unknown>) : null;
    } catch {
      // این origin پاسخ نداد؛ origin بعدی امتحان می‌شود
    } finally {
      clearTimeout(timeout);
    }
  }
  return null;
}

export async function listCategories(): Promise<ContentCategory[]> {
  const fallback = MOCK_FALLBACK_ENABLED ? (mock.contentCategories as ContentCategory[]) : [];
  return safeFetch<ContentCategory[]>('/categories', fallback);
}

export async function listTags(): Promise<ContentTag[]> {
  const fallback = MOCK_FALLBACK_ENABLED ? (mock.contentTags as ContentTag[]) : [];
  return safeFetch<ContentTag[]>('/tags', fallback);
}

export async function listDiseases(params?: {
  page?: number;
  pageSize?: number;
  search?: string;
}): Promise<PagedResponse<Disease>> {
  const { page = 1, pageSize = 20, search } = params || {};
  const qs = new URLSearchParams({ page: String(page), pageSize: String(pageSize), ...(search ? { search } : {}) });
  const all = mock.diseases as Disease[];
  const filtered = search
    ? all.filter((d: any) => d.name.includes(search))
    : all;
  const start = (page - 1) * pageSize;
  const fallback: PagedResponse<Disease> = {
    total: filtered.length,
    page,
    pageSize,
    items: filtered.slice(start, start + pageSize),
  };
  return safeFetch<PagedResponse<Disease>>(`/diseases?${qs.toString()}`, fallback);
}

export async function getFeaturedDiseases(count = 6): Promise<Disease[]> {
  const qs = new URLSearchParams({ count: String(count) });
  const fallback = (mock.diseases as Disease[]).slice(0, count);
  return safeFetch<Disease[]>(`/diseases/featured?${qs.toString()}`, fallback);
}

export async function getDiseaseBySlug(slug: string): Promise<Disease | null> {
  const fallback = (mock.diseases.find((d: any) => d.slug === slug) as Disease) || null;
  return safeFetch<Disease | null>(`/diseases/${slug}`, fallback);
}

export async function listCities(): Promise<City[]> {
  const fallback = mock.cities as City[];
  const cities = await safeFetch<City[]>('/cities', fallback);
  return Array.isArray(cities) ? cities.map(normalizeCity) : cities;
}

export async function getCityBySlug(slug: string): Promise<City | null> {
  const fallback = (mock.cities.find((c: any) => c.slug === slug) as City) || null;
  const city = await safeFetch<City | null>(`/cities/${slug}`, fallback);
  return city ? normalizeCity(city) : city;
}

/** آگهی‌های منتشرشدهٔ شهر؛ تفکیک‌شده به «خانواده‌های متقاضی» و «ارائه‌دهندگان». */
export async function getCityAds(slug: string, countPerSection = 8): Promise<CityAdsResponse | null> {
  const fallback: CityAdsResponse = {
    cityId: 0, name: '', slug,
    showAds: false, acceptsAdListings: false,
    familySection: { total: 0, items: [] },
    providerSection: { total: 0, items: [] },
  };
  return safeFetch<CityAdsResponse | null>(`/cities/${slug}/ads?countPerSection=${countPerSection}`, fallback);
}

/** ارائه‌دهندگان تأییدشدهٔ شهر (فقط اطلاعات عمومی مجاز). */
export async function getCityProviders(slug: string, count = 12): Promise<CityProviderPublic[]> {
  const providers = await safeFetch<CityProviderPublic[]>(`/cities/${slug}/providers?count=${count}`, []);
  return Array.isArray(providers) ? providers : [];
}

export async function listGuides(params?: { page?: number; pageSize?: number }): Promise<PagedResponse<Guide>> {
  const { page = 1, pageSize = 12 } = params || {};
  const qs = new URLSearchParams({ page: String(page), pageSize: String(pageSize) });
  const all = mock.guides as Guide[];
  const start = (page - 1) * pageSize;
  const fallback: PagedResponse<Guide> = {
    total: all.length,
    page,
    pageSize,
    items: all.slice(start, start + pageSize),
  };
  return safeFetch<PagedResponse<Guide>>(`/guides?${qs.toString()}`, fallback);
}

export async function getGuideBySlug(slug: string): Promise<Guide | null> {
  const fallback = (mock.guides.find((g: any) => g.slug === slug) as Guide) || null;
  return safeFetch<Guide | null>(`/guides/${slug}`, fallback);
}

export async function listTools(): Promise<HealthTool[]> {
  const fallback = (mock.healthTools as HealthTool[])
    .slice()
    .sort((a, b) => {
      const orderA = (a.isFeatured ? 0 : 1) * 1000 + (a.displayOrder ?? 999);
      const orderB = (b.isFeatured ? 0 : 1) * 1000 + (b.displayOrder ?? 999);
      return orderA - orderB;
    });
  const tools = await safeFetch<HealthTool[]>('/tools', fallback);
  return Array.isArray(tools) ? tools.map(normalizeTool) : tools;
}

export async function getFeaturedTools(count = 4): Promise<HealthTool[]> {
  const qs = new URLSearchParams({ count: String(count) });
  const fallback = (mock.healthTools as HealthTool[])
    .filter((t: any) => t.isFeatured !== false)
    .sort((a, b) => {
      const orderA = (a.displayOrder ?? 999);
      const orderB = (b.displayOrder ?? 999);
      return orderA - orderB;
    })
    .slice(0, count);
  const tools = await safeFetch<HealthTool[]>(`/tools/featured?${qs.toString()}`, fallback);
  return Array.isArray(tools) ? tools.map(normalizeTool) : tools;
}

export async function getToolBySlug(slug: string): Promise<HealthTool | null> {
  const fallback = (mock.healthTools.find((t: any) => t.slug === slug) as HealthTool) || null;
  const tool = await safeFetch<HealthTool | null>(`/tools/${slug}`, fallback);
  return tool ? normalizeTool(tool) : tool;
}

export async function listAuthors(): Promise<Author[]> {
  const fallback = mock.authors as Author[];
  return safeFetch<Author[]>('/authors', fallback);
}

export async function getAuthorBySlug(slug: string): Promise<Author | null> {
  const fallback = (mock.authors.find((a: any) => a.slug === slug) as Author) || null;
  return safeFetch<Author | null>(`/authors/${slug}`, fallback);
}

/**
 * بازنویسی‌های محتوای مقالات لندینگ که ادمین در دیتابیس ذخیره کرده است.
 * محتوای پایه در content-data.ts است و این مقادیر روی آن ادغام می‌شوند.
 */
export interface ServiceLandingOverride {
  slug: string;
  longDescription?: string | null;
  heroImageUrl?: string | null;
  ogImageUrl?: string | null;
  twitterImageUrl?: string | null;
  metaTitle?: string | null;
  metaDescription?: string | null;
  primaryKeyword?: string | null;
  secondaryKeywords?: string[] | null;
  canonicalUrl?: string | null;
  videoPresentationUrl?: string | null;
  primaryCtaText?: string | null;
  primaryCtaLink?: string | null;
  startingPrice?: number | null;
  priceRangeText?: string | null;
  isFeatured?: boolean | null;
  showInHomePage?: boolean | null;
  isActive?: boolean | null;
  displayOrder?: number | null;
  updatedAt?: string | null;
  benefits?: ServiceBenefit[] | null;
  targetPatients?: ServiceTargetPatient[] | null;
  coverageAreas?: ServiceCoverageArea[] | null;
  testimonials?: ServiceTestimonial[] | null;
  seoSections?: ServiceSeoSection[] | null;
  faqs?: FAQItem[] | null;
  relatedServicesSlugs?: string[] | null;
}

async function fetchServiceLandingOverrides(): Promise<ServiceLandingOverride[]> {
  const list = await safeFetch<ServiceLandingOverride[]>('/service-landing-overrides', []);
  return Array.isArray(list) ? list : [];
}

// Only published admin entries, never the seeded service-profile fallback.
export async function getHomeReviews() {
  const rows = await fetchServiceLandingOverrides();
  return rows.filter(row => row.isActive !== false && row.showInHomePage === true)
    .flatMap(row => (row.testimonials ?? []).filter(t => t.isApproved === true && t.content?.trim())
      .map(t => ({ content: t.content, author: t.clientFullName }))).slice(0, 8);
}

/**
 * ادغام بازنویسی روی پروفایل پایه.
 * چون هر بار کل فرم ذخیره می‌شود، بازنویسی به‌عنوان «عکس کامل» در نظر گرفته می‌شود:
 * هر فیلدی که در رکورد بازنویسی وجود داشته باشد (حتی خالی) جایگزین مقدار پایه می‌شود.
 */
const MERGE_SCALAR_KEYS: Array<keyof ServiceSeoProfile> = [
  'longDescription',
  'heroImageUrl',
  'ogImageUrl',
  'twitterImageUrl',
  'metaTitle',
  'metaDescription',
  'primaryKeyword',
  'canonicalUrl',
  'videoPresentationUrl',
  'primaryCtaText',
  'primaryCtaLink',
  'startingPrice',
  'priceRangeText',
  'isFeatured',
  'showInHomePage',
  'displayOrder',
];

const MERGE_LIST_KEYS: Array<keyof ServiceSeoProfile> = [
  'secondaryKeywords',
  'benefits',
  'targetPatients',
  'coverageAreas',
  'testimonials',
  'seoSections',
  'faqs',
  'relatedServicesSlugs',
];

function mergeServiceLandingOverride(
  base: ServiceSeoProfile,
  ov: ServiceLandingOverride
): ServiceSeoProfile {
  const merged = { ...base } as Record<string, unknown>;
  const source = ov as unknown as Record<string, unknown>;

  for (const key of MERGE_SCALAR_KEYS) {
    const value = source[key as string];
    if (value !== undefined) {
      merged[key as string] = value;
    }
  }

  for (const key of MERGE_LIST_KEYS) {
    const value = source[key as string];
    if (Array.isArray(value)) {
      merged[key as string] = value;
    } else if (value === null) {
      merged[key as string] = [];
    }
  }

  return merged as unknown as ServiceSeoProfile;
}

export async function listServicesWithSeo(): Promise<ServiceSeoProfile[]> {
  const base = mock.serviceSeoProfiles as ServiceSeoProfile[];
  const overrides = await fetchServiceLandingOverrides();
  if (overrides.length === 0) return base;

  const bySlug = new Map(overrides.map((o) => [o.slug, o]));
  return base.map((item) => {
    const ov = bySlug.get(item.slug);
    return ov ? mergeServiceLandingOverride(item, ov) : item;
  });
}

export async function getServiceLandingBySlug(slug: string): Promise<ServiceSeoProfile | null> {
  const base =
    (mock.serviceSeoProfiles.find((s: any) => s.slug === slug) as ServiceSeoProfile) ||
    (mock.specialServiceLandingProfiles.find((s: any) => s.slug === slug) as ServiceSeoProfile) ||
    null;
  if (!base) return null;

  const overrides = await fetchServiceLandingOverrides();
  const ov = overrides.find((o) => o.slug === slug);
  return ov ? mergeServiceLandingOverride(base, ov) : base;
}

/**
 * دریافت محتوای صفحات ثابت سایت (مانند «درباره ما») با اعمال بازنویسیِ
 * ذخیره‌شده از پنل ادمین. این صفحات در زیرمنوی «لندینگ» مدیریت می‌شوند.
 */
export async function getSitePageBySlug(slug: string): Promise<ServiceSeoProfile | null> {
  const base = mock.sitePageProfiles.find((s) => s.slug === slug);
  if (!base) return null;

  const overrides = await fetchServiceLandingOverrides();
  const ov = overrides.find((o) => o.slug === slug);
  return ov ? mergeServiceLandingOverride(base, ov) : base;
}

export async function getFaqs(entityType: string, entityId: number): Promise<FAQItem[]> {
  const fallback: FAQItem[] = [];
  return safeFetch<FAQItem[]>(`/faqs/${entityType}/${entityId}`, fallback);
}

export async function getSitemapSlugs(): Promise<Array<{ type: string; slug: string; updated: string }>> {
  const fallback: Array<{ type: string; slug: string; updated: string }> = [];
  return safeFetch(`/sitemap/slugs`, fallback);
}
