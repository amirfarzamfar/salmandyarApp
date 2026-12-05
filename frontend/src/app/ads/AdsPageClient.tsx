'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  ArrowLeft,
  BadgeCheck,
  Briefcase,
  ChevronLeft,
  Compass,
  Flame,
  Handshake,
  HeartHandshake,
  LayoutGrid,
  Package,
  Search,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  Zap,
} from 'lucide-react';
import { AdCard } from '@/components/ads/AdCard';
import { AdsFilters } from '@/components/ads/AdsFilters';
import { Button } from '@/components/ui/Button';
import { adPublicService } from '@/services/ad-public.service';
import { formatFaNumber } from '@/lib/ads';
import {
  AdType,
  AdTypeShortLabels,
  toOptions,
  type AdCategoryDto,
  type AdListingListItemDto,
  type AdPublicQueryParams,
} from '@/types/ad';
import type { PagedResponse } from '@/types/guest-request';

const PAGE_SIZE = 12;

const POPULAR_SEARCHES = ['پرستار سالمند', 'مراقب شبانه', 'فیزیوتراپی در منزل', 'ویلچر', 'بهیار'];

const CATEGORY_THEME: Record<
  number,
  { Icon: typeof Briefcase; gradient: string; soft: string; text: string }
> = {
  [AdType.Employment]: {
    Icon: Briefcase,
    gradient: 'from-blue-500 to-indigo-600',
    soft: 'bg-blue-50',
    text: 'text-blue-600',
  },
  [AdType.Care]: {
    Icon: HeartHandshake,
    gradient: 'from-rose-500 to-pink-600',
    soft: 'bg-rose-50',
    text: 'text-rose-600',
  },
  [AdType.MedicalService]: {
    Icon: Stethoscope,
    gradient: 'from-teal-500 to-emerald-600',
    soft: 'bg-teal-50',
    text: 'text-teal-600',
  },
  [AdType.Equipment]: {
    Icon: Package,
    gradient: 'from-violet-500 to-purple-600',
    soft: 'bg-violet-50',
    text: 'text-violet-600',
  },
  [AdType.Cooperation]: {
    Icon: Handshake,
    gradient: 'from-amber-500 to-orange-600',
    soft: 'bg-amber-50',
    text: 'text-amber-600',
  },
};

function themeOf(type?: AdType | null) {
  return (
    (type != null ? CATEGORY_THEME[type] : undefined) ?? {
      Icon: LayoutGrid,
      gradient: 'from-slate-500 to-slate-700',
      soft: 'bg-slate-100',
      text: 'text-slate-600',
    }
  );
}

function primaryCategories(categories: AdCategoryDto[]): AdCategoryDto[] {
  const roots = categories
    .filter((category) => (category.parentId ?? null) === null && category.isActive !== false)
    .sort((a, b) => a.displayOrder - b.displayOrder);
  const primaries = roots.filter((category) => category.isPrimary);
  return (primaries.length > 0 ? primaries : roots).slice(0, 6);
}

function countSubtree(category: AdCategoryDto): number {
  return (category.children ?? []).reduce((total, child) => total + 1 + countSubtree(child), 0);
}

function CardSkeleton() {
  return (
    <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white">
      <div className="aspect-[16/10] w-full animate-pulse bg-slate-100" />
      <div className="space-y-3 p-4">
        <div className="h-4 w-4/5 animate-pulse rounded bg-slate-100" />
        <div className="h-3 w-full animate-pulse rounded bg-slate-100" />
        <div className="h-3 w-2/3 animate-pulse rounded bg-slate-100" />
        <div className="h-8 w-full animate-pulse rounded-xl bg-slate-100" />
      </div>
    </div>
  );
}

export default function AdsPageClient({
  initialCategories,
  initialFeatured,
}: {
  /** داده‌های رندرشده در سرور برای جلوگیری از درخواست تکراری و حضور در HTML اولیه. */
  initialCategories?: AdCategoryDto[];
  initialFeatured?: AdListingListItemDto[];
} = {}) {
  const searchParams = useSearchParams();

  const [categories, setCategories] = useState<AdCategoryDto[]>(initialCategories ?? []);
  const [featured, setFeatured] = useState<AdListingListItemDto[]>(initialFeatured ?? []);
  const [params, setParams] = useState<AdPublicQueryParams>(() => {
    const raw = searchParams.get('type');
    const parsed = raw !== null && raw !== '' ? Number(raw) : NaN;
    const isValidType = Number.isInteger(parsed) && `${parsed}` in AdTypeShortLabels;
    const province = searchParams.get('province')?.trim() || undefined;
    return {
      pageNumber: 1,
      sortBy: 'publishedAt',
      sortDescending: true,
      ...(isValidType ? { type: parsed as AdType } : {}),
      ...(province ? { province } : {}),
    };
  });
  const [heroQuery, setHeroQuery] = useState('');
  const [data, setData] = useState<PagedResponse<AdListingListItemDto> | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    // اگر داده از سرور آمده باشد، درخواست تکراری سمت کلاینت زده نمی‌شود.
    if (!initialCategories) {
      adPublicService
        .getCategories()
        .then((res) => {
          if (active) setCategories(res);
        })
        .catch(() => {
          /* دسته‌بندی‌ها اختیاری هستند */
        });
    }
    if (!initialFeatured) {
      adPublicService
        .getListings({ isFeatured: true, pageSize: 3, sortBy: 'publishedAt', sortDescending: true })
        .then((res) => {
          if (active) setFeatured(res.items);
        })
        .catch(() => {
          /* آگهی‌های ویژه اختیاری هستند */
        });
    }
    return () => {
      active = false;
    };
  }, [initialCategories, initialFeatured]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    const timer = setTimeout(() => {
      adPublicService
        .getListings({ ...params, pageSize: PAGE_SIZE })
        .then((res) => {
          if (!cancelled) setData(res);
        })
        .catch(() => {
          if (!cancelled) setData(null);
        })
        .finally(() => {
          if (!cancelled) setLoading(false);
        });
    }, 320);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [params]);

  const categories_ = useMemo(() => primaryCategories(categories), [categories]);
  const typeTabs = toOptions(AdTypeShortLabels);
  const totalPages = data?.totalPages ?? 0;
  const currentPage = data?.pageNumber ?? params.pageNumber ?? 1;
  const goToPage = (page: number) => setParams((prev) => ({ ...prev, pageNumber: page }));

  const scrollToResults = () => {
    if (typeof document !== 'undefined') {
      document.getElementById('ads-results')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const submitHeroSearch = () => {
    setParams((prev) => ({ ...prev, pageNumber: 1, search: heroQuery.trim() || undefined }));
    scrollToResults();
  };

  const selectType = (type: AdType | undefined) => {
    setParams((prev) => ({ ...prev, pageNumber: 1, type }));
    scrollToResults();
  };

  const selectCategory = (categoryId: number) => {
    setParams((prev) => ({ ...prev, pageNumber: 1, categoryId, subCategoryId: undefined }));
    scrollToResults();
  };

  const activeResultsCount = data?.totalCount ?? 0;

  return (
    <div dir="rtl">
      {/* ============================== HERO ============================== */}
      <section className="relative mt-16 overflow-hidden bg-gradient-to-br from-teal-800 via-teal-700 to-emerald-600 text-white">
        <div className="pointer-events-none absolute inset-0 opacity-[0.15]" aria-hidden>
          <div className="absolute -right-24 -top-24 h-72 w-72 rounded-full bg-white blur-3xl" />
          <div className="absolute -bottom-32 left-10 h-80 w-80 rounded-full bg-emerald-300 blur-3xl" />
        </div>
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.07]"
          aria-hidden
          style={{
            backgroundImage:
              'linear-gradient(to right, white 1px, transparent 1px), linear-gradient(to bottom, white 1px, transparent 1px)',
            backgroundSize: '46px 46px',
          }}
        />

        <div className="relative mx-auto max-w-6xl px-4 pb-12 pt-10 sm:pb-16 sm:pt-14">
          <span className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/10 px-3.5 py-1.5 text-xs font-bold text-teal-50 backdrop-blur">
            <Sparkles size={14} />
            پلتفرم آگهی‌های مراقبت و سلامت سالمندان
          </span>

          <h1 className="mt-5 max-w-3xl text-3xl font-black leading-[1.25] sm:text-5xl">
            آگهی‌های سالمندیار
            <span className="mt-2 block text-lg font-bold text-teal-100 sm:text-2xl">
              استخدام، مراقبت، خدمات درمانی، تجهیزات و همکاری — همه در یک‌جا
            </span>
          </h1>

          <p className="mt-4 max-w-2xl text-sm leading-7 text-teal-50/90 sm:text-base">
            آگهی مناسب خود را جست‌وجو کنید و بدون واسطه با ثبت‌کننده ارتباط بگیرید؛ تماس تلفنی یا
            گفت‌وگوی مستقیم در پیام‌رسان بله.
          </p>

          {/* Search box */}
          <div className="mt-7 max-w-3xl">
            <div className="flex flex-col gap-2 rounded-2xl border border-white/20 bg-white/95 p-2 shadow-2xl shadow-teal-950/20 backdrop-blur sm:flex-row sm:items-center">
              <div className="flex flex-1 items-center gap-2 px-2">
                <Search size={18} className="shrink-0 text-teal-600" />
                <input
                  value={heroQuery}
                  onChange={(e) => setHeroQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') submitHeroSearch();
                  }}
                  placeholder="چه آگهی‌ای می‌خواهید؟ (مثلاً پرستار سالمند در تهران)"
                  className="h-11 w-full bg-transparent text-sm text-slate-800 outline-none placeholder:text-slate-400"
                />
              </div>
              <Button onClick={submitHeroSearch} className="h-11 shrink-0 px-6">
                <Search size={16} />
                جست‌وجو
              </Button>
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-2">
              <span className="text-xs font-bold text-teal-100/80">جست‌وجوهای پرطرفدار:</span>
              {POPULAR_SEARCHES.map((term) => (
                <button
                  key={term}
                  type="button"
                  onClick={() => {
                    setHeroQuery(term);
                    setParams((prev) => ({ ...prev, pageNumber: 1, search: term }));
                    scrollToResults();
                  }}
                  className="rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs font-medium text-white/90 transition hover:bg-white/20"
                >
                  {term}
                </button>
              ))}
            </div>
          </div>

          {/* Stats */}
          <div className="mt-8 grid max-w-2xl grid-cols-3 gap-3">
            {[
              { icon: Flame, label: 'آگهی فعال', value: formatFaNumber(activeResultsCount) },
              { icon: LayoutGrid, label: 'دسته‌بندی', value: formatFaNumber(categories.length) },
              { icon: ShieldCheck, label: 'بررسی‌شده', value: '۱۰۰٪' },
            ].map((stat) => (
              <div
                key={stat.label}
                className="rounded-2xl border border-white/15 bg-white/10 px-3 py-3 text-center backdrop-blur"
              >
                <stat.icon size={16} className="mx-auto text-teal-100" />
                <p className="mt-1.5 text-lg font-black leading-none">{stat.value}</p>
                <p className="mt-1 text-[11px] font-medium text-teal-100/80">{stat.label}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ============================== CATEGORY GRID ============================== */}
      <section className="relative mx-auto mt-8 max-w-6xl px-4">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {categories_.map((category) => {
            const theme = themeOf(category.adType);
            const active = params.categoryId === category.id;
            return (
              <button
                key={category.id}
                type="button"
                onClick={() => selectCategory(category.id)}
                className={`group flex flex-col items-center gap-3 rounded-2xl border bg-white px-3 py-4 text-center shadow-sm transition hover:-translate-y-1 hover:shadow-lg ${
                  active ? 'border-teal-400 ring-2 ring-teal-500/30' : 'border-slate-200'
                }`}
              >
                <span
                  className={`flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br ${theme.gradient} text-white shadow-md`}
                >
                  <theme.Icon size={22} strokeWidth={2.2} />
                </span>
                <span className="text-[13px] font-black leading-5 text-slate-800 group-hover:text-teal-700">
                  {category.title}
                </span>
                <span className="text-[11px] font-bold text-slate-400">
                  {formatFaNumber(category.activeListingCount ?? 0)} آگهی
                  {countSubtree(category) > 0 && ` · ${formatFaNumber(countSubtree(category))} زیرشاخه`}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* ============================== FEATURED ============================== */}
      {featured.length > 0 && (
        <section className="mx-auto max-w-6xl px-4 pt-10">
          <div className="mb-4 flex items-end justify-between gap-3">
            <div className="flex items-center gap-2">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-amber-400 to-orange-500 text-white shadow">
                <Zap size={17} fill="currentColor" />
              </span>
              <div>
                <h2 className="text-lg font-black text-slate-900">آگهی‌های ویژه</h2>
                <p className="text-xs text-slate-500">منتخب تیم سالمندیار — پیشنهاد ویژه برای شما</p>
              </div>
            </div>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {featured.map((item) => (
              <AdCard key={item.id} item={item} />
            ))}
          </div>
        </section>
      )}

      {/* ============================== TYPE CHIPS ============================== */}
      <section className="mx-auto max-w-6xl px-4 pt-10">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => selectType(undefined)}
            className={`inline-flex items-center gap-1.5 rounded-full border px-4 py-2 text-sm font-bold transition ${
              params.type == null
                ? 'border-teal-600 bg-teal-600 text-white shadow-sm'
                : 'border-slate-200 bg-white text-slate-600 hover:border-teal-300 hover:bg-teal-50'
            }`}
          >
            <LayoutGrid size={15} />
            همه آگهی‌ها
          </button>
          {typeTabs.map((tab) => {
            const theme = themeOf(tab.value);
            const active = params.type === tab.value;
            return (
              <button
                key={tab.value}
                type="button"
                onClick={() => selectType(tab.value)}
                className={`inline-flex items-center gap-1.5 rounded-full border px-4 py-2 text-sm font-bold transition ${
                  active
                    ? 'border-teal-600 bg-teal-600 text-white shadow-sm'
                    : 'border-slate-200 bg-white text-slate-600 hover:border-teal-300 hover:bg-teal-50'
                }`}
              >
                <theme.Icon size={15} className={active ? 'text-white' : theme.text} />
                {tab.label}
              </button>
            );
          })}
        </div>
      </section>

      {/* ============================== RESULTS ============================== */}
      <section id="ads-results" className="mx-auto max-w-6xl px-4 py-8">
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-[300px_1fr]">
          <aside className="order-2 lg:order-1">
            <div className="lg:sticky lg:top-24">
              <AdsFilters categories={categories} value={params} onChange={setParams} />
            </div>
          </aside>

          <div className="order-1 lg:order-2">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-sm">
                <Compass size={17} className="text-teal-600" />
                <span className="font-bold text-slate-700">
                  {params.search ? `نتایج «${params.search}»` : 'همه آگهی‌ها'}
                </span>
                {data && (
                  <span className="rounded-full bg-teal-50 px-2.5 py-0.5 text-xs font-black text-teal-700">
                    {formatFaNumber(data.totalCount)} مورد
                  </span>
                )}
              </div>
              <div className="flex items-center gap-3 text-xs text-slate-400">
                <span className="inline-flex items-center gap-1">
                  <BadgeCheck size={14} className="text-teal-500" />
                  همه آگهی‌ها بررسی شده‌اند
                </span>
              </div>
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
                    <AdCard key={item.id} item={item} />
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
                  onClick={() => {
                    setHeroQuery('');
                    setParams({ pageNumber: 1, sortBy: 'publishedAt', sortDescending: true });
                  }}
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
      <section className="mx-auto max-w-6xl px-4 pb-14">
        <div className="grid grid-cols-1 gap-4 rounded-3xl border border-slate-200 bg-gradient-to-br from-slate-50 to-white p-6 sm:grid-cols-3">
          {[
            {
              icon: BadgeCheck,
              title: 'آگهی‌های بررسی‌شده',
              desc: 'هر آگهی پیش از انتشار توسط تیم سالمندیار بازبینی می‌شود.',
            },
            {
              icon: Handshake,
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

        <div className="mt-8 text-center">
          <Link
            href="/ads"
            className="inline-flex items-center gap-1 text-sm font-bold text-teal-600 hover:text-teal-700"
          >
            <ChevronLeft size={16} />
            بازگشت به بالای صفحه
          </Link>
        </div>
      </section>
    </div>
  );
}
