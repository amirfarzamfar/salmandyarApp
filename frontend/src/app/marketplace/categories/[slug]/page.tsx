import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, ChevronLeft, LayoutGrid } from 'lucide-react';
import Navbar from '@/components/landing/Navbar';
import Footer from '@/components/landing/Footer';
import { ServiceListingCard } from '@/components/marketplace/ServiceListingCard';
import { getMarketplaceCategories, getMarketplaceListings } from '@/lib/marketplace-api';
import { toFaDigits } from '@/lib/ads';
import { findMarketplaceCategoryBySlug, type MarketplaceCategoryDto } from '@/types/marketplace';

export const dynamic = 'force-dynamic';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const categories = await getMarketplaceCategories();
  const category = findMarketplaceCategoryBySlug(categories, slug);
  if (!category) return {};

  const description =
    category.metaDescription?.trim() ||
    category.description?.trim() ||
    `خدمات دستهٔ ${category.title} از ارائه‌دهندگان تأییدشده در بازار سالمندیار.`;

  return {
    title: category.metaTitle?.trim() || `${category.title} | بازار خدمات سالمندیار`,
    description,
    alternates: { canonical: `/marketplace/categories/${category.slug}` },
    openGraph: {
      title: category.metaTitle?.trim() || `${category.title} | بازار سالمندیار`,
      description,
      type: 'website',
      url: `/marketplace/categories/${category.slug}`,
    },
    robots: { index: true, follow: true },
  };
}

/** فرزندان مستقیم یک دسته (برای لینک‌سازی زیرشاخه‌ها). */
function directChildren(category: MarketplaceCategoryDto): MarketplaceCategoryDto[] {
  return (category.children ?? []).sort((a, b) => a.displayOrder - b.displayOrder);
}

export default async function MarketplaceCategoryPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const categories = await getMarketplaceCategories();
  const category = findMarketplaceCategoryBySlug(categories, slug);
  if (!category) notFound();

  const listings = await getMarketplaceListings({ categorySlug: category.slug, pageSize: 12 });
  const children = directChildren(category);
  const items = listings?.items ?? [];

  return (
    <div dir="rtl">
      <Navbar />

      {/* ============================== HERO ============================== */}
      <section className="relative mt-16 overflow-hidden bg-gradient-to-br from-teal-800 via-teal-700 to-emerald-600 text-white">
        <div className="relative mx-auto max-w-6xl px-4 pb-12 pt-8 sm:pt-10">
          <nav aria-label="breadcrumb" className="flex flex-wrap items-center gap-1.5 text-xs text-teal-100/80">
            <Link href="/" className="transition hover:text-white">خانه</Link>
            <span>/</span>
            <Link href="/marketplace" className="transition hover:text-white">بازار خدمات</Link>
            <span>/</span>
            <span className="text-white/90">{category.title}</span>
          </nav>
          <h1 className="mt-4 text-2xl font-black leading-relaxed sm:text-4xl">خدمات {category.title}</h1>
          {category.description && (
            <p className="mt-3 max-w-2xl text-sm leading-7 text-teal-50/90">{category.description}</p>
          )}
          <p className="mt-3 text-xs font-bold text-teal-100/80">
            {toFaDigits(category.publishedListingCount)} خدمت منتشرشده در این دسته
          </p>
        </div>
      </section>

      {/* ============================== SUBCATEGORIES ============================== */}
      {children.length > 0 && (
        <section className="mx-auto max-w-6xl px-4 pt-8">
          <div className="mb-4 flex items-center gap-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-50 text-teal-600">
              <LayoutGrid size={18} />
            </span>
            <h2 className="text-base font-black text-slate-900">زیرشاخه‌های {category.title}</h2>
          </div>
          <div className="flex flex-wrap gap-2">
            {children.map((child) => (
              <Link
                key={child.id}
                href={`/marketplace/categories/${child.slug}`}
                className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-4 py-2 text-sm font-bold text-slate-600 transition hover:border-teal-300 hover:bg-teal-50 hover:text-teal-700"
              >
                {child.title}
                <span className="text-[11px] text-slate-400">({toFaDigits(child.publishedListingCount)})</span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* ============================== LISTINGS ============================== */}
      <section className="mx-auto max-w-6xl px-4 py-8">
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="text-lg font-black text-slate-900">خدمات این دسته</h2>
          <Link
            href={`/marketplace/listings?categorySlug=${encodeURIComponent(category.slug)}`}
            className="text-sm font-bold text-teal-600 hover:text-teal-700"
          >
            جست‌وجوی پیشرفته
          </Link>
        </div>

        {items.length > 0 ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((item) => (
              <ServiceListingCard key={item.id} item={item} />
            ))}
          </div>
        ) : (
          <div className="rounded-3xl border border-dashed border-slate-300 bg-white py-16 text-center">
            <p className="text-base font-black text-slate-700">هنوز خدمتی در این دسته منتشر نشده است</p>
            <Link
              href="/marketplace"
              className="mt-4 inline-flex items-center gap-1.5 text-sm font-black text-teal-600 hover:text-teal-700"
            >
              بازگشت به بازار خدمات
              <ArrowLeft size={15} />
            </Link>
          </div>
        )}

        <div className="mt-10">
          <Link
            href="/marketplace"
            className="inline-flex items-center gap-1 text-sm font-black text-teal-600 hover:text-teal-700"
          >
            <ChevronLeft size={16} />
            بازگشت به صفحهٔ بازار خدمات
          </Link>
        </div>
      </section>

      <Footer />
    </div>
  );
}
