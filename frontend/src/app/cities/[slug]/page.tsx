import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import {
  MapPin,
  Phone,
  ShieldCheck,
  ChevronLeft,
  Clock,
  CheckCircle2,
  Building2,
  FileText,
  HeartPulse,
  Sparkles,
  Megaphone,
  Users,
  UserCheck,
  BadgeCheck,
  CalendarDays,
  Eye,
  Star,
  ClipboardList,
} from 'lucide-react';
import Navbar from '@/components/landing/Navbar';
import Footer from '@/components/landing/Footer';
import Breadcrumb from '@/components/seo/Breadcrumb';
import ArticleRichContent from '@/components/content/ArticleRichContent';
import { LocalBusinessSchema, FAQSchema } from '@/lib/seo/structured-data';
import { listArticles, getCityBySlug, getCityAds, getCityProviders } from '@/lib/content-api';
import { stripHtml } from '@/lib/utils';
import { buildAdPath, formatFaDate, formatFaNumber, formatToman } from '@/lib/ads';
import type {
  City,
  FAQItem,
  CityServicePublic,
  CityAreaPublic,
  CityAdItem,
  CityProviderPublic,
  CityStatsPublic,
  RelatedCity,
} from '@/lib/types/content';

/**
 * صفحهٔ عمومی شهر از CMS با fetch بدون‌کش (no-store) تغذیه می‌شود؛ بنابراین باید در
 * زمان درخواست رندر شود تا تغییرات پنل ادمین بلافاصله دیده شود و صفحهٔ استاتیکِ
 * کهنه نمایش داده نشود (مطابق الگوی صفحهٔ مقاله).
 */
export const dynamic = 'force-dynamic';

type Params = { params: Promise<{ slug: string }> };

/** مسیرهای واقعی موجود برای اتصال دکمه‌های اقدام. */
const REQUEST_URL = '/portal/home-care/request';
/** فرم درخواست فوری (بدون ثبت‌نام) برای همهٔ خدمات، از جمله تزریقات. */
const GUEST_REQUEST_URL = '/guest-request';
const FAMILY_ADS_URL = '/portal/my-ads';
const PROVIDER_ADS_URL = '/nurse-portal/my-ads';
const COOPERATION_URL = '/cooperation';
const ADS_BROWSE_URL = '/ads';

/** مسیر ثبت درخواست خدمات: همهٔ خدمات (از جمله تزریقات) → فرم درخواست فوری عمومی. */
function serviceRequestHref(service: CityServicePublic): string {
  return service.serviceDefinitionId
    ? `${GUEST_REQUEST_URL}?serviceDefinitionId=${service.serviceDefinitionId}`
    : GUEST_REQUEST_URL;
}

const MARKET_STATUS_LABELS: Record<string, string> = {
  Planning: 'در حال برنامه‌ریزی',
  Recruiting: 'در حال جذب نیرو',
  ReadyForRequests: 'آماده دریافت درخواست',
  LimitedOperation: 'فعالیت محدود',
  FullyOperational: 'فعالیت کامل',
  TemporarilyInactive: 'موقتاً غیرفعال',
};

const PROVIDER_KIND_LABELS: Record<string, string> = {
  Individual: 'پرستار / مراقب',
  Organization: 'مرکز خدمات',
};

const AD_TYPE_LABELS: Record<string, string> = {
  Employment: 'استخدام',
  Care: 'درخواست مراقبت',
  MedicalService: 'خدمات درمانی',
  Equipment: 'تجهیزات',
  Cooperation: 'آمادگی همکاری',
};

const PRICE_UNIT_LABELS: Record<string, string> = {
  hourly: 'ساعتی',
  shift: 'شیفتی',
  daily: 'روزانه',
  monthly: 'ماهانه',
  session: 'هر نوبت',
  negotiable: 'توافقی',
};

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { slug } = await params;
  const city = await getCityBySlug(slug);
  if (!city) return { title: 'شهر یافت نشد' };

  const description =
    city.metaDescription ||
    city.shortDescription ||
    stripHtml(city.aboutRegion || '') ||
    `خدمات پرستاری و مراقبت از سالمند در ${city.name}`;

  const canonical = city.canonicalUrl || `/cities/${city.slug}`;
  const shouldIndex = !city.isNoIndex;

  return {
    title: city.metaTitle || `پرستار و مراقبت از سالمند در ${city.name} | سالمندیار`,
    description,
    keywords: [
      city.primaryKeyword,
      `پرستار در منزل ${city.name}`,
      `مراقب سالمند ${city.name}`,
      `پرستار در ${city.name}`,
      ...(city.secondaryKeywords || []),
    ].filter((k): k is string => Boolean(k && k.trim())),
    alternates: { canonical },
    robots: {
      index: shouldIndex,
      follow: !city.isNoFollow,
    },
    openGraph: {
      title: city.ogTitle || city.metaTitle || `پرستار و مراقبت از سالمند در ${city.name} | سالمندیار`,
      description: city.ogDescription || description,
      type: 'website',
      url: `/cities/${city.slug}`,
      images: city.ogImageUrl ? [city.ogImageUrl] : undefined,
    },
    twitter: {
      card: (city.twitterCardType as 'summary_large_image' | 'summary') || 'summary_large_image',
      title: city.metaTitle || `پرستار و مراقبت از سالمند در ${city.name} | سالمندیار`,
      description,
      images: city.ogImageUrl ? [city.ogImageUrl] : (city.twitterImageUrl ? [city.twitterImageUrl] : undefined),
    },
  };
}

/* ============================ بخش‌های ماژولار صفحه ============================ */

/** کارت بخش‌بندی‌شده با سرصفحه آیکون‌دار؛ پایهٔ چیدمان همهٔ بخش‌ها. */
function Section({
  icon,
  title,
  subtitle,
  children,
  id,
}: {
  icon: React.ReactNode;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  id?: string;
}) {
  return (
    <section id={id} className="bg-white rounded-3xl p-7 sm:p-8 border border-gray-100 shadow-sm scroll-mt-28">
      <div className="flex items-center gap-3 mb-6">
        <div className="w-12 h-12 rounded-2xl bg-teal-50 text-teal-600 flex items-center justify-center shrink-0">
          {icon}
        </div>
        <div>
          <h2 className="text-2xl font-black text-gray-900">{title}</h2>
          {subtitle && <p className="text-sm text-gray-500 mt-0.5">{subtitle}</p>}
        </div>
      </div>
      {children}
    </section>
  );
}

/** متن قیمت یک خدمت؛ در صورت نبود قیمت، پیام استعلام نمایش داده می‌شود (بدون داده ساختگی). */
function servicePriceText(service: CityServicePublic): { text: string; muted: boolean } {
  if (service.showPrice === false) {
    return { text: 'برای استعلام قیمت درخواست ثبت کنید', muted: true };
  }
  const min = service.minPrice ?? service.startingPrice ?? null;
  const max = service.maxPrice ?? null;
  const unit = service.priceUnit ? PRICE_UNIT_LABELS[service.priceUnit] || service.priceUnit : '';
  if (min != null && max != null && max !== min) {
    return { text: `${formatToman(min)} تا ${formatToman(max)}${unit ? ` (${unit})` : ''}`, muted: false };
  }
  if (min != null) {
    return { text: `از ${formatToman(min)}${unit ? ` (${unit})` : ''}`, muted: false };
  }
  return { text: 'برای استعلام قیمت درخواست ثبت کنید', muted: true };
}

function ServiceCard({ service, cityName }: { service: CityServicePublic; cityName: string }) {
  const price = servicePriceText(service);
  const href = service.landingUrl || (service.serviceSlug ? `/services/${service.serviceSlug}` : REQUEST_URL);
  // ادمین می‌تواند مسیر اختصاصی تعیین کند؛ در غیر این صورت بر اساس نوع خدمت انتخاب می‌شود.
  const requestHref =
    service.requestUrl && service.requestUrl !== REQUEST_URL
      ? service.requestUrl
      : serviceRequestHref(service);
  return (
    <div className="group flex flex-col gap-4 p-5 rounded-2xl bg-white border border-gray-100 hover:border-teal-200 hover:shadow-md transition">
      <div className="flex items-start gap-4">
        <div className="w-12 h-12 rounded-xl bg-teal-100 text-teal-700 flex items-center justify-center shrink-0 group-hover:bg-teal-500 group-hover:text-white transition overflow-hidden">
          {service.imageUrl ? (
            <img src={service.imageUrl} alt={service.title} className="w-full h-full object-cover" />
          ) : (
            <Sparkles size={22} />
          )}
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5 flex-wrap mb-1">
            <h3 className="font-black text-gray-900 group-hover:text-teal-700 transition">{service.title}</h3>
            {service.isFeatured && (
              <span className="rounded-full bg-amber-50 border border-amber-200 px-2 py-0.5 text-[11px] font-black text-amber-700">
                ویژه
              </span>
            )}
            {service.has24HourService && (
              <span className="rounded-full bg-blue-50 border border-blue-200 px-2 py-0.5 text-[11px] font-bold text-blue-700">
                ۲۴ ساعته
              </span>
            )}
          </div>
          {service.cityDescription && (
            <p className="text-xs text-gray-500 leading-relaxed line-clamp-2 mb-1.5">{service.cityDescription}</p>
          )}
          <div className={`text-sm font-black ${price.muted ? 'text-gray-400' : 'text-teal-700'}`}>{price.text}</div>
          {service.estimatedResponseMinutes ? (
            <div className="mt-1 flex items-center gap-1 text-[11px] text-gray-500">
              <Clock size={12} className="text-teal-500" />
              پاسخ‌گویی حدود {formatFaNumber(service.estimatedResponseMinutes)} دقیقه
            </div>
          ) : null}
        </div>
      </div>
      <div className="flex items-center gap-2 pt-1">
        <Link
          href={requestHref}
          className="inline-flex flex-1 items-center justify-center h-10 px-4 rounded-xl bg-gradient-to-l from-teal-500 to-blue-600 text-white text-sm font-black hover:shadow-lg hover:shadow-teal-500/20 transition"
        >
          ثبت درخواست در {cityName}
        </Link>
        {href !== requestHref && (
          <Link
            href={href}
            className="inline-flex items-center justify-center gap-1 h-10 px-4 rounded-xl bg-gray-50 border border-gray-200 text-gray-700 text-sm font-bold hover:bg-gray-100 transition"
          >
            جزئیات
            <ChevronLeft size={15} />
          </Link>
        )}
      </div>
    </div>
  );
}

function AdMiniCard({ ad, citySlug }: { ad: CityAdItem; citySlug: string }) {
  return (
    <Link
      href={buildAdPath(ad.slug, citySlug)}
      className="group flex gap-3 rounded-2xl border border-slate-200 bg-white p-3 hover:border-teal-200 hover:bg-teal-50/30 transition"
    >
      {ad.featuredImageUrl ? (
        <img
          src={ad.featuredImageUrl}
          alt={ad.title}
          loading="lazy"
          className="h-20 w-24 rounded-xl object-cover shrink-0"
        />
      ) : (
        <div className="h-20 w-24 rounded-xl bg-gradient-to-br from-teal-50 to-emerald-50 flex items-center justify-center shrink-0">
          <Megaphone size={20} className="text-teal-500/70" />
        </div>
      )}
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5 mb-1 flex-wrap">
          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-600">
            {AD_TYPE_LABELS[ad.type] || ad.type}
          </span>
          {ad.isFeatured && (
            <span className="rounded-full bg-amber-50 border border-amber-200 px-2 py-0.5 text-[11px] font-black text-amber-700">
              ویژه
            </span>
          )}
        </div>
        <h4 className="font-bold text-sm text-slate-900 line-clamp-2 group-hover:text-teal-700 transition leading-snug">
          {ad.title}
        </h4>
        <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500">
          {(ad.neighborhood || ad.region) && (
            <span className="flex items-center gap-1">
              <MapPin size={12} className="text-teal-500" />
              {ad.neighborhood || ad.region}
            </span>
          )}
          <span className="flex items-center gap-1">
            <CalendarDays size={12} className="text-teal-500" />
            {formatFaDate(ad.publishedAt || ad.createdAt)}
          </span>
          {ad.viewCount > 0 && (
            <span className="flex items-center gap-1">
              <Eye size={12} className="text-slate-400" />
              {formatFaNumber(ad.viewCount)}
            </span>
          )}
        </div>
      </div>
      <ChevronLeft size={18} className="text-slate-300 group-hover:text-teal-600 group-hover:-translate-x-0.5 transition shrink-0 self-center" />
    </Link>
  );
}

function ProviderCard({ provider }: { provider: CityProviderPublic }) {
  const kindLabel = provider.kind ? PROVIDER_KIND_LABELS[provider.kind] : undefined;
  return (
    <Link
      href={`/marketplace/providers/${provider.slug}`}
      className="group flex items-start gap-3 rounded-2xl border border-slate-200 bg-white p-4 hover:border-teal-200 hover:shadow-md transition"
    >
      {provider.avatarUrl ? (
        <img
          src={provider.avatarUrl}
          alt={provider.displayName}
          loading="lazy"
          className="h-14 w-14 rounded-2xl object-cover shrink-0"
        />
      ) : (
        <div className="h-14 w-14 rounded-2xl bg-teal-50 flex items-center justify-center shrink-0">
          <UserCheck size={22} className="text-teal-500" />
        </div>
      )}
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5 flex-wrap">
          <h4 className="font-black text-sm text-slate-900 group-hover:text-teal-700 transition truncate">
            {provider.displayName}
          </h4>
          {provider.professionalVerified && <BadgeCheck size={16} className="text-teal-600 shrink-0" />}
        </div>
        {kindLabel && <div className="text-[11px] font-bold text-slate-400 mt-0.5">{kindLabel}</div>}
        {provider.bio && <p className="mt-1 text-[12px] text-slate-500 leading-relaxed line-clamp-2">{provider.bio}</p>}
        <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500">
          {(provider.ratingAverage ?? 0) > 0 && (
            <span className="flex items-center gap-1 font-bold text-amber-600">
              <Star size={12} className="fill-amber-500 text-amber-500" />
              {formatFaNumber(provider.ratingAverage)}
              {provider.ratingCount ? <span className="text-slate-400">({formatFaNumber(provider.ratingCount)})</span> : null}
            </span>
          )}
          {(provider.completedBookingsCount ?? 0) > 0 && (
            <span className="flex items-center gap-1">
              <CheckCircle2 size={12} className="text-teal-500" />
              {formatFaNumber(provider.completedBookingsCount)} خدمت انجام‌شده
            </span>
          )}
          {provider.city && (
            <span className="flex items-center gap-1">
              <MapPin size={12} className="text-teal-500" />
              {provider.city}
            </span>
          )}
        </div>
      </div>
    </Link>
  );
}

/** کارت آماری کوچک؛ فقط برای اعداد واقعی (>۰) استفاده می‌شود. */
function StatBox({ label, value }: { label: string; value: number }) {
  return (
    <div className="bg-white/10 rounded-2xl p-4 border border-white/10">
      <div className="text-2xl font-black text-white mb-0.5">{formatFaNumber(value)}</div>
      <div className="text-xs text-white/80">{label}</div>
    </div>
  );
}

export default async function CityDetailPage({ params }: Params) {
  const { slug } = await params;

  const [city, ads, providers, articlesResult] = await Promise.all([
    getCityBySlug(slug),
    getCityAds(slug, 8),
    getCityProviders(slug, 12),
    listArticles({ pageSize: 50 }),
  ]);

  if (!city) notFound();

  const c: City = city;
  const stats: CityStatsPublic | undefined = c.stats;
  const cityServices = c.cityServices || [];
  const areas: CityAreaPublic[] = (c.areas && c.areas.length > 0)
    ? c.areas
    : (c.coveredAreas || []).map((name, i) => ({ id: i, name, displayOrder: i } as CityAreaPublic));
  const relatedCities: RelatedCity[] = c.relatedCities || [];
  const articles = articlesResult?.items || [];

  const phoneRaw = (c.phoneNumber || '').replace(/\D/g, '') || '09128718237';
  const phoneDisplay = c.phoneNumber || '۰۹۱۲۸۷۱۸۲۳۷';

  // سوالات متداول فقط از CMS خوانده می‌شوند؛ سوال بدون پاسخ نمایش داده نمی‌شود تا اسکیما با محتوای واقعی صفحه هم‌خوان بماند.
  const localFAQs: FAQItem[] = (c.faqs || [])
    .filter((f) => (f.question || '').trim() && (f.answer || '').trim())
    .sort((a, b) => (a.displayOrder || 0) - (b.displayOrder || 0));

  // پرچم‌های وضعیت بازار (مستقل از انتشار/سئو)
  const acceptsServiceRequests = c.acceptsServiceRequests !== false;
  const acceptsAdListings = c.acceptsAdListings === true;
  const acceptsNurseRecruitment = c.acceptsNurseRecruitment === true;
  const providesDispatchedServices = c.providesDispatchedServices === true;
  const adOnlyMarket = c.adOnlyMarket === true;

  const showCityServices = c.showCityServices !== false && cityServices.length > 0;
  const showCityAds = (ads?.showAds ?? false) && !!(ads && (ads.familySection.items.length > 0 || ads.providerSection.items.length > 0));
  const showProviders = providers.length > 0;

  // Hero — مقدماتی از CMS، در نبود مقدار از اطلاعات واقعی شهر استفاده می‌شود.
  const heroTitle = c.heroTitle || `خدمات پرستاری و مراقبت از سالمند در ${c.name}`;
  const heroSubtitle =
    c.heroSubtitle ||
    c.shortDescription ||
    stripHtml(c.aboutRegion || '') ||
    `خدمات پرستاری در منزل، در تمام مناطق ${c.name}`;
  const heroDescription = c.heroDescription || '';

  const heroPrimary = (() => {
    if (c.showHeroPrimaryButton !== false && c.heroPrimaryButtonText && c.heroPrimaryButtonUrl) {
      return { text: c.heroPrimaryButtonText, url: c.heroPrimaryButtonUrl };
    }
    if (acceptsServiceRequests) return { text: `ثبت درخواست خدمات در ${c.name}`, url: GUEST_REQUEST_URL };
    if (acceptsAdListings) return { text: `مشاهده آگهی‌های ${c.name}`, url: ADS_BROWSE_URL };
    return null;
  })();

  const heroSecondary = (() => {
    if (c.showHeroSecondaryButton !== false && c.heroSecondaryButtonText && c.heroSecondaryButtonUrl) {
      return { text: c.heroSecondaryButtonText, url: c.heroSecondaryButtonUrl };
    }
    if (acceptsAdListings) return { text: `ثبت آگهی در ${c.name}`, url: FAMILY_ADS_URL };
    return null;
  })();

  const heroStatItems = stats
    ? [
        { label: 'خدمات فعال', value: stats.activeServices },
        { label: 'ارائه‌دهنده تأییدشده', value: stats.verifiedProviders },
        { label: 'آگهی فعال', value: stats.activeAds },
        { label: 'منطقه تحت پوشش', value: stats.areasCount },
      ].filter((s) => s.value > 0)
    : [];
  const showHeroStats = c.showHeroStats !== false && heroStatItems.length > 0;

  // دکمه‌های اقدام سریع بر اساس وضعیت واقعی بازار
  const quickActions = [
    acceptsServiceRequests && { text: 'ثبت درخواست خدمات', href: GUEST_REQUEST_URL, icon: <ClipboardList size={16} />, primary: true },
    acceptsAdListings && { text: `مشاهده آگهی‌های ${c.name}`, href: ADS_BROWSE_URL, icon: <Megaphone size={16} />, primary: false },
    acceptsAdListings && { text: 'ثبت آگهی استخدام', href: FAMILY_ADS_URL, icon: <FileText size={16} />, primary: false },
    acceptsNurseRecruitment && { text: 'ثبت‌نام به‌عنوان پرستار', href: COOPERATION_URL, icon: <UserCheck size={16} />, primary: false },
  ].filter(Boolean) as Array<{ text: string; href: string; icon: React.ReactNode; primary: boolean }>;

  const trustItems = stats
    ? [
        { label: 'خدمت انجام‌شده', value: stats.serviceRequests },
        { label: 'نیروی تأییدشده', value: stats.verifiedProviders },
        { label: 'آگهی فعال', value: stats.activeAds },
        { label: 'منطقه تحت پوشش', value: stats.areasCount },
      ].filter((s) => s.value > 0)
    : [];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {(acceptsServiceRequests || providesDispatchedServices) && <LocalBusinessSchema city={c} />}
      <FAQSchema faqs={localFAQs} pageUrl={`/cities/${c.slug}`} />
      <Navbar />

      <main className="pt-28 pb-20">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <Breadcrumb
            items={[
              { name: 'شهرهای تحت پوشش', href: '/cities' },
              { name: c.name, href: `/cities/${c.slug}` },
            ]}
          />

          {/* ============================ Hero ============================ */}
          <div className="relative rounded-3xl overflow-hidden mb-10 shadow-2xl">
            <div className="absolute inset-0 bg-gradient-to-br from-teal-600 via-blue-600 to-indigo-700" />
            {c.coverImageUrl && (
              <img
                src={c.coverImageUrl}
                alt={c.name}
                className="absolute inset-0 w-full h-full object-cover opacity-30"
              />
            )}
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(255,255,255,0.2),transparent_60%)]" />
            <div className="relative p-8 sm:p-12 lg:p-14">
              <div className="flex flex-wrap items-center gap-2 mb-5">
                {c.province && (
                  <span className="px-3 py-1 rounded-full bg-white/15 backdrop-blur text-white text-xs font-bold border border-white/25 flex items-center gap-1.5">
                    <Building2 size={13} />
                    استان {c.province}
                  </span>
                )}
                {areas.length > 0 && (
                  <span className="px-3 py-1 rounded-full bg-white/15 backdrop-blur text-white text-xs font-bold border border-white/25 flex items-center gap-1.5">
                    <MapPin size={13} />
                    {formatFaNumber(areas.length)} منطقه تحت پوشش
                  </span>
                )}
                {c.marketStatus && MARKET_STATUS_LABELS[c.marketStatus] && (
                  <span className="px-3 py-1 rounded-full bg-white/15 backdrop-blur text-white text-xs font-bold border border-white/25">
                    وضعیت بازار: {MARKET_STATUS_LABELS[c.marketStatus]}
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-end">
                <div className="lg:col-span-8">
                  <h1 className="text-4xl sm:text-5xl lg:text-6xl font-black text-white mb-5 leading-tight">
                    {heroTitle}
                  </h1>
                  <p className="text-lg sm:text-xl text-white/85 leading-relaxed mb-4 max-w-3xl">{heroSubtitle}</p>
                  {heroDescription && (
                    <p className="text-base text-white/75 leading-relaxed mb-8 max-w-3xl">{heroDescription}</p>
                  )}

                  <div className="flex flex-wrap gap-3">
                    {heroPrimary && (
                      <Link
                        href={heroPrimary.url}
                        className="inline-flex items-center gap-2 h-13 px-7 rounded-2xl bg-white text-teal-700 font-black hover:bg-gray-50 transition shadow-2xl text-lg py-3"
                      >
                        {heroPrimary.text}
                      </Link>
                    )}
                    {heroSecondary && (
                      <Link
                        href={heroSecondary.url}
                        className="inline-flex items-center gap-2 h-13 px-7 rounded-2xl bg-white/15 backdrop-blur-md text-white font-black hover:bg-white/25 transition border border-white/30 text-lg py-3"
                      >
                        {heroSecondary.text}
                      </Link>
                    )}
                    {c.phoneNumber && (
                      <a
                        href={`tel:${phoneRaw}`}
                        className="inline-flex items-center gap-2 h-13 px-7 rounded-2xl bg-white/15 backdrop-blur-md text-white font-black hover:bg-white/25 transition border border-white/30 text-lg py-3"
                      >
                        <Phone size={20} />
                        {phoneDisplay}
                      </a>
                    )}
                  </div>
                </div>

                {showHeroStats && (
                  <div className="lg:col-span-4">
                    <div className="bg-white/10 backdrop-blur-xl rounded-3xl p-6 border border-white/20">
                      <div className="text-white/80 text-xs font-bold mb-3 uppercase tracking-wider">
                        آمار واقعی {c.name}
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        {heroStatItems.map((s) => (
                          <StatBox key={s.label} label={s.label} value={s.value} />
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {quickActions.length > 0 && (
                <div className="relative mt-8 pt-6 border-t border-white/15 flex flex-wrap gap-2">
                  {quickActions.map((action) => (
                    <Link
                      key={action.text}
                      href={action.href}
                      className={
                        action.primary
                          ? 'inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-yellow-400 text-slate-900 text-sm font-black hover:bg-yellow-300 transition shadow-lg'
                          : 'inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white/10 backdrop-blur border border-white/25 text-white text-sm font-bold hover:bg-white/20 transition'
                      }
                    >
                      {action.icon}
                      {action.text}
                    </Link>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-8 space-y-6">
              {/* ============================ خدمات ============================ */}
              {showCityServices && (
                <Section
                  id="city-services"
                  icon={<HeartPulse size={24} />}
                  title={`خدمات قابل ارائه در ${c.name}`}
                  subtitle={`خدمات فعال این شهر، انتخاب کنید تا درخواست خود را ثبت کنید`}
                >
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {cityServices.map((service) => (
                      <ServiceCard key={service.id} service={service} cityName={c.name} />
                    ))}
                  </div>
                </Section>
              )}

              {/* ============================ آگهی‌ها ============================ */}
              {showCityAds && ads && (
                <Section
                  id="city-ads"
                  icon={<Megaphone size={24} />}
                  title={`آگهی‌های فعال ${c.name}`}
                  subtitle="آگهی‌های منتشرشده و فعال این شهر"
                >
                  <div className="space-y-6">
                    {ads.familySection.items.length > 0 && (
                      <div>
                        <h3 className="font-black text-gray-900 mb-3 flex items-center gap-2">
                          <span className="w-2 h-2 rounded-full bg-blue-500" />
                          خانواده‌های متقاضی خدمات
                          <span className="text-xs font-bold text-gray-400">({formatFaNumber(ads.familySection.total)} آگهی)</span>
                        </h3>
                        <div className="grid grid-cols-1 gap-3">
                          {ads.familySection.items.map((ad) => (
                            <AdMiniCard key={ad.id} ad={ad} citySlug={c.slug} />
                          ))}
                        </div>
                      </div>
                    )}
                    {ads.providerSection.items.length > 0 && (
                      <div>
                        <h3 className="font-black text-gray-900 mb-3 flex items-center gap-2">
                          <span className="w-2 h-2 rounded-full bg-teal-500" />
                          ارائه‌دهندگان خدمات
                          <span className="text-xs font-bold text-gray-400">({formatFaNumber(ads.providerSection.total)} آگهی)</span>
                        </h3>
                        <div className="grid grid-cols-1 gap-3">
                          {ads.providerSection.items.map((ad) => (
                            <AdMiniCard key={ad.id} ad={ad} citySlug={c.slug} />
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                  <div className="mt-6 text-center">
                    <Link
                      href={`/ads?city=${encodeURIComponent(c.slug)}`}
                      className="inline-flex items-center gap-2 h-12 px-7 rounded-xl bg-gray-50 border border-gray-200 text-gray-800 font-bold hover:bg-gray-100 transition"
                    >
                      مشاهده همه آگهی‌های {c.name}
                      <ChevronLeft size={18} />
                    </Link>
                  </div>
                </Section>
              )}

              {/* ============================ ارائه‌دهندگان ============================ */}
              {showProviders && (
                <Section
                  icon={<Users size={24} />}
                  title={`ارائه‌دهندگان تأییدشده در ${c.name}`}
                  subtitle="پرستاران و مراکز خدمات تأییدشده سالمندیار"
                >
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {providers.map((provider) => (
                      <ProviderCard key={provider.id} provider={provider} />
                    ))}
                  </div>
                </Section>
              )}

              {/* ============================ مناطق تحت پوشش ============================ */}
              {areas.length > 0 && (
                <Section
                  icon={<MapPin size={24} />}
                  title={`مناطق تحت پوشش در ${c.name}`}
                  subtitle={`مناطق و محله‌های ${c.name} در محدوده خدمات سالمندیار`}
                >
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5">
                    {areas.map((area) => (
                      <div
                        key={`${area.id}-${area.name}`}
                        className="flex items-center gap-2 px-3.5 py-3 rounded-2xl bg-gradient-to-br from-blue-50 to-indigo-50 border border-blue-100 hover:from-blue-100 hover:to-indigo-100 transition group"
                      >
                        <MapPin size={14} className="text-blue-500 shrink-0 group-hover:text-blue-700 transition" />
                        <span className="text-sm font-bold text-gray-700 truncate">
                          {area.name}
                          {area.neighborhood && area.neighborhood !== area.name ? ` - ${area.neighborhood}` : ''}
                        </span>
                      </div>
                    ))}
                  </div>
                </Section>
              )}

              {/* ============================ درباره شهر ============================ */}
              {c.aboutRegion && (
                <section className="bg-gradient-to-br from-slate-50 to-white rounded-3xl p-7 sm:p-8 border border-gray-100">
                  <div className="flex items-center gap-3 mb-5">
                    <div className="w-12 h-12 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center">
                      <FileText size={24} />
                    </div>
                    <h2 className="text-2xl font-black text-gray-900">درباره {c.name}</h2>
                  </div>
                  <ArticleRichContent
                    html={c.aboutRegion}
                    className="richtext-content max-w-none text-gray-700 leading-loose"
                  />
                </section>
              )}

              {/* ============================ اعتماد و اعتبار ============================ */}
              {trustItems.length > 0 && (
                <section className="bg-white rounded-3xl p-7 sm:p-8 border border-gray-100 shadow-sm">
                  <div className="flex items-center gap-3 mb-6">
                    <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                      <ShieldCheck size={24} />
                    </div>
                    <div>
                      <h2 className="text-2xl font-black text-gray-900">اعتماد و اعتبار در {c.name}</h2>
                      <p className="text-sm text-gray-500 mt-0.5">آمار واقعی فعالیت سالمندیار در این شهر</p>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    {trustItems.map((item) => (
                      <div key={item.label} className="rounded-2xl bg-emerald-50/60 border border-emerald-100 p-4 text-center">
                        <div className="text-2xl font-black text-emerald-700">{formatFaNumber(item.value)}</div>
                        <div className="text-xs text-emerald-800/70 mt-1 font-bold">{item.label}</div>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {/* ============================ سوالات متداول ============================ */}
              {localFAQs.length > 0 && (
                <Section
                  icon={<FileText size={24} />}
                  title={`سوالات متداول ساکنین ${c.name}`}
                >
                  <div className="space-y-3">
                    {localFAQs.map((faq, index) => (
                      <details
                        key={faq.id}
                        className="group rounded-2xl bg-gray-50 border border-gray-100 p-5 open:bg-indigo-50/40 open:border-indigo-100 transition"
                      >
                        <summary className="flex items-center justify-between cursor-pointer font-bold text-gray-900 list-none">
                          <span className="flex items-center gap-3">
                            <span className="w-8 h-8 shrink-0 rounded-full bg-white border border-gray-200 group-open:bg-indigo-500 group-open:border-indigo-500 text-gray-500 group-open:text-white flex items-center justify-center text-sm font-black transition">
                              {formatFaNumber(index + 1)}
                            </span>
                            <span className="leading-relaxed">{faq.question}</span>
                          </span>
                          <ChevronLeft size={20} className="text-gray-400 group-open:-rotate-90 transition shrink-0" />
                        </summary>
                        <div className="pr-11 pt-4 mt-3 border-t border-gray-200/60">
                          <p className="text-gray-700 leading-loose">{faq.answer}</p>
                        </div>
                      </details>
                    ))}
                  </div>
                </Section>
              )}

              {/* ============================ دعوت به ثبت آگهی ============================ */}
              {acceptsAdListings && (
                <section className="rounded-3xl p-7 sm:p-8 bg-gradient-to-br from-amber-50 via-white to-orange-50 border-2 border-amber-100">
                  <div className="flex items-center gap-3 mb-4">
                    <div className="w-12 h-12 rounded-2xl bg-amber-100 text-amber-600 flex items-center justify-center">
                      <Megaphone size={24} />
                    </div>
                    <h2 className="text-2xl font-black text-gray-900">
                      {adOnlyMarket ? `آگهی‌های ${c.name}` : `به پرستار یا مراقب سالمند نیاز دارید؟`}
                    </h2>
                  </div>
                  <p className="text-gray-600 leading-relaxed mb-6 max-w-2xl">
                    آگهی رایگان ثبت کنید تا پرستاران و مراقبان فعال {c.name} درخواست شما را ببینند.
                  </p>
                  <div className="flex flex-col sm:flex-row gap-3">
                    <Link
                      href={FAMILY_ADS_URL}
                      className="inline-flex items-center justify-center gap-2 h-12 px-7 rounded-xl bg-gradient-to-l from-amber-500 to-orange-500 text-white font-black hover:shadow-lg transition"
                    >
                      <FileText size={18} />
                      ثبت آگهی رایگان
                    </Link>
                    <Link
                      href={ADS_BROWSE_URL}
                      className="inline-flex items-center justify-center gap-2 h-12 px-7 rounded-xl bg-white border border-gray-200 text-gray-800 font-bold hover:bg-gray-50 transition"
                    >
                      مشاهده آگهی‌ها
                      <ChevronLeft size={18} />
                    </Link>
                  </div>
                </section>
              )}

              {/* ============================ دعوت به ثبت‌نام پرستار ============================ */}
              {acceptsNurseRecruitment && (
                <section className="rounded-3xl p-7 sm:p-8 bg-gradient-to-br from-emerald-600 via-teal-600 to-teal-700 text-white relative overflow-hidden shadow-xl">
                  <div className="absolute -top-16 -right-16 w-48 h-48 rounded-full bg-white/10 blur-2xl" />
                  <div className="relative">
                    <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 border border-white/25 text-xs font-bold mb-4">
                      <UserCheck size={14} />
                      فرصت همکاری
                    </div>
                    <h2 className="text-2xl sm:text-3xl font-black mb-3 leading-tight">
                      پرستار یا مراقب هستید؟ در {c.name} به سالمندیار بپیوندید
                    </h2>
                    <p className="text-white/90 leading-relaxed mb-6 max-w-2xl">
                      با ثبت‌نام و تأیید پروفایل، درخواست‌های خدمات و آگهی‌های فعال {c.name} را دریافت کنید.
                    </p>
                    <Link
                      href={COOPERATION_URL}
                      className="inline-flex items-center justify-center gap-2 h-12 px-7 rounded-xl bg-white text-teal-700 font-black hover:bg-gray-50 transition shadow-lg"
                    >
                      <UserCheck size={18} />
                      ثبت‌نام و همکاری
                    </Link>
                  </div>
                </section>
              )}

              {/* ============================ CTA نهایی ============================ */}
              {acceptsServiceRequests && (
                <section className="bg-gradient-to-r from-indigo-600 via-blue-600 to-teal-600 rounded-3xl p-8 sm:p-12 text-white shadow-2xl relative overflow-hidden">
                  <div className="absolute inset-0 opacity-10 bg-[radial-gradient(circle_at_bottom_left,white,transparent_60%)]" />
                  <div className="relative grid grid-cols-1 lg:grid-cols-2 gap-8 items-center">
                    <div>
                      <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 backdrop-blur text-white text-xs font-bold mb-4 border border-white/25">
                        <Clock size={13} /> ثبت درخواست آنلاین در {c.name}
                      </div>
                      <h2 className="text-3xl sm:text-4xl font-black mb-4 leading-tight">
                        همین حالا درخواست خدمات در {c.name} را ثبت کنید
                      </h2>
                      <p className="opacity-90 leading-relaxed mb-6">
                        فرم درخواست را پر کنید تا کارشناسان سالمندیار برای هماهنگی خدمات در {c.name} با شما تماس بگیرند.
                      </p>
                      <div className="flex flex-col sm:flex-row gap-3">
                        <Link
                          href={GUEST_REQUEST_URL}
                          className="inline-flex items-center justify-center gap-2 h-13 px-7 rounded-2xl bg-white text-teal-700 font-black hover:bg-gray-50 transition shadow-2xl py-3"
                        >
                          <ClipboardList size={18} />
                          ثبت درخواست خدمات
                        </Link>
                        <a
                          href={`tel:${phoneRaw}`}
                          className="inline-flex items-center justify-center gap-2 h-13 px-7 rounded-2xl bg-white/15 backdrop-blur-md text-white font-black hover:bg-white/25 transition border border-white/30 py-3"
                        >
                          <Phone size={18} />
                          تماس فوری: {phoneDisplay}
                        </a>
                      </div>
                    </div>
                    {cityServices.length > 0 && (
                      <div className="grid grid-cols-2 gap-3">
                        {cityServices.slice(0, 4).map((service) => {
                          const price = servicePriceText(service);
                          return (
                            <Link
                              key={service.id}
                              href={service.landingUrl || (service.serviceSlug ? `/services/${service.serviceSlug}` : REQUEST_URL)}
                              className="bg-white/10 backdrop-blur-md rounded-2xl p-5 border border-white/20 hover:bg-white/20 transition group"
                            >
                              <div className="text-white/80 text-xs mb-1.5">خدمات</div>
                              <h4 className="font-black text-white mb-1 group-hover:text-yellow-300 transition">
                                {service.title}
                              </h4>
                              <div className="text-xs font-bold text-yellow-200">{price.text}</div>
                            </Link>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </section>
              )}
            </div>

            {/* ============================ ستون کناری ============================ */}
            <div className="lg:col-span-4 space-y-5">
              {(acceptsServiceRequests || c.phoneNumber) && (
                <div className="bg-white rounded-3xl p-6 border-2 border-teal-100 shadow-sm lg:sticky lg:top-28">
                  <div className="bg-gradient-to-br from-teal-500 via-blue-600 to-indigo-700 -m-6 mb-5 p-6 rounded-t-3xl text-white">
                    <div className="flex items-center gap-2 text-xs font-bold opacity-90 mb-2">
                      <ShieldCheck size={14} /> تماس سریع {c.name}
                    </div>
                    <h3 className="text-xl font-black mb-4 leading-tight">
                      {acceptsServiceRequests ? `ثبت درخواست سریع خدمات در ${c.name}` : `راه‌های ارتباطی سالمندیار در ${c.name}`}
                    </h3>
                    <p className="text-sm opacity-90 mb-5 leading-relaxed">
                      {acceptsServiceRequests
                        ? 'فرم را پر کنید یا با شماره زیر تماس بگیرید، کارشناس ما سریعاً با شما ارتباط می‌گیرد.'
                        : 'برای دریافت راهنمایی و اطلاعات بیشتر با ما تماس بگیرید.'}
                    </p>
                  </div>
                  <div className="space-y-3 mb-5">
                    {c.phoneNumber && (
                      <div className="flex items-center gap-3 p-4 rounded-2xl bg-gray-50 border border-gray-100">
                        <div className="w-10 h-10 rounded-xl bg-teal-100 text-teal-600 flex items-center justify-center shrink-0">
                          <Phone size={18} />
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs text-gray-500 mb-0.5">شماره تماس {c.name}</div>
                          <a
                            href={`tel:${phoneRaw}`}
                            className="font-black text-gray-900 hover:text-teal-700 transition block truncate"
                          >
                            {phoneDisplay}
                          </a>
                        </div>
                      </div>
                    )}
                    {acceptsServiceRequests && cityServices.some((s) => s.has24HourService) && (
                      <div className="flex items-center gap-3 p-4 rounded-2xl bg-gray-50 border border-gray-100">
                        <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-600 flex items-center justify-center shrink-0">
                          <Clock size={18} />
                        </div>
                        <div>
                          <div className="text-xs text-gray-500 mb-0.5">خدمات شبانه‌روزی</div>
                          <div className="font-black text-gray-900">برخی خدمات ۲۴ ساعته ارائه می‌شود</div>
                        </div>
                      </div>
                    )}
                  </div>
                  <div className="space-y-2.5">
                    {acceptsServiceRequests && (
                      <Link
                        href={GUEST_REQUEST_URL}
                        className="block w-full h-13 rounded-xl bg-gradient-to-l from-teal-500 to-blue-600 text-white font-black text-center leading-[3.25rem] hover:shadow-lg hover:shadow-teal-500/20 transition py-3"
                      >
                        ثبت درخواست خدمت
                      </Link>
                    )}
                    {c.phoneNumber && (
                      <a
                        href={`tel:${phoneRaw}`}
                        className="w-full h-12 rounded-xl bg-gray-50 text-gray-800 font-bold text-center border border-gray-200 hover:bg-gray-100 transition flex items-center justify-center gap-2"
                      >
                        <Phone size={16} />
                        تماس فوری
                      </a>
                    )}
                  </div>
                </div>
              )}

              {(acceptsAdListings || acceptsNurseRecruitment) && (
                <div className="bg-white rounded-3xl p-6 border border-gray-100 shadow-sm space-y-3">
                  <h4 className="font-black text-gray-900 flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-teal-500" />
                    فرصت‌های {c.name}
                  </h4>
                  {acceptsAdListings && (
                    <Link
                      href={FAMILY_ADS_URL}
                      className="flex items-center gap-3 p-3 rounded-2xl bg-amber-50 border border-amber-100 hover:bg-amber-100 transition"
                    >
                      <FileText size={18} className="text-amber-600 shrink-0" />
                      <span className="text-sm font-bold text-gray-800">ثبت آگهی نیاز به پرستار</span>
                      <ChevronLeft size={16} className="mr-auto text-gray-400" />
                    </Link>
                  )}
                  {acceptsNurseRecruitment && (
                    <Link
                      href={PROVIDER_ADS_URL}
                      className="flex items-center gap-3 p-3 rounded-2xl bg-teal-50 border border-teal-100 hover:bg-teal-100 transition"
                    >
                      <UserCheck size={18} className="text-teal-600 shrink-0" />
                      <span className="text-sm font-bold text-gray-800">ثبت آگهی خدمات / همکاری</span>
                      <ChevronLeft size={16} className="mr-auto text-gray-400" />
                    </Link>
                  )}
                </div>
              )}

              {articles.length > 0 && (
                <div className="bg-white rounded-3xl p-6 border border-gray-100 shadow-sm">
                  <h4 className="font-black text-gray-900 mb-4 flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-blue-500" />
                    مقالات پیشنهادی برای ساکنین {c.name}
                  </h4>
                  <div className="space-y-3.5">
                    {articles.slice(0, 4).map((art) => (
                      <Link
                        key={art.id}
                        href={`/articles/${art.slug}`}
                        className="flex gap-3 p-2 rounded-2xl hover:bg-blue-50 transition group"
                      >
                        {art.featuredImageUrl && (
                          <img
                            src={art.featuredImageUrl}
                            alt={art.title}
                            loading="lazy"
                            className="w-20 h-16 rounded-xl object-cover shrink-0"
                          />
                        )}
                        <div className="flex-1 min-w-0">
                          <h5 className="font-bold text-sm text-gray-900 group-hover:text-blue-700 transition line-clamp-2 leading-snug">
                            {art.title}
                          </h5>
                          <div className="flex items-center gap-2 mt-1.5 text-xs text-gray-500">
                            <Clock size={12} />
                            <span>{art.estimatedReadingTimeMinutes || 5} دقیقه مطالعه</span>
                          </div>
                        </div>
                      </Link>
                    ))}
                  </div>
                </div>
              )}

              {relatedCities.length > 0 && (
                <div className="bg-white rounded-3xl p-6 border border-gray-100 shadow-sm">
                  <h4 className="font-black text-gray-900 mb-4 flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-indigo-500" />
                    شهرهای دیگر {c.province ? `استان ${c.province}` : 'ایران'}
                  </h4>
                  <div className="space-y-2.5">
                    {relatedCities.map((rc) => (
                      <Link
                        key={rc.id}
                        href={`/cities/${rc.slug}`}
                        className="flex items-center gap-3 p-2 rounded-2xl hover:bg-indigo-50 transition group"
                      >
                        <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
                          <MapPin size={16} />
                        </div>
                        <span className="text-sm font-bold text-gray-800 group-hover:text-indigo-700 transition truncate">
                          {rc.name}
                        </span>
                        <ChevronLeft size={16} className="mr-auto text-gray-300 group-hover:text-indigo-500 transition" />
                      </Link>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
