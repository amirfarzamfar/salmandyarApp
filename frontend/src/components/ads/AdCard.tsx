'use client';

import Link from 'next/link';
import { CalendarDays, ChevronLeft, Eye, MapPin } from 'lucide-react';
import { AdTypeBadge } from '@/components/admin/ads/AdBadges';
import { formatFaDate, formatFaNumber, formatToman } from '@/lib/ads';
import { AdCooperationTypeLabels, AdSalaryUnitLabels, AdType, type AdListingListItemDto } from '@/types/ad';

interface AdCardProps {
  item: AdListingListItemDto;
}

export function AdCard({ item }: AdCardProps) {
  const location = item.cityName || item.province || '—';
  const showSalary = item.type === AdType.Employment || item.type === AdType.Care;
  const hasSalary = item.minSalary != null || item.maxSalary != null;

  const salaryText = hasSalary
    ? item.minSalary != null && item.maxSalary != null && item.minSalary !== item.maxSalary
      ? `${formatToman(item.minSalary)} تا ${formatToman(item.maxSalary)}`
      : formatToman(item.minSalary ?? item.maxSalary)
    : 'توافقی';

  const priceText = item.type === AdType.Equipment && item.price != null ? formatToman(item.price) : null;

  return (
    <Link
      href={`/ads/${item.slug}`}
      className="group flex h-full flex-col overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-[0_2px_14px_-8px_rgba(15,23,42,0.18)] transition duration-300 hover:-translate-y-1 hover:border-teal-200 hover:shadow-[0_20px_42px_-22px_rgba(15,118,110,0.45)]"
    >
      <div className="relative aspect-[16/10] w-full overflow-hidden bg-gradient-to-br from-teal-100 via-teal-50 to-emerald-50">
        {item.featuredImageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={item.featuredImageUrl}
            alt={item.title}
            loading="lazy"
            className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.06]"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center">
            <span className="text-lg font-black tracking-tight text-teal-700/60">سالمندیار</span>
          </div>
        )}

        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/25 to-transparent opacity-0 transition group-hover:opacity-100" />

        <div className="absolute inset-x-3 top-3 flex items-start justify-between gap-2">
          <div className="flex flex-wrap gap-1.5">
            <AdTypeBadge type={item.type} className="shadow-sm" />
            {item.isFeatured && (
              <span className="inline-flex items-center rounded-full border border-amber-200 bg-amber-50/95 px-2.5 py-0.5 text-xs font-black text-amber-700 shadow-sm backdrop-blur">
                ویژه
              </span>
            )}
          </div>
          {item.subCategoryTitle && (
            <span className="hidden max-w-[45%] truncate rounded-full bg-white/85 px-2.5 py-0.5 text-[11px] font-bold text-slate-600 shadow-sm backdrop-blur sm:inline-flex">
              {item.subCategoryTitle}
            </span>
          )}
        </div>
      </div>

      <div className="flex flex-1 flex-col p-4">
        <h3 className="line-clamp-2 text-[15px] font-black leading-6 text-slate-900 transition group-hover:text-teal-700">
          {item.title}
        </h3>

        {item.summary && (
          <p className="mt-2 line-clamp-2 text-[13px] leading-6 text-slate-500">{item.summary}</p>
        )}

        {(showSalary || priceText) && (
          <div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl bg-slate-50 px-3 py-2">
            <span className="text-sm font-black text-teal-700">{priceText ?? salaryText}</span>
            {!priceText && item.salaryUnit != null && (
              <span className="text-[11px] text-slate-400">{AdSalaryUnitLabels[item.salaryUnit]}</span>
            )}
            {!priceText && item.cooperationType != null && (
              <span className="rounded-full bg-white px-2 py-0.5 text-[11px] font-bold text-slate-500 ring-1 ring-slate-200">
                {AdCooperationTypeLabels[item.cooperationType]}
              </span>
            )}
          </div>
        )}

        <div className="mt-auto space-y-2.5 pt-4">
          <div className="flex items-center gap-3 text-[12px] text-slate-500">
            <span className="flex min-w-0 items-center gap-1">
              <MapPin size={14} className="shrink-0 text-teal-500" />
              <span className="truncate">{location}</span>
            </span>
            <span className="flex shrink-0 items-center gap-1">
              <CalendarDays size={14} className="shrink-0 text-teal-500" />
              {formatFaDate(item.publishedAt ?? item.createdAt)}
            </span>
          </div>

          <div className="flex items-center justify-between border-t border-dashed border-slate-100 pt-2.5">
            <span className="flex items-center gap-1 text-[11px] font-medium text-slate-400">
              <Eye size={13} className="shrink-0" />
              {formatFaNumber(item.viewCount)} بازدید
            </span>
            <span className="inline-flex items-center gap-1 text-[12px] font-black text-teal-600 transition group-hover:-translate-x-0.5">
              مشاهده
              <ChevronLeft size={14} strokeWidth={2.6} />
            </span>
          </div>
        </div>
      </div>
    </Link>
  );
}
