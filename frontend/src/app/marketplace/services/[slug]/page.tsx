import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import {
  BadgeCheck,
  Building2,
  Calendar,
  ChevronLeft,
  Clock,
  MapPin,
  ScrollText,
  ShieldCheck,
  Sparkles,
  Star,
  UserRound,
} from 'lucide-react';
import Navbar from '@/components/landing/Navbar';
import Footer from '@/components/landing/Footer';
import { Button } from '@/components/ui/Button';
import { ServiceListingCard } from '@/components/marketplace/ServiceListingCard';
import { MarketplaceViewTracker } from '@/components/marketplace/MarketplaceViewTracker';
import { getMarketplaceListingBySlug } from '@/lib/marketplace-api';
import { buildBreadcrumbList, type JsonLdObject } from '@/lib/seo/ad-json-ld';
import { formatFaDate, formatFaNumber, toFaDigits } from '@/lib/ads';
import {
  MarketplaceProviderKind,
  MarketplacePricingModel,
  MarketplacePricingModelLabels,
  marketplacePriceLabel,
  type ServiceListingPublicDetailDto,
} from '@/types/marketplace';

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'https://salmandyar.com';

export const dynamic = 'force-dynamic';

function buildMetaDescription(detail: ServiceListingPublicDetailDto): string {
  const raw = (detail.summary?.trim() || detail.description || '').replace(/\s+/g, ' ').trim();
  if (!raw) return `خدمت ${detail.categoryTitle} از ${detail.providerDisplayName} در بازار سالمندیار`;
  return raw.length > 160 ? `${raw.slice(0, 157)}...` : raw;
}

/** داده‌ی ساختاریافتهٔ خدمت (Schema.org/Service) بر پایهٔ فیلدهای واقعی همان خدمت. */
function buildListingJsonLd(detail: ServiceListingPublicDetailDto): JsonLdObject {
  const isOrg = detail.providerKind === MarketplaceProviderKind.Organization;
  const url = `${SITE_URL}/marketplace/services/${detail.slug}`;
  const provider: JsonLdObject = {
    '@context': 'https://schema.org',
    '@type': isOrg ? 'Organization' : 'Person',
    name: detail.providerDisplayName,
    ...(detail.providerSlug ? { url: `${SITE_URL}/marketplace/providers/${detail.providerSlug}` } : {}),
  };
  return {
    '@context': 'https://schema.org',
    '@type': 'Service',
    name: detail.title,
    description: detail.description || detail.summary || detail.title,
    serviceType: detail.categoryTitle || 'خدمات سلامت و مراقبت سالمندان',
    provider,
    url,
    areaServed: {
      '@type': 'City',
      name: detail.city?.trim() || detail.province?.trim() || 'ایران',
    },
    ...(detail.baseAmount != null && detail.pricingModel !== MarketplacePricingModel.Negotiable
      ? {
          offers: {
            '@type': 'Offer',
            url,
            priceCurrency: 'IRR',
            // مبلغ در بک‌اند تومان ذخیره می‌شود؛ برای دقت واحد پول (ریال) در ده ضرب می‌شود.
            price: detail.baseAmount * 10,
          },
        }
      : {}),
  };
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const result = await getMarketplaceListingBySlug(slug);
  if (result.kind === 'notFound') return {};

  const detail = result.data;
  const description = buildMetaDescription(detail);
  return {
    title: `${detail.title} | بازار خدمات سالمندیار`,
    description,
    keywords: [detail.title, detail.categoryTitle, detail.providerDisplayName, detail.city, detail.province].filter(
      (value): value is string => Boolean(value && value.trim()),
    ),
    alternates: { canonical: `/marketplace/services/${detail.slug}` },
    openGraph: {
      title: `${detail.title} | بازار خدمات سالمندیار`,
      description,
      type: 'article',
      url: `/marketplace/services/${detail.slug}`,
      siteName: 'سالمندیار',
      locale: 'fa_IR',
      ...(detail.publishedAt ? { publishedTime: detail.publishedAt } : {}),
    },
    twitter: { card: 'summary_large_image', title: detail.title, description },
    robots: { index: true, follow: true },
  };
}

function SectionCard({
  icon: Icon,
  title,
  children,
}: {
  icon: typeof ScrollText;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-[0_2px_16px_-10px_rgba(15,23,42,0.2)] sm:p-6">
      <h2 className="mb-4 flex items-center gap-2 text-base font-black text-slate-900">
        <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-teal-50 text-teal-600">
          <Icon size={17} />
        </span>
        {title}
      </h2>
      {children}
    </div>
  );
}

export default async function MarketplaceServicePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const result = await getMarketplaceListingBySlug(slug);
  if (result.kind === 'notFound') notFound();

  const detail = result.data;
  const location = [detail.city, detail.province].filter((part) => part && part.trim() !== '').join(' · ') || '—';
  const isOrg = detail.providerKind === MarketplaceProviderKind.Organization;

  const jsonLd = buildListingJsonLd(detail);
  const breadcrumb = buildBreadcrumbList([
    { name: 'خانه', item: `${SITE_URL}/` },
    { name: 'بازار خدمات', item: `${SITE_URL}/marketplace` },
    { name: detail.title, item: `${SITE_URL}/marketplace/services/${detail.slug}` },
  ]);

  return (
    <div dir="rtl" className="pb-16">
      <script
        type="application/ld+json"
        // eslint-disable-next-line react/no-danger
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <script
        type="application/ld+json"
        // eslint-disable-next-line react/no-danger
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumb) }}
      />
      <MarketplaceViewTracker listingId={detail.id} />
      <Navbar />

      {/* ============================== HERO ============================== */}
      <section className="relative mt-16 overflow-hidden bg-gradient-to-br from-teal-800 via-teal-700 to-emerald-600 text-white">
        <div className="relative mx-auto max-w-6xl px-4 pb-12 pt-8 sm:pt-10">
          <nav aria-label="breadcrumb" className="hidden flex-wrap items-center gap-1.5 text-xs text-teal-100/80 sm:flex">
            <Link href="/" className="transition hover:text-white">خانه</Link>
            <span>/</span>
            <Link href="/marketplace" className="transition hover:text-white">بازار خدمات</Link>
            <span>/</span>
            <span className="truncate text-white/90">{detail.categoryTitle}</span>
          </nav>

          <div className="mt-4 flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2.5 py-0.5 text-xs font-bold backdrop-blur">
              {isOrg ? <Building2 size={12} /> : <UserRound size={12} />}
              {isOrg ? 'مرکز / سازمان' : 'ارائه‌دهنده فردی'}
            </span>
            {detail.providerVerified && (
              <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50/95 px-2.5 py-0.5 text-xs font-black text-emerald-700 shadow-sm">
                <BadgeCheck size={12} />
                تأییدشده
              </span>
            )}
            {detail.isFeatured && (
              <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50/95 px-2.5 py-0.5 text-xs font-black text-amber-700 shadow-sm">
                <Sparkles size={12} />
                ویژه
              </span>
            )}
          </div>

          <h1 className="mt-3 max-w-3xl text-2xl font-black leading-relaxed sm:text-3xl">{detail.title}</h1>

          <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-teal-50/90">
            <span className="flex items-center gap-1.5">
              <MapPin size={15} />
              {location}
            </span>
            {detail.publishedAt && (
              <span className="flex items-center gap-1.5">
                <Calendar size={15} />
                {formatFaDate(detail.publishedAt)}
              </span>
            )}
            {detail.providerRatingCount > 0 && (
              <span className="flex items-center gap-1.5">
                <Star size={15} fill="currentColor" />
                {toFaDigits(Math.max(0, Math.min(5, Math.round(detail.providerRatingAverage / 20))))} از ۵
                ({formatFaNumber(detail.providerRatingCount)} نظر)
              </span>
            )}
          </div>
        </div>
      </section>

      {/* ============================== CONTENT ============================== */}
      <div className="relative z-10 mx-auto -mt-8 max-w-6xl px-4">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <div className="space-y-6 lg:col-span-2">
            <SectionCard icon={ScrollText} title="معرفی خدمت">
              <div className="whitespace-pre-line text-sm leading-8 text-slate-700">
                {detail.description || detail.summary || '—'}
              </div>
            </SectionCard>

            {(detail.coverageAreas.length > 0 || detail.requiredQualifications.length > 0) && (
              <SectionCard icon={ShieldCheck} title="حوزهٔ پوشش و شرایط">
                {detail.coverageAreas.length > 0 && (
                  <div className="mb-4">
                    <p className="mb-2 text-xs font-bold text-slate-500">حوزهٔ پوشش</p>
                    <div className="flex flex-wrap gap-2">
                      {detail.coverageAreas.map((area) => (
                        <span
                          key={area}
                          className="inline-flex items-center gap-1 rounded-full border border-teal-200 bg-teal-50 px-3 py-1.5 text-xs font-bold text-teal-700"
                        >
                          <MapPin size={12} />
                          {area}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
                {detail.requiredQualifications.length > 0 && (
                  <div>
                    <p className="mb-2 text-xs font-bold text-slate-500">شرایط و الزامات</p>
                    <ul className="space-y-1.5 text-sm leading-7 text-slate-600">
                      {detail.requiredQualifications.map((qualification) => (
                        <li key={qualification} className="flex items-start gap-2">
                          <BadgeCheck size={15} className="mt-1.5 shrink-0 text-teal-500" />
                          <span>{qualification}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </SectionCard>
            )}

            {(detail.standardDurationMinutes != null || detail.cancellationPolicy) && (
              <SectionCard icon={Clock} title="زمان و شرایط لغو">
                <div className="space-y-3 text-sm leading-7 text-slate-600">
                  {detail.standardDurationMinutes != null && (
                    <p className="flex items-center gap-2">
                      <Clock size={15} className="text-teal-500" />
                      مدت استاندارد ارائهٔ خدمت: {formatFaNumber(detail.standardDurationMinutes)} دقیقه
                    </p>
                  )}
                  {detail.cancellationPolicy && (
                    <p className="whitespace-pre-line">{detail.cancellationPolicy}</p>
                  )}
                </div>
              </SectionCard>
            )}
          </div>

          {/* ============================== SIDEBAR ============================== */}
          <aside className="lg:col-span-1">
            <div className="space-y-4 lg:sticky lg:top-24">
              <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-lg">
                <div className="bg-gradient-to-l from-teal-600 to-teal-700 px-5 py-4 text-white">
                  <p className="text-xs text-teal-50/90">قیمت و مدل ارائه</p>
                  <p className="mt-1 text-xl font-black">{marketplacePriceLabel(detail)}</p>
                  <p className="mt-1 text-[11px] text-teal-50/80">
                    مدل: {MarketplacePricingModelLabels[detail.pricingModel]}
                  </p>
                </div>

                <div className="space-y-3 p-5">
                  <Link
                    href={detail.providerSlug ? `/marketplace/providers/${detail.providerSlug}` : '/marketplace'}
                    className="flex items-center gap-3 rounded-2xl border border-slate-200 px-4 py-3 transition hover:border-teal-300 hover:bg-teal-50/40"
                  >
                    <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-50 text-teal-600">
                      {isOrg ? <Building2 size={18} /> : <UserRound size={18} />}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-black text-slate-800">
                        {detail.providerDisplayName}
                      </span>
                      <span className="block text-[11px] text-slate-400">مشاهدهٔ پروفایل ارائه‌دهنده</span>
                    </span>
                    <ChevronLeft size={16} className="text-slate-300" />
                  </Link>

                  <div className="flex flex-wrap gap-2">
                    {detail.providerIdentityVerified && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-black text-emerald-700">
                        <BadgeCheck size={11} />
                        احراز هویت
                      </span>
                    )}
                    {detail.providerProfessionalVerified && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-teal-50 px-2.5 py-0.5 text-[11px] font-black text-teal-700">
                        <ShieldCheck size={11} />
                        صلاحیت حرفه‌ای
                      </span>
                    )}
                  </div>

                  {detail.providerBio && (
                    <p className="rounded-2xl bg-slate-50 px-4 py-3 text-xs leading-6 text-slate-500">
                      {detail.providerBio}
                    </p>
                  )}

                  <div className="border-t border-dashed border-slate-200 pt-4">
                    <Link href="/login" className="block">
                      <Button className="w-full justify-center">ثبت درخواست این خدمت</Button>
                    </Link>
                    <p className="mt-2 text-center text-[11px] leading-5 text-slate-400">
                      برای ثبت درخواست، وارد حساب کاربری خود شوید.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </aside>
        </div>

        {detail.relatedListings.length > 0 && (
          <section className="mt-12">
            <h2 className="mb-4 text-lg font-black text-slate-900">خدمات مشابه</h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {detail.relatedListings.map((item) => (
                <ServiceListingCard key={item.id} item={item} />
              ))}
            </div>
          </section>
        )}

        <div className="mt-10 flex flex-wrap items-center gap-x-6 gap-y-2">
          <Link
            href="/marketplace/listings"
            className="inline-flex items-center gap-1 text-sm font-black text-teal-600 hover:text-teal-700"
          >
            <ChevronLeft size={16} />
            بازگشت به همهٔ خدمات
          </Link>
          <Link
            href="/marketplace"
            className="inline-flex items-center gap-1 text-sm font-black text-teal-600 hover:text-teal-700"
          >
            <ChevronLeft size={16} />
            صفحهٔ بازار خدمات
          </Link>
        </div>
      </div>

      <Footer />
    </div>
  );
}
