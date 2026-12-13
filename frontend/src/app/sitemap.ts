import type { MetadataRoute } from 'next';
import { articles, authors, contentCategories, cities, diseases, guides, healthTools } from '@/lib/data/content-data';
import { serviceSeoProfiles } from '@/lib/data/content-data';
import { buildAdCategoryPath, getPublicAdCategories, getPublicAdSitemap } from '@/lib/ads-api';
import { getMarketplaceSitemap } from '@/lib/marketplace-api';
import type { AdCategoryDto } from '@/types/ad';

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
    { url: baseUrl + '/games/memory', lastModified, changeFrequency: 'weekly', priority: 0.9 },
    { url: baseUrl + '/cities', lastModified, changeFrequency: 'weekly', priority: 0.9 },
    { url: baseUrl + '/articles', lastModified, changeFrequency: 'daily', priority: 0.9 },
    { url: baseUrl + '/ads', lastModified, changeFrequency: 'daily', priority: 0.9 },
    { url: baseUrl + '/marketplace', lastModified, changeFrequency: 'daily', priority: 0.9 },
    { url: baseUrl + '/marketplace/listings', lastModified, changeFrequency: 'daily', priority: 0.7 },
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
      // صفحات «دسته × شهر» با فرمت تمیز جدید `/ads/{دسته}?city={شهر}` فیلتر می‌شوند.
      (c.cities ?? [])
        .filter((city) => city.isActive !== false && city.citySlug)
        .forEach((city) =>
          routes.push({
            url: `${baseUrl}${categoryPath}?city=${encodeURIComponent(city.citySlug)}`,
            lastModified: c.lastReviewedAt || c.publishedAt || lastModified,
            changeFrequency: 'weekly',
            priority: 0.5,
          }),
        );
    });

  adListings
    .filter(a => a.slug)
    .forEach(a => routes.push({
      url: `${baseUrl}/ads/${a.slug}`,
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
