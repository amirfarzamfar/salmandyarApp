import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import { BadgeCheck, Building2, ChevronLeft, MapPin, ShieldCheck, Star, UserRound } from 'lucide-react';
import Navbar from '@/components/landing/Navbar';
import Footer from '@/components/landing/Footer';
import { ServiceListingCard } from '@/components/marketplace/ServiceListingCard';
import { getMarketplaceProviderBySlug } from '@/lib/marketplace-api';
import { buildBreadcrumbList, type JsonLdObject } from '@/lib/seo/ad-json-ld';
import { formatFaNumber, toFaDigits } from '@/lib/ads';
import { MarketplaceProviderKind, type MarketplaceProviderPublicDto } from '@/types/marketplace';

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'https://salmandyar.com';

export const dynamic = 'force-dynamic';

function buildProviderJsonLd(provider: MarketplaceProviderPublicDto): JsonLdObject {
  const isOrg = provider.kind === MarketplaceProviderKind.Organization;
  return {
    '@context': 'https://schema.org',
    '@type': isOrg ? 'Organization' : 'Person',
    name: provider.displayName,
    ...(provider.bio ? { description: provider.bio } : {}),
    url: `${SITE_URL}/marketplace/providers/${provider.slug}`,
    ...(provider.city || provider.province
      ? {
          address: {
            '@type': 'PostalAddress',
            addressCountry: 'IR',
            ...(provider.province ? { addressRegion: provider.province } : {}),
            ...(provider.city ? { addressLocality: provider.city } : {}),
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
  const provider = await getMarketplaceProviderBySlug(slug);
  if (!provider) return {};

  const description =
    provider.bio?.trim() ||
    `خدمات ${provider.displayName} در بازار خدمات سالمندیار`;

  return {
    title: `${provider.displayName} | ارائه‌دهندهٔ بازار سالمندیار`,
    description,
    alternates: { canonical: `/marketplace/providers/${provider.slug}` },
    openGraph: {
      title: `${provider.displayName} | بازار خدمات سالمندیار`,
      description,
      type: 'profile',
      url: `/marketplace/providers/${provider.slug}`,
    },
    robots: { index: true, follow: true },
  };
}

export default async function MarketplaceProviderPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const provider = await getMarketplaceProviderBySlug(slug);
  if (!provider) notFound();

  const isOrg = provider.kind === MarketplaceProviderKind.Organization;
  const location = [provider.city, provider.province].filter((part) => part && part.trim() !== '').join(' · ') || '—';
  const stars = provider.ratingCount > 0 ? Math.max(0, Math.min(5, Math.round(provider.ratingAverage / 20))) : 0;

  const jsonLd = buildProviderJsonLd(provider);
  const breadcrumb = buildBreadcrumbList([
    { name: 'خانه', item: `${SITE_URL}/` },
    { name: 'بازار خدمات', item: `${SITE_URL}/marketplace` },
    { name: provider.displayName, item: `${SITE_URL}/marketplace/providers/${provider.slug}` },
  ]);

  return (
    <div dir="rtl">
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
      <Navbar />

      {/* ============================== HERO ============================== */}
      <section className="relative mt-16 overflow-hidden bg-gradient-to-br from-teal-800 via-teal-700 to-emerald-600 text-white">
        <div className="relative mx-auto max-w-6xl px-4 pb-12 pt-8 sm:pt-10">
          <nav aria-label="breadcrumb" className="flex flex-wrap items-center gap-1.5 text-xs text-teal-100/80">
            <Link href="/" className="transition hover:text-white">خانه</Link>
            <span>/</span>
            <Link href="/marketplace" className="transition hover:text-white">بازار خدمات</Link>
            <span>/</span>
            <span className="text-white/90">{provider.displayName}</span>
          </nav>

          <div className="mt-5 flex flex-col gap-4 sm:flex-row sm:items-center">
            <span className="flex h-16 w-16 items-center justify-center rounded-3xl bg-white/15 text-white backdrop-blur">
              {isOrg ? <Building2 size={30} /> : <UserRound size={30} />}
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-xs font-bold backdrop-blur">
                  {isOrg ? 'مرکز / سازمان' : 'ارائه‌دهنده فردی'}
                </span>
                {provider.identityVerified && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50/95 px-2.5 py-0.5 text-xs font-black text-emerald-700">
                    <BadgeCheck size={12} />
                    احراز هویت
                  </span>
                )}
                {provider.professionalVerified && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-teal-100 bg-teal-50/95 px-2.5 py-0.5 text-xs font-black text-teal-700">
                    <ShieldCheck size={12} />
                    صلاحیت حرفه‌ای
                  </span>
                )}
              </div>
              <h1 className="mt-2 text-2xl font-black leading-relaxed sm:text-3xl">{provider.displayName}</h1>
              <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-teal-50/90">
                <span className="flex items-center gap-1.5">
                  <MapPin size={15} />
                  {location}
                </span>
                {provider.ratingCount > 0 && (
                  <span className="flex items-center gap-1.5">
                    <Star size={15} fill="currentColor" />
                    {toFaDigits(stars)} از ۵ ({formatFaNumber(provider.ratingCount)} نظر)
                  </span>
                )}
                <span>{formatFaNumber(provider.completedBookingsCount)} خدمت انجام‌شده</span>
              </div>
            </div>
          </div>

          {provider.bio && (
            <p className="mt-5 max-w-3xl text-sm leading-7 text-teal-50/90">{provider.bio}</p>
          )}
        </div>
      </section>

      {/* ============================== LISTINGS ============================== */}
      <section className="mx-auto max-w-6xl px-4 py-10">
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="text-lg font-black text-slate-900">
            خدمات {provider.displayName}
            <span className="mr-2 text-sm font-bold text-slate-400">
              ({formatFaNumber(provider.publishedListingCount)})
            </span>
          </h2>
        </div>

        {provider.listings.length > 0 ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {provider.listings.map((item) => (
              <ServiceListingCard key={item.id} item={item} />
            ))}
          </div>
        ) : (
          <div className="rounded-3xl border border-dashed border-slate-300 bg-white py-16 text-center">
            <p className="text-base font-black text-slate-700">هنوز خدمتی از این ارائه‌دهنده منتشر نشده است</p>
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
