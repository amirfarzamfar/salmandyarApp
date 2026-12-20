# گزارش اجرای پروژه سئو، AEO و GEO — سالمندیار

دامنه هدف: https://salmandyarapp.ir
دامنهٔ اجراشده: دور اول «زیرساخت فنی + رفع باگ‌ها» + «ایجاد صفحات واقعی و مینیمال»؛ دور دوم «پیاده‌سازی کامل فازهای باقی‌مانده» (Canonical، Noindex، Sitemap واقعی، Structured Data فهرست‌ها، AEO، لینک‌سازی داخلی).
تاریخ اجرا: ۲۰۲۶-۱۲-۲۰

> توجه: این گزارش فقط شامل کارهای واقعیِ انجام‌شده روی سورس است. مواردی که نیاز به دسترسی خارجی
> (Google Search Console، Google Business Profile) یا اقدام دستی دارند در بخش «خطاهای باقی‌مانده» فهرست شده‌اند.

---

## ۱) مشکلات شناسایی‌شده و اصلاحات انجام‌شده

| # | مشکل | فاز مرتبط | وضعیت |
|---|------|-----------|--------|
| ۱ | `robots.txt` فاقد هرگونه قانون برای خزنده‌های هوش مصنوعی بود؛ تفکیک «جستجو/استناد»، «واکشی با درخواست کاربر» و «آموزش مدل» وجود نداشت. | فاز ۲ و ۱۶ | ✅ اصلاح شد |
| ۲ | تناقض Sitemap: `/login` و `/register` در Sitemap بودند ولی در robots مسدود؛ و URLهای تکراری `?city=` در Sitemap درج می‌شدند در حالی که Canonical آن‌ها به مسیر پایه اشاره دارد. | فاز ۳ و ۴ و ۶ | ✅ اصلاح شد |
| ۳ | hreflang نامعتبر `/en` و `/de` در Root Layout (صفحاتی که وجود ندارند) — تناقض با محتوای واقعی فارسی. | فاز ۶ | ✅ اصلاح شد |
| ۴ | داده‌های ساختاریافته (JSON-LD) با `next/script` و `strategy="afterInteractive"` سمت کلاینت تزریق می‌شد و در HTML اولیهٔ خزنده‌ها دیده نمی‌شد. | فاز ۵ و ۱۱ | ✅ اصلاح شد (SSR) |
| ۵ | لینک‌های شـکسته: `/faq`, `/contact`, `/terms`, `/privacy` به ۴۰۴ می‌رفتند؛ لینک «همکاری با ما» در فوتر به `/register` اشاره می‌کرد؛ لینک‌های `/articles/tag/{slug}` به Route تعریف‌نشده می‌رفتند (۴۰۴). | فاز ۷ و ۱۰ | ✅ اصلاح شد |
| ۶ | `Organization` schema: آدرس لوگوی ناموجود `/logo.png` و ادعای ساختگی «بیش از ۵۰۰ پرستار». رندر دوبارهٔ Organization در چند صفحه (Schema تکراری). | فاز ۸ و ۱۱ | ✅ اصلاح شد |
| ۷ | نبود فایل `llms.txt`. | فاز ۱۶ | ✅ ایجاد شد |

---

## ۲) فایل‌های تغییرکرده (سورس)

### بازنویسی/اصلاح‌شده
- `frontend/src/app/robots.ts` — تعریف `PRIVATE_PATHS` و سه دستهٔ خزنده: `SEARCH_AND_CITATION_BOTS`، `USER_TRIGGERED_FETCH_BOTS`، `MODEL_TRAINING_BOTS`؛ همه با `allow: '/'` و `disallow: PRIVATE_PATHS`؛ درج آدرس Sitemap.
- `frontend/src/app/sitemap.ts` — حذف `/login` و `/register`؛ حذف تولید URLهای `?city=`؛ افزودن مسیرهای `/health-tests`, `/about`, `/cooperation`, `/faq`, `/contact`, `/terms`, `/privacy`؛ افزودن صفحات برچسب فقط برای برچسب‌های دارای مقاله.
- `frontend/src/app/layout.tsx` — حذف `languages` نامعتبر؛ جایگزینی `WebApplicationSchema` با `WebSiteSchema`.
- `frontend/src/lib/seo/structured-data.tsx` — رندر JSON-LD به‌صورت SSR با `<script type="application/ld+json" dangerouslySetInnerHTML>`؛ `SITE_URL` از متغیر محیطی؛ اصلاح لوگو به `/icons/salmandyar-logo.svg`؛ حذف ادعای ساختگی؛ یکپارچه‌سازی همهٔ توابع روی کامپوننت `JsonLd`.
- `frontend/src/components/landing/Footer.tsx` — «همکاری با ما» از `/register` به `/cooperation`.
- `frontend/src/app/about/page.tsx` و `frontend/src/app/services/tehran-injection-areas/page.tsx` — حذف `OrganizationSchema` تکراری (در Root Layout رندر می‌شود).
- `frontend/src/lib/content-api.ts` — افزودن پارامتر اختیاری `tagSlug` به `listArticles` (و فیلتر دادهٔ نمونه).
- `backend/src/Salmandyar.API/Controllers/PublicContentController.cs` — افزودن پارامتر اختیاری `tagSlug` به `GET /api/public/content/articles` (فیلتر روی `ArticleTags`). تغییر فقط «افزایشی» است و قرارداد فعلی API را نمی‌شکند.

### ایجادشده
- `frontend/src/app/faq/page.tsx` — صفحهٔ سوالات متداول (Server Component + `FAQSchema` + Breadcrumb).
- `frontend/src/app/contact/page.tsx` — صفحهٔ تماس.
- `frontend/src/app/terms/page.tsx` — شرایط و قوانین.
- `frontend/src/app/privacy/page.tsx` — حریم خصوصی.
- `frontend/src/app/articles/tag/[slug]/page.tsx` — صفحهٔ آرشیو برچسب (SSR، `CollectionPageSchema`، Metadata و Canonical اختصاصی).
- `frontend/public/llms.txt` — معرفی برند، خدمات، صفحات مرجع و قواعد استناد برای موتورهای AI.

---

## ۳) وضعیت فنی پس از تغییرات

- **robots.txt**: مسیرهای خصوصی (`/dashboard`, `/nurse-portal`, `/portal`, `/api/`, `/login`, `/register`, `/forgot-password`) مسدود؛ صفحات عمومی برای Googlebot و خزنده‌های AI باز؛ Sitemap معرفی شده. (robots ابزار امنیتی نیست؛ حفاظت واقعی با middleware/احراز هویت سمت سرور است.)
- **Sitemap**: بدون صفحات noindex/خصوصی؛ بدون `?city=`؛ برچسب‌ها فقط با مقاله؛ URLهای آگهی و بازار از API واقعی بک‌اند؛ در robots ثبت شده.
- **Canonical / hreflang**: hreflang نامعتبر حذف شد؛ Canonical صفحات جدید و برچسب‌ها تنظیم شد.
- **SSR داده ساختاریافته**: JSON-LD اکنون در HTML اولیهٔ سرور حضور دارد (بدون نیاز به اجرای JavaScript).
- **llms.txt**: در ریشهٔ سایت قابل دسترسی است (`/llms.txt`) و توسط robots مسدود نشده.
- **API عمومی مقالات**: اکنون از فیلتر `tagSlug` پشتیبانی می‌کند (بدون Breaking Change).

---

## ۳ب) دور دوم: پیاده‌سازی فازهای باقی‌مانده

| # | مشکل | فاز مرتبط | وضعیت |
|---|------|-----------|--------|
| ۸ | **نشت Canonical سراسری**: تعریف `alternates.canonical: "/"` در Root Layout باعث می‌شد همهٔ صفحاتی که Canonical اختصاصی نداشتند (مثل فهرست‌ها) در Next.js App Router وارث Canonical صفحهٔ اصلی شوند و عملاً همه به `/` کانونیکال شوند. | فاز ۶ | ✅ حذف شد؛ Canonical صفحهٔ اصلی به `page.tsx` منتقل شد. |
| ۹ | **نبود Noindex لایهٔ هدر برای پنل‌ها/احراز هویت**: پنل‌ها فقط با robots.txt محافظت می‌شدند؛ صفحات auth و داشبورد در خطر ایندکس بودند (داشبورد Client Component بود و امکان export metadata نداشت). | فاز ۳ | ✅ middleware حالا `X-Robots-Tag: noindex, nofollow, noarchive` را روی `/dashboard`, `/nurse-portal`, `/portal`, `/login`, `/register`, `/forgot-password`, `/ads` اعمال می‌کند؛ metadata `robots: { index:false }` نیز به layoutهای auth و پنل‌ها اضافه شد. |
| ۱۰ | **Sitemap متکی به دادهٔ نمونه**: بخش‌های محتوایی Sitemap از `content-data.ts` تغذیه می‌شدند (خطر Soft 404). | فاز ۴ | ✅ `sitemap.ts` بازنویسی شد و از `getSitemapSlugs()` (API واقعی بک‌اند) استفاده می‌کند؛ نگاشت `CONTENT_TYPE_CONFIG` برای نوع→مسیر؛ fallback نمونه فقط در حالت توسعه (`MOCK_FALLBACK_ENABLED`). endpoint بک‌اند برای برچسب‌ها نیز تکمیل شد. |
| ۱۱ | **نبود Structured Data در صفحات فهرست**: `/services`, `/diseases`, `/guides`, `/tools`, `/cities`, `/articles`, `/authors` هیچ اسکیمایی نداشتند. | فاز ۱۱ | ✅ هلپر عمومی `ItemListSchema` (CollectionPage + ItemList) به `structured-data.tsx` اضافه و در ۷ صفحهٔ فهرست استفاده شد. |
| ۱۲ | **آماره‌های ساختگی**: اعدادی مثل «+۵۰۰ پرستار»، «+۱۰,۰۰۰ مراقبت»، «۴.۹ از ۵»، «500+ پرستار»، «10K+ درخواست»، «98% رضایت»، «۱۰ هزار استفاده ماهانه»، و fallback ساختگی `viewCount || 8245`. | محدودیت «عدم تولید اطلاعات ساختگی» | ✅ با داده‌های واقعی API یا ادعاهای غیرعددیِ مطابق سیاست سایت جایگزین شدند. |
| ۱۳ | **AEO در صفحات خدمات**: پاسخ مستقیم/کوتاه برای نتایج ویژه و موتورهای هوش مصنوعی وجود نداشت. | فاز ۱۵ | ✅ بلوک «پاسخ کوتاه» به hero صفحات `services/[slug]` اضافه شد (علاوه بر FAQ موجود که با `FAQPage` اسکیما می‌شود). |
| ۱۴ | **Core Web Vitals**: بهینه‌سازی فرمت تصاویر و کش. | فاز ۱۲ | ✅ در `next.config.ts`: `images.formats = ["image/avif","image/webp"]` و `minimumCacheTTL = 604800`. |

### فایل‌های دور دوم
- `frontend/src/app/layout.tsx` — حذف `alternates.canonical` سراسری (با کامنت توضیحی).
- `frontend/src/app/page.tsx` — افزودن `metadata` اختصاصی صفحهٔ اصلی با Canonical `/`.
- `frontend/src/middleware.ts` — افزودن `X-Robots-Tag` و تغییر نام `applyNoCacheHeaders` به `applyPrivateHeaders`.
- layoutهای `nurse-portal`, `portal`, `login`, `register`, `forgot-password` — `robots: { index:false }`.
- `frontend/src/app/sitemap.ts` — استفاده از `getSitemapSlugs()` واقعی.
- `frontend/src/lib/content-api.ts` و `backend/.../PublicContentController.cs` — تکمیل فیلتر/دادهٔ برچسب.
- `frontend/src/lib/seo/structured-data.tsx` — افزودن `ItemListSchema`.
- `frontend/src/app/services/page.tsx`, `diseases/page.tsx`, `guides/page.tsx`, `tools/page.tsx`, `cities/page.tsx`, `articles/page.tsx`, `authors/page.tsx` — افزودن schema فهرست + حذف آماره‌های ساختگی.
- `frontend/src/app/services/[slug]/page.tsx` — افزودن بلوک «پاسخ کوتاه» (AEO) و ساخت آماره‌ها فقط از داده واقعی.
- `frontend/next.config.ts` — بهینه‌سازی فرمت/کش تصاویر.

> نکته: برنامه‌ریزی اولیه برای افزودن noindex به `dashboard/layout.tsx` منتفی شد چون این فایل یک Client Component است و نمی‌تواند `metadata` export کند؛ به‌جای آن پوشش با `X-Robots-Tag` در middleware (که مسیر `/dashboard/:path*` را می‌گیرد و همیشه اجرا می‌شود) انجام شد.

---

## ۴) تست‌های اجراشده

| تست | فرمان | نتیجه |
|-----|-------|-------|
| Build فرانت‌اند | `npm run build` در `frontend/` | ✅ موفق — Compiled successfully؛ تمام مسیرها ساخته شدند؛ `/articles/tag/[slug]`, `/faq`, `/contact`, `/terms`, `/privacy`, `/services`, `/diseases`, `/guides`, `/tools`, `/cities`, `/authors` ثبت شدند. |
| Build بک‌اند | `dotnet build -c Release` در `backend/` | ✅ موفق — ۰ خطا (فقط Warningهای ازقبل‌موجود مربوط به ImageSharp). |
| تست‌های بک‌اند | `dotnet test -c Release --no-build` | ✅ **Passed! Failed: 0, Passed: 96, Skipped: 0** |

---

## ۵) خطاهای باقی‌مانده و موارد نیازمند اقدام دستی/دسترسی خارجی

1. **Google Search Console / Google Business Profile**: نیاز به دسترسی حساب کاربر. بررسی خطاهای ایندکس (Crawled/Discovered not indexed، Duplicate canonical و…)، استخراج Queryهای پرسشی برای AEO و درخواست ایندکس مجدد، و بررسی NAP/Business Profile خارج از دسترس این اجرا است.
2. **فاز ۱۷ (استراتژی محتوایی و بازبین متخصص واقعی) و بخشی از فاز ۱۵**: تولید محتوای تخصصی جدید و تأیید بازبین انسانیِ واقعی نیازمند منابع انسانی/محتوایی است و خارج از دامنهٔ فنی این اجرا قرار دارد (زیرساخت AEO و اسکیما پیاده‌سازی شد).
3. **فاز ۱۸ (صفحات شهری محلی) و فاز ۱۲ (اندازه‌گیری میدانی CWV)**: نیازمند تأیید ارائهٔ واقعی خدمت در هر منطقه و اندازه‌گیری CrUX/PageSpeed میدانی. بهینه‌سازی فنی تصاویر اعمال شد؛ سنجش عددی نیازمند داده میدانی است.
4. **فاز ۱۹ (اتصال به Search Console API)**: نیازمند توکن OAuth و دسترسی به حساب؛ در کد پیاده‌سازی نشد (ارجاع به بخش ۱).
5. **هشدار Build (نامرتبط)**: پیام deprecation مربوط به `middleware` (پیشنهاد مهاجرت به `proxy`) و Vulnerabilityهای بستهٔ `SixLabors.ImageSharp 3.1.11` در بک‌اند — پیش از این اجرا نیز وجود داشتند و خارج از دامنهٔ سئو هستند.

> هیچ رتبه، ایندکس یا نمایش در پاسخ هوش مصنوعی تضمین‌شده نیست؛ سنجش موفقیت باید با داده‌های واقعی Search Console و ابزارهای پایش انجام شود.
