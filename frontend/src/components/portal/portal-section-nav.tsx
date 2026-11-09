"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ClipboardCheck, FlaskConical, HeartHandshake, Home, Menu, User, X } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";

export const portalNavItems = [
  { label: "خانه", href: "/portal", icon: Home },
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
    setOpen(false);
  }, [pathname]);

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
              "absolute top-full z-[90] mt-2 w-56 overflow-hidden rounded-2xl border border-slate-100 bg-white p-2 shadow-2xl",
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
        <div className="flex min-w-max items-center gap-1.5 rounded-2xl bg-white/80 p-1.5 shadow-soft-sm ring-1 ring-slate-100 backdrop-blur">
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
          <PortalNavMenu anchor="right" />
        </div>
      )}
    </>
  );
}
