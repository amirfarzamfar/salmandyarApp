import type { Metadata } from 'next';
import { Suspense } from 'react';
import Navbar from '@/components/landing/Navbar';
import Footer from '@/components/landing/Footer';
import { getMarketplaceCategoryOptions } from '@/lib/marketplace-api';
import {
  MarketplaceProviderKind,
  MarketplacePricingModel,
  type MarketplacePublicQueryParams,
} from '@/types/marketplace';
import MarketplaceBrowseClient from './MarketplaceBrowseClient';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'جست‌وجوی خدمات سلامت و مراقبت سالمندان | بازار سالمندیار',
  description:
    'خدمات مراقبت، پرستاری، توان‌بخشی و سلامت سالمندان را بر اساس دسته، شهر، نوع ارائه‌دهنده و مدل قیمت‌گذاری جست‌وجو و فیلتر کنید.',
  alternates: { canonical: '/marketplace/listings' },
  robots: { index: true, follow: true },
};

type SearchParams = Record<string, string | string[] | undefined>;

function first(value: string | string[] | undefined): string | undefined {
  const raw = Array.isArray(value) ? value[0] : value;
  const trimmed = raw?.trim();
  return trimmed ? trimmed : undefined;
}

function parseNumber(value: string | undefined): number | undefined {
  if (value === undefined) return undefined;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
}

function buildParams(sp: SearchParams): MarketplacePublicQueryParams {
  const providerKind = parseNumber(first(sp.providerKind));
  const pricingModel = parseNumber(first(sp.pricingModel));
  return {
    search: first(sp.search),
    categorySlug: first(sp.categorySlug),
    city: first(sp.city),
    sort: first(sp.sort),
    pageNumber: parseNumber(first(sp.pageNumber)) ?? 1,
    ...(providerKind != null && providerKind in MarketplaceProviderKind
      ? { providerKind: providerKind as MarketplaceProviderKind }
      : {}),
    ...(pricingModel != null && pricingModel in MarketplacePricingModel
      ? { pricingModel: pricingModel as MarketplacePricingModel }
      : {}),
  };
}

export default async function MarketplaceListingsPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const sp = await searchParams;
  const categories = await getMarketplaceCategoryOptions();
  const initialParams = buildParams(sp);

  return (
    <>
      <Navbar />
      <Suspense fallback={null}>
        <MarketplaceBrowseClient initialCategories={categories} initialParams={initialParams} />
      </Suspense>
      <Footer />
    </>
  );
}
