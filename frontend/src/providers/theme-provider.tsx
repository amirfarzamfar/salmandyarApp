"use client";

import * as React from "react";
import { ThemeProvider as NextThemesProvider, useTheme } from "next-themes";

/** رنگ نوار وضعیت/مرورگر برای هر تم (هماهنگ با توکن‌های سطح) */
const THEME_COLORS = {
  light: "#ffffff",
  dark: "#0b1220",
} as const;

/**
 * رنگ نوار وضعیت (Status Bar) و `meta[name=theme-color]` را با تم اجزا‌شدهٔ
 * فعال (پس از اعمال انتخاب دستی یا ترجیح سیستم‌عامل) همگام می‌کند.
 * همچنین در صورت وجود پلاگین StatusBar کپسیتور، آن را هم تنظیم می‌کند.
 * این کامپوننت چیزی رندر نمی‌کند.
 */
function ThemeMetaSync() {
  const { resolvedTheme } = useTheme();

  React.useEffect(() => {
    if (!resolvedTheme) return;
    const isDark = resolvedTheme === "dark";
    const color = isDark ? THEME_COLORS.dark : THEME_COLORS.light;

    // مهم: نباید متاهای theme-color متعلق به Next.js/React را حذف کنیم؛ حذف آن
    // گره‌ها باعث خطای «Cannot read properties of null (reading 'removeChild')»
    // در فاز commit ری‌اکت می‌شود. پس فقط متای اختصاصی خودمان را می‌سازیم/به‌روز
    // می‌کنیم تا در حالت انتخاب دستی (متفاوت از سیستم) هم رنگ درست اعمال شود.
    let meta = document.head.querySelector<HTMLMetaElement>(
      'meta[name="theme-color"][data-theme-sync="true"]'
    );
    if (!meta) {
      meta = document.createElement("meta");
      meta.setAttribute("name", "theme-color");
      meta.setAttribute("data-theme-sync", "true");
      document.head.appendChild(meta);
    }
    meta.setAttribute("content", color);

    // هماهنگ‌سازی نوار وضعیت اندروید/کپسیتور در صورت موجود بودن (بدون وابستگی سخت).
    // از دسترسی امن استفاده می‌کنیم تا در مرورگر و وب‌ویو معمولی خطایی رخ ندهد.
    interface CapacitorGlobal {
      Plugins?: {
        StatusBar?: {
          setBackgroundColor?: (opts: { color: string }) => void;
          setStyle?: (opts: { style: string }) => void;
        };
      };
    }
    const capacitor = (window as unknown as { Capacitor?: CapacitorGlobal }).Capacitor;
    const statusBar = capacitor?.Plugins?.StatusBar;
    if (statusBar) {
      try {
        statusBar.setBackgroundColor?.({ color });
        // در پس‌زمینهٔ روشن از آیکون‌های تیره و برعکس استفاده می‌شود.
        statusBar.setStyle?.({ style: isDark ? "DARK" : "LIGHT" });
      } catch {
        /* نادیده گرفتن خطای پلاگین بومی */
      }
    }
  }, [resolvedTheme]);

  return null;
}

export function ThemeProvider({
  children,
  ...props
}: React.ComponentProps<typeof NextThemesProvider>) {
  return (
    <NextThemesProvider {...props}>
      <ThemeMetaSync />
      {children}
    </NextThemesProvider>
  );
}
