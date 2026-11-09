'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Activity,
  ArrowLeft,
  BadgeCheck,
  CheckCircle2,
  ChevronDown,
  Clock3,
  Droplet,
  Droplets,
  FileText,
  HelpCircle,
  Lock,
  MapPin,
  MessageSquare,
  Navigation,
  Phone,
  Pill,
  Plus,
  Quote,
  Send,
  ShieldCheck,
  Sparkles,
  Syringe,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { Article, FAQItem, ServiceSeoSection } from '@/lib/types/content';
import {
  INJECTION_TYPES,
  TEHRAN_INJECTION_FAQS,
  TEHRAN_INJECTION_NOTES,
  TEHRAN_INJECTION_PRICING_FACTORS,
  TEHRAN_INJECTION_TRUST_ITEMS,
  TEHRAN_REGIONS,
  type TehranRegionKey,
  type TehranRegionTone,
} from '@/lib/data/tehran-injection-areas';
import { track } from '@/lib/analytics';
import { cn } from '@/lib/utils';
import TehranRegionMap from './TehranRegionMap';
import TehranInjectionWizard from './TehranInjectionWizard';
import { SUPPORT_PHONE_DISPLAY, SUPPORT_PHONE_TEL, TEHRAN_INJECTION_ANCHOR } from './constants';

const HERO_IMAGE = '/images/content/content-professional-nurse-preparing-injection-home-setting.jpg';

const ICON_BY_INJECTION_ICON: Record<string, LucideIcon> = {
  syringe: Syringe,
  droplet: Droplet,
  shield: ShieldCheck,
  pill: Pill,
  activity: Activity,
  drip: Droplets,
  plus: Plus,
};

const TONE: Record<
  TehranRegionTone,
  { soft: string; border: string; text: string; gradient: string; dot: string; chipActive: string }
> = {
  teal: {
    soft: 'bg-teal-50',
    border: 'border-teal-100',
    text: 'text-teal-700',
    gradient: 'from-teal-500 to-emerald-500',
    dot: 'bg-teal-500',
    chipActive: 'border-teal-600 bg-teal-600 text-white',
  },
  sky: {
    soft: 'bg-sky-50',
    border: 'border-sky-100',
    text: 'text-sky-700',
    gradient: 'from-sky-500 to-blue-500',
    dot: 'bg-sky-500',
    chipActive: 'border-sky-600 bg-sky-600 text-white',
  },
  amber: {
    soft: 'bg-amber-50',
    border: 'border-amber-100',
    text: 'text-amber-700',
    gradient: 'from-amber-500 to-orange-500',
    dot: 'bg-amber-500',
    chipActive: 'border-amber-600 bg-amber-600 text-white',
  },
  rose: {
    soft: 'bg-rose-50',
    border: 'border-rose-100',
    text: 'text-rose-700',
    gradient: 'from-rose-500 to-pink-500',
    dot: 'bg-rose-500',
    chipActive: 'border-rose-600 bg-rose-600 text-white',
  },
};

type RegionVia = 'map' | 'card' | 'explorer';

export interface TehranInjectionLandingProps {
  articles?: Article[];
  /** بخش‌های متنی که ادمین در پنل برای این لندینگ اضافه کرده است. */
  seoSections?: ServiceSeoSection[];
  /** پرسش‌های متداولی که ادمین در پنل برای این لندینگ اضافه کرده است. */
  faqs?: FAQItem[];
}

export default function TehranInjectionLanding({
  articles = [],
  seoSections = [],
  faqs = [],
}: TehranInjectionLandingProps) {
  const [selectedRegion, setSelectedRegion] = useState<TehranRegionKey | null>(null);
  const [explorerRegion, setExplorerRegion] = useState<TehranRegionKey | null>(null);
  const [selectedNeighborhood, setSelectedNeighborhood] = useState<string | null>(null);
  const [selectedInjectionType, setSelectedInjectionType] = useState<string | null>(null);
  const viewedRef = useRef(false);

  useEffect(() => {
    if (viewedRef.current) return;
    viewedRef.current = true;
    try {
      track('tehran_injection_landing_view', {});
    } catch {
      /* noop */
    }
  }, []);

  const scrollToSection = useCallback((id: string) => {
    if (typeof document === 'undefined') return;
    const el = document.getElementById(id);
    if (!el) return;
    el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, []);

  const handleRegionSelect = useCallback(
    (regionKey: TehranRegionKey, via: RegionVia) => {
      const region = TEHRAN_REGIONS.find((r) => r.key === regionKey);
      if (!region) return;
      setSelectedRegion(regionKey);
      setExplorerRegion(regionKey);
      // اگر محله قبلی به منطقه جدید تعلق ندارد، پاک شود
      setSelectedNeighborhood((prev) => (prev && region.neighborhoods.includes(prev) ? prev : null));
      try {
        track('tehran_region_selected', { regionKey, regionLabel: region.label, via });
      } catch {
        /* noop */
      }
      // در حالت موبایل، پس از انتخاب منطقه روی نقشه، به‌صورت خودکار روی «خود فرم درخواست» اسکرول شود
      if (via === 'map' && typeof window !== 'undefined' && window.matchMedia('(max-width: 1023px)').matches) {
        window.setTimeout(() => {
          document
            .getElementById(TEHRAN_INJECTION_ANCHOR.requestForm)
            ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 140);
      }
    },
    [],
  );

  const handleNeighborhoodSelect = useCallback(
    (neighborhood: string, regionKey: TehranRegionKey | null) => {
      setSelectedNeighborhood(neighborhood);
      if (regionKey) setSelectedRegion(regionKey);
      try {
        track('tehran_neighborhood_selected', {
          regionKey: regionKey ?? 'unknown',
          neighborhood,
        });
      } catch {
        /* noop */
      }
      scrollToSection(TEHRAN_INJECTION_ANCHOR.requestForm);
    },
    [scrollToSection],
  );

  const handleInjectionTypeSelect = useCallback((typeKey: string) => {
    const type = INJECTION_TYPES.find((t) => t.key === typeKey);
    setSelectedInjectionType(typeKey);
    try {
      track('injection_type_selected', {
        typeKey,
        typeLabel: type?.label ?? typeKey,
        via: 'card',
      });
    } catch {
      /* noop */
    }
    setTimeout(() => {
      const el = document.getElementById(TEHRAN_INJECTION_ANCHOR.requestForm);
      el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  }, []);

  const handleCallClick = useCallback((source: 'hero' | 'sticky_bar' | 'pricing' | 'trust') => {
    try {
      track('tehran_injection_call_clicked', { source });
    } catch {
      /* noop */
    }
  }, []);

  const explorerRegionData = explorerRegion
    ? TEHRAN_REGIONS.find((r) => r.key === explorerRegion) ?? null
    : null;

  return (
    <div className="bg-white text-slate-900">
      {/* ---------------------------------- HERO ---------------------------------- */}
      <section
        id={TEHRAN_INJECTION_ANCHOR.hero}
        className="relative overflow-hidden bg-gradient-to-br from-teal-50 via-white to-emerald-50/60 pt-28 pb-14 sm:pt-32 sm:pb-20"
      >
        <div className="pointer-events-none absolute -top-24 -right-16 h-72 w-72 rounded-full bg-teal-200/30 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 -left-16 h-80 w-80 rounded-full bg-emerald-200/25 blur-3xl" />
        <div className="container relative mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-12">
            <div className="lg:col-span-7">
              <span className="inline-flex items-center gap-2 rounded-full border border-teal-100 bg-white px-3.5 py-1.5 text-[12px] font-black text-teal-700 shadow-sm">
                <Navigation size={14} />
                شبکه تزریقات در منزل سالمندیار — تهران
              </span>

              <h1 className="mt-5 text-3xl font-black leading-[1.3] text-slate-900 sm:text-4xl lg:text-5xl">
                تزریقات در منزل در{' '}
                <span className="bg-gradient-to-l from-teal-600 to-emerald-500 bg-clip-text text-transparent">
                  شمال، جنوب، شرق و غرب تهران
                </span>
              </h1>

              <p className="mt-4 max-w-2xl text-[15px] leading-8 text-slate-600 sm:text-base sm:leading-9">
                برای دریافت خدمات تزریقات در منزل، منطقه و محله خود را انتخاب کنید. سالمندیار پس از بررسی
                درخواست، امکان اعزام پرستار و زمان ارائه خدمت را با شما هماهنگ می‌کند.
              </p>

              <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
                <button
                  type="button"
                  onClick={() => scrollToSection(TEHRAN_INJECTION_ANCHOR.regions)}
                  className="inline-flex min-h-[52px] items-center justify-center gap-2 rounded-2xl bg-gradient-to-l from-teal-600 to-teal-500 px-7 py-3.5 text-base font-black text-white shadow-xl shadow-teal-600/25 transition hover:scale-[1.02] hover:shadow-2xl"
                >
                  <MapPin size={19} />
                  انتخاب منطقه و ثبت درخواست
                </button>
                <a
                  href={`tel:${SUPPORT_PHONE_TEL}`}
                  onClick={() => handleCallClick('hero')}
                  className="inline-flex min-h-[52px] items-center justify-center gap-2 rounded-2xl border-2 border-teal-200 bg-white px-7 py-3.5 text-base font-black text-teal-700 shadow-sm transition hover:border-teal-500 hover:bg-teal-50"
                >
                  <Phone size={19} />
                  تماس با سالمندیار
                </a>
              </div>

              <div className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-2.5 text-[12.5px] font-bold text-slate-500">
                <span className="flex items-center gap-1.5">
                  <CheckCircle2 size={15} className="text-emerald-500" />
                  ثبت درخواست بدون ثبت‌نام
                </span>
                <span className="flex items-center gap-1.5">
                  <CheckCircle2 size={15} className="text-emerald-500" />
                  بررسی شرایط پیش از اعزام
                </span>
                <span className="flex items-center gap-1.5">
                  <CheckCircle2 size={15} className="text-emerald-500" />
                  رعایت دستور پزشک
                </span>
              </div>
            </div>

            <div className="lg:col-span-5">
              <div className="relative mx-auto max-w-md">
                <div className="overflow-hidden rounded-[28px] border border-white/70 bg-gradient-to-br from-teal-100 to-emerald-50 shadow-[0_30px_70px_-30px_rgba(13,148,136,0.55)]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={HERO_IMAGE}
                    alt="پرستار سالمندیار در حال آماده‌سازی تزریق امن در منزل"
                    className="aspect-[4/3] w-full object-cover"
                    loading="eager"
                  />
                </div>
                <div className="absolute -bottom-5 right-4 flex items-center gap-2.5 rounded-2xl border border-slate-100 bg-white/95 px-3.5 py-2.5 shadow-lg backdrop-blur">
                  <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-teal-50 text-teal-600">
                    <ShieldCheck size={16} />
                  </span>
                  <div className="leading-tight">
                    <p className="text-[12px] font-black text-slate-900">بررسی صلاحیت پرستار</p>
                    <p className="text-[10.5px] font-bold text-slate-500">پیش از هر اعزام</p>
                  </div>
                </div>
                <div className="absolute -top-4 left-4 hidden items-center gap-2.5 rounded-2xl border border-slate-100 bg-white/95 px-3.5 py-2.5 shadow-lg backdrop-blur sm:flex">
                  <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
                    <Clock3 size={16} />
                  </span>
                  <div className="leading-tight">
                    <p className="text-[12px] font-black text-slate-900">هماهنگی زمان مراجعه</p>
                    <p className="text-[10.5px] font-bold text-slate-500">پس از ثبت درخواست</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ------------------------------ REGIONS BLOCK ------------------------------ */}
      <section id={TEHRAN_INJECTION_ANCHOR.regions} className="scroll-mt-24 py-14 sm:py-20">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <SectionHeader
            eyebrow="انتخاب محدوده"
            title="در کدام منطقه تهران به پرستار تزریقات نیاز دارید؟"
            description="روی نقشه یا یکی از کارت‌های منطقه بزنید تا محله‌های قابل بررسی و مسیر ثبت درخواست همان محدوده نمایش داده شود."
          />

          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:gap-10">
            <div className="lg:col-span-5">
              <div className="rounded-[28px] border border-slate-100 bg-gradient-to-b from-white to-slate-50/60 p-4 shadow-sm sm:p-6">
                <TehranRegionMap
                  selectedRegion={selectedRegion}
                  onSelect={(key, via) => handleRegionSelect(key, via)}
                />
                <p className="mt-3 rounded-2xl bg-slate-50 px-3.5 py-2.5 text-[11px] leading-6 text-slate-500">
                  {TEHRAN_INJECTION_NOTES.openMapDisclaimer}
                </p>
              </div>
            </div>

            <div className="lg:col-span-7">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {TEHRAN_REGIONS.map((region) => {
                  const tone = TONE[region.tone];
                  const active = selectedRegion === region.key;
                  return (
                    <div
                      key={region.key}
                      className={cn(
                        'flex flex-col rounded-3xl border bg-white p-5 transition-all',
                        active
                          ? 'border-teal-300 shadow-[0_18px_45px_-25px_rgba(13,148,136,0.5)] ring-1 ring-teal-100'
                          : 'border-slate-100 hover:border-slate-200 hover:shadow-lg',
                      )}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-2.5">
                          <span
                            className={cn(
                              'flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br text-white shadow-md',
                              tone.gradient,
                            )}
                          >
                            <MapPin size={18} />
                          </span>
                          <div>
                            <h3 className="text-[15px] font-black text-slate-900">{region.label}</h3>
                            <p className="text-[11px] font-bold text-slate-500">{region.tagline}</p>
                          </div>
                        </div>
                        {active && (
                          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-teal-600 text-white">
                            <CheckCircle2 size={14} strokeWidth={3} />
                          </span>
                        )}
                      </div>

                      <p className="mt-3 text-[12px] leading-6 text-slate-500 line-clamp-2">
                        {region.description}
                      </p>

                      <div className="mt-3 flex flex-wrap gap-1.5">
                        {region.neighborhoods.slice(0, 4).map((n) => (
                          <span
                            key={n}
                            className={cn('rounded-full px-2.5 py-1 text-[10.5px] font-bold', tone.soft, tone.text)}
                          >
                            {n}
                          </span>
                        ))}
                        <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[10.5px] font-bold text-slate-500">
                          +{Math.max(0, region.neighborhoods.length - 4)} محله
                        </span>
                      </div>

                      <div className="mt-4 flex items-center gap-2 border-t border-slate-50 pt-4">
                        <button
                          type="button"
                          onClick={() => {
                            handleRegionSelect(region.key, 'card');
                            scrollToSection(`region-${region.key}`);
                          }}
                          className="flex-1 rounded-xl border border-slate-200 px-3 py-2.5 text-[12.5px] font-black text-slate-700 transition hover:border-teal-300 hover:bg-teal-50/50 hover:text-teal-700"
                        >
                          مشاهده خدمات منطقه
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            handleRegionSelect(region.key, 'card');
                            scrollToSection(TEHRAN_INJECTION_ANCHOR.requestForm);
                          }}
                          className="flex-1 rounded-xl bg-teal-600 px-3 py-2.5 text-[12.5px] font-black text-white shadow-md shadow-teal-600/25 transition hover:bg-teal-700"
                        >
                          ثبت درخواست
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Explorer panel */}
          <AnimatePresence>
            {explorerRegionData && (
              <motion.div
                key={explorerRegionData.key}
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -12 }}
                transition={{ duration: 0.28, ease: 'easeOut' }}
                className="mt-8 overflow-hidden rounded-[28px] border border-slate-100 bg-white shadow-[0_24px_60px_-30px_rgba(15,118,110,0.4)]"
              >
                <div
                  className={cn(
                    'flex flex-wrap items-center justify-between gap-3 border-b border-white/20 bg-gradient-to-l px-5 py-4 text-white sm:px-7',
                    TONE[explorerRegionData.tone].gradient,
                  )}
                >
                  <div className="flex items-center gap-2.5">
                    <MapPin size={20} />
                    <div>
                      <p className="text-[15px] font-black">{explorerRegionData.title}</p>
                      <p className="text-[11.5px] font-bold text-white/85">{explorerRegionData.tagline}</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setExplorerRegion(null)}
                    className="rounded-full border border-white/30 bg-white/15 px-3 py-1.5 text-[11.5px] font-black backdrop-blur transition hover:bg-white/25"
                  >
                    بستن
                  </button>
                </div>

                <div className="px-5 py-5 sm:px-7 sm:py-6">
                  <p className="text-[13px] leading-8 text-slate-600">{explorerRegionData.description}</p>

                  <p className="mt-5 text-[12.5px] font-black text-slate-700">
                    محله‌های قابل بررسی در {explorerRegionData.label}
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {explorerRegionData.neighborhoods.map((n) => {
                      const active = selectedNeighborhood === n && selectedRegion === explorerRegionData.key;
                      return (
                        <button
                          key={n}
                          type="button"
                          onClick={() => handleNeighborhoodSelect(n, explorerRegionData.key)}
                          aria-pressed={active}
                          className={cn(
                            'rounded-full border px-3.5 py-2 text-[12.5px] font-black transition',
                            active
                              ? TONE[explorerRegionData.tone].chipActive
                              : 'border-slate-200 bg-white text-slate-700 hover:border-teal-300 hover:bg-teal-50/50',
                          )}
                        >
                          {n}
                        </button>
                      );
                    })}
                  </div>

                  <p className="mt-4 rounded-2xl bg-slate-50 px-3.5 py-2.5 text-[11.5px] leading-6 text-slate-500">
                    {TEHRAN_INJECTION_NOTES.coverageDisclaimer}
                  </p>

                  <div className="mt-5 flex flex-col gap-2.5 sm:flex-row">
                    <button
                      type="button"
                      onClick={() => scrollToSection(TEHRAN_INJECTION_ANCHOR.requestForm)}
                      className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-2xl bg-gradient-to-l from-teal-600 to-teal-500 px-6 py-3 text-[14px] font-black text-white shadow-lg shadow-teal-600/25 transition hover:scale-[1.01]"
                    >
                      <Send size={17} />
                      ثبت درخواست در {explorerRegionData.label}
                    </button>
                    <button
                      type="button"
                      onClick={() => scrollToSection(`region-${explorerRegionData.key}`)}
                      className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-2xl border-2 border-slate-200 px-6 py-3 text-[14px] font-black text-slate-700 transition hover:border-teal-300 hover:bg-teal-50/40"
                    >
                      اطلاعات کامل منطقه
                      <ArrowLeft size={17} />
                    </button>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </section>

      {/* --------------------------- REGION DETAIL SECTIONS --------------------------- */}
      <section className="border-t border-slate-100 bg-gradient-to-b from-white to-slate-50/70 py-14 sm:py-20">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <SectionHeader
            eyebrow="معرفی مناطق چهارگانه"
            title="خدمات تزریقات در هر محدوده تهران"
            description="هر محدوده محله‌های نمونه و مسیر هماهنگی اختصاصی خود را دارد."
          />

          <div className="space-y-6">
            {TEHRAN_REGIONS.map((region, index) => {
              const tone = TONE[region.tone];
              const active = selectedRegion === region.key;
              return (
                <article
                  key={region.key}
                  id={`region-${region.key}`}
                  className={cn(
                    'scroll-mt-24 overflow-hidden rounded-[28px] border bg-white transition-shadow',
                    active ? 'border-teal-200 shadow-lg' : 'border-slate-100',
                  )}
                >
                  <div className="grid grid-cols-1 lg:grid-cols-12">
                    <div className={cn('lg:col-span-4', index % 2 === 1 ? 'lg:order-2' : '')}>
                      <div className={cn('h-full bg-gradient-to-br p-6 text-white sm:p-7', tone.gradient)}>
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-white/15 px-3 py-1 text-[10.5px] font-black backdrop-blur">
                          <MapPin size={12} />
                          {region.label}
                        </span>
                        <h3 className="mt-3 text-xl font-black leading-tight sm:text-2xl">{region.title}</h3>
                        <p className="mt-2 text-[12.5px] font-bold text-white/85">{region.tagline}</p>
                        <div className="mt-5 rounded-2xl border border-white/20 bg-white/10 p-3.5 backdrop-blur">
                          <p className="text-[11px] font-black text-white/90">تعداد محله‌های نمونه</p>
                          <p className="mt-0.5 text-2xl font-black">{region.neighborhoods.length.toLocaleString('fa-IR')}</p>
                        </div>
                      </div>
                    </div>

                    <div className={cn('p-6 sm:p-7 lg:col-span-8', index % 2 === 1 ? 'lg:order-1' : '')}>
                      <p className="text-[13.5px] leading-8 text-slate-600">{region.description}</p>

                      <p className="mt-5 text-[12.5px] font-black text-slate-700">
                        محله‌های نمونه (نیازمند تأیید پوشش عملیاتی)
                      </p>
                      <div className="mt-3 flex flex-wrap gap-2">
                        {region.neighborhoods.map((n) => {
                          const chipActive = selectedNeighborhood === n && selectedRegion === region.key;
                          return (
                            <button
                              key={n}
                              type="button"
                              onClick={() => handleNeighborhoodSelect(n, region.key)}
                              aria-pressed={chipActive}
                              className={cn(
                                'rounded-full border px-3.5 py-2 text-[12.5px] font-black transition',
                                chipActive
                                  ? tone.chipActive
                                  : 'border-slate-200 bg-white text-slate-700 hover:border-teal-300 hover:bg-teal-50/50',
                              )}
                            >
                              {n}
                            </button>
                          );
                        })}
                      </div>

                      <p className="mt-4 rounded-2xl bg-amber-50/70 px-3.5 py-2.5 text-[11.5px] leading-6 text-amber-800">
                        {TEHRAN_INJECTION_NOTES.prescriptionDisclaimer}
                      </p>

                      <div className="mt-5 flex flex-col gap-2.5 sm:flex-row">
                        <button
                          type="button"
                          onClick={() => {
                            handleRegionSelect(region.key, 'card');
                            scrollToSection(TEHRAN_INJECTION_ANCHOR.requestForm);
                          }}
                          className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-2xl bg-gradient-to-l from-teal-600 to-teal-500 px-6 py-3 text-[14px] font-black text-white shadow-lg shadow-teal-600/25 transition hover:scale-[1.01]"
                        >
                          <Send size={17} />
                          ثبت درخواست در {region.label}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            handleRegionSelect(region.key, 'card');
                            setExplorerRegion(region.key);
                            scrollToSection(TEHRAN_INJECTION_ANCHOR.regions);
                          }}
                          className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-2xl border-2 border-slate-200 px-6 py-3 text-[14px] font-black text-slate-700 transition hover:border-teal-300 hover:bg-teal-50/40"
                        >
                          <MapPin size={17} />
                          نمایش روی نقشه
                        </button>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* ---------------------------- INJECTION TYPE CARDS ---------------------------- */}
      <section id={TEHRAN_INJECTION_ANCHOR.services} className="scroll-mt-24 py-14 sm:py-20">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <SectionHeader
            eyebrow="انواع خدمات"
            title="چه نوع خدمات تزریقی نیاز دارید؟"
            description="نوع تزریق را انتخاب کنید تا در فرم درخواست از قبل مشخص شود."
          />

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {INJECTION_TYPES.map((type) => {
              const Icon = ICON_BY_INJECTION_ICON[type.icon] ?? Syringe;
              const active = selectedInjectionType === type.key;
              return (
                <button
                  key={type.key}
                  type="button"
                  onClick={() => handleInjectionTypeSelect(type.key)}
                  aria-pressed={active}
                  className={cn(
                    'group flex flex-col items-start gap-3 rounded-3xl border-2 bg-white p-5 text-right transition-all',
                    active
                      ? 'border-teal-500 shadow-[0_18px_45px_-25px_rgba(13,148,136,0.5)]'
                      : 'border-slate-100 hover:-translate-y-0.5 hover:border-teal-200 hover:shadow-lg',
                  )}
                >
                  <span
                    className={cn(
                      'flex h-12 w-12 items-center justify-center rounded-2xl transition',
                      active ? 'bg-teal-600 text-white' : 'bg-teal-50 text-teal-600 group-hover:bg-teal-100',
                    )}
                  >
                    <Icon size={22} />
                  </span>
                  <div>
                    <h3 className="text-[15px] font-black text-slate-900">{type.label}</h3>
                    <p className="mt-1 text-[12px] leading-6 text-slate-500">{type.description}</p>
                  </div>
                  <span className="mt-auto inline-flex items-center gap-1.5 text-[12.5px] font-black text-teal-600">
                    {active ? 'انتخاب شد' : 'ثبت درخواست'}
                    <ArrowLeft size={15} className="transition-transform group-hover:-translate-x-1" />
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* -------------------------------- REQUEST FORM -------------------------------- */}
      <section
        id={TEHRAN_INJECTION_ANCHOR.request}
        className="scroll-mt-24 border-y border-slate-100 bg-gradient-to-b from-slate-50 via-white to-slate-50 py-14 sm:py-20"
      >
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <SectionHeader
            eyebrow="ثبت درخواست"
            title="درخواست اختصاصی تزریقات در منزل"
            description="در چند مرحله کوتاه، منطقه، محله، نوع تزریق و زمان موردنیاز را ثبت کنید؛ نیازی به ثبت‌نام نیست."
          />

          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:gap-10">
            <div className="lg:col-span-4">
              <div className="space-y-4">
                {[
                  { icon: MapPin, title: 'انتخاب منطقه و محله', desc: 'محدوده و محله خود را مشخص می‌کنید.' },
                  { icon: Syringe, title: 'نوع تزریق', desc: 'نوع تزریق تجویزشده را انتخاب می‌کنید.' },
                  { icon: Clock3, title: 'زمان و شرایط', desc: 'زمان موردنیاز و وضعیت نسخه را وارد می‌کنید.' },
                  { icon: BadgeCheck, title: 'کد پیگیری', desc: 'بلافاصله کد پیگیری درخواست صادر می‌شود.' },
                ].map((item, idx) => (
                  <div key={item.title} className="flex items-start gap-3.5 rounded-2xl border border-slate-100 bg-white p-4">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-teal-50 text-teal-600">
                      <item.icon size={18} />
                    </span>
                    <div>
                      <p className="text-[13.5px] font-black text-slate-900">
                        <span className="text-teal-600">{idx + 1}. </span>
                        {item.title}
                      </p>
                      <p className="mt-0.5 text-[12px] leading-6 text-slate-500">{item.desc}</p>
                    </div>
                  </div>
                ))}

                <div className="flex items-start gap-2.5 rounded-2xl border border-emerald-100 bg-emerald-50/60 p-4">
                  <Lock size={17} className="mt-0.5 shrink-0 text-emerald-600" />
                  <p className="text-[11.5px] leading-6 text-emerald-800">
                    اطلاعات حساس پزشکی غیرضروری دریافت نمی‌شود. ثبت درخواست بدون نسخه به‌معنای تأیید انجام خدمت
                    نیست؛ کارشناسان شرایط و دستور پزشک را بررسی می‌کنند.
                  </p>
                </div>
              </div>
            </div>

            <div id={TEHRAN_INJECTION_ANCHOR.requestForm} className="scroll-mt-24 lg:col-span-8">
              <TehranInjectionWizard
                preselectedRegion={selectedRegion}
                preselectedNeighborhood={selectedNeighborhood}
                preselectedInjectionType={selectedInjectionType}
                onRegionSelected={(key) => setSelectedRegion(key)}
              />
            </div>
          </div>
        </div>
      </section>

      {/* ---------------------------------- PRICING ---------------------------------- */}
      <section id={TEHRAN_INJECTION_ANCHOR.pricing} className="scroll-mt-24 py-14 sm:py-20">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <SectionHeader
            eyebrow="هزینه خدمات"
            title="هزینه تزریقات در منزل تهران چقدر است؟"
            description="برای شفافیت کامل، مبلغ قطعی روی سایت اعلام نمی‌شود. هزینه بر اساس عوامل زیر تعیین و پیش از انجام خدمت به شما اعلام می‌شود."
          />

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {TEHRAN_INJECTION_PRICING_FACTORS.map((factor) => (
              <div
                key={factor.title}
                className="rounded-3xl border border-slate-100 bg-white p-5 transition hover:border-teal-200 hover:shadow-lg"
              >
                <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-amber-50 text-amber-600">
                  <FileText size={18} />
                </span>
                <h3 className="mt-3 text-[14.5px] font-black text-slate-900">{factor.title}</h3>
                <p className="mt-1.5 text-[12px] leading-6 text-slate-500">{factor.description}</p>
              </div>
            ))}
          </div>

          <div className="mt-8 flex flex-col items-center justify-between gap-5 rounded-[28px] bg-gradient-to-l from-teal-700 via-teal-600 to-emerald-600 p-6 text-white shadow-2xl shadow-teal-700/20 sm:p-8 lg:flex-row">
            <div className="text-center lg:text-right">
              <p className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-white/15 px-3 py-1 text-[11px] font-black backdrop-blur">
                <Sparkles size={12} />
                استعلام هزینه پیش از ثبت نهایی
              </p>
              <h3 className="mt-3 text-xl font-black leading-tight sm:text-2xl">
                برای اطلاع از هزینه دقیق، درخواست خود را ثبت کنید
              </h3>
              <p className="mt-2 max-w-xl text-[13px] leading-7 text-teal-50">
                پس از ثبت، کارشناسان سالمندیار هزینه را بر اساس نوع تزریق، محدوده و زمان مراجعه به‌صورت شفاف
                اعلام می‌کنند و بدون تأیید شما خدمتی انجام نمی‌شود.
              </p>
            </div>
            <div className="flex w-full flex-col gap-2.5 sm:w-auto sm:flex-row">
              <button
                type="button"
                onClick={() => scrollToSection(TEHRAN_INJECTION_ANCHOR.requestForm)}
                className="inline-flex min-h-[50px] items-center justify-center gap-2 rounded-2xl bg-white px-6 py-3.5 text-[14.5px] font-black text-teal-700 shadow-lg transition hover:scale-[1.02]"
              >
                <Send size={18} />
                استعلام هزینه و ثبت درخواست
              </button>
              <a
                href={`tel:${SUPPORT_PHONE_TEL}`}
                onClick={() => handleCallClick('pricing')}
                className="inline-flex min-h-[50px] items-center justify-center gap-2 rounded-2xl border border-white/30 bg-white/15 px-6 py-3.5 text-[14.5px] font-black text-white backdrop-blur transition hover:bg-white/25"
              >
                <Phone size={18} />
                مشاوره تلفنی
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* ----------------------------------- TRUST ----------------------------------- */}
      <section
        id={TEHRAN_INJECTION_ANCHOR.trust}
        className="scroll-mt-24 border-t border-slate-100 bg-gradient-to-b from-slate-50/70 to-white py-14 sm:py-20"
      >
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <SectionHeader
            eyebrow="اعتمادسازی"
            title="چرا برای تزریقات در منزل سالمندیار را انتخاب کنیم؟"
            description="ما بدون آمار ساختگی و وعده‌های غیرمستند، بر اصول کاری خود تمرکز می‌کنیم."
          />

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {TEHRAN_INJECTION_TRUST_ITEMS.map((item) => (
              <div key={item.title} className="flex items-start gap-3.5 rounded-3xl border border-slate-100 bg-white p-5">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600">
                  <ShieldCheck size={18} />
                </span>
                <div>
                  <h3 className="text-[14.5px] font-black text-slate-900">{item.title}</h3>
                  <p className="mt-1 text-[12px] leading-6 text-slate-500">{item.description}</p>
                </div>
              </div>
            ))}

            <div className="flex flex-col justify-between gap-4 rounded-3xl bg-gradient-to-br from-teal-700 to-emerald-700 p-5 text-white">
              <div className="flex items-start gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-white/15 text-white">
                  <MessageSquare size={18} />
                </span>
                <div>
                  <h3 className="text-[14.5px] font-black">سوالی دارید؟</h3>
                  <p className="mt-1 text-[12px] leading-6 text-teal-50">
                    کارشناسان سالمندیار برای بررسی شرایط شما آماده پاسخگویی هستند.
                  </p>
                </div>
              </div>
              <a
                href={`tel:${SUPPORT_PHONE_TEL}`}
                onClick={() => handleCallClick('trust')}
                className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-2xl bg-white px-5 py-3 text-[13.5px] font-black text-teal-700 transition hover:scale-[1.02]"
              >
                <Phone size={17} />
                {SUPPORT_PHONE_DISPLAY}
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* --------------------------- ADMIN SEO SECTIONS (TEXT) --------------------------- */}
      {seoSections.length > 0 && (
        <section className="border-t border-slate-100 py-14 sm:py-20">
          <div className="container mx-auto px-4 sm:px-6 lg:px-8">
            <div className="mx-auto max-w-3xl space-y-5">
              {seoSections.map((section, idx) => (
                <article
                  key={section.id ?? idx}
                  className="rounded-3xl border border-slate-100 bg-white p-6 sm:p-7"
                >
                  {section.heading && (
                    <h2 className="text-lg font-black leading-relaxed text-slate-900 sm:text-xl">
                      {section.heading}
                    </h2>
                  )}
                  {section.content && (
                    <p className="mt-3 whitespace-pre-line text-[13.5px] leading-8 text-slate-600">
                      {section.content}
                    </p>
                  )}
                </article>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* ---------------------------------- ARTICLES ---------------------------------- */}
      {articles.length > 0 && (
        <section id={TEHRAN_INJECTION_ANCHOR.articles} className="scroll-mt-24 py-14 sm:py-20">
          <div className="container mx-auto px-4 sm:px-6 lg:px-8">
            <SectionHeader
              eyebrow="راهنمای آموزشی"
              title="راهنمای تزریقات در مناطق تهران"
              description="مقالات مرتبط از مجله سلامت سالمندیار برای انتخاب آگاهانه‌تر."
            />

            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {articles.map((article) => (
                <Link
                  key={article.id}
                  href={`/articles/${article.slug}`}
                  className="group flex flex-col overflow-hidden rounded-3xl border border-slate-100 bg-white transition hover:-translate-y-0.5 hover:border-teal-200 hover:shadow-xl"
                >
                  <div className="aspect-[16/10] overflow-hidden bg-gradient-to-br from-teal-50 to-slate-100">
                    {article.featuredImageUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={article.featuredImageUrl}
                        alt={article.title}
                        className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
                        loading="lazy"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-teal-300">
                        <FileText size={36} />
                      </div>
                    )}
                  </div>
                  <div className="flex flex-1 flex-col p-5">
                    <div className="flex items-center gap-2 text-[10.5px] font-bold text-slate-400">
                      <Clock3 size={12} />
                      {article.estimatedReadingTimeMinutes || 5} دقیقه مطالعه
                    </div>
                    <h3 className="mt-2 line-clamp-2 text-[14.5px] font-black leading-snug text-slate-900 transition group-hover:text-teal-700">
                      {article.title}
                    </h3>
                    {(article.excerpt || article.shortAnswer) && (
                      <p className="mt-2 line-clamp-2 text-[12px] leading-6 text-slate-500">
                        {article.excerpt || article.shortAnswer}
                      </p>
                    )}
                    <span className="mt-4 inline-flex items-center gap-1.5 text-[12.5px] font-black text-teal-600">
                      مطالعه مقاله
                      <ArrowLeft size={15} className="transition-transform group-hover:-translate-x-1" />
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* ------------------------------------ FAQ ------------------------------------ */}
      <section
        id={TEHRAN_INJECTION_ANCHOR.faq}
        className="scroll-mt-24 border-t border-slate-100 bg-gradient-to-b from-white to-slate-50/70 py-14 sm:py-20"
      >
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <SectionHeader
            eyebrow="سوالات متداول"
            title="پرسش‌های رایج درباره تزریقات در منزل تهران"
            description="پاسخ‌ها شفاف و بدون وعده قطعی هستند."
          />
          <div className="mx-auto max-w-3xl">
            <FaqAccordion extraFaqs={faqs} />
          </div>
        </div>
      </section>

      {/* -------------------------------- FINAL CTA ---------------------------------- */}
      <section className="pb-24 pt-4 sm:pb-20">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <div className="relative overflow-hidden rounded-[32px] bg-gradient-to-br from-teal-700 via-teal-600 to-emerald-600 p-8 text-white shadow-2xl shadow-teal-700/25 sm:p-12">
            <div className="pointer-events-none absolute -right-10 -top-16 h-64 w-64 rounded-full bg-white/10 blur-3xl" />
            <div className="relative flex flex-col items-center gap-6 text-center">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-white/15 px-3.5 py-1.5 text-[11.5px] font-black backdrop-blur">
                <Quote size={12} />
                آماده ثبت درخواست هستید؟
              </span>
              <h2 className="max-w-2xl text-2xl font-black leading-tight sm:text-3xl">
                منطقه تهران را انتخاب کنید و درخواست پرستار تزریقات را ثبت کنید
              </h2>
              <p className="max-w-2xl text-[13.5px] leading-7 text-teal-50">
                پس از ثبت، کارشناسان سالمندیار برای بررسی محدوده، زمان و شرایط تزریق با شما تماس می‌گیرند.
              </p>
              <div className="flex w-full flex-col gap-2.5 sm:w-auto sm:flex-row">
                <button
                  type="button"
                  onClick={() => scrollToSection(TEHRAN_INJECTION_ANCHOR.requestForm)}
                  className="inline-flex min-h-[52px] items-center justify-center gap-2 rounded-2xl bg-white px-8 py-3.5 text-base font-black text-teal-700 shadow-xl transition hover:scale-[1.02]"
                >
                  <Send size={19} />
                  ثبت درخواست تزریقات
                </button>
                <a
                  href={`tel:${SUPPORT_PHONE_TEL}`}
                  onClick={() => handleCallClick('hero')}
                  className="inline-flex min-h-[52px] items-center justify-center gap-2 rounded-2xl border border-white/30 bg-white/15 px-8 py-3.5 text-base font-black text-white backdrop-blur transition hover:bg-white/25"
                >
                  <Phone size={19} />
                  {SUPPORT_PHONE_DISPLAY}
                </a>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ------------------------------- STICKY BAR (MOBILE) ------------------------------- */}
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-100 bg-white/95 px-3 py-2.5 pb-[calc(env(safe-area-inset-bottom)+10px)] shadow-[0_-10px_30px_-15px_rgba(15,23,42,0.25)] backdrop-blur lg:hidden">
        <div className="mx-auto flex max-w-xl items-center gap-2.5">
          <button
            type="button"
            onClick={() => scrollToSection(TEHRAN_INJECTION_ANCHOR.requestForm)}
            className="inline-flex min-h-[48px] flex-[1.4] items-center justify-center gap-2 rounded-2xl bg-gradient-to-l from-teal-600 to-teal-500 px-4 text-[14px] font-black text-white shadow-lg shadow-teal-600/25"
          >
            <Send size={17} />
            ثبت درخواست
          </button>
          <a
            href={`tel:${SUPPORT_PHONE_TEL}`}
            onClick={() => handleCallClick('sticky_bar')}
            className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-2xl border-2 border-teal-200 bg-white px-4 text-[14px] font-black text-teal-700"
          >
            <Phone size={17} />
            تماس
          </a>
        </div>
      </div>
      {/* فاصله برای نوار ثابت موبایل */}
      <div className="h-16 lg:hidden" aria-hidden="true" />
    </div>
  );
}

function SectionHeader({
  eyebrow,
  title,
  description,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
}) {
  return (
    <div className="mx-auto mb-9 max-w-3xl text-center">
      {eyebrow && (
        <p className="mb-3 inline-flex items-center gap-1.5 rounded-full border border-teal-100 bg-teal-50 px-3 py-1.5 text-[11.5px] font-black text-teal-700">
          <Sparkles size={12} />
          {eyebrow}
        </p>
      )}
      <h2 className="text-2xl font-black leading-tight text-slate-900 sm:text-3xl">{title}</h2>
      {description && (
        <p className="mx-auto mt-3 max-w-2xl text-[13.5px] leading-7 text-slate-500">{description}</p>
      )}
    </div>
  );
}

function FaqAccordion({ extraFaqs = [] }: { extraFaqs?: FAQItem[] }) {
  const items = [
    ...TEHRAN_INJECTION_FAQS.map((faq) => ({ key: `base-${faq.id}`, question: faq.question, answer: faq.answer })),
    ...extraFaqs.map((faq, idx) => ({
      key: `admin-${faq.id ?? idx}`,
      question: faq.question,
      answer: faq.answer,
    })),
  ];
  const [openKey, setOpenKey] = useState<string | null>(items[0]?.key ?? null);

  return (
    <div className="space-y-3">
      {items.map((faq) => {
        const isOpen = openKey === faq.key;
        const buttonId = `tehran-faq-btn-${faq.key}`;
        const panelId = `tehran-faq-panel-${faq.key}`;
        return (
          <div
            key={faq.key}
            className={cn(
              'overflow-hidden rounded-2xl border bg-white transition-all',
              isOpen ? 'border-teal-200 shadow-lg shadow-teal-50/50' : 'border-slate-100 hover:border-slate-200',
            )}
          >
            <h3>
              <button
                id={buttonId}
                type="button"
                aria-expanded={isOpen}
                aria-controls={panelId}
                onClick={() => setOpenKey(isOpen ? null : faq.key)}
                className="flex w-full items-center justify-between gap-4 p-5 text-right focus:outline-none focus:ring-2 focus:ring-inset focus:ring-teal-500"
              >
                <span className="flex items-start gap-3 text-[14px] font-black leading-relaxed text-slate-900">
                  <HelpCircle size={18} className="mt-0.5 shrink-0 text-teal-600" />
                  {faq.question}
                </span>
                <ChevronDown
                  size={20}
                  className={cn(
                    'shrink-0 text-teal-600 transition-transform duration-300',
                    isOpen ? 'rotate-180' : '',
                  )}
                />
              </button>
            </h3>
            <div
              id={panelId}
              role="region"
              aria-labelledby={buttonId}
              className={cn('overflow-hidden transition-all duration-300', isOpen ? 'max-h-[600px]' : 'max-h-0')}
            >
              <p className="border-t border-slate-50 px-5 pb-5 pt-4 text-[13px] leading-7 text-slate-600">
                {faq.answer}
              </p>
            </div>
          </div>
        );
      })}
    </div>
  );
}
