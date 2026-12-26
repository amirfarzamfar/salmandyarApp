'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import {
  AlertTriangle,
  ArrowLeft,
  BadgeCheck,
  Compass,
  LayoutGrid,
  ListFilter,
  Plus,
  Search,
  SlidersHorizontal,
  Tag,
  X,
  Zap,
} from 'lucide-react';
import { AdCard, AdCardSkeleton } from '@/components/ads/AdCard';
import { AdsFilters } from '@/components/ads/AdsFilters';
import { AdsSearchBar } from '@/components/ads/AdsSearchBar';
import { Button } from '@/components/ui/Button';
import { adPublicService } from '@/services/ad-public.service';
import { ADS_LIST_PAGE_SIZE, formatFaNumber, formatToman } from '@/lib/ads';
import { buildAdCategoryPath } from '@/lib/ads-api';
import {
  AdCooperationTypeLabels,
  AdGenderRequirementLabels,
  AdTypeShortLabels,
  type AdCategoryDto,
  type AdListingListItemDto,
  type AdPublicQueryParams,
} from '@/types/ad';
import type { PagedResponse } from '@/types/guest-request';

const PAGE_SIZE = ADS_LIST_PAGE_SIZE;

const POPULAR_SEARCHES = ['پرستار سالمند', 'مراقب شبانه', 'فیزیوتراپی در منزل', 'ویلچر', 'بهیار'];

/* ============================ URL ⇄ params ============================ */

type SortKey = 'relevance' | 'newest' | 'popular' | 'oldest';

function numOrNull(value: string | null): number | null {
  if (value == null || value.trim() === '') return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function sortKeyOf(params: AdPublicQueryParams): SortKey {
  if (params.search && (params.sortBy == null || params.sortBy === '' || params.sortBy === 'relevance')) {
    return 'relevance';
  }
  if (params.sortBy === 'viewCount') return 'popular';
  if (params.sortBy === 'publishedAt' && params.sortDescending === false) return 'oldest';
  return 'newest';
}

/** خواندن وضعیت فیلترها از URL تا صفحه قابل بوک‌مارک و سازگار با دکمهٔ بازگشت باشد. */
function parseParams(searchParams: URLSearchParams): AdPublicQueryParams {
  const params: AdPublicQueryParams = { pageNumber: 1 };

  const q = searchParams.get('q');
  if (q) params.search = q;

  const type = numOrNull(searchParams.get('type'));
  if (type != null) params.type = type as AdPublicQueryParams['type'];

  const cat = numOrNull(searchParams.get('cat'));
  if (cat != null) params.categoryId = cat;

  const sub = numOrNull(searchParams.get('sub'));
  if (sub != null) params.subCategoryId = sub;

  const prov = searchParams.get('prov');
  if (prov) params.province = prov;

  const coop = numOrNull(searchParams.get('coop'));
  if (coop != null) params.cooperationType = coop as AdPublicQueryParams['cooperationType'];

  const gender = numOrNull(searchParams.get('gender'));
  if (gender != null) params.genderRequirement = gender as AdPublicQueryParams['genderRequirement'];

  const min = numOrNull(searchParams.get('min'));
  if (min != null) params.minSalary = min;

  const max = numOrNull(searchParams.get('max'));
  if (max != null) params.maxSalary = max;

  const sort = searchParams.get('sort');
  if (sort === 'popular') {
    params.sortBy = 'viewCount';
    params.sortDescending = true;
  } else if (sort === 'oldest') {
    params.sortBy = 'publishedAt';
    params.sortDescending = false;
  } else if (sort === 'relevance') {
    params.sortBy = 'relevance';
    params.sortDescending = true;
  } else if (sort === 'newest') {
    params.sortBy = 'publishedAt';
    params.sortDescending = true;
  } else {
    // پیش‌فرض: با عبارت جست‌وجو «مرتبط‌ترین»، بدون آن «جدیدترین».
    params.sortBy = params.search ? 'relevance' : 'publishedAt';
    params.sortDescending = true;
  }

  const page = numOrNull(searchParams.get('page'));
  if (page != null && page > 0) params.pageNumber = page;

  return params;
}

/** ساخت QueryString تمیز و پایدار (برای همگام‌سازی URL و کلید تشخیص تغییر). */
function buildQueryString(params: AdPublicQueryParams): string {
  const sp = new URLSearchParams();
  if (params.search) sp.set('q', params.search);
  if (params.type != null) sp.set('type', String(params.type));
  if (params.categoryId != null) sp.set('cat', String(params.categoryId));
  if (params.subCategoryId != null) sp.set('sub', String(params.subCategoryId));
  if (params.province) sp.set('prov', params.province);
  if (params.cooperationType != null) sp.set('coop', String(params.cooperationType));
  if (params.genderRequirement != null) sp.set('gender', String(params.genderRequirement));
  if (params.minSalary != null) sp.set('min', String(params.minSalary));
  if (params.maxSalary != null) sp.set('max', String(params.maxSalary));

  const sortKey = sortKeyOf(params);
  const defaultKey: SortKey = params.search ? 'relevance' : 'newest';
  if (sortKey !== defaultKey) sp.set('sort', sortKey);

  if (params.pageNumber && params.pageNumber > 1) sp.set('page', String(params.pageNumber));
  return sp.toString();
}

/**
 * کلید وضعیت پیش‌فرض صفحه (صفحهٔ ۱، جدیدترین، بدون فیلتر) — همان وضعیتی که سرور SSR می‌کند.
 * برای تشخیص «دادهٔ SSR همین وضعیت است» استفاده می‌شود تا درخواست تکراری پس از Hydration نزنیم.
 */
const SSR_LISTINGS_KEY = buildQueryString({ pageNumber: 1, sortBy: 'publishedAt', sortDescending: true });

function findCategory(categories: AdCategoryDto[], id: number | null | undefined): AdCategoryDto | null {
  if (id == null) return null;
  for (const category of categories) {
    if (category.id === id) return category;
    const found = findCategory(category.children ?? [], id);
    if (found) return found;
  }
  return null;
}

function primaryCategories(categories: AdCategoryDto[]): AdCategoryDto[] {
  const roots = categories
    .filter((category) => (category.parentId ?? null) === null && category.isActive !== false)
    .sort((a, b) => a.displayOrder - b.displayOrder);
  const primaries = roots.filter((category) => category.isPrimary);
  return (primaries.length > 0 ? primaries : roots).slice(0, 6);
}

interface ActiveChip {
  key: string;
  label: string;
  clear: Partial<AdPublicQueryParams>;
}

export default function AdsPageClient({
  initialCategories,
  initialFeatured,
  initialListings,
}: {
  /** داده‌های رندرشده در سرور برای جلوگیری از درخواست تکراری و حضور در HTML اولیه. */
  initialCategories?: AdCategoryDto[];
  initialFeatured?: AdListingListItemDto[];
  /** صفحهٔ اول آگهی‌های واقعی که در سرور رندر شده؛ برای حضور در HTML اولیه و پرهیز از واکشی تکراری. */
  initialListings?: PagedResponse<AdListingListItemDto> | null;
} = {}) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const router = useRouter();

  const [categories, setCategories] = useState<AdCategoryDto[]>(initialCategories ?? []);
  const [featured] = useState<AdListingListItemDto[]>(initialFeatured ?? []);
  const [params, setParams] = useState<AdPublicQueryParams>(() =>
    parseParams(new URLSearchParams(searchParams.toString())),
  );
  // دادهٔ اولیه از SSR می‌آید؛ پس صفحه بدون «پرشِ حالت خالی» با آگهی‌های واقعی شروع می‌شود.
  const [data, setData] = useState<PagedResponse<AdListingListItemDto> | null>(initialListings ?? null);
  const [loading, setLoading] = useState(initialListings == null);
  // خطای واقعی شبکه/API از وضعیت «خالی» جدا نگه داشته می‌شود تا هرگز به «آگهی یافت نشد» تبدیل نشود.
  const [error, setError] = useState(false);
  const [reloadToken, setReloadToken] = useState(0);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);

  // کلید آخرین وضعیتی که دادهٔ معتبرش را داریم؛ مانع واکشی دوبارهٔ همان دادهٔ SSR می‌شود.
  const loadedKeyRef = useRef<string | null>(initialListings ? SSR_LISTINGS_KEY : null);

  // دسته‌بندی‌ها در صورت نبود دادهٔ سرور، سمت کلاینت بارگذاری می‌شوند.
  useEffect(() => {
    if (initialCategories) return;
    let active = true;
    adPublicService
      .getCategories()
      .then((res) => {
        if (active) setCategories(res);
      })
      .catch(() => {
        /* دسته‌بندی‌ها اختیاری هستند */
      });
    return () => {
      active = false;
    };
  }, [initialCategories]);

  // کلید پایدارِ وضعیت؛ هر تغییری در فیلترها یک درخواست تازه (و لغو درخواست قبلی) را رقم می‌زند.
  const queryKey = useMemo(() => buildQueryString(params), [params]);

  useEffect(() => {
    // اگر دادهٔ همین وضعیت را از قبل داریم (مثلاً دادهٔ SSR صفحهٔ اول)، دوباره واکشی نمی‌کنیم.
    if (loadedKeyRef.current === queryKey) return;

    const controller = new AbortController();
    let cancelled = false;
    setLoading(true);
    setError(false);

    const timer = setTimeout(() => {
      adPublicService
        .getListings({ ...parseParams(new URLSearchParams(queryKey)), pageSize: PAGE_SIZE }, { signal: controller.signal })
        .then((res) => {
          if (cancelled) return;
          // پاسخ تازه جایگزین می‌شود و پاسخ‌های قدیمی‌تر (به‌دلیل لغو درخواست) هرگز بازنویسی نمی‌کنند.
          setData(res);
          setError(false);
          loadedKeyRef.current = queryKey;
        })
        .catch((err: unknown) => {
          if (cancelled) return;
          // لغو درخواست به‌دلیل تغییر سریع فیلتر، خطا نیست.
          const failure = err as { code?: string; name?: string } | null;
          if (failure?.code === 'ERR_CANCELED' || failure?.name === 'CanceledError') return;
          // خطای واقعی (Network/401/403/429/500) هرگز به «آگهی‌ای یافت نشد» تبدیل نمی‌شود.
          setError(true);
        })
        .finally(() => {
          if (!cancelled) setLoading(false);
        });
    }, 250);

    return () => {
      cancelled = true;
      clearTimeout(timer);
      controller.abort();
    };
  }, [queryKey, reloadToken]);

  // همگام‌سازی URL بدون رفرش سرور + پشتیبانی از دکمهٔ بازگشت/جلوی مرورگر.
  const commit = useCallback(
    (next: AdPublicQueryParams, mode: 'push' | 'replace' = 'push') => {
      setParams(next);
      if (typeof window === 'undefined') return;
      const qs = buildQueryString(next);
      const url = qs ? `${pathname}?${qs}` : pathname;
      if (mode === 'push') window.history.pushState(null, '', url);
      else window.history.replaceState(null, '', url);
    },
    [pathname],
  );

  useEffect(() => {
    const onPopState = () => setParams(parseParams(new URLSearchParams(window.location.search)));
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // قفل اسکرول بدنه هنگام باز بودن Bottom Sheet فیلتر یا مدال جستجو.
  useEffect(() => {
    if (!sheetOpen && !searchOpen) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previous;
    };
  }, [sheetOpen, searchOpen]);

  const scrollToResults = useCallback(() => {
    if (typeof document === 'undefined') return;
    document.getElementById('ads-results')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, []);

  /**
   * هدایت به مسیر تمیز دسته: `/ads/{دسته}` برای دستهٔ اصلی و `/ads/{والد}/{زیردسته}` برای زیردسته.
   * انتخاب دسته/زیردسته در این صفحه دیگر با `?cat=` انجام نمی‌شود و به مسیر SEO-پسند می‌رود.
   */
  const goToCategoryRoute = useCallback(
    (targetId: number | null | undefined): boolean => {
      if (targetId == null) return false;
      const target = findCategory(categories, targetId);
      if (!target?.slug) return false;
      router.push(buildAdCategoryPath(categories, target));
      return true;
    },
    [categories, router],
  );

  /* ============================ handlers ============================ */

  const handleSearch = (query: string) => {
    const trimmed = query.trim();
    const next: AdPublicQueryParams = { ...params, search: trimmed || undefined, pageNumber: 1 };
    // با جست‌وجوی تازه، اگر کاربر مرتب‌سازی صریحی انتخاب نکرده باشد، «مرتبط‌ترین» می‌شود.
    if (trimmed && sortKeyOf(params) === 'newest') {
      next.sortBy = 'relevance';
      next.sortDescending = true;
    }
    commit(next, 'push');
    scrollToResults();
  };

  const handleCategorySelect = (categoryId?: number, subCategoryId?: number) => {
    // انتخاب دسته/زیردسته به مسیر تمیز `/ads/{دسته}` یا `/ads/{والد}/{زیردسته}` می‌رود؛ نه کوئری `?cat=`.
    if (goToCategoryRoute(subCategoryId ?? categoryId)) return;
    commit({ ...params, categoryId, subCategoryId, pageNumber: 1 }, 'push');
    scrollToResults();
  };

  /**
   * تغییر فیلترهای سایدبار: اگر تغییر مربوط به دسته/زیردسته باشد، همان مسیر تمیز باز می‌شود؛
   * سایر فیلترها (استان، نوع همکاری، حقوق و...) مثل قبل در کوئری همین صفحه می‌مانند.
   */
  const handleFiltersChange = useCallback(
    (next: AdPublicQueryParams) => {
      const targetId = next.subCategoryId ?? next.categoryId;
      const currentId = params.subCategoryId ?? params.categoryId;
      if (targetId != null && targetId !== currentId && goToCategoryRoute(targetId)) return;
      commit(next);
    },
    [params, commit, goToCategoryRoute],
  );

  const handleSortChange = (key: SortKey) => {
    const next: AdPublicQueryParams = { ...params };
    if (key === 'relevance') {
      next.sortBy = 'relevance';
      next.sortDescending = true;
    } else if (key === 'popular') {
      next.sortBy = 'viewCount';
      next.sortDescending = true;
    } else if (key === 'oldest') {
      next.sortBy = 'publishedAt';
      next.sortDescending = false;
    } else {
      next.sortBy = 'publishedAt';
      next.sortDescending = true;
    }
    commit(next, 'push');
  };

  const goToPage = (page: number) => {
    commit({ ...params, pageNumber: page }, 'push');
    scrollToResults();
  };

  const resetAll = () => {
    commit({ pageNumber: 1, sortBy: 'publishedAt', sortDescending: true }, 'push');
    scrollToResults();
  };

  /* ============================ derived ============================ */

  const quickCategories = useMemo(() => primaryCategories(categories), [categories]);

  const totalPages = data?.totalPages ?? 0;
  const currentPage = data?.pageNumber ?? params.pageNumber ?? 1;
  const totalCount = data?.totalCount ?? 0;

  const activeChips = useMemo<ActiveChip[]>(() => {
    const chips: ActiveChip[] = [];
    if (params.search) chips.push({ key: 'search', label: `جست‌وجو: ${params.search}`, clear: { search: undefined } });
    if (params.subCategoryId != null) {
      chips.push({
        key: 'sub',
        label: findCategory(categories, params.subCategoryId)?.title ?? 'زیردسته',
        clear: { subCategoryId: undefined, categoryId: undefined },
      });
    } else if (params.categoryId != null) {
      chips.push({
        key: 'cat',
        label: findCategory(categories, params.categoryId)?.title ?? 'دسته‌بندی',
        clear: { categoryId: undefined, subCategoryId: undefined },
      });
    }
    if (params.type != null) {
      chips.push({ key: 'type', label: AdTypeShortLabels[params.type], clear: { type: undefined } });
    }
    if (params.province) chips.push({ key: 'prov', label: params.province, clear: { province: undefined } });
    if (params.cooperationType != null) {
      chips.push({
        key: 'coop',
        label: AdCooperationTypeLabels[params.cooperationType],
        clear: { cooperationType: undefined },
      });
    }
    if (params.genderRequirement != null) {
      chips.push({
        key: 'gender',
        label: AdGenderRequirementLabels[params.genderRequirement],
        clear: { genderRequirement: undefined },
      });
    }
    if (params.minSalary != null) {
      chips.push({ key: 'min', label: `حقوق از ${formatToman(params.minSalary)}`, clear: { minSalary: undefined } });
    }
    if (params.maxSalary != null) {
      chips.push({ key: 'max', label: `حقوق تا ${formatToman(params.maxSalary)}`, clear: { maxSalary: undefined } });
    }
    return chips;
  }, [params, categories]);

  const removeChip = (chip: ActiveChip) => {
    const next: AdPublicQueryParams = { ...params, ...chip.clear, pageNumber: 1 };
    if (!next.search && next.sortBy === 'relevance') {
      next.sortBy = 'publishedAt';
      next.sortDescending = true;
    }
    commit(next, 'push');
  };

  const showFeatured = activeChips.length === 0 && currentPage === 1 && featured.length > 0;
  const currentSortKey = sortKeyOf(params);

  return (
    <div dir="rtl" className="pb-24 lg:pb-0">
      {/* ============================== SEARCH ============================== */}
      <section className="mt-16 border-b border-slate-100 bg-gradient-to-b from-teal-50/70 to-white">
        <div className="mx-auto max-w-6xl px-4 py-6 sm:py-8 lg:text-center">
          <h1 className="mx-auto max-w-3xl text-xl font-black leading-8 text-slate-900 sm:text-2xl">
            آگهی‌های استخدام، مراقبت و خدمات سالمندان
          </h1>
          <p className="mx-auto mt-1.5 max-w-2xl text-[13px] leading-6 text-slate-500 sm:text-sm">
            آگهی مناسب خود را جست‌وجو کنید و بدون واسطه با ثبت‌کننده ارتباط بگیرید.
          </p>

          <div className="mx-auto mt-4 max-w-3xl text-right">
            <AdsSearchBar
              initialValue={params.search ?? ''}
              categories={categories}
              popular={POPULAR_SEARCHES}
              onSubmit={handleSearch}
              onSelectCategory={(categoryId) => handleCategorySelect(categoryId, undefined)}
            />
          </div>
        </div>
      </section>

      {/* ============================== CATEGORY BAR ============================== */}
      <section id="ads-categories" className="scroll-mt-20 border-b border-slate-100 bg-white">
        <div className="mx-auto max-w-6xl px-4 py-3">
          <div className="flex items-center gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            <button
              type="button"
              onClick={() => handleCategorySelect(undefined, undefined)}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-[13px] font-bold transition ${
                params.categoryId == null
                  ? 'border-teal-600 bg-teal-600 text-white shadow-sm'
                  : 'border-slate-200 bg-white text-slate-600 hover:border-teal-300 hover:bg-teal-50'
              }`}
            >
              <LayoutGrid size={14} />
              همه آگهی‌ها
            </button>
            {quickCategories.map((category) => {
              const active =
                params.categoryId === category.id || findCategory(categories, params.categoryId)?.parentId === category.id;
              return (
                <button
                  key={category.id}
                  type="button"
                  onClick={() => handleCategorySelect(category.id, undefined)}
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-[13px] font-bold transition ${
                    active
                      ? 'border-teal-600 bg-teal-600 text-white shadow-sm'
                      : 'border-slate-200 bg-white text-slate-600 hover:border-teal-300 hover:bg-teal-50'
                  }`}
                >
                  {category.title}
                  <span
                    className={`rounded-full px-1.5 text-[10px] font-black ${
                      active ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-500'
                    }`}
                  >
                    {formatFaNumber(category.activeListingCount ?? 0)}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* ============================== RESULTS ============================== */}
      <section id="ads-results" className="mx-auto max-w-6xl scroll-mt-20 px-4 py-6">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[300px_minmax(0,1fr)]">
          {/* سایدبار فیلتر — دسکتاپ (سمت راست در RTL) */}
          <aside className="order-2 hidden lg:order-1 lg:block">
            <div className="lg:sticky lg:top-20 lg:max-h-[calc(100vh-6rem)] lg:overflow-y-auto lg:overscroll-contain lg:pb-4">
              <AdsFilters categories={categories} value={params} onChange={handleFiltersChange} />
            </div>
          </aside>

          {/* ستون فهرست آگهی */}
          <div className="order-1 lg:order-2">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-sm">
                <Compass size={17} className="text-teal-600" />
                <span className="font-bold text-slate-700">
                  {params.search ? `نتایج «${params.search}»` : 'آگهی‌ها'}
                </span>
                {!error && data && (
                  <span className="rounded-full bg-teal-50 px-2.5 py-0.5 text-xs font-black text-teal-700">
                    {formatFaNumber(totalCount)} مورد
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSheetOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-600 transition hover:border-teal-300 hover:bg-teal-50 hover:text-teal-700 lg:hidden"
                >
                  <SlidersHorizontal size={14} />
                  فیلترها
                  {activeChips.length > 0 && (
                    <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-teal-600 px-1 text-[10px] font-black text-white">
                      {formatFaNumber(activeChips.length)}
                    </span>
                  )}
                </button>

                <select
                  value={currentSortKey}
                  onChange={(event) => handleSortChange(event.target.value as SortKey)}
                  aria-label="مرتب‌سازی"
                  className="h-9 rounded-full border border-slate-200 bg-white px-3 text-xs font-bold text-slate-600 outline-none transition hover:border-teal-300 focus:border-teal-500"
                >
                  {params.search && <option value="relevance">مرتبط‌ترین</option>}
                  <option value="newest">جدیدترین</option>
                  <option value="popular">پربازدیدترین</option>
                  <option value="oldest">قدیمی‌ترین</option>
                </select>
              </div>
            </div>

            {activeChips.length > 0 && (
              <div className="mb-4 flex flex-wrap items-center gap-2">
                {activeChips.map((chip) => (
                  <button
                    key={chip.key}
                    type="button"
                    onClick={() => removeChip(chip)}
                    className="inline-flex items-center gap-1.5 rounded-full border border-teal-200 bg-teal-50 px-3 py-1 text-xs font-bold text-teal-700 transition hover:border-teal-300 hover:bg-teal-100"
                  >
                    {chip.label}
                    <X size={13} />
                  </button>
                ))}
                <button
                  type="button"
                  onClick={resetAll}
                  className="text-xs font-bold text-slate-400 transition hover:text-rose-500"
                >
                  حذف همه
                </button>
              </div>
            )}

            {showFeatured && (
              <div className="mb-5">
                <div className="mb-2 flex items-center gap-2">
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-amber-400 to-orange-500 text-white">
                    <Zap size={15} fill="currentColor" />
                  </span>
                  <h2 className="text-sm font-black text-slate-800">آگهی‌های ویژه</h2>
                </div>
                {/* گرید خودتنظیم: با هر تعداد کارت، عرض را کامل پر می‌کند و کارت‌ها هم‌ارتفاع می‌مانند
                    (بدون فضای خالی سمت چپ و بدون اختلاف ارتفاع). */}
                <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,300px),1fr))] gap-3">
                  {featured.slice(0, 6).map((item) => (
                    <AdCard key={item.id} item={item} variant="list" />
                  ))}
                </div>
              </div>
            )}

            {loading ? (
              <div className="space-y-3">
                {Array.from({ length: 6 }).map((_, index) => (
                  <AdCardSkeleton key={index} />
                ))}
              </div>
            ) : error ? (
              <div className="rounded-3xl border border-rose-200 bg-rose-50/60 py-16 text-center">
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-100 text-rose-500">
                  <AlertTriangle size={24} />
                </div>
                <p className="mt-4 text-base font-black text-rose-800">خطا در دریافت آگهی‌ها</p>
                <p className="mt-2 text-sm text-rose-500">
                  ارتباط با سرور برقرار نشد. لطفاً دوباره تلاش کنید.
                </p>
                <Button
                  variant="outline"
                  size="sm"
                  className="mt-5"
                  onClick={() => setReloadToken((token) => token + 1)}
                >
                  تلاش مجدد
                </Button>
              </div>
            ) : data && data.items.length > 0 ? (
              <>
                <div className="space-y-3">
                  {data.items.map((item) => (
                    <AdCard key={item.id} item={item} variant="list" />
                  ))}
                </div>

                {totalPages > 1 && (
                  <div className="mt-8 flex items-center justify-center gap-3">
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={!data.hasPreviousPage}
                      onClick={() => goToPage(currentPage - 1)}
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
                      onClick={() => goToPage(currentPage + 1)}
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
                <p className="mt-4 text-base font-black text-slate-700">آگهی‌ای یافت نشد</p>
                <p className="mt-2 text-sm text-slate-400">
                  فیلترها را تغییر دهید یا کلمه جست‌وجوی دیگری امتحان کنید.
                </p>
                <button
                  type="button"
                  onClick={resetAll}
                  className="mt-5 inline-flex items-center gap-1.5 text-sm font-black text-teal-600 hover:text-teal-700"
                >
                  نمایش همه آگهی‌ها
                  <ArrowLeft size={15} />
                </button>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* ============================== TRUST STRIP ============================== */}
      <section className="mx-auto max-w-6xl px-4 pb-10">
        <div className="grid grid-cols-1 gap-4 rounded-3xl border border-slate-200 bg-gradient-to-br from-slate-50 to-white p-6 sm:grid-cols-3">
          {[
            {
              icon: BadgeCheck,
              title: 'آگهی‌های بررسی‌شده',
              desc: 'هر آگهی پیش از انتشار توسط تیم سالمندیار بازبینی می‌شود.',
            },
            {
              icon: Tag,
              title: 'ارتباط بدون واسطه',
              desc: 'مستقیماً با ثبت‌کننده تماس بگیرید یا در بله گفت‌وگو کنید.',
            },
            {
              icon: Zap,
              title: 'به‌روز و سریع',
              desc: 'آگهی‌های تازه روزانه اضافه می‌شوند و سریع بارگذاری می‌شوند.',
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
      </section>

      {/* ============================== MOBILE BOTTOM NAV ============================== */}
      <nav
        aria-label="ناوبری آگهی‌ها"
        data-hide-mobile-bottom-nav
        className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white/95 backdrop-blur lg:hidden"
        style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
      >
        <div className="grid grid-cols-4">
          <button
            type="button"
            onClick={scrollToResults}
            className="flex min-h-[56px] flex-col items-center justify-center gap-1 py-2 text-[11px] font-bold text-teal-600"
          >
            <Compass size={19} />
            آگهی‌ها
          </button>
          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            className="flex min-h-[56px] flex-col items-center justify-center gap-1 py-2 text-[11px] font-bold text-slate-500"
          >
            <Search size={19} />
            جست‌وجو
          </button>
          <button
            type="button"
            onClick={() => setSheetOpen(true)}
            className="relative flex min-h-[56px] flex-col items-center justify-center gap-1 py-2 text-[11px] font-bold text-slate-500"
          >
            <SlidersHorizontal size={19} />
            فیلترها
            {activeChips.length > 0 && (
              <span className="absolute right-[22%] top-1.5 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-teal-600 px-1 text-[10px] font-black text-white">
                {formatFaNumber(activeChips.length)}
              </span>
            )}
          </button>
          <Link
            href="/dashboard/admin/ads/listings/create"
            className="flex min-h-[56px] flex-col items-center justify-center gap-1 py-2 text-[11px] font-bold text-slate-500"
          >
            <Plus size={19} />
            ثبت آگهی
          </Link>
        </div>
      </nav>

      {/* ============================== MOBILE FILTER SHEET ============================== */}
      {sheetOpen && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="فیلترها">
          <button
            type="button"
            aria-label="بستن فیلترها"
            onClick={() => setSheetOpen(false)}
            className="absolute inset-0 bg-black/40"
          />
          <div className="absolute inset-x-0 bottom-0 flex max-h-[88dvh] flex-col rounded-t-3xl bg-slate-50 shadow-2xl">
            <div className="flex items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 py-3">
              <span className="inline-flex items-center gap-2 text-sm font-black text-slate-900">
                <ListFilter size={17} className="text-teal-600" />
                فیلترها
              </span>
              <button
                type="button"
                onClick={() => setSheetOpen(false)}
                aria-label="بستن"
                className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
              >
                <X size={18} />
              </button>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-4">
              <AdsFilters
                categories={categories}
                value={params}
                onChange={handleFiltersChange}
                className="rounded-2xl border border-slate-200 bg-white p-4"
              />
            </div>

            <div className="border-t border-slate-200 bg-white px-4 py-3">
              <Button className="w-full justify-center" onClick={() => setSheetOpen(false)}>
                نمایش نتایج
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* ============================== MOBILE SEARCH MODAL ============================== */}
      {searchOpen && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="جست‌وجو">
          <button
            type="button"
            aria-label="بستن جست‌وجو"
            onClick={() => setSearchOpen(false)}
            className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm"
          />
          <div className="absolute inset-x-0 top-0 rounded-b-3xl bg-white shadow-2xl ring-1 ring-black/5">
            <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-4 py-3">
              <span className="inline-flex items-center gap-2 text-sm font-black text-slate-900">
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-teal-50 text-teal-600">
                  <Search size={16} />
                </span>
                جست‌وجو در آگهی‌ها
              </span>
              <button
                type="button"
                onClick={() => setSearchOpen(false)}
                aria-label="بستن"
                className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
              >
                <X size={18} />
              </button>
            </div>
            {/* همان نوار جست‌وجوی اصلی صفحه، فقط داخل یک مدال از بالا. */}
            <div className="p-4">
              <AdsSearchBar
                initialValue={params.search ?? ''}
                categories={categories}
                popular={POPULAR_SEARCHES}
                autoFocus
                onSubmit={(query) => {
                  setSearchOpen(false);
                  handleSearch(query);
                }}
                onSelectCategory={(categoryId) => {
                  setSearchOpen(false);
                  handleCategorySelect(categoryId, undefined);
                }}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
