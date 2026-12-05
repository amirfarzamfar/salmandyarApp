import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import { ChevronLeft } from 'lucide-react';
import { AdCard } from '@/components/ads/AdCard';
import Navbar from '@/components/landing/Navbar';
import Footer from '@/components/landing/Footer';
import { findAdCategoryBySlug, getPublicAdCategories, getPublicAdListings } from '@/lib/ads-api';
import { buildBreadcrumbList } from '@/lib/seo/ad-json-ld';
import { formatFaNumber } from '@/lib/ads';

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'https://salmandyar.com';
const PAGE_SIZE = 12;

/** صفحهٔ دسته‌بندی آگهی‌ها باید پویا رندر شود؛ چون فهرست آگهی‌ها از API بدون‌کش خوانده می‌شود. */
export const dynamic = 'force-dynamic';

function parsePage(value?: string): number {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : 1;
}

function parseSub(value?: string): number | undefined {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : undefined;
}

function buildCategoryHref(slug: string, sub?: number, page?: number): string {
  const qs = new URLSearchParams();
  if (sub) qs.set('sub', String(sub));
  if (page && page > 1) qs.set('page', String(page));
  const query = qs.toString();
  return query ? `/ads/category/${slug}?${query}` : `/ads/category/${slug}`;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const category = findAdCategoryBySlug(await getPublicAdCategories(), slug);

  if (!category) {
    return { title: 'دسته‌بندی یافت نشد | آگهی‌های سالمندیار', robots: { index: false, follow: true } };
  }

  const title = category.metaTitle || `آگهی‌های ${category.title} | سالمندیار`;
  const description =
    category.metaDescription ||
    category.description ||
    `آخرین آگهی‌های ${category.title} در سالمندیار؛ ارتباط مستقیم با ثبت‌کننده.`;

  return {
    title,
    description,
    alternates: { canonical: `/ads/category/${category.slug}` },
    openGraph: { title, description, type: 'website', url: `/ads/category/${category.slug}` },
    twitter: { card: 'summary', title, description },
  };
}

export default async function AdCategoryPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ page?: string; sub?: string }>;
}) {
  const { slug } = await params;
  const { page: pageParam, sub: subParam } = await searchParams;
  const pageNumber = parsePage(pageParam);
  const subCategoryId = parseSub(subParam);

  const categories = await getPublicAdCategories();
  const category = findAdCategoryBySlug(categories, slug);
  if (!category) notFound();

  const data = await getPublicAdListings({
    categoryId: category.id,
    subCategoryId,
    pageNumber,
    pageSize: PAGE_SIZE,
    sortBy: 'publishedAt',
    sortDescending: true,
  });

  const items = data?.items ?? [];
  const totalPages = data?.totalPages ?? 0;
  const currentPage = data?.pageNumber ?? pageNumber;
  const subCategories = (category.children ?? []).filter((child) => child.isActive !== false);

  const jsonLdBreadcrumb = buildBreadcrumbList([
    { name: 'خانه', item: `${SITE_URL}/` },
    { name: 'آگهی‌ها', item: `${SITE_URL}/ads` },
    { name: category.title, item: `${SITE_URL}/ads/category/${category.slug}` },
  ]);

  const jsonLdCollection = {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: `آگهی‌های ${category.title}`,
    description: category.metaDescription || category.description || undefined,
    url: `${SITE_URL}/ads/category/${category.slug}`,
    inLanguage: 'fa-IR',
    mainEntity: {
      '@type': 'ItemList',
      numberOfItems: items.length,
      itemListElement: items.map((item, index) => ({
        '@type': 'ListItem',
        position: index + 1,
        url: `${SITE_URL}/ads/${item.slug}`,
        name: item.title,
      })),
    },
  };

  return (
    <div dir="rtl">
      <script
        type="application/ld+json"
        // eslint-disable-next-line react/no-danger
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLdBreadcrumb) }}
      />
      <script
        type="application/ld+json"
        // eslint-disable-next-line react/no-danger
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLdCollection) }}
      />
      <Navbar />
      <div className="mx-auto max-w-6xl px-4 pb-16 pt-28 sm:pt-32">
        <nav aria-label="breadcrumb" className="mb-4 flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
          <Link href="/" className="transition hover:text-teal-600">
            خانه
          </Link>
          <span>/</span>
          <Link href="/ads" className="transition hover:text-teal-600">
            آگهی‌ها
          </Link>
          <span>/</span>
          <span className="font-bold text-slate-700">{category.title}</span>
        </nav>

        <h1 className="text-2xl font-black text-slate-900 sm:text-3xl">آگهی‌های {category.title}</h1>
        {category.description && (
          <p className="mt-2 max-w-3xl text-sm leading-relaxed text-slate-500">{category.description}</p>
        )}

        {subCategories.length > 0 && (
          <div className="mt-5 flex flex-wrap gap-2">
            <Link
              href={buildCategoryHref(category.slug)}
              className={`rounded-full border px-3 py-1.5 text-xs font-bold transition ${
                subCategoryId == null
                  ? 'border-teal-600 bg-teal-600 text-white'
                  : 'border-slate-200 bg-white text-slate-600 hover:border-teal-300 hover:bg-teal-50'
              }`}
            >
              همه
            </Link>
            {subCategories.map((child) => {
              const active = subCategoryId === child.id;
              return (
                <Link
                  key={child.id}
                  href={buildCategoryHref(category.slug, active ? undefined : child.id)}
                  className={`rounded-full border px-3 py-1.5 text-xs font-bold transition ${
                    active
                      ? 'border-teal-600 bg-teal-600 text-white'
                      : 'border-slate-200 bg-white text-slate-600 hover:border-teal-300 hover:bg-teal-50'
                  }`}
                >
                  {child.title}
                </Link>
              );
            })}
          </div>
        )}

        <div className="mt-6">
          {items.length > 0 ? (
            <>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {items.map((item) => (
                  <AdCard key={item.id} item={item} />
                ))}
              </div>

              {totalPages > 1 && (
                <div className="mt-8 flex items-center justify-center gap-3">
                  {currentPage > 1 ? (
                    <Link
                      href={buildCategoryHref(category.slug, subCategoryId, currentPage - 1)}
                      className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-bold text-slate-600 transition hover:border-teal-300 hover:bg-teal-50"
                    >
                      قبلی
                    </Link>
                  ) : (
                    <span className="rounded-xl border border-slate-100 px-4 py-2 text-sm font-bold text-slate-300">قبلی</span>
                  )}
                  <span className="text-sm font-bold text-slate-600">
                    صفحه {formatFaNumber(currentPage)} از {formatFaNumber(totalPages)}
                  </span>
                  {currentPage < totalPages ? (
                    <Link
                      href={buildCategoryHref(category.slug, subCategoryId, currentPage + 1)}
                      className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-bold text-slate-600 transition hover:border-teal-300 hover:bg-teal-50"
                    >
                      بعدی
                    </Link>
                  ) : (
                    <span className="rounded-xl border border-slate-100 px-4 py-2 text-sm font-bold text-slate-300">بعدی</span>
                  )}
                </div>
              )}
            </>
          ) : (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white py-20 text-center">
              <p className="text-base font-bold text-slate-600">آگهی‌ای یافت نشد</p>
              <p className="mt-2 text-sm text-slate-400">در این دسته‌بندی هنوز آگهی‌ای منتشر نشده است.</p>
            </div>
          )}
        </div>

        <div className="mt-10">
          <Link
            href="/ads"
            className="inline-flex items-center gap-1 text-sm font-black text-teal-600 hover:text-teal-700"
          >
            <ChevronLeft size={16} />
            بازگشت به همه آگهی‌ها
          </Link>
        </div>
      </div>
      <Footer />
    </div>
  );
}
