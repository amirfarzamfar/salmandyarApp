'use client';

import { use, useEffect, useState } from 'react';
import Link from 'next/link';
import { ChevronLeft, Loader2 } from 'lucide-react';
import { AdCard } from '@/components/ads/AdCard';
import Navbar from '@/components/landing/Navbar';
import { Button } from '@/components/ui/Button';
import { adPublicService } from '@/services/ad-public.service';
import { formatFaNumber } from '@/lib/ads';
import type { AdCategoryDto, AdListingListItemDto } from '@/types/ad';
import type { PagedResponse } from '@/types/guest-request';

const PAGE_SIZE = 12;

function findCategory(categories: AdCategoryDto[], slug: string): AdCategoryDto | null {
  for (const category of categories) {
    if (category.slug === slug) return category;
    const found = findCategory(category.children ?? [], slug);
    if (found) return found;
  }
  return null;
}

export default function AdCategoryPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = use(params);
  const [category, setCategory] = useState<AdCategoryDto | null>(null);
  const [categoriesLoaded, setCategoriesLoaded] = useState(false);
  const [subCategoryId, setSubCategoryId] = useState<number | undefined>(undefined);
  const [pageNumber, setPageNumber] = useState(1);
  const [data, setData] = useState<PagedResponse<AdListingListItemDto> | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    adPublicService
      .getCategories()
      .then((res) => {
        if (active) setCategory(findCategory(res, slug));
      })
      .catch(() => {
        /* در صورت خطا، حالت «یافت نشد» نمایش داده می‌شود */
      })
      .finally(() => {
        if (active) setCategoriesLoaded(true);
      });
    return () => {
      active = false;
    };
  }, [slug]);

  useEffect(() => {
    if (!category) return;
    let cancelled = false;
    setLoading(true);
    const timer = setTimeout(() => {
      adPublicService
        .getListings({
          categoryId: category.id,
          subCategoryId,
          pageNumber,
          pageSize: PAGE_SIZE,
          sortBy: 'publishedAt',
          sortDescending: true,
        })
        .then((res) => {
          if (!cancelled) setData(res);
        })
        .catch(() => {
          if (!cancelled) setData(null);
        })
        .finally(() => {
          if (!cancelled) setLoading(false);
        });
    }, 200);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [category, subCategoryId, pageNumber]);

  const totalPages = data?.totalPages ?? 0;
  const currentPage = data?.pageNumber ?? pageNumber;
  const subCategories = (category?.children ?? []).filter((child) => child.isActive !== false);

  return (
    <div dir="rtl">
      <Navbar />
      <div className="mx-auto max-w-6xl px-4 pb-8 pt-28 sm:pt-32">
      <Link
        href="/ads"
        className="mb-4 inline-flex items-center gap-1 text-sm font-bold text-teal-600 hover:text-teal-700"
      >
        <ChevronLeft size={16} />
        بازگشت به همه آگهی‌ها
      </Link>

      <h1 className="text-2xl font-black text-slate-900 sm:text-3xl">
        {category ? category.title : categoriesLoaded ? 'دسته‌بندی یافت نشد' : 'در حال بارگذاری...'}
      </h1>
      {category?.description && (
        <p className="mt-2 max-w-3xl text-sm leading-relaxed text-slate-500">{category.description}</p>
      )}

      {!categoriesLoaded ? (
        <div className="flex flex-col items-center justify-center gap-3 py-20 text-slate-400">
          <Loader2 className="h-8 w-8 animate-spin text-teal-600" />
          <span className="text-sm font-medium">در حال بارگذاری...</span>
        </div>
      ) : !category ? (
        <div className="mt-8 rounded-2xl border border-dashed border-slate-300 bg-white py-20 text-center">
          <p className="text-base font-bold text-slate-600">این دسته‌بندی یافت نشد</p>
          <Link href="/ads" className="mt-4 inline-block">
            <Button variant="outline" size="sm">
              مشاهده همه آگهی‌ها
            </Button>
          </Link>
        </div>
      ) : (
        <>
          {subCategories.length > 0 && (
            <div className="mt-5 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  setSubCategoryId(undefined);
                  setPageNumber(1);
                }}
                className={`rounded-full border px-3 py-1.5 text-xs font-bold transition ${
                  subCategoryId == null
                    ? 'border-teal-600 bg-teal-600 text-white'
                    : 'border-slate-200 bg-white text-slate-600 hover:border-teal-300 hover:bg-teal-50'
                }`}
              >
                همه
              </button>
              {subCategories.map((child) => {
                const active = subCategoryId === child.id;
                return (
                  <button
                    key={child.id}
                    type="button"
                    onClick={() => {
                      setSubCategoryId(active ? undefined : child.id);
                      setPageNumber(1);
                    }}
                    className={`rounded-full border px-3 py-1.5 text-xs font-bold transition ${
                      active
                        ? 'border-teal-600 bg-teal-600 text-white'
                        : 'border-slate-200 bg-white text-slate-600 hover:border-teal-300 hover:bg-teal-50'
                    }`}
                  >
                    {child.title}
                  </button>
                );
              })}
            </div>
          )}

          <div className="mt-6">
            {loading ? (
              <div className="flex flex-col items-center justify-center gap-3 py-20 text-slate-400">
                <Loader2 className="h-8 w-8 animate-spin text-teal-600" />
                <span className="text-sm font-medium">در حال بارگذاری آگهی‌ها...</span>
              </div>
            ) : data && data.items.length > 0 ? (
              <>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {data.items.map((item) => (
                    <AdCard key={item.id} item={item} />
                  ))}
                </div>

                <div className="mt-8 flex items-center justify-center gap-3">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={!data.hasPreviousPage}
                    onClick={() => setPageNumber(currentPage - 1)}
                  >
                    قبلی
                  </Button>
                  <span className="text-sm font-bold text-slate-600">
                    صفحه {formatFaNumber(currentPage)} از {formatFaNumber(totalPages)}
                  </span>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={!data.hasNextPage}
                    onClick={() => setPageNumber(currentPage + 1)}
                  >
                    بعدی
                  </Button>
                </div>
              </>
            ) : (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white py-20 text-center">
                <p className="text-base font-bold text-slate-600">آگهی‌ای یافت نشد</p>
                <p className="mt-2 text-sm text-slate-400">
                  در این دسته‌بندی هنوز آگهی‌ای منتشر نشده است.
                </p>
              </div>
            )}
          </div>
        </>
      )}
      </div>
    </div>
  );
}
