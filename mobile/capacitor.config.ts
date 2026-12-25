import type { CapacitorConfig } from "@capacitor/cli";

import { activeProfile } from "./config/environments.ts";

/**
 * پیکربندی Capacitor برای اپلیکیشن سالمندیار (Android / iOS) — فاز ۳
 *
 * محیط فعال از متغیر محیطی CAP_ENV خوانده می‌شود (پیش‌فرض: local):
 *   local        → پوسته محلی باندل‌شده، بدون هیچ اتصال
 *   development  → آدرس تعیین‌شده در CAP_DEV_URL
 *   staging      → آدرس تعیین‌شده در CAP_STAGING_URL
 *   production   → نسخه آنلاین رسمی (https://salmandyarapp.ir؛ قابل بازنویسی با CAP_PRODUCTION_URL)
 *
 * این فایل مستقل از وب (frontend/) و بک‌اند (backend/) است و هیچ اثری روی
 * نسخه وب یا Production ندارد.
 */
const hasRemoteUrl = activeProfile.url.length > 0;

const config: CapacitorConfig = {
  appId: "ir.salmandyar.app",
  appName: "سالمندیار",
  webDir: "www",

  // پس‌زمینه WebView پیش از بارگذاری محتوا (هم‌رنگ پوسته محلی)
  backgroundColor: "#f8fafc",

  server: {
    androidScheme: "https",
    iosScheme: "https",

    // آدرس نسخه آنلاین فقط زمانی تنظیم می‌شود که محیط فعال آدرس داشته باشد.
    // در حالت local و production هیچ آدرسی بارگذاری نمی‌شود.
    ...(hasRemoteUrl
      ? {
          url: activeProfile.url,
          // توجه: کلید «cleartext» عمداً تنظیم نمی‌شود. اجازهٔ HTTP به‌صورت
          // build-type-scoped مدیریت می‌شود (debug = مجاز، release = قفل) تا
          // CLI کپسیتور نتواند سیاست امنیتی بیلد رسمی را تغییر دهد.
          // فقط این دامنه‌ها داخل WebView می‌مانند؛ بقیه لینک‌ها در مرورگر سیستم باز می‌شوند.
          allowNavigation: activeProfile.allowNavigation,
          // در صورت خطای بارگذاری/قطع اتصال، صفحه خطای محلی نمایش داده می‌شود.
          errorPath: "error.html",
        }
      : {}),
  },

  // --- تنظیمات Native (Status Bar / Splash / Safe Area) ---
  plugins: {
    StatusBar: {
      // "DARK" یعنی آیکون‌های روشن (سفید) برای پس‌زمینه سبزآبی برند.
      style: "DARK",
      backgroundColor: "#0f766e",
      // روی‌هم‌نیفتادن محتوا با Status Bar و رعایت Safe Area
      overlaysWebView: false,
    },
    // افزونه هسته‌ای SystemBars (Capacitor 8) هم باید همین سبک را داشته باشد؛
    // در غیر این صورت مقدار پیش‌فرض آن روی آیکون‌های نوار وضعیت اعمال می‌شود.
    SystemBars: {
      style: "DARK",
    },
    SplashScreen: {
      launchShowDuration: 1200,
      // رنگ پس‌زمینهٔ Splash دقیقاً سبز برند تصویر اصلی (#00773B) است؛
      // روی اندروید ۱۲+ همین رنگ در windowSplashScreenBackground هم ست شده.
      backgroundColor: "#00773B",
      // CENTER_CROP نسبت تصویر را حفظ می‌کند (بدون کشیدگی/فشردگی) و فقط
      // مسیر قدیمی (پیش از اندروید ۱۲) را پوشش می‌دهد.
      androidScaleType: "CENTER_CROP",
      showSpinner: false,
      splashFullScreen: true,
      splashImmersive: false,
    },
  },
};

export default config;
