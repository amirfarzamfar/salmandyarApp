"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import * as Dialog from "@radix-ui/react-dialog";
import { Activity, Bell, BarChart3, ClipboardCheck, FileText, FlaskConical, HeartHandshake, Home, LogOut, Megaphone, Menu, MessagesSquare, MoreHorizontal, Pill, Smartphone, Store, SunMoon, User, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { useElderMode } from "./elder-mode-context";
import { useUser } from "@/components/auth/UserContext";
import { useMarketplaceVisibility } from "@/components/marketplace/use-marketplace-visibility";
import { ThemeSwitcher } from "@/components/ui/theme-switcher";

export const portalNavItems = [
  { label: "خانه", href: "/portal", icon: Home },
  { label: "علائم حیاتی", href: "/portal/vitals", icon: Activity },
  { label: "برنامه مراقبتی", href: "/portal/care-plan", icon: HeartHandshake },
  { label: "داروهای من", href: "/portal/medications", icon: Pill },
  { label: "اعلان‌ها", href: "/portal/notifications", icon: Bell },
  { label: "گزارش‌های مراقبت", href: "/portal/reports", icon: FileText },
  { label: "مدارک پزشکی", href: "/portal/documents", icon: FileText },
  { label: "پروفایل درمانی", href: "/portal/profile", icon: User },
  { label: "آزمایش‌ها", href: "/portal/labs", icon: FlaskConical },
  { label: "آزمون‌ها", href: "/portal/assessments", icon: ClipboardCheck },
  { label: "خدمات منزل", href: "/portal/home-care", icon: HeartHandshake },
  { label: "آگهی‌های من", href: "/portal/my-ads", icon: Megaphone },
  { label: "درخواست‌ها و گفت‌وگو", href: "/portal/ad-marketplace", icon: MessagesSquare },
  { label: "یار بازار", href: "/portal/marketplace", icon: Store },
  { label: "پیشنهاد هوشمند", href: "/portal/marketplace/smart-match", icon: BarChart3 },
  { label: "پرداخت و قرارداد", href: "/portal/marketplace/business", icon: FileText },
];

/** پیشوند مسیرهای بخش «یار بازار» در پرتال بیمار. */
export const PORTAL_MARKETPLACE_PREFIX = "/portal/marketplace";

/** آیا مسیر داده‌شده متعلق به بخش «یار بازار» پرتال بیمار است؟ */
export function isPortalMarketplacePath(pathname: string): boolean {
  return (
    pathname === PORTAL_MARKETPLACE_PREFIX ||
    pathname.startsWith(`${PORTAL_MARKETPLACE_PREFIX}/`)
  );
}

/** وقتی بخش «یار بازار» مخفی باشد، ورودی‌های آن از منوی پرتال حذف می‌شوند. */
export function visiblePortalNavItems(hideMarketplace: boolean) {
  if (!hideMarketplace) return portalNavItems;
  return portalNavItems.filter((item) => !isPortalMarketplacePath(item.href));
}

export function isPortalNavItemActive(pathname: string, href: string) {
  if (href === "/portal") return pathname === "/portal";
  return pathname === href || pathname.startsWith(`${href}/`);
}

function PortalNavigationDialog({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const { isElderMode, toggleElderMode } = useElderMode();
  const { logout } = useUser();
  const { isHidden } = useMarketplaceVisibility();

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger asChild>{children}</Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="portal-menu-overlay" />
        <Dialog.Content className={cn("portal-menu-sheet", isElderMode && "portal-menu-large")} dir="rtl">
          <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-5 py-4">
            <div>
              <Dialog.Title className="text-lg font-bold text-slate-900">بخش‌های پنل بیمار</Dialog.Title>
              <Dialog.Description className="mt-1 text-sm text-slate-600">
                دسترسی به اطلاعات و خدمات مراقبتی شما
              </Dialog.Description>
            </div>
            <Dialog.Close className="portal-menu-close" aria-label="بستن منوی پنل">
              <X className="h-5 w-5" aria-hidden="true" />
            </Dialog.Close>
          </div>
          <nav aria-label="همه بخش‌های پنل بیمار" className="grid grid-cols-2 gap-2 px-4 py-4">
            {visiblePortalNavItems(isHidden).map(({ label, href, icon: Icon }) => {
              const active = isPortalNavItemActive(pathname, href);
              return (
                <Link key={href} href={href} onClick={() => setOpen(false)} aria-current={active ? "page" : undefined}
                  className={cn("portal-menu-link", active && "portal-menu-link-active")}>
                  <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
                  <span>{label}</span>
                </Link>
              );
            })}
          </nav>
          <div className="space-y-2 border-t border-slate-200 px-4 py-3">
            <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5">
              <span className="flex items-center gap-3 text-sm font-bold text-slate-700">
                <SunMoon className="h-5 w-5 shrink-0" aria-hidden="true" />
                حالت نمایش
              </span>
              <ThemeSwitcher variant="segmented" />
            </div>
            <button type="button" aria-pressed={isElderMode}
              onClick={() => { toggleElderMode(); setOpen(false); }}
              className="portal-menu-link w-full justify-between">
              <span className="flex items-center gap-3">
                <Smartphone className="h-5 w-5 shrink-0" aria-hidden="true" />
                {isElderMode ? "حالت نمایش درشت روشن است" : "فعال‌کردن نمایش درشت"}
              </span>
              <span className={cn("portal-toggle", isElderMode && "portal-toggle-on")} aria-hidden="true"><span /></span>
            </button>
            <button type="button" onClick={() => { setOpen(false); void logout(); }}
              className="portal-menu-link w-full text-rose-700 hover:bg-rose-50">
              <LogOut className="h-5 w-5 shrink-0" aria-hidden="true" />
              خروج از پنل
            </button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export function PortalNavMenu({ className, label }: {
  className?: string;
  anchor?: "left" | "right";
  label?: string;
}) {
  const pathname = usePathname();
  return (
    <PortalNavigationDialog key={pathname}>
      <button type="button" aria-label={label ?? "منوی ناوبری"}
        className={cn("inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3 text-sm font-bold text-slate-700 transition-colors hover:bg-teal-50", className)}>
        <Menu className="h-5 w-5" aria-hidden="true" />
        {label && <span>{label}</span>}
      </button>
    </PortalNavigationDialog>
  );
}

export function PortalSectionNav() {
  const pathname = usePathname();
  const { isElderMode, toggleElderMode } = useElderMode();
  const { isHidden } = useMarketplaceVisibility();
  const { logout } = useUser();
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const handleLogout = async () => {
    try {
      setIsLoggingOut(true);
      await logout();
    } finally {
      setIsLoggingOut(false);
    }
  };

  return (
    <nav className="portal-section-nav" aria-label="ناوبری پورتال">
      <div className="mb-3 flex items-center justify-between gap-3 px-1">
        <span className="text-base font-bold text-slate-900">مراقبت‌های من</span>
        <button type="button" onClick={toggleElderMode} aria-pressed={isElderMode}
          className="inline-flex min-h-11 items-center gap-2 rounded-xl px-3 text-sm font-semibold text-slate-600 hover:bg-white">
          <Smartphone className="h-4 w-4" aria-hidden="true" />
          نمایش درشت
          <span className={cn("portal-toggle", isElderMode && "portal-toggle-on")} aria-hidden="true"><span /></span>
        </button>
      </div>
      <div className="portal-section-links">
        {visiblePortalNavItems(isHidden).map(({ label, href, icon: Icon }) => {
          const active = isPortalNavItemActive(pathname, href);
          return (
            <Link key={href} href={href} aria-current={active ? "page" : undefined}
              className={cn("portal-section-link", active && "portal-section-link-active")}>
              <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
              {label}
            </Link>
          );
        })}
      </div>
      <div className="mt-3 border-t border-slate-200 pt-3">
        <button type="button" onClick={handleLogout} disabled={isLoggingOut}
          className="portal-section-link w-full text-rose-700 hover:bg-rose-50 disabled:opacity-60">
          <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
          خروج از پنل
        </button>
      </div>
    </nav>
  );
}

const bottomNavItems = [
  { label: "پروفایل درمانی", href: "/portal/profile", icon: User },
  { label: "خانه", href: "/portal", icon: Home },
  { label: "گزارش‌ها", href: "/portal/reports", icon: BarChart3 },
];

export function PortalBottomNav() {
  const pathname = usePathname();
  const moreActive = !bottomNavItems.some(item => isPortalNavItemActive(pathname, item.href));

  return (
    <nav aria-label="ناوبری اصلی موبایل" className="portal-bottom-nav">
      <div className="mx-auto grid max-w-xl grid-cols-4 gap-1">
        {bottomNavItems.map(({ label, href, icon: Icon }) => {
          const active = isPortalNavItemActive(pathname, href);
          return (
            <Link key={href} href={href} aria-current={active ? "page" : undefined}
              className={cn("portal-bottom-link", active && "portal-bottom-link-active")}>
              <span className="portal-bottom-icon"><Icon className="h-5 w-5" aria-hidden="true" /></span>
              <span>{label}</span>
            </Link>
          );
        })}
        <PortalNavigationDialog key={pathname}>
          <button type="button" aria-label="بیشتر"
            className={cn("portal-bottom-link", moreActive && "portal-bottom-link-active")}>
            <span className="portal-bottom-icon"><MoreHorizontal className="h-5 w-5" aria-hidden="true" /></span>
            <span>بیشتر</span>
          </button>
        </PortalNavigationDialog>
      </div>
    </nav>
  );
}
