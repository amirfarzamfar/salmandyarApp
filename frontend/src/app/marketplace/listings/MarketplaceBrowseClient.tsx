'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { Compass, Filter, Search, X } from 'lucide-react';
import { ServiceListingCard } from '@/components/marketplace/ServiceListingCard';
import { Button } from '@/components/ui/Button';
import { marketplacePublicService } from '@/services/marketplace-public.service';
import { formatFaNumber } from '@/lib/ads';
import {
  MarketplaceProviderKind,
  MarketplaceProviderKindLabels,
  MarketplacePricingModel,
  MarketplacePricingModelLabels,
  toMarketplaceOptions,
  type MarketplaceCategoryOptionDto,
  type MarketplacePublicQueryParams,
  type ServiceListingPublicDto,
} from '@/types/marketplace';
import type { PagedResponse } from '@/types/guest-request';

const PAGE_SIZE = 12;

const SORT_OPTIONS: { value: string; label: string }[] = [
  { value: '', label: 'جدیدترین' },
  { value: 'price_asc', label: 'ارزان‌ترین' },
  { value: 'price_desc', label: 'گران‌ترین' },
  { value: 'rating', label: 'بیشترین امتیاز' },
  { value: 'popular', label: 'محبوب‌ترین' },
];

function CardSkeleton() {
  return (
    <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white">
      <div className="aspect-[16/9] w-full animate-pulse bg-slate-100" />
      <div className="space-y-3 p-4">
        <div className="h-4 w-4/5 animate-pulse rounded bg-slate-100" />
        <div className="h-3 w-full animate-pulse rounded bg-slate-100" />
        <div className="h-3 w-2/3 animate-pulse rounded bg-slate-100" />
        <div className="h-8 w-full animate-pulse rounded-xl bg-slate-100" />
      </div>
    </div>
  );
}

interface MarketplaceBrowseClientProps {
  initialCategories: MarketplaceCategoryOptionDto[];
  initialParams: MarketplacePublicQueryParams;
}

/** بخش تعاملی جست‌وجو و فیلتر بازار خدمات. */
export default function MarketplaceBrowseClient({
  initialCategories,
  initialParams,
}: MarketplaceBrowseClientProps) {
  const searchParams = useSearchParams();
  const router = useRouter();

  const [params, setParams] = useState<MarketplacePublicQueryParams>(initialParams);
  const [categories] = useState<MarketplaceCategoryOptionDto[]>(initialCategories);
  const [heroQuery, setHeroQuery] = useState(initialParams.search ?? '');
  const [data, setData] = useState<PagedResponse<ServiceListingPublicDto> | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    const timer = setTimeout(() => {
      marketplacePublicService
        .searchListings({ ...params, pageSize: PAGE_SIZE })
        .then((res) => {
          if (!cancelled) setData(res);
        })
        .catch(() => {
          if (!cancelled) setData(null);
        })
        .finally(() => {
          if (!cancelled) setLoading(false);
        });
    }, 300);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [params]);

  // تغییر فیلترها در state نگه داشته می‌شود؛ URL برای اشتراک‌گذاری هم‌گام می‌شود.
  useEffect(() => {
    const qs = new URLSearchParams();
    if (params.search) qs.set('search', params.search);
    if (params.categorySlug) qs.set('categorySlug', params.categorySlug);
    if (params.city) qs.set('city', params.city);
    if (params.pricingModel != null) qs.set('pricingModel', String(params.pricingModel));
    if (params.providerKind != null) qs.set('providerKind', String(params.providerKind));
    if (params.sort) qs.set('sort', params.sort);
    const next = qs.toString();
    router.replace(next ? `/marketplace/listings?${next}` : '/marketplace/listings', { scroll: false });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params]);

  const pricingOptions = useMemo(() => toMarketplaceOptions(MarketplacePricingModelLabels), []);
  const kindOptions = useMemo(() => toMarketplaceOptions(MarketplaceProviderKindLabels), []);
  const totalPages = data?.totalPages ?? 0;
  const currentPage = data?.pageNumber ?? params.pageNumber ?? 1;

  const set = (patch: Partial<MarketplacePublicQueryParams>) =>
    setParams((prev) => ({ ...prev, pageNumber: 1, ...patch }));

  const submitHeroSearch = () => set({ search: heroQuery.trim() || undefined });

  const hasFilters =
    !!params.search ||
    !!params.categorySlug ||
    !!params.city ||
    params.pricingModel != null ||
    params.providerKind != null ||
    !!params.sort;

  return (
    <div dir="rtl">
      {/* ============================== HERO ============================== */}
      <section className="relative mt-16 overflow-hidden bg-gradient-to-br from-teal-800 via-teal-700 to-emerald-600 text-white">
        <div className="relative mx-auto max-w-6xl px-4 pb-10 pt-10 sm:pb-12 sm:pt-12">
          <h1 className="text-2xl font-black leading-relaxed sm:text-4xl">جست‌وجوی خدمات بازار</h1>
          <p className="mt-3 max-w-2xl text-sm leading-7 text-teal-50/90">
            خدمات مراقبت، پرستاری و سلامت سالمندان را از میان ارائه‌دهندگان تأییدشده پیدا کنید.
          </p>
          <div className="mt-6 flex flex-col gap-2 rounded-2xl border border-white/20 bg-white/95 p-2 shadow-2xl shadow-teal-950/20 backdrop-blur sm:flex-row sm:items-center">
            <div className="flex flex-1 items-center gap-2 px-2">
              <Search size={18} className="shrink-0 text-teal-600" />
              <input
                value={heroQuery}
                onChange={(e) => setHeroQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') submitHeroSearch();
                }}
                placeholder="نام خدمت یا ارائه‌دهنده…"
                className="h-11 w-full bg-transparent text-sm text-slate-800 outline-none placeholder:text-slate-400"
              />
            </div>
            <Button onClick={submitHeroSearch} className="h-11 shrink-0 px-6">
              <Search size={16} />
              جست‌وجو
            </Button>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-8">
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-[280px_1fr]">
          {/* ============================== FILTERS ============================== */}
          <aside className="order-2 lg:order-1">
            <div className="space-y-4 rounded-3xl border border-slate-200 bg-white p-5 lg:sticky lg:top-24">
              <div className="flex items-center justify-between">
                <h2 className="flex items-center gap-2 text-sm font-black text-slate-800">
                  <Filter size={16} className="text-teal-600" />
                  فیلترها
                </h2>
                {hasFilters && (
                  <button
                    type="button"
                    onClick={() => {
                      setHeroQuery('');
                      setParams({ pageNumber: 1 });
                    }}
                    className="inline-flex items-center gap-1 text-xs font-bold text-rose-500 hover:text-rose-600"
                  >
                    <X size={13} />
                    پاک‌کردن
                  </button>
                )}
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-bold text-slate-500">دستهٔ خدمات</label>
                <select
                  value={params.categorySlug ?? ''}
                  onChange={(e) => set({ categorySlug: e.target.value || undefined, categoryId: undefined })}
                  className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-700 outline-none focus:border-teal-400"
                >
                  <option value="">همه دسته‌ها</option>
                  {categories.map((category) => (
                    <option key={category.id} value={category.slug}>
                      {category.parentId ? `— ${category.title}` : category.title}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-bold text-slate-500">شهر</label>
                <input
                  value={params.city ?? ''}
                  onChange={(e) => set({ city: e.target.value.trim() || undefined })}
                  placeholder="مثلاً تهران"
                  className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-700 outline-none focus:border-teal-400"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-bold text-slate-500">نوع ارائه‌دهنده</label>
                <select
                  value={params.providerKind ?? ''}
                  onChange={(e) =>
                    set({
                      providerKind: e.target.value ? (Number(e.target.value) as MarketplaceProviderKind) : undefined,
                    })
                  }
                  className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-700 outline-none focus:border-teal-400"
                >
                  <option value="">همه</option>
                  {kindOptions.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-bold text-slate-500">مدل قیمت‌گذاری</label>
                <select
                  value={params.pricingModel ?? ''}
                  onChange={(e) =>
                    set({
                      pricingModel: e.target.value ? (Number(e.target.value) as MarketplacePricingModel) : undefined,
                    })
                  }
                  className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-700 outline-none focus:border-teal-400"
                >
                  <option value="">همه</option>
                  {pricingOptions.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </aside>

          {/* ============================== RESULTS ============================== */}
          <div className="order-1 lg:order-2">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-sm">
                <Compass size={17} className="text-teal-600" />
                <span className="font-bold text-slate-700">
                  {params.search ? `نتایج «${params.search}»` : 'همه خدمات'}
                </span>
                {data && (
                  <span className="rounded-full bg-teal-50 px-2.5 py-0.5 text-xs font-black text-teal-700">
                    {formatFaNumber(data.totalCount)} مورد
                  </span>
                )}
              </div>
              <select
                value={params.sort ?? ''}
                onChange={(e) => set({ sort: e.target.value || undefined })}
                className="h-9 rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-slate-600 outline-none focus:border-teal-400"
              >
                {SORT_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>

            {loading ? (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {Array.from({ length: 6 }).map((_, index) => (
                  <CardSkeleton key={index} />
                ))}
              </div>
            ) : data && data.items.length > 0 ? (
              <>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
                  {data.items.map((item) => (
                    <ServiceListingCard key={item.id} item={item} />
                  ))}
                </div>

                {totalPages > 1 && (
                  <div className="mt-8 flex items-center justify-center gap-3">
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={!data.hasPreviousPage}
                      onClick={() => setParams((prev) => ({ ...prev, pageNumber: currentPage - 1 }))}
                    >
                      قبلی
                    </Button>
                    <span className="rounded-full bg-slate-100 px-4 py-1.5 text-sm font-bold text-slate-600">
                      صفحه {formatFaNumber(currentPage)} از {formatFaNumber(totalPages)}
                    </span>
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={!data.hasNextPage}
                      onClick={() => setParams((prev) => ({ ...prev, pageNumber: currentPage + 1 }))}
                    >
                      بعدی
                    </Button>
                  </div>
                )}
              </>
            ) : (
              <div className="rounded-3xl border border-dashed border-slate-300 bg-white py-20 text-center">
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
                  <Search size={24} />
                </div>
                <p className="mt-4 text-base font-black text-slate-700">خدمتی یافت نشد</p>
                <p className="mt-2 text-sm text-slate-400">فیلترها را تغییر دهید یا عبارت دیگری جست‌وجو کنید.</p>
                <Link
                  href="/marketplace"
                  className="mt-5 inline-flex items-center gap-1.5 text-sm font-black text-teal-600 hover:text-teal-700"
                >
                  بازگشت به صفحهٔ بازار
                </Link>
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
