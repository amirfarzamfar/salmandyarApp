import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import DOMPurify from 'isomorphic-dompurify';
import { ChevronLeft, Layers, MapPin, MessageSquare, PlusCircle, Sparkles } from 'lucide-react';
import { AdCard } from '@/components/ads/AdCard';
import AdLandingBlocks from '@/components/ads/AdLandingBlocks';
import Navbar from '@/components/landing/Navbar';
import Footer from '@/components/landing/Footer';
import {
  buildAdCategoryPath,
  findAdCategoryBySlug,
  findAdCategoryParent,
  getPublicAdCategories,
  getPublicAdListings,
} from '@/lib/ads-api';
import { getFaqs } from '@/lib/content-api';
import { buildBreadcrumbList } from '@/lib/seo/ad-json-ld';
import { buildAdPath, formatFaNumber } from '@/lib/ads';
import type { AdCategoryCityDto, AdCategoryDto } from '@/types/ad';
import type { FAQItem } from '@/lib/types/content';

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'https://salmandyarapp.ir';
const PAGE_SIZE = 12;

export interface AdCategoryPageSearchParams {
  page?: string;
  city?: string;
  sub?: string;
}

export const adCategoryPageDynamic = 'force-dynamic';

function parsePage(value?: string): number {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : 1;
}

function decodeParam(value: string): string {
  const raw = (value || '').trim();
  if (!raw) return '';
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
}

/** پاک‌سازی HTML محتوای ذخیره‌شده در CMS پیش از نمایش (ضد XSS). */
function sanitizeHtml(html?: string | null): string {
  if (!html) return '';
  return DOMPurify.sanitize(html, { ADD_ATTR: ['target', 'rel'], ADD_TAGS: ['iframe'] });
}

/**
 * Canonical فقط از مسیر نسبی یا دامنهٔ رسمی سایت (SITE_URL) پذیرفته می‌شود
 * تا از ساخت Canonical جعلی از Host دلخواه کاربر (Host Header Injection) جلوگیری شود.
 */
function resolveCanonical(category: AdCategoryDto, fallbackPath: string): string {
  const raw = category.canonicalUrl?.trim();
  if (raw && (raw.startsWith('/') || raw.startsWith(SITE_URL))) return raw;
  return fallbackPath;
}

/** فیلد H1 صفحه از CMS خوانده می‌شود و در صورت خالی بودن، عنوان متناسب تولید می‌شود. */
function resolveH1(category: AdCategoryDto): string {
  return category.h1?.trim() || `آگهی‌های ${category.title}`;
}

/** یافتن شهر بر اساس نامک در میان شهرهای دسته و والد آن. */
function resolveCityEntry(
  category: AdCategoryDto,
  parent: AdCategoryDto | null,
  cityParam?: string,
): AdCategoryCityDto | null {
  if (!cityParam) return null;
  const target = decodeParam(cityParam);
  const pool: AdCategoryCityDto[] = [
    ...(category.cities ?? []),
    ...(parent?.cities ?? []),
  ];
  return (
    pool.find(
      (c) => c.isActive !== false && (c.citySlug === cityParam || c.citySlug === target),
    ) ?? null
  );
}

/** ساخت آدرس صفحهٔ دسته با حفظ فیلتر شهر و صفحه‌بندی. */
function buildCategoryHref(
  category: AdCategoryDto,
  categories: AdCategoryDto[],
  opts: { citySlug?: string; page?: number } = {},
): string {
  const base = buildAdCategoryPath(categories, category);
  const qs = new URLSearchParams();
  if (opts.citySlug) qs.set('city', opts.citySlug);
  if (opts.page && opts.page > 1) qs.set('page', String(opts.page));
  const query = qs.toString();
  return query ? `${base}?${query}` : base;
}

export async function buildAdCategoryMetadata(categorySlug: string): Promise<Metadata> {
  const categories = await getPublicAdCategories();
  const category = findAdCategoryBySlug(categories, categorySlug);

  if (!category) {
    return { title: 'دسته‌بندی یافت نشد', robots: { index: false, follow: true } };
  }

  const path = buildAdCategoryPath(categories, category);
  const title = category.metaTitle || `آگهی‌های ${category.title}`;
  const description =
    category.metaDescription ||
    category.description ||
    `آخرین آگهی‌های ${category.title} در سالمندیار؛ ارتباط مستقیم با ثبت‌کننده.`;
  const canonical = resolveCanonical(category, path);
  // صفحه فقط زمانی اجازهٔ ایندکس دارد که هم منتشرشده و هم در CMS برای ایندکس علامت‌خورده باشد.
  const indexable = category.isPublished !== false && category.isIndexable !== false;
  const ogImage = category.ogImageUrl || category.coverImageUrl;

  return {
    title,
    description,
    alternates: { canonical },
    robots: { index: indexable, follow: true },
    openGraph: {
      title: category.ogTitle || title,
      description: category.ogDescription || description,
      type: 'website',
      url: canonical,
      ...(ogImage ? { images: [{ url: ogImage }] } : {}),
    },
    twitter: { card: 'summary', title: category.ogTitle || title, description },
  };
}

export default async function AdCategoryPageView({
  categorySlug,
  searchParams = {},
}: {
  categorySlug: string;
  searchParams?: AdCategoryPageSearchParams;
}) {
  const pageNumber = parsePage(searchParams.page);

  const categories = await getPublicAdCategories();
  const category = findAdCategoryBySlug(categories, categorySlug);
  if (!category) notFound();

  const parent = findAdCategoryParent(categories, category);
  const root = parent ?? category;
  const cityEntry = resolveCityEntry(category, parent, searchParams.city);

  const [data, faqs] = await Promise.all([
    getPublicAdListings({
      categoryId: root.id,
      subCategoryId: parent ? category.id : undefined,
      cityId: cityEntry?.cityId,
      pageNumber,
      pageSize: PAGE_SIZE,
      sortBy: 'publishedAt',
      sortDescending: true,
    }),
    getFaqs('adcategory', category.id),
  ]);

  const items = data?.items ?? [];
  const totalPages = data?.totalPages ?? 0;
  const currentPage = data?.pageNumber ?? pageNumber;
  const subCategories = (category.children ?? []).filter((child) => child.isActive !== false);
  const activeFaqs = faqs.filter((faq) => (faq.question ?? '').trim().length > 0);
  // شهرها معمولاً به دستهٔ والد متصل‌اند؛ برای صفحهٔ زیردسته نیز همان فهرست نمایش داده می‌شود.
  const citySource = (category.cities ?? []).length > 0 ? category.cities ?? [] : root.cities ?? [];
  const categoryCities = citySource.filter((c) => c.isActive !== false);

  // دسته‌های مرتبط: خواهر/برادرهای همان سطح (لینک‌سازی داخلی موضوعی).
  const siblings: AdCategoryDto[] = parent
    ? (parent.children ?? []).filter((c) => c.isActive !== false && c.id !== category.id)
    : categories.filter((c) => c.isActive !== false && c.id !== category.id);
  const relatedCategories = siblings.slice(0, 8);

  const canonicalPath = buildAdCategoryPath(categories, category);
  const introHtml = sanitizeHtml(category.introHtml);
  const contentHtml = sanitizeHtml(category.contentHtml);
  const outroHtml = sanitizeHtml(category.outroHtml);

  const breadcrumbEntries = [
    { name: 'خانه', item: `${SITE_URL}/` },
    { name: 'آگهی‌ها', item: `${SITE_URL}/ads` },
    ...(parent ? [{ name: parent.title, item: `${SITE_URL}${buildAdCategoryPath(categories, parent)}` }] : []),
    { name: category.title, item: `${SITE_URL}${canonicalPath}` },
  ];
  const jsonLdBreadcrumb = buildBreadcrumbList(breadcrumbEntries);

  const jsonLdCollection = {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: `آگهی‌های ${category.title}`,
    description: category.metaDescription || category.description || undefined,
    url: `${SITE_URL}${canonicalPath}`,
    inLanguage: 'fa-IR',
    ...(category.coverImageUrl
      ? { primaryImageOfPage: { '@type': 'ImageObject', url: category.coverImageUrl } }
      : {}),
    mainEntity: {
      '@type': 'ItemList',
      numberOfItems: items.length,
      itemListElement: items.map((item, index) => ({
        '@type': 'ListItem',
        position: index + 1,
        url: `${SITE_URL}${buildAdPath(item.slug, item.cityEnglishSlug)}`,
        name: item.title,
      })),
    },
  };

  const jsonLdOrganization = {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: 'سالمندیار',
    url: SITE_URL,
    areaServed: 'IR',
  };

  // FAQPage فقط از سوال‌های واقعی و قابل‌مشاهدهٔ همین صفحه ساخته می‌شود.
  const jsonLdFaq =
    activeFaqs.length > 0
      ? {
          '@context': 'https://schema.org',
          '@type': 'FAQPage',
          mainEntity: activeFaqs.map((faq: FAQItem) => ({
            '@type': 'Question',
            name: faq.question,
            acceptedAnswer: { '@type': 'Answer', text: faq.answer },
          })),
        }
      : null;

  const accent = category.colorHex?.trim() || undefined;
  const showSubCategories = category.showSubCategories !== false;
  const showListingCount = category.showListingCount !== false;
  const faqTitle = category.faqSectionTitle?.trim() || 'سوالات متداول';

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
      <script
        type="application/ld+json"
        // eslint-disable-next-line react/no-danger
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLdOrganization) }}
      />
      {jsonLdFaq ? (
        <script
          type="application/ld+json"
          // eslint-disable-next-line react/no-danger
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLdFaq) }}
        />
      ) : null}
      <Navbar />
      <div className="mx-auto max-w-6xl px-4 pb-16 pt-28 sm:pt-32">
        <nav
          aria-label="breadcrumb"
          className="mb-4 hidden flex-wrap items-center gap-1.5 text-xs text-slate-500 sm:flex"
        >
          <Link href="/" className="transition hover:text-teal-600">
            خانه
          </Link>
          <span>/</span>
          <Link href="/ads" className="transition hover:text-teal-600">
            آگهی‌ها
          </Link>
          {parent ? (
            <>
              <span>/</span>
              <Link
                href={buildAdCategoryPath(categories, parent)}
                className="transition hover:text-teal-600"
              >
                {parent.title}
              </Link>
            </>
          ) : null}
          <span>/</span>
          <span className="font-bold text-slate-700">{category.title}</span>
        </nav>

        {category.coverImageUrl ? (
          <div className="mb-6 overflow-hidden rounded-3xl border border-slate-200/80 bg-slate-100">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={category.coverImageUrl}
              alt={category.coverImageAlt || category.title}
              className="h-40 w-full object-cover sm:h-56"
            />
          </div>
        ) : null}

        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-2xl font-black text-slate-900 sm:text-3xl">{resolveH1(category)}</h1>
          {category.isFeatured ? (
            <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-black text-amber-700">
              <Sparkles size={12} />
              ویژه
            </span>
          ) : null}
          {showListingCount ? (
            <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-xs font-bold text-slate-600">
              {formatFaNumber(category.activeListingCount)} آگهی فعال
            </span>
          ) : null}
        </div>

        {category.description && (
          <p className="mt-2 max-w-3xl text-sm leading-relaxed text-slate-500">{category.description}</p>
        )}

        {categoryCities.length > 0 && (
          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            <MapPin size={15} className="text-teal-500" />
            <span className="text-xs font-bold text-slate-600">مناطق تحت پوشش:</span>
            {categoryCities.map((c) => {
              const active = cityEntry?.cityId === c.cityId;
              return (
                <Link
                  key={c.cityId}
                  href={buildCategoryHref(category, categories, {
                    citySlug: active ? undefined : c.citySlug,
                  })}
                  className={`rounded-full border px-3 py-1 text-xs font-bold transition ${
                    active
                      ? 'border-teal-600 bg-teal-600 text-white'
                      : 'border-slate-200 bg-white text-slate-600 hover:border-teal-300 hover:bg-teal-50'
                  }`}
                >
                  {c.cityName}
                </Link>
              );
            })}
          </div>
        )}

        {showSubCategories && subCategories.length > 0 && (
          <div className="mt-6">
            <h2 className="mb-3 flex items-center gap-2 text-base font-black text-slate-800">
              <Layers size={18} className="text-teal-500" />
              زیردسته‌ها
            </h2>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              {subCategories.map((child) => (
                <Link
                  key={child.id}
                  href={buildCategoryHref(child, categories, { citySlug: cityEntry?.citySlug })}
                  className="group flex flex-col gap-1 rounded-2xl border border-slate-200 bg-white p-3 shadow-[0_2px_16px_-12px_rgba(15,23,42,0.25)] transition hover:-translate-y-0.5 hover:border-teal-300 hover:shadow-md"
                >
                  <span className="text-sm font-bold text-slate-800 group-hover:text-teal-700">
                    {child.title}
                  </span>
                  {showListingCount ? (
                    <span className="text-[11px] font-medium text-slate-400">
                      {formatFaNumber(child.activeListingCount)} آگهی
                    </span>
                  ) : null}
                </Link>
              ))}
            </div>
          </div>
        )}

        {introHtml ? (
          <div
            className="richtext-content mt-6 max-w-none text-sm leading-8 text-slate-700"
            // eslint-disable-next-line react/no-danger
            dangerouslySetInnerHTML={{ __html: introHtml }}
          />
        ) : null}

        {accent ? <div className="mt-6 h-1 w-24 rounded-full" style={{ backgroundColor: accent }} aria-hidden /> : null}

        <div className="mt-6">
          {items.length > 0 ? (
            <>
              <div className="space-y-3">
                {items.map((item) => (
                  <AdCard key={item.id} item={item} variant="list" />
                ))}
              </div>

              {totalPages > 1 && (
                <div className="mt-8 flex items-center justify-center gap-3">
                  {currentPage > 1 ? (
                    <Link
                      href={buildCategoryHref(category, categories, {
                        citySlug: cityEntry?.citySlug,
                        page: currentPage - 1,
                      })}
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
                      href={buildCategoryHref(category, categories, {
                        citySlug: cityEntry?.citySlug,
                        page: currentPage + 1,
                      })}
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
              <p className="mt-2 text-sm text-slate-400">
                {cityEntry
                  ? `در «${cityEntry.cityName}» برای این دسته هنوز آگهی‌ای منتشر نشده است.`
                  : 'در این دسته‌بندی هنوز آگهی‌ای منتشر نشده است.'}
              </p>
            </div>
          )}
        </div>

        {contentHtml ? (
          <div
            className="richtext-content mt-10 max-w-none text-sm leading-8 text-slate-700"
            // eslint-disable-next-line react/no-danger
            dangerouslySetInnerHTML={{ __html: contentHtml }}
          />
        ) : null}

        {outroHtml ? (
          <div
            className="richtext-content mt-6 max-w-none text-sm leading-8 text-slate-700"
            // eslint-disable-next-line react/no-danger
            dangerouslySetInnerHTML={{ __html: outroHtml }}
          />
        ) : null}

        <AdLandingBlocks blocks={category.landingBlocks} />

        {activeFaqs.length > 0 && (
          <section aria-label="سوالات متداول" className="mt-12">
            <h2 className="flex items-center gap-2 text-xl font-black text-slate-900">
              <MessageSquare size={22} className="text-teal-500" />
              {faqTitle}
            </h2>
            <div className="mt-4 space-y-3">
              {activeFaqs.map((faq, index) => (
                <details
                  key={faq.id ?? index}
                  className="group overflow-hidden rounded-2xl border border-slate-200/80 bg-white transition-all open:border-teal-200 open:shadow-sm"
                >
                  <summary className="flex cursor-pointer items-center justify-between gap-4 p-4 text-sm font-bold text-slate-800 marker:content-[''] sm:p-5">
                    <span className="leading-7">{faq.question}</span>
                    <span className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-full bg-teal-50 text-xs text-teal-600 transition-transform group-open:rotate-45 group-open:bg-teal-500 group-open:text-white">
                      +
                    </span>
                  </summary>
                  <div className="border-t border-slate-100 px-4 pb-5 pt-4 text-sm leading-8 text-slate-600 sm:px-5">
                    {faq.answer}
                  </div>
                </details>
              ))}
            </div>
          </section>
        )}

        {relatedCategories.length > 0 && (
          <section className="mt-12">
            <h2 className="mb-4 text-lg font-black text-slate-900">دسته‌های مرتبط</h2>
            <div className="flex flex-wrap gap-2">
              {relatedCategories.map((rel) => (
                <Link
                  key={rel.id}
                  href={buildAdCategoryPath(categories, rel)}
                  className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-600 transition hover:border-teal-300 hover:bg-teal-50 hover:text-teal-700"
                >
                  {rel.title}
                </Link>
              ))}
            </div>
          </section>
        )}

        <section className="mt-12 overflow-hidden rounded-3xl border border-teal-100 bg-gradient-to-l from-teal-50 to-emerald-50 p-6 text-center sm:p-8">
          <h2 className="text-lg font-black text-slate-800">آگهی خود را در «{category.title}» ثبت کنید</h2>
          <p className="mx-auto mt-2 max-w-2xl text-sm leading-7 text-slate-600">
            اگر در این حوزه خدمت یا فرصتی دارید، آگهی خود را رایگان ثبت کنید تا کاربران مرتبط آن را ببینند.
          </p>
          <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/dashboard/admin/ads/listings/create"
              className="inline-flex items-center gap-2 rounded-full bg-teal-600 px-5 py-2.5 text-sm font-black text-white shadow-md transition hover:-translate-y-0.5 hover:bg-teal-700"
            >
              <PlusCircle size={17} />
              ثبت آگهی
            </Link>
            <Link
              href="/ads"
              className="inline-flex items-center gap-1 text-sm font-black text-teal-700 hover:text-teal-800"
            >
              <ChevronLeft size={16} />
              مشاهده همه آگهی‌ها
            </Link>
          </div>
        </section>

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
