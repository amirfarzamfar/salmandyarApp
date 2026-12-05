import Link from 'next/link';
import { ChevronLeft, MapPin } from 'lucide-react';
import { MarketplaceBadges, ProviderRating } from '@/components/marketplace/MarketplaceBadges';
import { marketplacePriceLabel, type ServiceListingPublicDto } from '@/types/marketplace';

interface ServiceListingCardProps {
  item: ServiceListingPublicDto;
}

/** کارت نمایش خدمات بازار در فهرست‌ها و بخش‌های صفحهٔ اصلی. */
export function ServiceListingCard({ item }: ServiceListingCardProps) {
  const location = [item.city, item.province].filter((part) => part && part.trim() !== '').join(' · ') || '—';

  return (
    <Link
      href={`/marketplace/services/${item.slug}`}
      className="group flex h-full flex-col overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-[0_2px_14px_-8px_rgba(15,23,42,0.18)] transition duration-300 hover:-translate-y-1 hover:border-teal-200 hover:shadow-[0_20px_42px_-22px_rgba(15,118,110,0.45)]"
    >
      <div className="relative aspect-[16/9] w-full overflow-hidden bg-gradient-to-br from-teal-100 via-teal-50 to-emerald-50">
        <div className="flex h-full w-full items-center justify-center">
          <span className="text-lg font-black tracking-tight text-teal-700/50">سالمندیار</span>
        </div>
        <div className="absolute inset-x-3 top-3">
          <MarketplaceBadges kind={item.providerKind} verified={item.providerVerified} featured={item.isFeatured} />
        </div>
      </div>

      <div className="flex flex-1 flex-col p-4">
        {item.categoryTitle && (
          <span className="mb-1 text-[11px] font-bold text-teal-600">{item.categoryTitle}</span>
        )}
        <h3 className="line-clamp-2 text-[15px] font-black leading-6 text-slate-900 transition group-hover:text-teal-700">
          {item.title}
        </h3>

        {item.summary && (
          <p className="mt-2 line-clamp-2 text-[13px] leading-6 text-slate-500">{item.summary}</p>
        )}

        <div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl bg-slate-50 px-3 py-2">
          <span className="text-sm font-black text-teal-700">{marketplacePriceLabel(item)}</span>
        </div>

        <div className="mt-auto space-y-2.5 pt-4">
          <div className="flex items-center justify-between gap-2 text-[12px] text-slate-500">
            <span className="flex min-w-0 items-center gap-1">
              <MapPin size={14} className="shrink-0 text-teal-500" />
              <span className="truncate">{location}</span>
            </span>
            <ProviderRating average={item.providerRatingAverage} count={item.providerRatingCount} />
          </div>

          <div className="flex items-center justify-between border-t border-dashed border-slate-100 pt-2.5">
            <span className="truncate text-[11px] font-medium text-slate-400">{item.providerDisplayName}</span>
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
