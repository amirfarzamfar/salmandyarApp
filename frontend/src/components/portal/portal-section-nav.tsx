"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Activity, Bell, ClipboardCheck, FileText, FlaskConical, HeartHandshake, Home, Menu, MoreHorizontal, Pill, Smartphone, User, X } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";
import { useElderMode } from "@/components/portal/elder-mode-context";

export const portalNavItems = [
  { label: "خانه", href: "/portal", icon: Home },
  { label: "علائم حیاتی", href: "/portal/vitals", icon: Activity },
  { label: "برنامه مراقبتی", href: "/portal/care-plan", icon: HeartHandshake },
  { label: "داروهای من", href: "/portal/medications", icon: Pill },
  { label: "اعلان‌ها", href: "/portal/notifications", icon: Bell },
  { label: "گزارش‌های مراقبت", href: "/portal/reports", icon: FileText },
  { label: "مدارک پزشکی", href: "/portal/documents", icon: FileText },
  { label: "پروفایل", href: "/portal/profile", icon: User },
  { label: "آزمایش‌ها", href: "/portal/labs", icon: FlaskConical },
  { label: "آزمون‌ها", href: "/portal/assessments", icon: ClipboardCheck },
  { label: "خدمات منزل", href: "/portal/home-care", icon: HeartHandshake },
];

/**
 * تشخیص فعال بودن آیتم منو.
 * مسیر خانه فقط در صفحه اصلی پورتال فعال است (چون پیشوند همه مسیرهای دیگر است).
 */
export function isPortalNavItemActive(pathname: string, href: string) {
  if (href === "/portal") return pathname === "/portal";
  return pathname === href || pathname.startsWith(`${href}/`);
}

/**
 * دکمه همبرگری منوی پورتال همراه با منوی بازشونده (Mobile-first).
 * می‌تواند کنار سایر اکشن‌های هدر (مثل اعلان‌ها) قرار بگیرد.
 *
 * `anchor` سمت لنگر انداختن منو را مشخص می‌کند:
 * - "left": لبه چپ دکمه (منو به سمت راست باز می‌شود) — مناسب دکمه‌های سمت چپ (هدر).
 * - "right": لبه راست دکمه (منو به سمت چپ باز می‌شود) — مناسب دکمه‌های سمت راست.
 */
export function PortalNavMenu({
  className,
  anchor = "left",
}: {
  className?: string;
  anchor?: "left" | "right";
}) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const pathname = usePathname();

  useEffect(() => {
    if (!open) return;

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    const handleClickOutside = (event: MouseEvent | TouchEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };

    document.addEventListener("keydown", handleEscape);
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("touchstart", handleClickOutside);
    return () => {
      document.removeEventListener("keydown", handleEscape);
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("touchstart", handleClickOutside);
    };
  }, [open]);

  return (
    <div className={cn("relative", className)} ref={containerRef}>
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-label="منوی ناوبری"
        aria-haspopup="menu"
        aria-expanded={open}
        className={cn(
          "relative inline-flex h-12 w-12 items-center justify-center rounded-2xl border transition-all duration-300",
          open
            ? "border-teal-200 bg-teal-50 text-teal-600"
            : "border-transparent bg-white text-slate-500 shadow-soft-sm hover:bg-teal-50 hover:text-teal-600 hover:shadow-soft-md"
        )}
      >
        {open ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            role="menu"
            initial={{ opacity: 0, y: -6, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.97 }}
            transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
            className={cn(
              "absolute top-full z-[90] mt-2 max-h-[70vh] w-56 overflow-y-auto rounded-2xl border border-slate-100 bg-white p-2 shadow-2xl",
              anchor === "right"
                ? "right-0 origin-top-right"
                : "left-0 origin-top-left"
            )}
          >
            {portalNavItems.map((item) => {
              const active = isPortalNavItemActive(pathname, item.href);
              const Icon = item.icon;

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  role="menuitem"
                  onClick={() => setOpen(false)}
                  className={cn(
                    "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-bold transition",
                    active
                      ? "bg-gradient-to-l from-teal-600 to-emerald-600 text-white shadow-lg shadow-teal-600/20"
                      : "text-slate-600 hover:bg-teal-50 hover:text-teal-700"
                  )}
                >
                  <Icon className="h-4 w-4" />
                  {item.label}
                </Link>
              );
            })}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export function PortalSectionNav() {
  const pathname = usePathname();
  const isPortalHome = pathname === "/portal";

  return (
    <>
      <nav className="mb-4 hidden md:block sm:mb-6" aria-label="ناوبری پورتال">
        <div className="flex flex-wrap items-center gap-1.5 rounded-2xl bg-white/80 p-1.5 shadow-soft-sm ring-1 ring-slate-100 backdrop-blur">
          {portalNavItems.map((item) => {
            const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
            const Icon = item.icon;

            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-black transition-all duration-300",
                  active
                    ? "bg-gradient-to-l from-teal-600 to-emerald-600 text-white shadow-lg shadow-teal-600/20"
                    : "text-slate-500 hover:bg-teal-50 hover:text-teal-700"
                )}
              >
                <Icon className="h-4 w-4" />
                {item.label}
              </Link>
            );
          })}
        </div>
      </nav>

      {!isPortalHome && (
        <div className="mb-4 flex px-4 md:hidden">
          <PortalNavMenu key={pathname} anchor="right" />
        </div>
      )}
    </>
  );
}

const bottomNavItems = [
  { label: "خانه", href: "/portal", icon: Home },
  { label: "گزارش‌ها", href: "/portal/reports", icon: FileText },
  { label: "پروفایل", href: "/portal/profile", icon: User },
];

export function PortalBottomNav() {
  const pathname = usePathname();
  const [moreOpen, setMoreOpen] = useState(false);
  const { isElderMode, toggleElderMode } = useElderMode();

  return (
    <nav
      aria-label="ناوبری اصلی موبایل"
      className="fixed inset-x-0 bottom-0 z-[60] border-t border-slate-100 bg-white/95 px-2 pt-2 shadow-[0_-10px_30px_-24px_rgba(15,23,42,0.28)] backdrop-blur-xl pb-[max(0.5rem,env(safe-area-inset-bottom))] md:hidden"
    >
      <div className="mx-auto grid max-w-md grid-cols-4 gap-1">
        {/* More button */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setMoreOpen((v) => !v)}
            aria-label="بیشتر"
            className="flex min-h-12 w-full flex-col items-center justify-center gap-1 rounded-xl px-1 py-1.5 text-[10px] font-bold text-slate-500 transition hover:bg-slate-50"
          >
            <MoreHorizontal className="h-5 w-5" aria-hidden="true" />
            <span>بیشتر</span>
          </button>
          <AnimatePresence>
            {moreOpen && (
              <motion.div
                initial={{ opacity: 0, y: 8, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 8, scale: 0.96 }}
                transition={{ duration: 0.16 }}
                className="absolute bottom-full right-0 mb-2 w-56 rounded-2xl border border-slate-100 bg-white p-2 shadow-2xl"
              >
                {portalNavItems
                  .filter((item) => !["خانه", "گزارش‌های مراقبت", "پروفایل"].includes(item.label))
                  .map((item) => {
                    const Icon = item.icon;
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        onClick={() => setMoreOpen(false)}
                        className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-bold text-slate-600 transition hover:bg-teal-50 hover:text-teal-700"
                      >
                        <Icon className="h-4 w-4" />
                        {item.label}
                      </Link>
                    );
                  })}
                {/* Divider */}
                <div className="my-1 h-px bg-slate-100" />
                {/* Elder mode toggle */}
                <button
                  type="button"
                  onClick={() => {
                    toggleElderMode();
                    setMoreOpen(false);
                  }}
                  aria-pressed={isElderMode}
                  className={cn(
                    "flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-bold transition",
                    isElderMode
                      ? "bg-teal-50 text-teal-700"
                      : "text-slate-600 hover:bg-teal-50 hover:text-teal-700"
                  )}
                >
                  <Smartphone className="h-4 w-4" />
                  {isElderMode ? "حالت نمایش درشت روشن است" : "فعال‌کردن نمایش درشت"}
                </button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {bottomNavItems.map(({ label, href, icon: Icon }) => {
          const active = isPortalNavItemActive(pathname, href);
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex min-h-12 flex-col items-center justify-center gap-1 rounded-xl px-1 py-1.5 text-[10px] font-bold transition",
                active ? "bg-teal-50 text-teal-800" : "text-slate-500 hover:bg-slate-50"
              )}
            >
              <Icon className="h-5 w-5" aria-hidden="true" />
              <span>{label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
