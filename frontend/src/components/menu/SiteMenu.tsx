'use client';

import Link from 'next/link';
import React, { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  ChevronDown,
  ChevronLeft,
  Clock,
  Sparkles,
  Zap,
  TrendingUp,
  Pill,
  Brain,
  Activity,
  ShieldCheck,
  CheckSquare,
  Calculator,
  Stethoscope,
  Wrench,
  Dices,
  MapPin,
  Home,
  type LucideIcon,
} from 'lucide-react';
import { getSiteMenus, type SiteMenu, type SiteMenuItem, type SiteMenuLocation } from '@/lib/content-api';
import { resolveMenuIcon } from '@/lib/menu-icons';

export type DeviceKind = 'mobile' | 'tablet' | 'desktop';

/** تشخیص دستگاه فعلی کاربر بر اساس عرض صفحه (هم‌راستا با بریک‌پوینت‌های Tailwind). */
export function useDevice(): DeviceKind {
  const [device, setDevice] = useState<DeviceKind>('desktop');

  useEffect(() => {
    const compute = () => {
      const w = window.innerWidth;
      setDevice(w < 768 ? 'mobile' : w < 1024 ? 'tablet' : 'desktop');
    };
    compute();
    window.addEventListener('resize', compute);
    return () => window.removeEventListener('resize', compute);
  }, []);

  return device;
}

/** دریافت منوهای داینامیک سایت؛ در صورت خطا/نبود داده، آرایه خالی برمی‌گردد. */
export function useSiteMenus(): SiteMenu[] {
  const { data } = useQuery({
    queryKey: ['siteMenus'],
    queryFn: getSiteMenus,
    staleTime: 60 * 1000,
    refetchOnWindowFocus: false,
  });
  return data?.menus ?? [];
}

export function menuVisibleOn(menu: SiteMenu, device: DeviceKind): boolean {
  return device === 'mobile' ? menu.showOnMobile : device === 'tablet' ? menu.showOnTablet : menu.showOnDesktop;
}

export function itemVisibleOn(item: SiteMenuItem, device: DeviceKind): boolean {
  return device === 'mobile' ? item.showOnMobile : device === 'tablet' ? item.showOnTablet : item.showOnDesktop;
}

/** فیلتر آیتم‌ها بر اساس دستگاه و حذف شاخه‌های خالی. */
export function filterItems(items: SiteMenuItem[], device: DeviceKind): SiteMenuItem[] {
  return items
    .filter((item) => itemVisibleOn(item, device))
    .map((item) => ({ ...item, children: filterItems(item.children ?? [], device) }));
}

/** اولین منوی فعال برای یک محل مشخص (هدر/موبایل/فوتر). */
export function pickMenu(menus: SiteMenu[], location: SiteMenuLocation): SiteMenu | null {
  return menus.find((m) => m.location === location) ?? null;
}

function isExternal(url: string) {
  return /^https?:\/\//i.test(url);
}

interface MenuLinkProps {
  item: SiteMenuItem;
  className?: string;
  onNavigate?: () => void;
  showIcon?: boolean;
}

export function MenuLink({ item, className, onNavigate, showIcon = true }: MenuLinkProps) {
  const Icon = showIcon ? resolveMenuIcon(item.iconName) : null;
  const inner = (
    <>
      {Icon ? <Icon size={16} className="opacity-80 shrink-0" /> : null}
      <span className="truncate">{item.title}</span>
      {item.badgeText ? (
        <span className="shrink-0 inline-flex items-center rounded-full bg-teal-500/10 text-teal-700 text-[10px] font-bold px-1.5 py-0.5">
          {item.badgeText}
        </span>
      ) : null}
    </>
  );

  if (isExternal(item.url)) {
    return (
      <a href={item.url} target="_blank" rel="noopener noreferrer" className={className} onClick={onNavigate}>
        {inner}
      </a>
    );
  }

  return (
    <Link
      href={item.url}
      target={item.openInNewTab ? '_blank' : undefined}
      rel={item.openInNewTab ? 'noopener noreferrer' : undefined}
      className={className}
      onClick={onNavigate}
    >
      {inner}
    </Link>
  );
}

const TOP_LEVEL_LINK_CLASS = 'flex items-center gap-1 px-3 py-2 rounded-lg text-sm font-medium whitespace-nowrap transition';

/** تبدیل ارقام لاتین به ارقام فارسی برای شمارنده‌ها. */
function faNum(value: number | string): string {
  return String(value).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[Number(d)]);
}

/** نگاشت اسلاگ ابزار به آیکون و پالت رنگی؛ هم‌راستا با ابزارهای پایهٔ پلتفرم. */
const TOOL_VISUALS: Record<string, { icon: LucideIcon; bg: string; text: string; ring: string }> = {
  'bmi-calculator': { icon: TrendingUp, bg: 'from-blue-500 to-cyan-600', text: 'text-cyan-700', ring: 'ring-cyan-500/10' },
  'gcs-calculator': { icon: Brain, bg: 'from-fuchsia-500 to-purple-600', text: 'text-fuchsia-700', ring: 'ring-fuchsia-500/10' },
  'drip-rate-calculator': { icon: Activity, bg: 'from-blue-500 to-cyan-600', text: 'text-cyan-700', ring: 'ring-cyan-500/10' },
  'daily-care-checklist': { icon: CheckSquare, bg: 'from-emerald-500 to-green-600', text: 'text-emerald-700', ring: 'ring-emerald-500/10' },
  'braden-scale-pressure-ulcer-risk': { icon: ShieldCheck, bg: 'from-fuchsia-500 to-purple-600', text: 'text-fuchsia-700', ring: 'ring-fuchsia-500/10' },
  'drug-dosage-calculator': { icon: Pill, bg: 'from-blue-500 to-cyan-600', text: 'text-cyan-700', ring: 'ring-cyan-500/10' },
};

const DEFAULT_TOOL_VISUAL = {
  icon: Calculator,
  bg: 'from-indigo-500 to-blue-600',
  text: 'text-indigo-700',
  ring: 'ring-indigo-500/10',
};

/** استخراج اسلاگ انتهایی از آدرس آیتم (آخرین بخش مسیر). */
function slugOf(item: SiteMenuItem): string {
  const parts = (item.url || '').split('/').filter(Boolean);
  return parts.length > 0 ? parts[parts.length - 1] : '';
}

function toolVisual(item: SiteMenuItem) {
  return TOOL_VISUALS[slugOf(item)] ?? DEFAULT_TOOL_VISUAL;
}

/** قالب ظاهری پنل مگامنو؛ بر اساس آیکون شاخهٔ ریشه انتخاب می‌شود. */
type PanelLayout = 'services' | 'articles' | 'tools' | 'games' | 'cities' | 'generic';

function layoutOf(iconName?: string | null): PanelLayout {
  switch (iconName) {
    case 'Stethoscope':
      return 'services';
    case 'BookOpen':
      return 'articles';
    case 'Wrench':
      return 'tools';
    case 'Dices':
      return 'games';
    case 'MapPin':
      return 'cities';
    default:
      return 'generic';
  }
}

/** پایهٔ ظاهری همهٔ پنل‌ها (بدون عرض/گوشه/سایه که در هر قالب تعیین می‌شود). */
const PANEL_BASE =
  'absolute top-full right-0 bg-white border border-gray-100 animate-in fade-in slide-in-from-top-2 duration-200';

const PANEL_SOFT_SHADOW = 'shadow-2xl';
const PANEL_DEEP_SHADOW = 'shadow-[0_20px_60px_-15px_rgba(0,0,0,0.15)]';

/** منوی افقی دسکتاپ با پنل‌های مگامنو (هم‌ظاهر با منوی ثابت قبلی سایت). */
export function DesktopMenuBar({ menu, device }: { menu: SiteMenu; device: DeviceKind }) {
  const [openId, setOpenId] = useState<number | null>(null);
  const items = filterItems(menu.items, device);
  if (items.length === 0) return null;

  return (
    <div className="hidden xl:block mr-10">
      <div className="flex items-center gap-1">
        {items.map((item) => {
          if (item.children.length === 0) {
            return (
              <MenuLink
                key={item.id}
                item={item}
                showIcon={false}
                className={`${TOP_LEVEL_LINK_CLASS} text-gray-700 hover:text-teal-600 hover:bg-gray-50`}
              />
            );
          }

          const isOpen = openId === item.id;
          const activeClass =
            layoutOf(item.iconName) === 'tools'
              ? 'text-purple-700 bg-purple-50'
              : layoutOf(item.iconName) === 'games'
                ? 'text-emerald-700 bg-emerald-50'
                : 'text-teal-600 bg-teal-50';
          const hoverClass =
            layoutOf(item.iconName) === 'tools'
              ? 'hover:text-purple-700 hover:bg-purple-50/50'
              : layoutOf(item.iconName) === 'games'
                ? 'hover:text-emerald-700 hover:bg-emerald-50/60'
                : 'hover:text-teal-600 hover:bg-gray-50';

          return (
            <div
              key={item.id}
              data-mega-wrapper
              className="relative py-2"
              onMouseEnter={() => setOpenId(item.id)}
              onMouseLeave={() => setOpenId((cur) => (cur === item.id ? null : cur))}
            >
              <button
                type="button"
                onClick={() => setOpenId((cur) => (cur === item.id ? null : item.id))}
                className={`${TOP_LEVEL_LINK_CLASS} ${isOpen ? activeClass : `text-gray-700 ${hoverClass}`}`}
                aria-expanded={isOpen}
              >
                <MenuButtonLabel item={item} />
                <ChevronDown size={14} className={`transition ${isOpen ? 'rotate-180' : ''}`} />
              </button>
              {isOpen ? <MegaPanel item={item} device={device} onNavigate={() => setOpenId(null)} /> : null}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function MegaPanel({ item, device, onNavigate }: { item: SiteMenuItem; device: DeviceKind; onNavigate: () => void }) {
  const children = item.children.filter((c) => itemVisibleOn(c, device));
  if (children.length === 0) return null;

  const common = { item, children, device, onNavigate };

  switch (layoutOf(item.iconName)) {
    case 'services':
      return <ServicesPanel {...common} />;
    case 'articles':
      return <ArticlesPanel {...common} />;
    case 'tools':
      return <ToolsPanel {...common} />;
    case 'games':
      return <GamesPanel {...common} />;
    case 'cities':
      return <CitiesPanel {...common} />;
    default:
      return <GenericPanel {...common} />;
  }
}

interface PanelProps {
  item: SiteMenuItem;
  children: SiteMenuItem[];
  device: DeviceKind;
  onNavigate: () => void;
}

/** پنل خدمات: کارت‌های ۴ ستونه با کادر آیکون ملایم. */
function ServicesPanel({ item, children, device, onNavigate }: PanelProps) {
  return (
    <div className={`${PANEL_BASE} w-[700px] rounded-2xl ${PANEL_SOFT_SHADOW} p-6`}>
      <div className="grid grid-cols-4 gap-4">
        {children.map((child) => (
          <div key={child.id}>
            <ItemShell
              item={child}
              onClick={onNavigate}
              className="group block p-4 rounded-xl hover:bg-teal-50/60 border border-transparent hover:border-teal-100 transition-all"
            >
              <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-teal-50 to-teal-100 flex items-center justify-center text-teal-600 mb-3 group-hover:scale-110 transition">
                <ChildIcon item={child} fallback={Stethoscope} size={20} />
              </div>
              <h4 className="font-bold text-gray-900 text-sm mb-1 group-hover:text-teal-600 transition">{child.title}</h4>
              {child.badgeText ? (
                <p className="text-xs text-gray-500 leading-relaxed line-clamp-2">{child.badgeText}</p>
              ) : null}
            </ItemShell>
            <NestedChildren items={child.children} device={device} onNavigate={onNavigate} />
          </div>
        ))}
      </div>
      <div className="mt-4 pt-4 border-t border-gray-100 flex items-center justify-between">
        <p className="text-xs text-gray-500">
          <Clock size={14} className="inline ml-1" />
          آماده ارائه خدمات ۲۴ ساعته در تهران و کرج
        </p>
        {item.url ? (
          <Link href={item.url} onClick={onNavigate} className="text-sm font-bold text-teal-600 hover:text-teal-700">
            مشاهده همه {item.title} ←
          </Link>
        ) : null}
      </div>
    </div>
  );
}

/** پنل مجله سلامت: ستون دسته‌بندی‌ها + کارت معرفی. */
function ArticlesPanel({ item, children, device, onNavigate }: PanelProps) {
  return (
    <div className={`${PANEL_BASE} w-[750px] rounded-2xl ${PANEL_SOFT_SHADOW} p-6`}>
      <div className="grid grid-cols-12 gap-6">
        <div className="col-span-8">
          <h4 className="text-xs font-bold text-teal-600 mb-3 uppercase tracking-wide">دسته‌بندی‌ها</h4>
          <ul className="grid grid-cols-2 gap-x-4 gap-y-1 max-h-72 overflow-y-auto pr-1">
            {children.map((child) => (
              <li key={child.id}>
                <ItemShell
                  item={child}
                  onClick={onNavigate}
                  className="group flex items-center gap-2 px-3 py-2 rounded-lg hover:bg-gray-50 text-sm"
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-teal-400 group-hover:bg-teal-500 transition shrink-0" />
                  <span className="text-gray-700 group-hover:text-teal-600 transition truncate">{child.title}</span>
                </ItemShell>
                <NestedChildren items={child.children} device={device} onNavigate={onNavigate} />
              </li>
            ))}
          </ul>
        </div>
        <div className="col-span-4">
          <div className="bg-gradient-to-br from-teal-50 to-white rounded-xl p-4 border border-teal-100">
            <div className="w-12 h-12 rounded-xl bg-teal-100 text-teal-600 flex items-center justify-center mb-3 text-xl">
              ✍️
            </div>
            <h4 className="font-bold text-gray-900 text-sm mb-1">مقالات تخصصی سلامت</h4>
            <p className="text-xs text-gray-500 mb-3 leading-relaxed">
              تمام مقالات توسط تیم پزشکی سالمندیار بررسی و تایید علمی می‌شوند.
            </p>
            {item.url ? (
              <Link href={item.url} onClick={onNavigate} className="inline-flex items-center text-xs font-bold text-teal-600">
                مشاهده همه مقالات ←
              </Link>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}

/** پنل ابزارها: هدر گرادیانی + ستون ابزارهای ویژه + لیست کامل فشرده. */
function ToolsPanel({ item, children, device, onNavigate }: PanelProps) {
  const featured = children.slice(0, 2);

  return (
    <div className={`${PANEL_BASE} w-[720px] max-w-[calc(100vw-2rem)] rounded-3xl ${PANEL_DEEP_SHADOW} overflow-hidden`}>
      <div className="relative bg-gradient-to-l from-purple-600 via-purple-500 to-pink-500 text-white px-7 py-5 overflow-hidden">
        <div className="absolute -top-16 -right-16 w-64 h-64 rounded-full bg-white/10 blur-3xl" />
        <div className="absolute -bottom-20 -left-10 w-56 h-56 rounded-full bg-cyan-300/20 blur-3xl" />
        <div className="relative flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-white/15 backdrop-blur border border-white/20 flex items-center justify-center">
              <PanelHeaderIcon item={item} fallback={Sparkles} />
            </div>
            <div>
              <h3 className="font-black text-lg leading-tight flex items-center gap-2">
                {item.title}
                <span className="inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full bg-yellow-400/90 text-yellow-950">
                  <Zap size={10} fill="currentColor" /> {faNum(children.length)}+ ابزار فعال
                </span>
              </h3>
              <p className="text-white/85 text-xs sm:text-sm font-medium mt-0.5">
                محاسبات پزشکی و پرستاری · بدون ثبت نام · نتایج فوری
              </p>
            </div>
          </div>
          {item.url ? (
            <Link
              href={item.url}
              onClick={onNavigate}
              className="shrink-0 h-9 px-4 rounded-xl bg-white/15 backdrop-blur border border-white/25 hover:bg-white/25 text-white text-xs font-black transition flex items-center gap-1.5"
            >
              مشاهده همه ابزارها <ChevronLeft size={14} />
            </Link>
          ) : null}
        </div>
      </div>

      <div className="p-5 sm:p-6 grid grid-cols-5 gap-5">
        <div className="col-span-5 sm:col-span-3 space-y-2.5">
          <h4 className="text-[11px] font-black uppercase tracking-wider text-purple-700 mb-3 flex items-center gap-1.5 px-1">
            <span className="w-1.5 h-1.5 rounded-full bg-orange-500 animate-pulse" /> ابزارهای ویژه پرکاربرد
          </h4>
          {featured.map((child) => (
            <div key={child.id}>
              <ToolFeaturedCard item={child} onNavigate={onNavigate} />
              <NestedChildren items={child.children} device={device} onNavigate={onNavigate} />
            </div>
          ))}
        </div>

        <div className="col-span-5 sm:col-span-2">
          <h4 className="text-[11px] font-black uppercase tracking-wider text-indigo-700 mb-3 flex items-center gap-1.5 px-1">
            <span className="w-1.5 h-1.5 rounded-full bg-indigo-500" /> لیست کامل ابزارها
          </h4>
          <div className="space-y-1.5">
            {children.map((child) => (
              <div key={child.id}>
                <ToolCompactRow item={child} onNavigate={onNavigate} />
                <NestedChildren items={child.children} device={device} onNavigate={onNavigate} />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function ToolFeaturedCard({ item, onNavigate }: { item: SiteMenuItem; onNavigate: () => void }) {
  const { icon: Icon, bg, text, ring } = toolVisual(item);

  return (
    <ItemShell
      item={item}
      onClick={onNavigate}
      className="group block p-4 rounded-2xl bg-gradient-to-br from-slate-50 via-white to-white border-2 border-gray-100 hover:border-transparent hover:shadow-xl hover:shadow-gray-200/40 transition-all duration-300 relative overflow-hidden"
    >
      <div className={`absolute inset-0 opacity-0 group-hover:opacity-[0.07] transition bg-gradient-to-br ${bg}`} />
      <div className="relative flex items-start gap-3.5">
        <div
          className={`shrink-0 w-[52px] h-[52px] rounded-2xl bg-gradient-to-br ${bg} text-white flex items-center justify-center shadow-lg group-hover:scale-110 group-hover:rotate-[-2deg] transition-all duration-300 ring-8 ${ring}`}
        >
          <Icon size={24} strokeWidth={2.3} />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-2 mb-1">
            <h5 className="font-black text-base text-gray-900 leading-tight">{item.title}</h5>
            <span className="shrink-0 inline-flex items-center gap-1 text-[10px] font-black px-2 py-0.5 rounded-lg bg-gradient-to-l from-orange-500 to-amber-500 text-white shadow shadow-orange-500/20">
              <Zap size={9} fill="currentColor" /> ویژه
            </span>
          </div>
          {item.badgeText ? (
            <p className="text-xs text-gray-600 leading-relaxed line-clamp-2 mb-2">{item.badgeText}</p>
          ) : null}
          <div className={`inline-flex items-center gap-1 text-xs font-black ${text} group-hover:-translate-x-1 transition-transform`}>
            شروع محاسبه <ChevronLeft size={13} strokeWidth={2.5} />
          </div>
        </div>
      </div>
    </ItemShell>
  );
}

function ToolCompactRow({ item, onNavigate }: { item: SiteMenuItem; onNavigate: () => void }) {
  const { icon: Icon, bg } = toolVisual(item);

  return (
    <ItemShell item={item} onClick={onNavigate} className="group flex items-center gap-2.5 p-2.5 rounded-xl hover:bg-gray-50 transition">
      <div
        className={`w-9 h-9 shrink-0 rounded-xl bg-gradient-to-br ${bg} text-white flex items-center justify-center shadow group-hover:scale-110 transition-transform`}
      >
        <Icon size={17} strokeWidth={2.3} />
      </div>
      <div className="flex-1 min-w-0">
        <span className="block font-bold text-sm text-gray-900 truncate leading-tight">{item.title}</span>
        <span className="block text-[11px] text-gray-500 truncate leading-tight mt-0.5">
          {item.badgeText ? item.badgeText.slice(0, 40) : 'ابزار پزشکی رایگان'}
        </span>
      </div>
      <ChevronLeft
        size={14}
        className="text-gray-300 group-hover:text-gray-600 group-hover:-translate-x-0.5 shrink-0 transition"
      />
    </ItemShell>
  );
}

/** پنل بازی‌ها: هدر گرادیانی + کارت شاخص بازی + فوتر هشدار و CTA. */
function GamesPanel({ item, children, device, onNavigate }: PanelProps) {
  return (
    <div className={`${PANEL_BASE} w-[560px] max-w-[calc(100vw-2rem)] rounded-3xl ${PANEL_DEEP_SHADOW} overflow-hidden`}>
      <div className="relative bg-gradient-to-l from-emerald-600 via-teal-500 to-amber-500 text-white px-6 py-4.5 overflow-hidden">
        <div className="absolute -top-16 -right-16 w-64 h-64 rounded-full bg-white/10 blur-3xl" />
        <div className="absolute -bottom-20 -left-10 w-56 h-56 rounded-full bg-yellow-200/20 blur-3xl" />
        <div className="relative flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-white/15 backdrop-blur border border-white/20 flex items-center justify-center">
              <PanelHeaderIcon item={item} fallback={Brain} />
            </div>
            <div>
              <h3 className="font-black text-lg leading-tight flex items-center gap-2">
                {item.title}
                <span className="inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full bg-yellow-300/90 text-yellow-950">
                  <Sparkles size={10} fill="currentColor" /> رایگان و بدون ثبت نام
                </span>
              </h3>
              <p className="text-white/90 text-xs sm:text-sm font-medium mt-0.5">
                بازی‌های تصویری ساده برای تقویت حافظه، توجه و تمرکز سالمندان
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="p-5 sm:p-6 grid grid-cols-12 gap-5">
        <div className="col-span-12 space-y-2.5">
          <h4 className="text-[11px] font-black uppercase tracking-wider text-emerald-700 mb-3 flex items-center gap-1.5 px-1">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" /> بازی‌های فعال در دسترس
          </h4>
          {children.map((child) => (
            <div key={child.id}>
              <GameFeaturedCard item={child} onNavigate={onNavigate} />
              <NestedChildren items={child.children} device={device} onNavigate={onNavigate} />
            </div>
          ))}
        </div>
      </div>

      <div className="px-5 sm:px-6 pb-5 sm:pb-6 border-t border-gray-100 pt-4 flex items-center justify-between gap-3 flex-wrap">
        <p className="text-xs text-gray-500 leading-relaxed max-w-md">
          این بازی‌ها ابزار تشخیص یا درمان نیستند و نتایج آن‌ها جایگزین مشورت با پزشک یا متخصص نمی‌شود.
        </p>
        {item.url ? (
          <Link
            href={item.url}
            onClick={onNavigate}
            className="inline-flex items-center gap-1.5 h-9 px-4 rounded-xl bg-gradient-to-l from-emerald-500 to-teal-500 text-white text-xs font-black shadow-lg shadow-emerald-500/20 hover:shadow-xl hover:shadow-emerald-500/25 hover:-translate-y-0.5 transition"
          >
            مشاهده صفحه بازی
            <ChevronLeft size={14} strokeWidth={2.4} />
          </Link>
        ) : null}
      </div>
    </div>
  );
}

function GameFeaturedCard({ item, onNavigate }: { item: SiteMenuItem; onNavigate: () => void }) {
  return (
    <ItemShell
      item={item}
      onClick={onNavigate}
      className="group block p-4 rounded-2xl bg-gradient-to-br from-emerald-50 via-white to-amber-50 border-2 border-emerald-200 hover:border-emerald-400 hover:shadow-xl hover:shadow-emerald-500/10 transition-all duration-300 relative overflow-hidden"
    >
      <div className="absolute inset-0 opacity-0 group-hover:opacity-[0.07] transition bg-gradient-to-br from-emerald-500 via-teal-500 to-amber-500" />
      <div className="relative flex items-start gap-3.5">
        <div className="shrink-0 w-[52px] h-[52px] rounded-2xl bg-gradient-to-br from-emerald-500 via-teal-500 to-amber-500 text-white flex items-center justify-center shadow-xl shadow-emerald-500/25 group-hover:scale-110 group-hover:rotate-[-2deg] transition-all duration-300 ring-8 ring-emerald-500/10">
          <ChildIcon item={item} fallback={Brain} size={24} strokeWidth={2.3} />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-2 mb-1">
            <h5 className="font-black text-base text-gray-900 leading-tight">{item.title}</h5>
            <span className="shrink-0 inline-flex items-center gap-1 text-[10px] font-black px-2 py-0.5 rounded-lg bg-gradient-to-l from-emerald-500 to-teal-500 text-white shadow shadow-emerald-500/20">
              <Zap size={9} fill="currentColor" /> مناسب
            </span>
          </div>
          {item.badgeText ? (
            <p className="text-xs text-gray-600 leading-relaxed line-clamp-2 mb-2">{item.badgeText}</p>
          ) : null}
          <div className="flex flex-wrap items-center gap-2 mb-2.5">
            <span className="inline-flex items-center gap-1 text-[10px] font-black px-2 py-0.5 rounded-full bg-white/80 border border-gray-200 text-gray-600">
              <ShieldCheck size={11} /> بدون ثبت نام
            </span>
            <span className="inline-flex items-center gap-1 text-[10px] font-black px-2 py-0.5 rounded-full bg-white/80 border border-gray-200 text-gray-600">
              <Home size={11} /> اجرای آسان در خانه
            </span>
            <span className="inline-flex items-center gap-1 text-[10px] font-black px-2 py-0.5 rounded-full bg-white/80 border border-gray-200 text-gray-600">
              <Clock size={11} /> هر جلسه ۵ تا ۱۰ دقیقه
            </span>
          </div>
          <div className="inline-flex items-center gap-1 text-xs font-black text-emerald-700 group-hover:-translate-x-1 transition-transform">
            شروع بازی رایگان
            <ChevronLeft size={13} strokeWidth={2.5} />
          </div>
        </div>
      </div>
    </ItemShell>
  );
}

/** پنل شهرها: کارت‌های وسط‌چین شهر. */
function CitiesPanel({ item, children, onNavigate }: PanelProps) {
  return (
    <div className={`${PANEL_BASE} w-[500px] rounded-2xl ${PANEL_SOFT_SHADOW} p-6`}>
      <h4 className="text-xs font-bold text-teal-600 mb-4 uppercase tracking-wide">انتخاب شهر خود</h4>
      <div className="grid grid-cols-3 gap-3">
        {children.map((child) => (
          <ItemShell
            key={child.id}
            item={child}
            onClick={onNavigate}
            className="group p-4 rounded-xl border border-gray-100 hover:border-teal-200 hover:bg-gradient-to-br hover:from-teal-50/50 hover:to-white transition text-center"
          >
            <ChildIcon item={child} fallback={MapPin} size={20} className="mx-auto text-teal-500 mb-2 group-hover:scale-125 transition" />
            <h4 className="font-bold text-gray-900 group-hover:text-teal-600 transition">{child.title}</h4>
            {child.badgeText ? <p className="text-xs text-gray-400 mt-0.5">{child.badgeText}</p> : null}
          </ItemShell>
        ))}
      </div>
      <div className="mt-4 pt-4 border-t border-gray-100 text-center">
        {item.url ? (
          <Link href={item.url} onClick={onNavigate} className="text-sm font-bold text-teal-600 hover:text-teal-700">
            مشاهده همه شهرهای تحت پوشش ←
          </Link>
        ) : null}
      </div>
    </div>
  );
}

/** پنل پیش‌فرض برای شاخه‌های دلخواه (آیکون ناشناخته): کارت‌های شبکه‌ای ساده. */
function GenericPanel({ item, children, device, onNavigate }: PanelProps) {
  return (
    <div className={`${PANEL_BASE} w-[660px] max-w-[calc(100vw-2rem)] rounded-2xl ${PANEL_SOFT_SHADOW} p-6`}>
      <div className="grid grid-cols-3 gap-4">
        {children.map((child) => (
          <div key={child.id}>
            <ItemShell
              item={child}
              onClick={onNavigate}
              className="group block p-4 rounded-xl hover:bg-teal-50/60 border border-transparent hover:border-teal-100 transition-all"
            >
              <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-teal-50 to-teal-100 flex items-center justify-center text-teal-600 mb-3 group-hover:scale-110 transition">
                <ChildIcon item={child} fallback={Sparkles} size={20} />
              </div>
              <h4 className="font-bold text-gray-900 text-sm mb-1 group-hover:text-teal-600 transition">{child.title}</h4>
              {child.badgeText ? (
                <p className="text-xs text-gray-500 leading-relaxed line-clamp-2">{child.badgeText}</p>
              ) : null}
            </ItemShell>
            <NestedChildren items={child.children} device={device} onNavigate={onNavigate} />
          </div>
        ))}
      </div>
      <div className="mt-4 pt-4 border-t border-gray-100 flex items-center justify-between">
        <p className="text-xs text-gray-500">{faNum(children.length)} مورد در دسترس</p>
        {item.url ? (
          <Link href={item.url} onClick={onNavigate} className="text-sm font-bold text-teal-600 hover:text-teal-700">
            مشاهده همه {item.title} ←
          </Link>
        ) : null}
      </div>
    </div>
  );
}

/** زیرشاخه‌های یک آیتم (حداکثر یک سطح؛ هم‌راستا با MaxDepth بک‌اند). */
function NestedChildren({
  items,
  device,
  onNavigate,
}: {
  items: SiteMenuItem[];
  device: DeviceKind;
  onNavigate: () => void;
}) {
  const list = (items ?? []).filter((i) => itemVisibleOn(i, device));
  if (list.length === 0) return null;

  return (
    <ul className="mt-1 mr-3 pr-3 space-y-0.5 border-r border-gray-100">
      {list.map((child) => (
        <li key={child.id}>
          <MenuLink
            item={child}
            showIcon={false}
            onNavigate={onNavigate}
            className="flex items-center gap-1.5 text-xs text-gray-500 hover:text-teal-600 px-2 py-1 rounded-lg hover:bg-gray-50 transition"
          />
        </li>
      ))}
    </ul>
  );
}

/** پوستهٔ لینک یک آیتم؛ لینک‌های خارجی در تب جدید باز می‌شوند. */
function ItemShell({
  item,
  className,
  onClick,
  children,
}: {
  item: SiteMenuItem;
  className?: string;
  onClick?: () => void;
  children: React.ReactNode;
}) {
  if (isExternal(item.url)) {
    return (
      <a href={item.url} target="_blank" rel="noopener noreferrer" className={className} onClick={onClick}>
        {children}
      </a>
    );
  }

  return (
    <Link
      href={item.url}
      target={item.openInNewTab ? '_blank' : undefined}
      rel={item.openInNewTab ? 'noopener noreferrer' : undefined}
      className={className}
      onClick={onClick}
    >
      {children}
    </Link>
  );
}

/** آیکون آیتم از پنل ادمین؛ در نبود آن، آیکون قالب استفاده می‌شود. */
function ChildIcon({
  item,
  fallback,
  size,
  strokeWidth = 2,
  className,
}: {
  item: SiteMenuItem;
  fallback: LucideIcon;
  size: number;
  strokeWidth?: number;
  className?: string;
}) {
  const Icon = resolveMenuIcon(item.iconName) ?? fallback;
  return <Icon size={size} strokeWidth={strokeWidth} className={className} />;
}

/** آیکون هدر پنل‌های گرادیانی (آیکون شاخهٔ ریشه). */
function PanelHeaderIcon({ item, fallback }: { item: SiteMenuItem; fallback: LucideIcon }) {
  const Icon = resolveMenuIcon(item.iconName) ?? fallback;
  return <Icon size={22} />;
}

/** برچسب دکمهٔ سطح اول (آیکون + عنوان). */
function MenuButtonLabel({ item }: { item: SiteMenuItem }) {
  const Icon = resolveMenuIcon(item.iconName);
  return (
    <>
      {Icon ? <Icon size={16} className="opacity-70" /> : null}
      {item.title}
    </>
  );
}

/** بخش آکاردئونی منوی موبایل/تبلت. */
export function MobileMenuSectionDynamic({
  menu,
  device,
  onNavigate,
}: {
  menu: SiteMenu;
  device: DeviceKind;
  onNavigate?: () => void;
}) {
  const items = filterItems(menu.items, device);
  if (items.length === 0) return null;

  return (
    <>
      {items.map((item) => (
        <MobileNode key={item.id} item={item} onNavigate={onNavigate} device={device} />
      ))}
    </>
  );
}

function MobileNode({ item, onNavigate, device }: { item: SiteMenuItem; onNavigate?: () => void; device: DeviceKind }) {
  const [open, setOpen] = useState(false);
  const children = (item.children ?? []).filter((c) => itemVisibleOn(c, device));

  if (children.length === 0) {
    return (
      <MenuLink
        item={item}
        onNavigate={onNavigate}
        className="flex items-center gap-2 w-full py-2.5 text-sm font-bold text-gray-800 border-b border-gray-100"
      />
    );
  }

  return (
    <div className="border-b border-gray-100 pb-2">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="w-full flex items-center justify-between py-2.5 text-sm font-bold text-gray-800"
        aria-expanded={open}
      >
        <span className="flex items-center gap-2">
          <MenuButtonLabel item={item} />
        </span>
        <ChevronDown size={18} className={`text-gray-400 transition ${open ? 'rotate-180' : ''}`} />
      </button>
      {open ? (
        <ul className="space-y-0.5 pr-4 pb-2">
          {children.map((child) => (
            <li key={child.id}>
              <MenuLink
                item={child}
                onNavigate={onNavigate}
                className="flex items-center gap-2 text-sm text-gray-600 hover:text-teal-600 hover:bg-teal-50/50 px-3 py-2 rounded-lg transition"
              />
              {child.children.length > 0 ? (
                <div className="pr-3">
                  <MobileSubBranch items={child.children} device={device} onNavigate={onNavigate} />
                </div>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

function MobileSubBranch({
  items,
  device,
  onNavigate,
}: {
  items: SiteMenuItem[];
  device: DeviceKind;
  onNavigate?: () => void;
}) {
  const visible = items.filter((i) => itemVisibleOn(i, device));
  if (visible.length === 0) return null;
  return (
    <ul className="space-y-0.5">
      {visible.map((child) => (
        <li key={child.id}>
          <MenuLink
            item={child}
            showIcon={false}
            onNavigate={onNavigate}
            className="flex items-center gap-1.5 text-xs text-gray-500 hover:text-teal-600 px-3 py-1.5 rounded-lg transition"
          />
          {child.children.length > 0 ? (
            <MobileSubBranch items={child.children} device={device} onNavigate={onNavigate} />
          ) : null}
        </li>
      ))}
    </ul>
  );
}

/** ستون منو در فوتر سایت. */
export function FooterMenuColumn({
  menu,
  title,
  device = 'desktop',
}: {
  menu: SiteMenu;
  title?: string;
  device?: DeviceKind;
}) {
  const items = filterItems(menu.items, device);
  if (items.length === 0) return null;

  return (
    <div>
      <h3 className="font-bold text-white mb-4">{title || menu.title}</h3>
      <ul className="space-y-2">
        {items.map((item) => (
          <li key={item.id}>
            <MenuLink
              item={item}
              showIcon={false}
              className="inline-flex items-center gap-1 text-sm text-gray-300 hover:text-teal-400 transition"
            />
            {item.children.length > 0 ? (
              <ul className="mt-1 pr-4 space-y-1">
                {item.children.map((child) => (
                  <li key={child.id}>
                    <MenuLink
                      item={child}
                      showIcon={false}
                      className="inline-flex items-center gap-1 text-xs text-gray-400 hover:text-teal-400 transition"
                    />
                  </li>
                ))}
              </ul>
            ) : null}
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * ستون‌های منوی داینامیک فوتر (پنل ادمین).
 * اگر منویی با محل «فوتر» تعریف نشده باشد، هیچ خروجی‌ای تولید نمی‌کند تا فوتر فعلی سایت دست‌نخورده بماند.
 */
export function FooterDynamicMenus() {
  const menus = useSiteMenus();
  const device = useDevice();
  const footerMenus = menus.filter((m) => m.location === 'Footer' && menuVisibleOn(m, device));
  if (footerMenus.length === 0) return null;

  return (
    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-8 mb-12">
      {footerMenus.map((menu) => (
        <FooterMenuColumn key={menu.id} menu={menu} device={device} />
      ))}
    </div>
  );
}
