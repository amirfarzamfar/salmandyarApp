import type { Metadata } from 'next';
import Link from 'next/link';
import {
  ArrowLeft,
  BadgeCheck,
  Building2,
  LayoutGrid,
  ListChecks,
  Search,
  ShieldCheck,
  Sparkles,
  UserRound,
  Zap,
} from 'lucide-react';
import Navbar from '@/components/landing/Navbar';
import Footer from '@/components/landing/Footer';
import { ServiceListingCard } from '@/components/marketplace/ServiceListingCard';
import { getMarketplaceHome, getMarketplaceCategories } from '@/lib/marketplace-api';
import { toFaDigits } from '@/lib/ads';
import type { MarketplaceCategoryDto } from '@/types/marketplace';

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'https://salmandyar.com';

/** صفحهٔ اصلی بازار پویا رندر می‌شود تا محتوای سئو و لینک دسته‌ها در HTML اولیه حاضر باشد. */
export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'بازار خدمات سلامت و مراقبت سالمندان | سالمندیار',
  description:
    'بازار اعتبارسنجی‌شده خدمات سلامت و مراقبت سالمندان: جست‌وجوی خدمات پرستاری در منزل، مراقبت، توان‌بخشی و خدمات مراکز، همراه با ارائه‌دهندگان تأییدشده و قیمت شفاف.',
  keywords: [
    'بازار خدمات سالمندان',
    'خدمات پرستاری در منزل',
    'مراقبت از سالمند',
    'مرکز مراقبت سالمندان',
    'خدمات توان‌بخشی سالمند',
    'سالمندیار',
  ],
  alternates: { canonical: '/marketplace' },
  openGraph: {
    title: 'بازار خدمات سلامت سالمندیار',
    description: 'خدمات مراقبت و سلامت سالمندان از ارائه‌دهندگان اعتبارسنجی‌شده — با قیمت شفاف.',
    type: 'website',
    url: '/marketplace',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'بازار خدمات سلامت سالمندیار',
    description: 'خدمات مراقبت و سلامت سالمندان از ارائه‌دهندگان تأییدشده.',
  },
};

const jsonLd = {
  '@context': 'https://schema.org',
  '@type': 'CollectionPage',
  name: 'بازار خدمات سلامت سالمندیار',
  description: 'بازار خدمات اعتبارسنجی‌شده سلامت و مراقبت سالمندان',
  url: `${SITE_URL}/marketplace`,
  inLanguage: 'fa-IR',
  isPartOf: { '@type': 'WebSite', name: 'سالمندیار', url: SITE_URL },
};

function rootCategories(categories: MarketplaceCategoryDto[]): MarketplaceCategoryDto[] {
  return categories
    .filter((category) => (category.parentId ?? null) === null && category.isActive !== false)
    .sort((a, b) => a.displayOrder - b.displayOrder)
    .slice(0, 12);
}

export default async function MarketplacePage() {
  const [home, categories] = await Promise.all([getMarketplaceHome(), getMarketplaceCategories()]);
  const roots = rootCategories(categories.length > 0 ? categories : home.categories);

  const stats = [
    { icon: LayoutGrid, label: 'خدمت منتشرشده', value: home.stats.publishedListingsCount },
    { icon: BadgeCheck, label: 'ارائه‌دهنده تأییدشده', value: home.stats.verifiedProvidersCount },
    { icon: ListChecks, label: 'دستهٔ خدمات', value: home.stats.categoriesCount },
  ];

  return (
    <>
      <script
        type="application/ld+json"
        // eslint-disable-next-line react/no-danger
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <Navbar />

      {/* ============================== HERO ============================== */}
      <section className="relative mt-16 overflow-hidden bg-gradient-to-br from-teal-800 via-teal-700 to-emerald-600 text-white">
        <div className="pointer-events-none absolute inset-0 opacity-[0.15]" aria-hidden>
          <div className="absolute -right-24 -top-24 h-72 w-72 rounded-full bg-white blur-3xl" />
          <div className="absolute -bottom-32 left-10 h-80 w-80 rounded-full bg-emerald-300 blur-3xl" />
        </div>
        <div className="relative mx-auto max-w-6xl px-4 pb-12 pt-12 sm:pb-16 sm:pt-16">
          <span className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/10 px-3.5 py-1.5 text-xs font-bold text-teal-50 backdrop-blur">
            <Sparkles size={14} />
            بازار اعتبارسنجی‌شدهٔ خدمات سلامت سالمندان
          </span>

          <h1 className="mt-5 max-w-3xl text-3xl font-black leading-[1.25] sm:text-5xl">
            بازار خدمات مراقبت و سلامت سالمندان
            <span className="mt-2 block text-lg font-bold text-teal-100 sm:text-2xl">
              ارائه‌دهندگان تأییدشده، قیمت شفاف و ثبت درخواست آنلاین
            </span>
          </h1>

          <p className="mt-4 max-w-2xl text-sm leading-7 text-teal-50/90 sm:text-base">
            خدمت مورد نیاز خود را جست‌وجو کنید و از میان ارائه‌دهندگان فردی و مراکز تأییدشده انتخاب کنید؛
            سپس درخواست خود را ثبت کنید تا با شما هماهنگ شود.
          </p>

          {/* فرم جست‌وجو (بدون نیاز به JS) */}
          <form action="/marketplace/listings" method="get" className="mt-7 max-w-3xl">
            <div className="flex flex-col gap-2 rounded-2xl border border-white/20 bg-white/95 p-2 shadow-2xl shadow-teal-950/20 backdrop-blur sm:flex-row sm:items-center">
              <div className="flex flex-1 items-center gap-2 px-2">
                <Search size={18} className="shrink-0 text-teal-600" />
                <input
                  name="search"
                  placeholder="چه خدمتی نیاز دارید؟ (مثلاً پرستار در منزل)"
                  className="h-11 w-full bg-transparent text-sm text-slate-800 outline-none placeholder:text-slate-400"
                />
              </div>
              <button
                type="submit"
                className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-full bg-teal-600 px-6 text-sm font-black text-white shadow-md transition hover:bg-teal-700"
              >
                <Search size={16} />
                جست‌وجو
              </button>
            </div>
          </form>

          <div className="mt-8 grid max-w-2xl grid-cols-3 gap-3">
            {stats.map((stat) => (
              <div
                key={stat.label}
                className="rounded-2xl border border-white/15 bg-white/10 px-3 py-3 text-center backdrop-blur"
              >
                <stat.icon size={16} className="mx-auto text-teal-100" />
                <p className="mt-1.5 text-lg font-black leading-none">{toFaDigits(stat.value)}</p>
                <p className="mt-1 text-[11px] font-medium text-teal-100/80">{stat.label}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ============================== CATEGORIES ============================== */}
      {roots.length > 0 && (
        <section className="mx-auto max-w-6xl px-4 pt-12">
          <div className="mb-5 flex items-center gap-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-50 text-teal-600">
              <LayoutGrid size={18} />
            </span>
            <div>
              <h2 className="text-lg font-black text-slate-900">دسته‌بندی خدمات</h2>
              <p className="text-xs text-slate-500">خدمت مورد نظر خود را در دستهٔ مناسب پیدا کنید</p>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {roots.map((category) => (
              <Link
                key={category.id}
                href={`/marketplace/categories/${category.slug}`}
                className="group flex flex-col gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-4 shadow-sm transition hover:-translate-y-1 hover:border-teal-300 hover:shadow-lg"
              >
                <span className="text-[14px] font-black leading-6 text-slate-800 group-hover:text-teal-700">
                  {category.title}
                </span>
                <span className="text-[11px] font-bold text-slate-400">
                  {toFaDigits(category.publishedListingCount)} خدمت
                </span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* ============================== FEATURED ============================== */}
      {home.featuredListings.length > 0 && (
        <section className="mx-auto max-w-6xl px-4 pt-12">
          <div className="mb-4 flex items-center gap-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-amber-400 to-orange-500 text-white shadow">
              <Zap size={17} fill="currentColor" />
            </span>
            <div>
              <h2 className="text-lg font-black text-slate-900">خدمات ویژه</h2>
              <p className="text-xs text-slate-500">منتخب تیم سالمندیار</p>
            </div>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {home.featuredListings.map((item) => (
              <ServiceListingCard key={item.id} item={item} />
            ))}
          </div>
        </section>
      )}

      {/* ============================== LATEST ============================== */}
      {home.latestListings.length > 0 && (
        <section className="mx-auto max-w-6xl px-4 pt-12">
          <div className="mb-4 flex items-end justify-between gap-3">
            <h2 className="text-lg font-black text-slate-900">جدیدترین خدمات</h2>
            <Link
              href="/marketplace/listings"
              className="text-sm font-bold text-teal-600 hover:text-teal-700"
            >
              مشاهده همه
            </Link>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {home.latestListings.map((item) => (
              <ServiceListingCard key={item.id} item={item} />
            ))}
          </div>
        </section>
      )}

      {/* ============================== TRUST STRIP ============================== */}
      <section className="mx-auto max-w-6xl px-4 pb-14 pt-12">
        <div className="grid grid-cols-1 gap-4 rounded-3xl border border-slate-200 bg-gradient-to-br from-slate-50 to-white p-6 sm:grid-cols-3">
          {[
            {
              icon: ShieldCheck,
              title: 'ارائه‌دهندگان اعتبارسنجی‌شده',
              desc: 'احراز هویت و صلاحیت حرفه‌ای ارائه‌دهندگان پیش از نمایش خدمات بررسی می‌شود.',
            },
            {
              icon: UserRound,
              title: 'فردی و سازمانی',
              desc: 'از پرستار و مراقب فردی تا مراکز و سازمان‌های خدمات سلامت.',
            },
            {
              icon: Building2,
              title: 'قیمت و شرایط شفاف',
              desc: 'مدل قیمت‌گذاری، حوزهٔ پوشش و شرایط هر خدمت پیش از ثبت درخواست مشخص است.',
            },
          ].map((item) => (
            <div key={item.title} className="flex items-start gap-3">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-teal-50 text-teal-600">
                <item.icon size={20} />
              </span>
              <div>
                <p className="text-sm font-black text-slate-800">{item.title}</p>
                <p className="mt-1 text-xs leading-6 text-slate-500">{item.desc}</p>
              </div>
            </div>
          ))}
        </div>

        {/* محتوای اختصاصی سئو و لینک‌های واقعی دسته‌ها */}
        <div className="mt-10 grid grid-cols-1 gap-6 lg:grid-cols-[1.6fr_1fr]">
          <div className="space-y-4 text-sm leading-8 text-slate-600">
            <h3 className="text-base font-black text-slate-900">بازار خدمات سالمندیار چیست؟</h3>
            <p>
              بازار خدمات سالمندیار فضایی است که در آن خانواده‌ها می‌توانند خدمات موردنیاز سالمند خود را
              در دسته‌های تخصصی جست‌وجو کنند و از میان ارائه‌دهندگان فردی و مراکز تأییدشده انتخاب کنند.
              هر ارائه‌دهنده پیش از انتشار خدمات توسط تیم سالمندیار از نظر احراز هویت و صلاحیت حرفه‌ای
              بررسی می‌شود تا انتخابی مطمئن داشته باشید.
            </p>
            <p>
              برای هر خدمت، مدل قیمت‌گذاری، حوزهٔ پوشش و شرایط ارائه به‌صورت شفاف مشخص شده است. پس از
              انتخاب خدمت، می‌توانید درخواست خود را ثبت کنید تا با شما هماهنگ شود.
            </p>
          </div>
          <nav aria-label="دسته‌بندی‌های بازار" className="space-y-3">
            <h3 className="text-sm font-black text-slate-800">دسته‌بندی‌های اصلی</h3>
            <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-1">
              {roots.slice(0, 10).map((category) => (
                <li key={category.id}>
                  <Link
                    href={`/marketplace/categories/${category.slug}`}
                    className="group flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-bold text-slate-700 transition hover:border-teal-300 hover:bg-teal-50 hover:text-teal-700"
                  >
                    <span>{category.title}</span>
                    <ArrowLeft size={15} className="shrink-0 text-slate-300 transition group-hover:text-teal-500" />
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>
      </section>

      <Footer />
    </>
  );
}
