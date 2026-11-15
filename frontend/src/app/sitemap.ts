import type { MetadataRoute } from 'next';
import { articles, authors, contentCategories, cities, diseases, guides, healthTools } from '@/lib/data/content-data';
import { serviceSeoProfiles } from '@/lib/data/content-data';
import { getApiBaseUrl } from '@/lib/network';

interface AdSitemapItem {
  slug: string;
  lastModified?: string | null;
  type: number;
  isFeatured: boolean;
}

interface AdCategoryNode {
  id: number;
  title: string;
  slug: string;
  children?: AdCategoryNode[];
}

/**
 * واکشی آگهی‌های منتشرشده برای نقشه سایت.
 * این تابع در زمان Build اجرا می‌شود؛ در صورت در دسترس نبودن API (مثلاً در CI)
 * به‌صورت بی‌صدا فهرست خالی برمی‌گرداند تا فرآیند Build شکست نخورد.
 */
async function fetchAdsSitemap(): Promise<{ listings: AdSitemapItem[]; categories: AdCategoryNode[] }> {
  const base = getApiBaseUrl();
  if (!/^https?:\/\//i.test(base)) {
    return { listings: [], categories: [] };
  }
  try {
    const [listingsRes, categoriesRes] = await Promise.all([
      fetch(`${base}/public/ads/sitemap?maxItems=5000`, {
        next: { revalidate: 3600 },
        signal: AbortSignal.timeout(4000),
      }),
      fetch(`${base}/public/ads/categories`, {
        next: { revalidate: 3600 },
        signal: AbortSignal.timeout(4000),
      }),
    ]);
    const listings = listingsRes.ok ? ((await listingsRes.json()) as AdSitemapItem[]) : [];
    const categories = categoriesRes.ok ? ((await categoriesRes.json()) as AdCategoryNode[]) : [];
    return { listings, categories };
  } catch {
    return { listings: [], categories: [] };
  }
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://salmandyar.com';
  const now = new Date();
  const lastModified = now;
  const routes: MetadataRoute.Sitemap = [];

  routes.push(
    { url: baseUrl + '/', lastModified, changeFrequency: 'daily', priority: 1 },
    { url: baseUrl + '/services', lastModified, changeFrequency: 'weekly', priority: 0.9 },
    { url: baseUrl + '/diseases', lastModified, changeFrequency: 'weekly', priority: 0.9 },
    { url: baseUrl + '/guides', lastModified, changeFrequency: 'weekly', priority: 0.8 },
    { url: baseUrl + '/tools', lastModified, changeFrequency: 'weekly', priority: 0.8 },
    { url: baseUrl + '/games/memory', lastModified, changeFrequency: 'weekly', priority: 0.9 },
    { url: baseUrl + '/cities', lastModified, changeFrequency: 'weekly', priority: 0.9 },
    { url: baseUrl + '/articles', lastModified, changeFrequency: 'daily', priority: 0.9 },
    { url: baseUrl + '/ads', lastModified, changeFrequency: 'daily', priority: 0.9 },
    { url: baseUrl + '/authors', lastModified, changeFrequency: 'monthly', priority: 0.6 },
    { url: baseUrl + '/login', lastModified, changeFrequency: 'yearly', priority: 0.3 },
    { url: baseUrl + '/register', lastModified, changeFrequency: 'yearly', priority: 0.3 }
  );

  articles.forEach(a => routes.push({
    url: `${baseUrl}/articles/${a.slug}`,
    lastModified: a.lastUpdatedAt || a.publishedAt || lastModified,
    changeFrequency: a.isFeatured ? 'weekly' : 'monthly',
    priority: a.isFeatured ? 0.85 : 0.7,
  }));

  serviceSeoProfiles.forEach(s => routes.push({
    url: `${baseUrl}/services/${s.slug}`,
    lastModified,
    changeFrequency: 'weekly',
    priority: 0.95,
  }));

  // لندینگ اختصاصی تزریقات مناطق چهارگانه تهران (سئوی جغرافیایی)
  routes.push({
    url: `${baseUrl}/services/tehran-injection-areas`,
    lastModified,
    changeFrequency: 'weekly',
    priority: 0.95,
  });

  diseases.forEach(d => routes.push({
    url: `${baseUrl}/diseases/${d.slug}`,
    lastModified,
    changeFrequency: 'monthly',
    priority: 0.85,
  }));

  cities.forEach(c => routes.push({
    url: `${baseUrl}/cities/${c.slug}`,
    lastModified,
    changeFrequency: 'monthly',
    priority: 0.85,
  }));

  guides.forEach(g => routes.push({
    url: `${baseUrl}/guides/${g.slug}`,
    lastModified: g.publishedAt || lastModified,
    changeFrequency: 'monthly',
    priority: 0.8,
  }));

  healthTools.forEach(t => routes.push({
    url: `${baseUrl}/tools/${t.slug}`,
    lastModified,
    changeFrequency: 'monthly',
    priority: 0.9,
  }));

  authors.filter(a => a.slug).forEach(a => routes.push({
    url: `${baseUrl}/authors/${a.slug}`,
    lastModified,
    changeFrequency: 'monthly',
    priority: 0.5,
  }));

  contentCategories.filter(c => c.isActive).forEach(c => routes.push({
    url: `${baseUrl}/articles/category/${c.slug}`,
    lastModified,
    changeFrequency: 'weekly',
    priority: 0.7,
  }));

  // آگهی‌های نیازمندی‌ها و دسته‌بندی‌های آن‌ها (از دیتابیس واقعی)
  const { listings: adListings, categories: adCategories } = await fetchAdsSitemap();

  const flattenAdCategories = (nodes: AdCategoryNode[]): AdCategoryNode[] => {
    const out: AdCategoryNode[] = [];
    const walk = (list: AdCategoryNode[]) => {
      list.forEach(n => {
        out.push(n);
        if (n.children?.length) walk(n.children);
      });
    };
    walk(nodes);
    return out;
  };

  flattenAdCategories(adCategories).forEach(c => routes.push({
    url: `${baseUrl}/ads/category/${c.slug}`,
    lastModified,
    changeFrequency: 'weekly',
    priority: 0.6,
  }));

  adListings.forEach(a => routes.push({
    url: `${baseUrl}/ads/${a.slug}`,
    lastModified: a.lastModified || lastModified,
    changeFrequency: a.isFeatured ? 'daily' : 'weekly',
    priority: a.isFeatured ? 0.8 : 0.65,
  }));

  return routes;
}
