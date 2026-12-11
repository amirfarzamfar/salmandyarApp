import { Suspense } from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import Navbar from '@/components/landing/Navbar';
import Footer from '@/components/landing/Footer';
import { getPublicAdCategories, getPublicAdListings } from '@/lib/ads-api';
import { ADS_LIST_PAGE_SIZE } from '@/lib/ads';
import type { AdCategoryDto, AdListingListItemDto } from '@/types/ad';
import AdsPageClient from './AdsPageClient';

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'https://salmandyar.com';

/**
 * صفحهٔ فهرست آگهی‌ها پویا رندر می‌شود تا محتوای سئو (H1، متن اختصاصی و لینک دسته‌ها)
 * در HTML اولیه حاضر باشد و به گوگل‌بات برسد؛ نه اینکه فقط پس از اجرای JavaScript ساخته شود.
 */
export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'آگهی‌های استخدام، مراقبت و خدمات سالمندان | سالمندیار',
  description:
    'جدیدترین آگهی‌های استخدام پرستار و مراقب سالمند، درخواست مراقبت، خدمات پزشکی و پرستاری، تجهیزات پزشکی و فرصت‌های همکاری. ارتباط مستقیم و بدون واسطه با ثبت‌کننده آگهی.',
  keywords: [
    'آگهی سالمند',
    'استخدام پرستار سالمند',
    'مراقب سالمند',
    'آگهی مراقبت از سالمند',
    'خدمات پرستاری در منزل',
    'تجهیزات پزشکی سالمندان',
    'آگهی همکاری پزشکی',
    'سالمندیار آگهی',
  ],
  alternates: { canonical: '/ads' },
  openGraph: {
    title: 'آگهی‌های سالمندیار | استخدام، مراقبت و خدمات سالمندان',
    description:
      'آگهی‌های استخدام، مراقبت، خدمات درمانی و تجهیزات سالمندان — با ارتباط مستقیم و بدون واسطه با ثبت‌کننده.',
    type: 'website',
    url: '/ads',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'آگهی‌های سالمندیار',
    description: 'آگهی‌های استخدام، مراقبت، خدمات درمانی و تجهیزات سالمندان با ارتباط مستقیم.',
  },
};

const jsonLd = {
  '@context': 'https://schema.org',
  '@type': 'CollectionPage',
  name: 'آگهی‌های سالمندیار',
  description: 'پلتفرم آگهی‌های استخدام، مراقبت و خدمات سالمندان در سالمندیار',
  url: `${SITE_URL}/ads`,
  inLanguage: 'fa-IR',
  isPartOf: {
    '@type': 'WebSite',
    name: 'سالمندیار',
    url: SITE_URL,
  },
};

/** دسته‌های اصلی و فعال برای لینک‌سازی درون‌متنی (لینک‌های واقعی و قابل خزش). */
function linkableCategories(categories: AdCategoryDto[]): AdCategoryDto[] {
  const roots = categories
    .filter((category) => (category.parentId ?? null) === null && category.isActive !== false)
    .sort((a, b) => a.displayOrder - b.displayOrder);
  const primaries = roots.filter((category) => category.isPrimary);
  return (primaries.length > 0 ? primaries : roots).slice(0, 10);
}

export default async function AdsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const resolvedSearchParams = await searchParams;
  // فهرست صفحهٔ اول فقط برای URL تمیز (بدون فیلتر) در سرور واکشی می‌شود تا آگهی‌های
  // واقعی در HTML اولیه و در دسترس گوگل‌بات باشند. در URLهای فیلترشده، کلاینت طبق
  // منطق فعلی داده را می‌گیرد تا رفتار جست‌وجو/فیلتر دست‌نخورده بماند.
  const hasFilters = Object.keys(resolvedSearchParams).length > 0;

  const [categories, featuredResult, listingsResult] = await Promise.all([
    getPublicAdCategories(),
    getPublicAdListings({ isFeatured: true, pageSize: 3, sortBy: 'publishedAt', sortDescending: true }),
    hasFilters
      ? Promise.resolve(null)
      : getPublicAdListings({
          pageNumber: 1,
          pageSize: ADS_LIST_PAGE_SIZE,
          sortBy: 'publishedAt',
          sortDescending: true,
        }),
  ]);
  const categoryLinks = linkableCategories(categories);
  const featured: AdListingListItemDto[] = featuredResult?.items ?? [];
  // همان دادهٔ SSR به کلاینت منتقل می‌شود تا پس از Hydration درخواست تکراری زده نشود.
  const initialListings = listingsResult;

  return (
    <>
      <script
        type="application/ld+json"
        // eslint-disable-next-line react/no-danger
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <Navbar />
      <Suspense fallback={null}>
        <AdsPageClient
          initialCategories={categories}
          initialFeatured={featured}
          initialListings={initialListings}
        />
      </Suspense>

      {/* ============================== SEO LANDING CONTENT ============================== */}
      {/* محتوای اختصاصی و لینک‌های واقعی دسته‌ها؛ رندرشده در سمت سرور برای ایندکس‌پذیری. */}
      <section className="border-t border-slate-100 bg-slate-50/60">
        <div className="mx-auto max-w-6xl px-4 py-12">
          <h2 className="text-xl font-black text-slate-900 sm:text-2xl">
            بازار تخصصی آگهی‌های سلامت و مراقبت از سالمند
          </h2>
          <div className="mt-4 grid grid-cols-1 gap-6 lg:grid-cols-[1.6fr_1fr]">
            <div className="space-y-4 text-sm leading-8 text-slate-600">
              <p>
                سالمندیار یک بازار تخصصی برای نیازهای سالمندان است؛ جایی که خانواده‌ها، مراکز مراقبتی،
                پرستاران و مراقبان می‌توانند آگهی خود را منتشر کنند و بدون واسطه با یکدیگر ارتباط بگیرند.
                آگهی‌ها در پنج حوزهٔ اصلی دسته‌بندی شده‌اند: استخدام و فرصت‌های شغلی، مراقبت و درخواست
                نیروی درمانی، خدمات پزشکی و پرستاری، تجهیزات و ملزومات پزشکی، و فرصت‌های همکاری و مشارکت.
              </p>
              <p>
                هر آگهی پیش از انتشار توسط تیم سالمندیار بررسی می‌شود تا اطلاعات تماس و محتوای آن معتبر
                باشد. برای ارتباط، می‌توانید مستقیماً با ثبت‌کننده تماس بگیرید یا از طریق پیام‌رسان بله
                گفت‌وگو کنید؛ همچنین امکان ثبت درخواست از طریق فرم هر آگهی نیز فراهم است.
              </p>
              <p>
                آگهی‌های منتشرشده و تأییدشده در فهرست عمومی نمایش داده می‌شوند و آگهی‌های مشابه، هم‌دسته و
                هم‌شهر در صفحهٔ هر آگهی برای دسترسی سریع‌تر شما پیشنهاد می‌شوند.
              </p>
            </div>

            <nav aria-label="دسته‌بندی‌های آگهی" className="space-y-3">
              <h3 className="text-sm font-black text-slate-800">دسته‌بندی‌های اصلی</h3>
              <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-1">
                {categoryLinks.map((category) => (
                  <li key={category.id}>
                    <Link
                      href={`/ads/category/${category.slug}`}
                      className="group flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-bold text-slate-700 transition hover:border-teal-300 hover:bg-teal-50 hover:text-teal-700"
                    >
                      <span>{category.title}</span>
                      <ArrowLeft
                        size={15}
                        className="shrink-0 text-slate-300 transition group-hover:text-teal-500"
                      />
                    </Link>
                  </li>
                ))}
              </ul>
              {categoryLinks.length > 0 && (
                <p className="pt-1 text-xs text-slate-400">
                  برای مشاهدهٔ فهرست کامل، یک دسته را انتخاب کنید.
                </p>
              )}
            </nav>
          </div>
        </div>
      </section>

      <Footer />
    </>
  );
}
