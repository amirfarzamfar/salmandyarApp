import type { MetadataRoute } from 'next';

/**
 * مسیرهای خصوصی و سیستمی که نباید توسط هیچ خزنده‌ای (از جمله خزنده‌های هوش مصنوعی) خزش شوند.
 * توجه: robots.txt ابزار امنیتی نیست؛ حفاظت واقعی این صفحات توسط middleware و احراز هویت
 * سمت سرور انجام می‌شود و در اینجا فقط از اتلاف بودجهٔ خزش جلوگیری می‌شود.
 */
const PRIVATE_PATHS = [
  '/dashboard/',
  '/dashboard',
  '/nurse-portal/',
  '/nurse-portal',
  '/portal/',
  '/portal',
  '/api/',
  '/login',
  '/register',
  '/forgot-password',
];

/**
 * خزنده‌های جستجو و استناد (Search & Citation):
 * نتایج آن‌ها به کاربر نمایش داده می‌شود و به دیده‌شدن سالمندیار در نتایج گوگل
 * و پاسخ‌های موتورهای هوش مصنوعی (AI Overviews، ChatGPT، Perplexity) کمک می‌کند.
 */
const SEARCH_AND_CITATION_BOTS = [
  'Googlebot',
  'Bingbot',
  'DuckDuckBot',
  'Applebot',
  'YandexBot',
  'Amazonbot',
  'OAI-SearchBot',
  'PerplexityBot',
];

/**
 * خزنده‌های دریافت محتوا با درخواست کاربر (User-triggered Fetch):
 * تنها زمانی محتوا را واکشی می‌کنند که کاربر آدرس صفحه را در دستیار هوش مصنوعی وارد کرده باشد.
 */
const USER_TRIGGERED_FETCH_BOTS = [
  'ChatGPT-User',
  'Perplexity-User',
  'Claude-User',
];

/**
 * خزنده‌های آموزش مدل (Model Training):
 * برای شفافیت از دو دستهٔ بالا تفکیک شده‌اند. دسترسی آن‌ها به صفحات عمومی باز است
 * تا محتوای سالمندیار در اکوسیستم هوش مصنوعی شناخته و قابل استناد شود.
 */
const MODEL_TRAINING_BOTS = [
  'GPTBot',
  'Google-Extended',
  'ClaudeBot',
  'anthropic-ai',
  'CCBot',
  'Bytespider',
  'Meta-ExternalAgent',
  'cohere-ai',
  'Applebot-Extended',
];

export default function robots(): MetadataRoute.Robots {
  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://salmandyarapp.ir';
  return {
    rules: [
      // همهٔ خزنده‌ها: دسترسی آزاد به صفحات عمومی، مسدودسازی مسیرهای خصوصی
      { userAgent: '*', allow: '/', disallow: PRIVATE_PATHS },
      // خزنده‌های جستجو و استناد
      { userAgent: SEARCH_AND_CITATION_BOTS, allow: '/', disallow: PRIVATE_PATHS },
      // خزنده‌های دریافت محتوا با درخواست کاربر
      { userAgent: USER_TRIGGERED_FETCH_BOTS, allow: '/', disallow: PRIVATE_PATHS },
      // خزنده‌های آموزش مدل
      { userAgent: MODEL_TRAINING_BOTS, allow: '/', disallow: PRIVATE_PATHS },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
    host: baseUrl,
  };
}
