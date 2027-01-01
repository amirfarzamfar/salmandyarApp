'use client';

import Link from 'next/link';
import { Button } from '@/components/ui/Button';
import { Menu, X, Phone, HeartPulse, UserRound } from 'lucide-react';
import { useEffect } from 'react';
import { useHomeOverlay } from './useHomeOverlay';
import { useUser } from '@/components/auth/UserContext';
import { resolveRoleHomePath } from '@/utils/role-routing';
import { ThemeSwitcher } from '@/components/ui/theme-switcher';
import {
  useSiteMenus,
  useDevice,
  pickMenu,
  DesktopMenuBar,
  MobileMenuSectionDynamic,
} from '@/components/menu/SiteMenu';

export default function Navbar({ home = false }: { home?: boolean }) {
  const [isOpen, setIsOpen] = useHomeOverlay('menu', home);
  const { user, loading } = useUser();

  const panelHref = resolveRoleHomePath(user?.role);
  const isPortalRole = !!user && ['Patient', 'Elderly', 'PatientFamily'].includes(user.role);
  const panelLabel = isPortalRole ? 'پنل کاربری من' : 'پنل مدیریت';

  // تنها منبع آیتم‌های منو، «مدیریت منو» در پنل ادمین است.
  // منوی دسکتاپ و موبایل هر دو از همین داده تغذیه می‌شوند؛ هیچ منوی ثابت/موازی یا دادهٔ نمونه‌ای
  // در کنار منوی مدیریت‌شده وجود ندارد تا ترتیب و وضعیت آیتم‌ها همیشه ثابت بماند.
  const siteMenus = useSiteMenus();
  const device = useDevice();
  const headerMenu = pickMenu(siteMenus, 'Header');
  // منوی موبایل: در صورت تعریف منوی اختصاصی «موبایل» در ادمین از آن، وگرنه از همان منوی هدر استفاده می‌شود.
  const mobileMenu = pickMenu(siteMenus, 'Mobile') ?? headerMenu;

  // با رفتن به عرض دسکتاپ (xl)، منوی موبایل بسته می‌شود تا در حالت دسکتاپ باز نماند.
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(min-width: 1280px)');
    const handleChange = (e: MediaQueryListEvent) => {
      if (e.matches) setIsOpen(false);
    };
    mq.addEventListener('change', handleChange);
    return () => mq.removeEventListener('change', handleChange);
  }, []);

  // قفل اسکرول بدنه هنگام باز بودن منوی موبایل (رفتار صحیح اسکرول و Overlay).
  useEffect(() => {
    if (!isOpen) return;
    const previous = document.body.style.overflow;
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setIsOpen(false);
    };
    if (home) window.addEventListener('keydown', escape);
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener('keydown', escape);
    };
  }, [isOpen]);

  const renderDesktopActions = () => {
    if (loading) {
      return <div className="h-9 w-32 rounded-full bg-gray-100 animate-pulse" />;
    }

    if (user) {
      return (
        <Link href={panelHref} className="shrink-0">
          <Button size="sm" className="gap-2">
            <UserRound size={16} />
            {panelLabel}
          </Button>
        </Link>
      );
    }

    return (
      <div className="flex shrink-0 items-center gap-2">
        <Link href="/login" className="shrink-0">
          <Button variant="ghost" size="sm">ورود</Button>
        </Link>
        <Link href="/register" className="shrink-0">
          <Button size="sm">شروع کنید</Button>
        </Link>
      </div>
    );
  };

  return (
    <nav className="fixed inset-x-0 top-0 z-50 w-full bg-white/80 backdrop-blur-lg border-b border-gray-100/60 shadow-[0_4px_20px_-10px_rgba(0,0,0,0.08)]">
      {/* نوار هدر تمام‌عرض است؛ فاصلهٔ داخلی با padding مدیریت می‌شود و محدودیت عرض اعمال نمی‌شود. */}
      <div className="w-full px-4 sm:px-6 lg:px-8 2xl:px-10">
        <div className="flex h-16 items-center gap-2 sm:gap-3">
          {/* لوگو */}
          <Link href="/" className="flex shrink-0 items-center gap-2 group">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-teal-500 to-teal-600 flex items-center justify-center shadow-lg shadow-teal-500/20 group-hover:scale-105 transition">
              <HeartPulse size={20} className="text-white" />
            </div>
            <span className="whitespace-nowrap text-xl font-bold bg-gradient-to-l from-teal-600 to-teal-500 bg-clip-text text-transparent">
              سالمندیار
            </span>
          </Link>

          {/* منوی دسکتاپ (فقط از پنل ادمین) */}
          <div className="min-w-0 flex-1">
            {headerMenu ? <DesktopMenuBar menu={headerMenu} device={device} /> : null}
          </div>

          {/* اکشن‌های دسکتاپ */}
          <div className="hidden shrink-0 items-center gap-2 xl:flex">
            <ThemeSwitcher />
            <a
              href="tel:09128718237"
              className="hidden min-[1440px]:flex shrink-0 items-center gap-2 whitespace-nowrap text-gray-700 hover:text-teal-600 transition px-3 py-1.5 rounded-lg hover:bg-gray-50"
            >
              <div className="w-8 h-8 shrink-0 rounded-lg bg-teal-50 flex items-center justify-center">
                <Phone size={16} className="text-teal-600" />
              </div>
              <div className="leading-tight">
                <p className="text-xs text-gray-400">تماس با ما</p>
                <p className="font-bold text-sm" dir="ltr">۰۹۱۲۸۷۱۸۲۳۷</p>
              </div>
            </a>
            {renderDesktopActions()}
          </div>

          {/* دکمه منوی موبایل/تبلت */}
          <div className="flex shrink-0 xl:hidden">
            {home && !loading && (
              <Link href={user ? panelHref : '/login'} aria-label={user ? panelLabel : 'ورود به حساب کاربری'} className="home-account xl:hidden inline-flex items-center justify-center text-teal-800">
                <UserRound size={21} />
              </Link>
            )}
            <button
              onClick={() => setIsOpen(!isOpen)}
              className="inline-flex items-center justify-center rounded-xl p-2 text-gray-500 hover:bg-gray-100 hover:text-gray-700 focus:outline-none transition"
              aria-label={isOpen ? 'بستن منو' : 'باز کردن منو'}
              aria-expanded={isOpen}
            >
              {isOpen ? <X size={24} /> : <Menu size={24} />}
            </button>
          </div>
        </div>
      </div>

      {/* Overlay برای بستن منوی موبایل با کلیک بیرون */}
      {isOpen && (
        <button
          type="button"
          aria-label="بستن منو"
          onClick={() => setIsOpen(false)}
          className="fixed inset-x-0 bottom-0 top-16 bg-black/20 xl:hidden"
        />
      )}

      {/* منوی موبایل/تبلت */}
      {isOpen && (
        <div className="relative xl:hidden bg-white border-t border-gray-100 max-h-[calc(100dvh-4rem)] overflow-y-auto overscroll-contain">
          <div className="px-4 py-4 space-y-1.5">
            <div className="p-3 rounded-xl bg-gradient-to-br from-teal-50 to-white border border-teal-100 mb-2">
              <p className="text-xs text-teal-600 font-bold mb-1">خدمات فوری</p>
              <a href="tel:09128718237" className="flex items-center justify-between group">
                <div>
                  <p className="text-xs text-gray-400">۲۴ ساعته پاسخگوی شما هستیم</p>
                  <p className="font-bold text-xl text-teal-600" dir="ltr">۰۹۱۲۸۷۱۸۲۳۷</p>
                </div>
                <div className="w-10 h-10 rounded-full bg-teal-500 text-white flex items-center justify-center shadow-lg shadow-teal-500/30 group-hover:scale-110 transition">
                  <Phone size={18} />
                </div>
              </a>
            </div>

            {!loading && !user && (
              <div className="grid grid-cols-2 gap-2 mb-3">
                <Link href="/login" className="w-full" onClick={() => setIsOpen(false)}>
                  <Button className="w-full justify-center bg-gradient-to-l from-teal-500 to-teal-600 shadow-lg shadow-teal-500/25">
                    ورود
                  </Button>
                </Link>
                <Link href="/register" className="w-full" onClick={() => setIsOpen(false)}>
                  <Button variant="outline" className="w-full justify-center border-teal-200 text-teal-700 hover:bg-teal-50">
                    ثبت‌نام
                  </Button>
                </Link>
              </div>
            )}

            {/* بخش‌های آکاردئونی منو — دقیقاً از منوی مدیریت‌شده در پنل ادمین */}
            {mobileMenu ? (
              <MobileMenuSectionDynamic
                menu={mobileMenu}
                device={device}
                onNavigate={() => setIsOpen(false)}
              />
            ) : null}

            <div className="flex items-center justify-between gap-3 rounded-xl border border-gray-100 bg-gray-50 px-3 py-2.5">
              <span className="text-sm font-bold text-gray-600">حالت نمایش</span>
              <ThemeSwitcher variant="segmented" />
            </div>

            <div className="pt-4 space-y-2">
              <Link href="/portal/home-care/request" className="block w-full" onClick={() => setIsOpen(false)}>
                <Button className="w-full justify-center bg-gradient-to-l from-teal-500 to-teal-600 shadow-lg shadow-teal-500/25">
                  درخواست فوری پرستار
                </Button>
              </Link>
              {user && (
                <Link href={panelHref} className="block w-full" onClick={() => setIsOpen(false)}>
                  <Button variant="ghost" className="w-full justify-center gap-2">
                    <UserRound size={16} />
                    {panelLabel}
                  </Button>
                </Link>
              )}
            </div>
          </div>
        </div>
      )}
    </nav>
  );
}
