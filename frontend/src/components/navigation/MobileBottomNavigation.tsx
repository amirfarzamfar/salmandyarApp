'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import type { LucideIcon } from 'lucide-react';
import { House, LayoutGrid, Mail, MapPin, Megaphone, Phone, X, Zap } from 'lucide-react';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { cn } from '@/lib/utils';

/**
 * نوار ناوبری پایین موبایل سالمندیار.
 *
 * این نوار ثابت در انتهای کادر دید کاربر قرار می‌گیرد و فقط در صفحات عمومی موبایل
 * نمایش داده می‌شود. هیچ منطق بک‌اند، احراز هویت یا API تغییر نمی‌کند؛ صرفاً میان‌بر
 * مسیرهای واقعی موجود است.
 */

/** اطلاعات تماس رسمی سالمندیار؛ هم‌راستا با هدر و فوتر سایت. */
const CONTACT_PHONE = '09128718237';
const CONTACT_PHONE_DISPLAY = '۰۹۱۲۸۷۱۸۲۳۷';
const CONTACT_EMAIL = 'support@salmandyar.com';
const CONTACT_ADDRESS = 'تهران، خیابان ولیعصر';

/**
 * مسیرهایی که نوار در آن‌ها نباید نمایش داده شود:
 * پنل‌ها، صفحات ورود/ثبت‌نام و فرم تمام‌صفحهٔ درخواست فوری و لندینگ‌هایی که
 * خودشان نوار اقدام چسبان پایین دارند.
 */
const HIDDEN_PREFIXES = [
  '/dashboard',
  '/nurse-portal',
  '/portal',
  '/login',
  '/register',
  '/forgot-password',
  '/guest-request',
  '/services/tehran-injection-areas',
];

function isHiddenRoute(pathname: string): boolean {
  return HIDDEN_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

export default function MobileBottomNavigation() {
  const pathname = usePathname();
  const [keyboardOpen, setKeyboardOpen] = useState(false);
  const [contactOpen, setContactOpen] = useState(false);

  /**
   * تشخیص باز شدن کیبورد موبایل با visualViewport.
   * این روش بدون افزودن پلاگین جدید، هم در وب موبایل و هم در WebView کپسیتور کار می‌کند.
   * با باز شدن کیبورد، نوار موقتاً پنهان می‌شود تا روی فیلدهای فرم نیفتد.
   */
  useEffect(() => {
    const viewport = typeof window !== 'undefined' ? window.visualViewport : null;
    if (!viewport) return;

    const update = () => {
      setKeyboardOpen(window.innerHeight - viewport.height > 150);
    };

    viewport.addEventListener('resize', update);
    viewport.addEventListener('scroll', update);
    update();

    return () => {
      viewport.removeEventListener('resize', update);
      viewport.removeEventListener('scroll', update);
    };
  }, []);

  if (isHiddenRoute(pathname)) return null;

  const isHome = pathname === '/';
  const isAds = pathname === '/ads' || pathname.startsWith('/ads/');
  const isServices = pathname === '/services' || pathname.startsWith('/services/');
  const isContact = pathname === '/contact' || pathname.startsWith('/contact/');

  return (
    <>
      {/* فضای رزروشده در انتهای محتوا تا نوار، انتهای صفحه را نپوشاند. */}
      <div data-mobile-bottom-nav-spacer aria-hidden="true" />

      <nav
        data-mobile-bottom-nav
        data-keyboard-open={keyboardOpen ? 'true' : 'false'}
        aria-label="ناوبری اصلی"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200/80 bg-white/95 shadow-[0_-4px_18px_-10px_rgba(15,23,42,0.16)] backdrop-blur-md dark:border-gray-800 dark:shadow-[0_-4px_18px_-10px_rgba(0,0,0,0.6)] md:hidden"
        style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
      >
        {/* ترتیب از راست به چپ: خانه، آگهی‌ها، درخواست فوری، خدمات، تماس */}
        <div className="mx-auto grid h-16 max-w-xl grid-cols-5 items-stretch">
          <NavItem href="/" label="خانه" icon={House} active={isHome} />
          <NavItem href="/ads" label="آگهی‌ها" icon={Megaphone} active={isAds} />
          <UrgentItem />
          <ServicesItem active={isServices} />
          <button
            type="button"
            onClick={() => setContactOpen(true)}
            aria-current={isContact ? 'page' : undefined}
            className="flex h-full flex-col items-center justify-center gap-1 transition-transform active:scale-[0.96]"
          >
            <BarItemContent label="تماس" icon={Phone} active={isContact} />
          </button>
        </div>
      </nav>

      <ContactSheet open={contactOpen} onOpenChange={setContactOpen} />
    </>
  );
}

/** محتوای مشترک هر گزینه: آیکون داخل کپسول + برچسب. */
function BarItemContent({
  icon: Icon,
  label,
  active = false,
}: {
  icon: LucideIcon;
  label: string;
  active?: boolean;
}) {
  return (
    <>
      <span
        className={cn(
          'grid h-8 w-[52px] place-items-center rounded-full transition-colors duration-200',
          active
            ? 'bg-[#E1F2E7] text-[#00773B] dark:bg-emerald-400/15 dark:text-emerald-300'
            : 'bg-transparent text-slate-500',
        )}
      >
        <Icon className="h-[22px] w-[22px]" strokeWidth={active ? 2.4 : 2} />
      </span>
      <span
        className={cn(
          'text-[11px] leading-none transition-colors',
          active
            ? 'font-bold text-[#00773B] dark:text-emerald-300'
            : 'font-medium text-slate-500',
        )}
      >
        {label}
      </span>
    </>
  );
}

function NavItem({
  href,
  label,
  icon,
  active = false,
}: {
  href: string;
  label: string;
  icon: LucideIcon;
  active?: boolean;
}) {
  return (
    <Link
      href={href}
      aria-current={active ? 'page' : undefined}
      className="flex h-full flex-col items-center justify-center gap-1 transition-transform active:scale-[0.96]"
    >
      <BarItemContent label={label} icon={icon} active={active} />
    </Link>
  );
}

/** دکمهٔ ویژهٔ مرکزی: درخواست فوری (همان فرایند فعلی ثبت درخواست). */
function UrgentItem() {
  return (
    <Link
      href="/guest-request"
      aria-label="ثبت درخواست فوری"
      className="group relative flex h-full flex-col items-center justify-between pb-2 transition-transform active:scale-[0.96]"
    >
      <span className="-mt-2.5 grid h-[52px] w-[52px] place-items-center rounded-full bg-[#00773B] text-white shadow-[0_10px_22px_-8px_rgba(0,119,59,0.7)] ring-4 ring-white transition-transform duration-200 group-active:scale-95 dark:ring-[#111a2b]">
        <Zap className="h-6 w-6" fill="currentColor" strokeWidth={0} />
      </span>
      <span className="text-[11px] font-bold leading-none text-[#00773B] dark:text-emerald-300">درخواست فوری</span>
    </Link>
  );
}

/**
 * گزینهٔ «خدمات»: در صفحهٔ اصلی به بخش خدمات همان صفحه اسکرول می‌کند و در سایر
 * صفحات به فهرست کامل خدمات می‌رود.
 */
function ServicesItem({ active }: { active: boolean }) {
  const pathname = usePathname();

  if (pathname === '/') {
    return (
      <button
        type="button"
        onClick={() =>
          document.getElementById('services')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
        }
        className="flex h-full flex-col items-center justify-center gap-1 transition-transform active:scale-[0.96]"
      >
        <BarItemContent label="خدمات" icon={LayoutGrid} />
      </button>
    );
  }

  return <NavItem href="/services" label="خدمات" icon={LayoutGrid} active={active} />;
}

/** شیت پایین «تماس» با راه‌های ارتباطی واقعی سالمندیار. */
function ContactSheet({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="mbn-sheet-overlay fixed inset-0 z-[70] bg-slate-900/40 backdrop-blur-[2px]" />
        <DialogPrimitive.Content
          dir="rtl"
          data-mobile-contact-sheet
          className="fixed inset-x-0 bottom-0 z-[71] mx-auto w-full max-w-xl rounded-t-[1.75rem] border-t border-slate-100 bg-white px-5 pt-4 shadow-[0_-18px_45px_-22px_rgba(15,23,42,0.4)] outline-none"
          style={{ paddingBottom: 'calc(1.25rem + env(safe-area-inset-bottom, 0px))' }}
        >
          <div className="mx-auto mb-4 h-1.5 w-10 rounded-full bg-slate-200" />

          <div className="flex items-start gap-3">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-[#E1F2E7] text-[#00773B] dark:bg-emerald-400/15 dark:text-emerald-300">
              <Phone className="h-5 w-5" />
            </span>
            <div className="min-w-0 flex-1">
              <DialogPrimitive.Title className="text-base font-black text-slate-900">
                تماس با سالمندیار
              </DialogPrimitive.Title>
              <DialogPrimitive.Description className="mt-0.5 text-xs leading-6 text-slate-500">
                ۲۴ ساعته، ۷ روز هفته پاسخگوی شما هستیم.
              </DialogPrimitive.Description>
            </div>
            <DialogPrimitive.Close
              aria-label="بستن"
              className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
            >
              <X className="h-5 w-5" />
            </DialogPrimitive.Close>
          </div>

          <div className="mt-4 space-y-2.5">
            <a
              href={`tel:${CONTACT_PHONE}`}
              className="flex items-center gap-3 rounded-2xl border border-teal-100 bg-teal-50/60 px-4 py-3 transition hover:border-teal-200 hover:bg-teal-50 dark:border-teal-900/40 dark:bg-teal-500/10 dark:hover:border-teal-800/60 dark:hover:bg-teal-500/15"
            >
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#00773B] text-white">
                <Phone className="h-5 w-5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-xs text-slate-500">تماس تلفنی ۲۴ ساعته</span>
                <span className="block font-black text-slate-900" dir="ltr">
                  {CONTACT_PHONE_DISPLAY}
                </span>
              </span>
            </a>

            <a
              href={`mailto:${CONTACT_EMAIL}`}
              className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 transition hover:border-slate-300 hover:bg-slate-50"
            >
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-slate-100 text-slate-600">
                <Mail className="h-5 w-5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-xs text-slate-500">ایمیل پشتیبانی</span>
                <span className="block font-bold text-slate-900" dir="ltr">
                  {CONTACT_EMAIL}
                </span>
              </span>
            </a>

            <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-slate-100 text-slate-600">
                <MapPin className="h-5 w-5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-xs text-slate-500">دفتر مرکزی</span>
                <span className="block font-bold text-slate-900">{CONTACT_ADDRESS}</span>
              </span>
            </div>
          </div>

          <Link
            href="/contact"
            onClick={() => onOpenChange(false)}
            className="mt-3 flex items-center justify-center gap-2 rounded-2xl bg-[#00773B] px-4 py-3 text-sm font-black text-white transition hover:bg-[#006532]"
          >
            مشاهدهٔ صفحهٔ تماس با ما
          </Link>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
