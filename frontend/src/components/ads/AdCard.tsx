'use client';

import Link from 'next/link';
import {
  Briefcase,
  CalendarDays,
  ChevronLeft,
  Eye,
  Handshake,
  HeartHandshake,
  MapPin,
  Package,
  Stethoscope,
} from 'lucide-react';
import { AdTypeBadge } from '@/components/admin/ads/AdBadges';
import { buildAdPath, formatFaDate, formatFaNumber, formatToman } from '@/lib/ads';
import { AdCooperationTypeLabels, AdSalaryUnitLabels, AdType, type AdListingListItemDto } from '@/types/ad';

interface AdCardProps {
  item: AdListingListItemDto;
  /** list = کارت افقی فهرست (تصویر چپ، اطلاعات راست)؛ grid = کارت عمودی برای پیشنهادهای صفحهٔ جزئیات. */
  variant?: 'list' | 'grid';
}

const TYPE_ICON: Record<AdType, typeof Briefcase> = {
  [AdType.Employment]: Briefcase,
  [AdType.Care]: HeartHandshake,
  [AdType.MedicalService]: Stethoscope,
  [AdType.Equipment]: Package,
  [AdType.Cooperation]: Handshake,
};

function priceLabel(item: AdListingListItemDto): { text: string; muted: boolean } | null {
  const showSalary = item.type === AdType.Employment || item.type === AdType.Care;
  const hasSalary = item.minSalary != null || item.maxSalary != null;

  if (item.type === AdType.Equipment) {
    if (item.price != null) return { text: formatToman(item.price), muted: false };
    return { text: 'قیمت توافقی', muted: true };
  }

  if (!showSalary) return null;
  if (!hasSalary) return { text: 'حقوق توافقی', muted: true };

  const text =
    item.minSalary != null && item.maxSalary != null && item.minSalary !== item.maxSalary
      ? `${formatToman(item.minSalary)} تا ${formatToman(item.maxSalary)}`
      : formatToman(item.minSalary ?? item.maxSalary);
  return { text, muted: false };
}

/** Placeholder متنی/آیکونی متناسب با دسته‌بندی، برای آگهی‌های بدون تصویر. */
function ImagePlaceholder({ item, compact }: { item: AdListingListItemDto; compact: boolean }) {
  const Icon = TYPE_ICON[item.type] ?? Briefcase;
  return (
    <div className="flex h-full w-full flex-col items-center justify-center gap-1.5 bg-gradient-to-br from-slate-100 via-slate-50 to-teal-50 text-slate-400">
      <Icon size={compact ? 22 : 26} strokeWidth={1.9} className="text-teal-500/70" />
      {!compact && <span className="px-2 text-center text-[10px] font-bold leading-4 text-slate-400">{item.categoryTitle}</span>}
    </div>
  );
}

export function AdCard({ item, variant = 'grid' }: AdCardProps) {
  const location = item.cityName || item.province || '—';
  const price = priceLabel(item);
  const showCooperation =
    item.cooperationType != null && (item.type === AdType.Employment || item.type === AdType.Care);

  if (variant === 'list') {
    return (
      <Link
        href={buildAdPath(item.slug, item.cityEnglishSlug)}
        className="group flex h-full gap-3 rounded-2xl border border-slate-200/80 bg-white p-2.5 shadow-[0_1px_10px_-6px_rgba(15,23,42,0.2)] transition duration-200 hover:border-teal-200 hover:bg-teal-50/30 hover:shadow-[0_12px_30px_-18px_rgba(15,118,110,0.5)] sm:gap-4 sm:p-3"
      >
        {/* اطلاعات و متن — سمت راست کارت (RTL) */}
        <div className="flex min-w-0 flex-1 flex-col">
          <div className="flex items-center gap-1.5">
            <AdTypeBadge type={item.type} className="shrink-0" />
            {item.isFeatured && (
              <span className="shrink-0 rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-black text-amber-700">
                ویژه
              </span>
            )}
            {item.subCategoryTitle && (
              <span className="hidden truncate text-[11px] font-bold text-slate-400 sm:inline">
                {item.subCategoryTitle}
              </span>
            )}
          </div>

          <h3 className="mt-1.5 line-clamp-2 text-[14px] font-black leading-6 text-slate-900 transition group-hover:text-teal-700 sm:text-[15px]">
            {item.title}
          </h3>

          {item.summary && (
            <p className="mt-1 line-clamp-2 text-[12.5px] leading-6 text-slate-500">{item.summary}</p>
          )}

          <div className="mt-auto flex flex-wrap items-center gap-x-3 gap-y-1 pt-2 text-[11.5px] text-slate-500">
            <span className="flex min-w-0 items-center gap-1">
              <MapPin size={13} className="shrink-0 text-teal-500" />
              <span className="truncate">{location}</span>
            </span>
            <span className="flex shrink-0 items-center gap-1">
              <CalendarDays size={13} className="shrink-0 text-teal-500" />
              {formatFaDate(item.publishedAt ?? item.createdAt)}
            </span>
            {item.viewCount > 0 && (
              <span className="flex shrink-0 items-center gap-1">
                <Eye size={13} className="shrink-0 text-slate-400" />
                {formatFaNumber(item.viewCount)}
              </span>
            )}
          </div>

          {(price || showCooperation) && (
            <div className="mt-2 flex flex-wrap items-center gap-2 border-t border-dashed border-slate-100 pt-2">
              {price && (
                <span
                  className={`text-[13px] font-black ${price.muted ? 'text-slate-400' : 'text-teal-700'}`}
                >
                  {price.text}
                </span>
              )}
              {price && !price.muted && item.salaryUnit != null && (
                <span className="text-[11px] text-slate-400">{AdSalaryUnitLabels[item.salaryUnit]}</span>
              )}
              {showCooperation && (
                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-500">
                  {AdCooperationTypeLabels[item.cooperationType!]}
                </span>
              )}
              <span className="mr-auto inline-flex items-center gap-0.5 text-[12px] font-black text-teal-600 transition group-hover:-translate-x-0.5">
                مشاهده
                <ChevronLeft size={14} strokeWidth={2.6} />
              </span>
            </div>
          )}
        </div>

        {/* تصویر — سمت چپ کارت (RTL) */}
        <div className="relative h-[88px] w-[88px] shrink-0 overflow-hidden rounded-xl bg-slate-100 sm:h-[104px] sm:w-[140px] lg:h-[112px] lg:w-[168px]">
          {item.featuredImageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={item.featuredImageUrl}
              alt={item.title}
              loading="lazy"
              width={168}
              height={112}
              className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.05]"
            />
          ) : (
            <ImagePlaceholder item={item} compact />
          )}
        </div>
      </Link>
    );
  }

  // variant === 'grid'
  return (
    <Link
      href={buildAdPath(item.slug, item.cityEnglishSlug)}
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

        <div className="absolute inset-x-3 top-3 flex items-start justify-between gap-2">
          <div className="flex flex-wrap gap-1.5">
            <AdTypeBadge type={item.type} className="shadow-sm" />
            {item.isFeatured && (
              <span className="inline-flex items-center rounded-full border border-amber-200 bg-amber-50/95 px-2.5 py-0.5 text-xs font-black text-amber-700 shadow-sm backdrop-blur">
                ویژه
              </span>
            )}
          </div>
        </div>
      </div>

      <div className="flex flex-1 flex-col p-4">
        <h3 className="line-clamp-2 text-[15px] font-black leading-6 text-slate-900 transition group-hover:text-teal-700">
          {item.title}
        </h3>

        {item.summary && <p className="mt-2 line-clamp-2 text-[13px] leading-6 text-slate-500">{item.summary}</p>}

        {price && (
          <div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl bg-slate-50 px-3 py-2">
            <span className={`text-sm font-black ${price.muted ? 'text-slate-400' : 'text-teal-700'}`}>{price.text}</span>
            {!price.muted && item.salaryUnit != null && (
              <span className="text-[11px] text-slate-400">{AdSalaryUnitLabels[item.salaryUnit]}</span>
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

/** اسکلتون هم‌ابعاد با کارت فهرست افقی، برای جلوگیری از پرش چیدمان (CLS). */
export function AdCardSkeleton() {
  return (
    <div className="flex gap-3 rounded-2xl border border-slate-200/80 bg-white p-2.5 sm:gap-4 sm:p-3">
      <div className="flex min-w-0 flex-1 flex-col gap-2.5">
        <div className="h-5 w-24 animate-pulse rounded-full bg-slate-100" />
        <div className="h-4 w-4/5 animate-pulse rounded bg-slate-100" />
        <div className="h-3 w-3/5 animate-pulse rounded bg-slate-100" />
        <div className="mt-auto h-3 w-2/5 animate-pulse rounded bg-slate-100" />
      </div>
      <div className="h-[88px] w-[88px] shrink-0 animate-pulse rounded-xl bg-slate-100 sm:h-[104px] sm:w-[140px] lg:h-[112px] lg:w-[168px]" />
    </div>
  );
}
