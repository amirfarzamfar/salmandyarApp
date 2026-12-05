import { BadgeCheck, Building2, Star, UserRound } from 'lucide-react';
import {
  MarketplaceProviderKind,
  type ServiceListingPublicDto,
} from '@/types/marketplace';

interface MarketplaceBadgesProps {
  kind?: MarketplaceProviderKind | null;
  verified?: boolean;
  featured?: boolean;
  className?: string;
}

/** نشان‌های کوچک نوع ارائه‌دهنده/تأیید/ویژه؛ مشترک میان کارت و صفحهٔ خدمت. */
export function MarketplaceBadges({ kind, verified, featured, className }: MarketplaceBadgesProps) {
  return (
    <div className={`flex flex-wrap items-center gap-1.5 ${className ?? ''}`}>
      {kind != null && (
        <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white/90 px-2 py-0.5 text-[11px] font-bold text-slate-600 shadow-sm">
          {kind === MarketplaceProviderKind.Organization ? <Building2 size={11} /> : <UserRound size={11} />}
          {kind === MarketplaceProviderKind.Organization ? 'مرکز / سازمان' : 'فردی'}
        </span>
      )}
      {verified && (
        <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-black text-emerald-700 shadow-sm">
          <BadgeCheck size={11} />
          تأیید‌شده
        </span>
      )}
      {featured && (
        <span className="inline-flex items-center rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-black text-amber-700 shadow-sm">
          ویژه
        </span>
      )}
    </div>
  );
}

/** نمایش امتیاز ارائه‌دهنده (۰ تا ۵). */
export function ProviderRating({ average, count }: { average: number; count: number }) {
  if (!count) {
    return <span className="text-[11px] text-slate-400">بدون امتیاز</span>;
  }
  // امتیاز در بک‌اند صحیح ذخیره می‌شود؛ برای نمایش ستاره‌ای تا ۵ نرمال می‌شود.
  const stars = Math.max(0, Math.min(5, Math.round(average / 20)));
  return (
    <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-600">
      <Star size={12} fill="currentColor" />
      {new Intl.NumberFormat('fa-IR').format(stars)}
      <span className="font-medium text-slate-400">({new Intl.NumberFormat('fa-IR').format(count)})</span>
    </span>
  );
}
