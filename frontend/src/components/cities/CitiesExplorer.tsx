'use client';

import { useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  Search,
  MapPin,
  Phone,
  ShieldCheck,
  ChevronLeft,
  ChevronRight,
  Building2,
  SearchX,
} from 'lucide-react';

/** دادهٔ سبک و سریالایزپذیر هر شهر برای کارت لیست (از سرور به کلاینت ارسال می‌شود). */
export interface CityCardData {
  id: number;
  slug: string;
  name: string;
  province?: string | null;
  coverImageUrl?: string | null;
  shortDescription?: string | null;
  phoneNumber?: string | null;
  areasCount: number;
  servicesCount: number;
}

/**
 * ترتیب اهمیت شهرها: ده شهر اول و مهم ایران ابتدا نمایش داده می‌شوند و مابقی شهرها
 * در صفحات بعدی (pagination) قرار می‌گیرند تا صفحه شلوغ نشود.
 */
const IMPORTANT_CITY_NAMES = [
  'تهران',
  'مشهد',
  'اصفهان',
  'کرج',
  'شیراز',
  'تبریز',
  'قم',
  'اهواز',
  'کرمانشاه',
  'ارومیه',
];

const IMPORTANT_INDEX = new Map(IMPORTANT_CITY_NAMES.map((name, index) => [name, index]));

/** حداکثر تعداد شهر در هر صفحه؛ صفحهٔ اول دقیقاً همان ده شهر مهم است. */
const PAGE_SIZE = 10;

const faNumber = (value: number) => value.toLocaleString('fa-IR');

function importanceRank(name: string): number {
  const index = IMPORTANT_INDEX.get(name.trim());
  return index === undefined ? Number.MAX_SAFE_INTEGER : index;
}

/** پنجرهٔ شماره صفحات حول صفحهٔ جاری برای جلوگیری از ردیف طولانی دکمه‌ها. */
function pageWindow(current: number, total: number): number[] {
  const maxButtons = 5;
  if (total <= maxButtons) return Array.from({ length: total }, (_, i) => i + 1);
  let start = Math.max(1, current - 2);
  if (start + maxButtons - 1 > total) start = total - maxButtons + 1;
  return Array.from({ length: maxButtons }, (_, i) => start + i);
}

export default function CitiesExplorer({ cities }: { cities: CityCardData[] }) {
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const gridTopRef = useRef<HTMLDivElement>(null);

  const sorted = useMemo(
    () =>
      [...cities].sort((a, b) => {
        const rankA = importanceRank(a.name);
        const rankB = importanceRank(b.name);
        if (rankA !== rankB) return rankA - rankB;
        return a.name.localeCompare(b.name, 'fa');
      }),
    [cities],
  );

  const filtered = useMemo(() => {
    const q = query.trim();
    if (!q) return sorted;
    return sorted.filter((city) => city.name.includes(q) || (city.province ?? '').includes(q));
  }, [sorted, query]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const start = (currentPage - 1) * PAGE_SIZE;
  const pageItems = filtered.slice(start, start + PAGE_SIZE);
  const searching = query.trim().length > 0;

  const handleQueryChange = (value: string) => {
    setQuery(value);
    setPage(1);
  };

  const goToPage = (next: number) => {
    const clamped = Math.min(Math.max(1, next), totalPages);
    if (clamped === currentPage) return;
    setPage(clamped);
    gridTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div>
      <div className="bg-white rounded-2xl p-4 sm:p-5 mb-8 border border-gray-100 shadow-sm max-w-3xl mx-auto">
        <div className="relative">
          <Search className="absolute top-1/2 right-4 -translate-y-1/2 text-gray-400" size={20} />
          <input
            type="text"
            value={query}
            onChange={(e) => handleQueryChange(e.target.value)}
            placeholder="جستجو در شهرها..."
            aria-label="جستجوی شهر"
            className="w-full h-12 pr-12 pl-4 rounded-xl bg-gray-50 border border-gray-200 focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/10 transition text-base"
          />
        </div>
        {searching && (
          <p className="mt-3 text-center text-sm text-gray-500">
            {filtered.length > 0
              ? `${faNumber(filtered.length)} شهر برای «${query.trim()}» پیدا شد`
              : `شهری با عبارت «${query.trim()}» پیدا نشد`}
          </p>
        )}
      </div>

      <div ref={gridTopRef} className="scroll-mt-28" />

      {pageItems.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {pageItems.map((city) => (
            <div
              key={city.id}
              className="group bg-white rounded-3xl overflow-hidden border border-gray-100 hover:border-teal-200 hover:shadow-xl hover:shadow-gray-100 transition-all duration-300"
            >
              <Link href={`/cities/${city.slug}`} className="block">
                <div className="relative h-44 sm:h-48 bg-gradient-to-br from-teal-500 via-blue-500 to-indigo-600 overflow-hidden cursor-pointer">
                  {city.coverImageUrl && (
                    <img
                      src={city.coverImageUrl}
                      alt={city.name}
                      className="w-full h-full object-cover opacity-50 group-hover:opacity-70 group-hover:scale-105 transition-all duration-700"
                    />
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/10 to-transparent" />
                  <div className="absolute inset-0 p-6 flex flex-col justify-end">
                    <div className="w-14 h-14 rounded-2xl bg-white/15 backdrop-blur-md border border-white/30 flex items-center justify-center mb-3">
                      <Building2 size={28} className="text-white" />
                    </div>
                    <h2 className="text-3xl font-black text-white mb-0.5 group-hover:translate-y-[-2px] transition-transform">
                      {city.name}
                    </h2>
                    {city.province && <p className="text-sm text-white/80">استان {city.province}</p>}
                  </div>
                </div>
              </Link>
              <div className="p-6">
                <Link href={`/cities/${city.slug}`} className="block">
                  <p className="text-sm text-gray-600 leading-relaxed mb-5 line-clamp-2 min-h-[48px]">
                    {city.shortDescription}
                  </p>
                  <div className="grid grid-cols-2 gap-3 mb-5 text-sm">
                    <div className="flex items-center gap-2 text-gray-600 p-3 rounded-xl bg-gray-50">
                      <MapPin size={16} className="text-teal-600 shrink-0" />
                      <span className="font-bold">{city.areasCount || 0}+</span>
                      <span className="text-xs text-gray-500">منطقه</span>
                    </div>
                    <div className="flex items-center gap-2 text-gray-600 p-3 rounded-xl bg-gray-50">
                      <ShieldCheck size={16} className="text-teal-600 shrink-0" />
                      <span className="font-bold">{city.servicesCount}+</span>
                      <span className="text-xs text-gray-500">خدمت</span>
                    </div>
                  </div>
                </Link>
                {city.phoneNumber && (
                  <a
                    href={`tel:${city.phoneNumber.replace(/\D/g, '')}`}
                    className="flex items-center justify-center gap-2 h-11 rounded-xl bg-gray-50 border border-gray-200 text-gray-800 font-bold text-sm mb-3 hover:bg-teal-50 hover:border-teal-200 hover:text-teal-700 transition"
                  >
                    <Phone size={16} />
                    {city.phoneNumber}
                  </a>
                )}
                <Link href={`/cities/${city.slug}`} className="block">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-gray-500">مراجعه سریع</span>
                    <span className="flex items-center gap-1 text-sm font-bold text-teal-600 group-hover:-translate-x-1 transition-transform">
                      مشاهده خدمات <ChevronLeft size={16} />
                    </span>
                  </div>
                </Link>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center gap-3 rounded-3xl border border-dashed border-gray-200 bg-white py-16 text-center">
          <SearchX size={32} className="text-gray-300" />
          <p className="font-bold text-gray-700">شهری با این نام پیدا نشد</p>
          <p className="text-sm text-gray-500">نام شهر یا استان را دوباره بررسی کنید.</p>
        </div>
      )}

      {totalPages > 1 && (
        <nav
          aria-label="صفحه‌بندی شهرها"
          className="mt-10 flex flex-wrap items-center justify-center gap-2"
        >
          <button
            type="button"
            onClick={() => goToPage(currentPage - 1)}
            disabled={currentPage === 1}
            className="inline-flex items-center gap-1 h-10 px-4 rounded-xl bg-white border border-gray-200 text-gray-700 text-sm font-bold hover:bg-gray-50 transition disabled:cursor-not-allowed disabled:opacity-40"
          >
            <ChevronRight size={16} />
            قبلی
          </button>

          {pageWindow(currentPage, totalPages).map((pageNumber) => (
            <button
              key={pageNumber}
              type="button"
              onClick={() => goToPage(pageNumber)}
              aria-current={pageNumber === currentPage ? 'page' : undefined}
              className={
                pageNumber === currentPage
                  ? 'h-10 min-w-10 px-3 rounded-xl bg-gradient-to-l from-teal-500 to-teal-600 text-white text-sm font-black shadow-sm'
                  : 'h-10 min-w-10 px-3 rounded-xl bg-white border border-gray-200 text-gray-700 text-sm font-bold hover:bg-gray-50 transition'
              }
            >
              {faNumber(pageNumber)}
            </button>
          ))}

          <button
            type="button"
            onClick={() => goToPage(currentPage + 1)}
            disabled={currentPage === totalPages}
            className="inline-flex items-center gap-1 h-10 px-4 rounded-xl bg-white border border-gray-200 text-gray-700 text-sm font-bold hover:bg-gray-50 transition disabled:cursor-not-allowed disabled:opacity-40"
          >
            بعدی
            <ChevronLeft size={16} />
          </button>
        </nav>
      )}
    </div>
  );
}
