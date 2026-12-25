import type { MetadataRoute } from 'next';
import { articles, authors, contentCategories, cities, diseases, guides, healthTools } from '@/lib/data/content-data';
import { serviceSeoProfiles } from '@/lib/data/content-data';
import { buildAdCategoryPath, getPublicAdCategories, getPublicAdSitemap } from '@/lib/ads-api';
import { buildAdPath } from '@/lib/ads';
import { getMarketplaceSitemap } from '@/lib/marketplace-api';
import { MOCK_FALLBACK_ENABLED, getSitemapSlugs } from '@/lib/content-api';
import type { AdCategoryDto } from '@/types/ad';

type ChangeFreq = MetadataRoute.Sitemap[number]['changeFrequency'];

type ContentEntry = { type: string; slug: string; updated?: string };

/**
 * نگاشت نوع محتوا به مسیر عمومی و اولویت آن.
 * منبع داده، اندپوینت `/api/public/content/sitemap/slugs` است که نامک‌ها را از دیتابیس
 * واقعی می‌خواند تا از درج URLهای ناموجود (Soft 404) جلوگیری شود.
 */
const CONTENT_TYPE_CONFIG: Record<
  string,
  { path: (slug: string) => string; changeFrequency: ChangeFreq; priority: number }
> = {
  article: { path: (s) => `/articles/${s}`, changeFrequency: 'monthly', priority: 0.7 },
  service: { path: (s) => `/services/${s}`, changeFrequency: 'weekly', priority: 0.95 },
  disease: { path: (s) => `/diseases/${s}`, changeFrequency: 'monthly', priority: 0.85 },
  city: { path: (s) => `/cities/${s}`, changeFrequency: 'monthly', priority: 0.85 },
  guide: { path: (s) => `/guides/${s}`, changeFrequency: 'monthly', priority: 0.8 },
  tool: { path: (s) => `/tools/${s}`, changeFrequency: 'monthly', priority: 0.9 },
  author: { path: (s) => `/authors/${s}`, changeFrequency: 'monthly', priority: 0.5 },
  category: { path: (s) => `/articles/category/${s}`, changeFrequency: 'weekly', priority: 0.7 },
  tag: { path: (s) => `/articles/tag/${s}`, changeFrequency: 'weekly', priority: 0.5 },
};

function parseDate(value?: string | Date | null): Date | null {
  if (!value) return null;
  const d = value instanceof Date ? value : new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

/**
 * در محیط توسعه اگر API در دسترس نباشد، از دادهٔ نمونهٔ محلی استفاده می‌شود.
 * در محیط Production هرگز دادهٔ نمونه به کار گرفته نمی‌شود؛ چون شناسه/نامک ساختگی
 * با رکوردهای واقعی دیتابیس تفاوت دارد و به Soft 404 در نقشهٔ سایت منجر می‌شود.
 */
function buildMockEntries(): ContentEntry[] {
  const tagMap = new Map<string, string>();
  articles.forEach((a: any) => (a.tags || []).forEach((t: any) => {
    if (t?.slug) tagMap.set(t.slug, t.slug);
  }));

  return [
    ...articles
      .filter((a: any) => a.status === 'Published')
      .map((a: any) => ({ type: 'article', slug: a.slug, updated: a.lastUpdatedAt || a.publishedAt })),
    ...serviceSeoProfiles.map((s: any) => ({ type: 'service', slug: s.slug })),
    ...diseases.map((d: any) => ({ type: 'disease', slug: d.slug })),
    ...cities.map((c: any) => ({ type: 'city', slug: c.slug })),
    ...guides.map((g: any) => ({ type: 'guide', slug: g.slug, updated: g.publishedAt })),
    ...healthTools.map((t: any) => ({ type: 'tool', slug: t.slug })),
    ...authors.filter((a: any) => a.slug).map((a: any) => ({ type: 'author', slug: a.slug })),
    ...contentCategories.filter((c: any) => c.isActive).map((c: any) => ({ type: 'category', slug: c.slug })),
    ...[...tagMap.keys()].map((slug) => ({ type: 'tag', slug })),
  ];
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://salmandyarapp.ir';
  const now = new Date();
  const lastModified = now;
  const routes: MetadataRoute.Sitemap = [];

  routes.push(
    { url: baseUrl + '/', lastModified, changeFrequency: 'daily', priority: 1 },
    { url: baseUrl + '/services', lastModified, changeFrequency: 'weekly', priority: 0.9 },
    { url: baseUrl + '/diseases', lastModified, changeFrequency: 'weekly', priority: 0.9 },
    { url: baseUrl + '/guides', lastModified, changeFrequency: 'weekly', priority: 0.8 },
    { url: baseUrl + '/tools', lastModified, changeFrequency: 'weekly', priority: 0.8 },
    { url: baseUrl + '/health-tests', lastModified, changeFrequency: 'weekly', priority: 0.8 },
    { url: baseUrl + '/games/memory', lastModified, changeFrequency: 'weekly', priority: 0.9 },
    { url: baseUrl + '/cities', lastModified, changeFrequency: 'weekly', priority: 0.9 },
    { url: baseUrl + '/articles', lastModified, changeFrequency: 'daily', priority: 0.9 },
    { url: baseUrl + '/ads', lastModified, changeFrequency: 'daily', priority: 0.9 },
    { url: baseUrl + '/marketplace', lastModified, changeFrequency: 'daily', priority: 0.9 },
    { url: baseUrl + '/marketplace/listings', lastModified, changeFrequency: 'daily', priority: 0.7 },
    { url: baseUrl + '/authors', lastModified, changeFrequency: 'monthly', priority: 0.6 },
    { url: baseUrl + '/about', lastModified, changeFrequency: 'monthly', priority: 0.6 },
    { url: baseUrl + '/cooperation', lastModified, changeFrequency: 'monthly', priority: 0.7 },
    { url: baseUrl + '/faq', lastModified, changeFrequency: 'monthly', priority: 0.6 },
    { url: baseUrl + '/contact', lastModified, changeFrequency: 'monthly', priority: 0.5 },
    { url: baseUrl + '/terms', lastModified, changeFrequency: 'yearly', priority: 0.3 },
    { url: baseUrl + '/privacy', lastModified, changeFrequency: 'yearly', priority: 0.3 }
    // توجه: /login و /register عمداً در Sitemap درج نمی‌شوند؛ این مسیرها در robots.txt
    // مسدود شده‌اند و نباید ایندکس شوند (فاز ۳ و ۴ سئو).
  );

  // لندینگ اختصاصی تزریقات مناطق چهارگانه تهران (سئوی جغرافیایی) — صفحهٔ ثابت فرانت‌اند.
  routes.push({
    url: `${baseUrl}/services/tehran-injection-areas`,
    lastModified,
    changeFrequency: 'weekly',
    priority: 0.95,
  });

  // صفحات محتوایی از دیتابیس واقعی (نامک‌ها و تاریخ آخرین تغییر).
  let contentEntries: ContentEntry[] = await getSitemapSlugs();
  if (contentEntries.length === 0 && MOCK_FALLBACK_ENABLED) {
    contentEntries = buildMockEntries();
  }

  const seenUrls = new Set(routes.map((r) => r.url));
  contentEntries.forEach((item) => {
    if (!item?.slug || !item.type) return;
    const cfg = CONTENT_TYPE_CONFIG[item.type];
    if (!cfg) return;
    const url = `${baseUrl}${cfg.path(item.slug)}`;
    if (seenUrls.has(url)) return;
    seenUrls.add(url);
    routes.push({
      url,
      lastModified: parseDate(item.updated) || lastModified,
      changeFrequency: cfg.changeFrequency,
      priority: cfg.priority,
    });
  });

  // آگهی‌های نیازمندی‌ها و دسته‌بندی‌های آن‌ها (از دیتابیس واقعی).
  // این دو تابع از سمت سرور و با origin داخلی داکر صدا زده می‌شوند؛ نه با مسیر نسبی `/api`
  // که در Server Component قابل حل نیست و باعث خالی ماندن نقشهٔ سایت می‌شد.
  const [adListings, adCategories] = await Promise.all([
    getPublicAdSitemap(5000),
    getPublicAdCategories(),
  ]);

  const flattenAdCategories = (nodes: AdCategoryDto[]): AdCategoryDto[] => {
    const out: AdCategoryDto[] = [];
    const walk = (list: AdCategoryDto[]) => {
      list.forEach(n => {
        out.push(n);
        if (n.children?.length) walk(n.children);
      });
    };
    walk(nodes);
    return out;
  };

  // فقط صفحات دسته‌بندی منتشرشده، ایندکس‌پذیر و علامت‌خورده برای نقشهٔ سایت وارد می‌شوند
  // (پیش‌نویس‌ها و صفحات Noindex نباید در Sitemap باشند).
  flattenAdCategories(adCategories)
    .filter(
      (c) =>
        c.isActive !== false &&
        c.slug &&
        c.isPublished !== false &&
        c.isIndexable !== false &&
        c.showInSitemap !== false,
    )
    .forEach((c) => {
      const categoryPath = buildAdCategoryPath(adCategories, c);
      routes.push({
        url: `${baseUrl}${categoryPath}`,
        lastModified: c.lastReviewedAt || c.publishedAt || lastModified,
        changeFrequency: 'weekly',
        priority: 0.6,
      });
      // توجه: صفحات «دسته × شهر» (`?city=`) عمداً در Sitemap درج نمی‌شوند؛
      // Canonical آن‌ها به مسیر پایهٔ دستهٔ بدون query اشاره می‌کند، لذا درج آن‌ها
      // در نقشهٔ سایت باعث URLهای تکراری می‌شود (فاز ۴ و ۶ سئو).
    });

  adListings
    .filter(a => a.slug)
    .forEach(a => routes.push({
      url: `${baseUrl}${buildAdPath(a.slug, a.cityEnglishSlug)}`,
      // آخرین زمان تغییر واقعی آگهی؛ در نبود آن زمان انتشار و در نهایت زمان Build.
      lastModified: a.updatedAt || a.publishedAt || lastModified,
      changeFrequency: a.isFeatured ? 'daily' : 'weekly',
      priority: a.isFeatured ? 0.8 : 0.65,
    }));

  // صفحات یار بازار (خدمات عمومی، دسته‌بندی‌ها و پروفایل ارائه‌دهندگان تأییدشده).
  // بک‌اند URL نسبی هر صفحه را می‌سازد؛ اینجا فقط به URL مطلق سایت تبدیل می‌شود.
  const marketplaceItems = await getMarketplaceSitemap(5000);
  marketplaceItems
    .filter(item => item.url)
    .forEach(item => routes.push({
      url: item.url.startsWith('http') ? item.url : `${baseUrl}${item.url}`,
      lastModified: item.lastModified || lastModified,
      changeFrequency: 'weekly',
      priority: item.url.includes('/services/') ? 0.75 : 0.6,
    }));

  return routes;
}
