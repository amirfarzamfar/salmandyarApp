import type { Metadata, Viewport } from "next";
import { Vazirmatn } from "next/font/google";
import "./globals.css";
import { ThemeProvider } from "@/providers/theme-provider";
import { QueryProvider } from "@/providers/query-provider";
import { UserProvider } from "@/components/auth/UserContext";
import { TenantProvider } from "@/providers/tenant-provider";
import { ToastProvider } from "@/components/ui/toast-provider";
import { RealtimeNotificationListener } from "@/components/notifications/RealtimeNotificationListener";
import IncompleteProfileModal from "@/components/profile-wizard/IncompleteProfileModal";
import { NavigationHistoryTracker } from "@/components/navigation/NavigationHistoryTracker";
import MobileBottomNavigation from "@/components/navigation/MobileBottomNavigation";
import { OrganizationSchema, WebSiteSchema } from "@/lib/seo/structured-data";
import { PWAProvider } from "@/providers/pwa-provider";
import { PWAInstallPrompt, OfflineBanner } from "@/components/pwa/PWAInstallPrompt";

const vazirmatn = Vazirmatn({
  subsets: ["arabic", "latin"],
  variable: "--font-vazirmatn",
  display: "swap",
});

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || "https://salmandyarapp.ir";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  manifest: "/manifest.json",
  title: {
    default: "سالمندیار | پلتفرم جامع خدمات پرستاری و مراقبت در منزل",
    template: "%s | سالمندیار",
  },
  description: "پلتفرم رسمی سالمندیار - ارائه خدمات پرستاری سالمند، کودک و بیمار در منزل، پانسمان، تزریقات، ICU در منزل با کادر مجرب، دارای مجوز وزارت بهداشت و پشتیبانی ۲۴ ساعته",
  keywords: [
    "پرستار در منزل",
    "پرستاری در منزل",
    "مراقبت از سالمند",
    "پانسمان در منزل",
    "تزریقات در منزل",
    "ICU در منزل",
    "مراقبت از بیمار",
    "خدمات پرستاری",
    "سالمندیار",
    "فیزیوتراپی در منزل",
  ],
  applicationName: "سالمندیار",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "سالمندیار",
  },
  authors: [{ name: "تیم سالمندیار", url: "/about" }],
  creator: "سالمندیار",
  publisher: "سالمندیار",
  formatDetection: {
    email: false,
    address: false,
    telephone: false,
  },
  // توجه: عمداً Canonical سراسری در Root Layout تعریف نمی‌شود؛ چون در Next.js مقدار
  // `alternates` به صفحات فرزندی که خودشان آن را تعریف نمی‌کنند ارث می‌رسد و باعث می‌شد
  // همهٔ صفحات بدون Canonical اختصاصی به صفحهٔ اصلی کانونیکال شوند (خطای فاز ۶ سئو).
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "any" },
      { url: "/icons/icon-192x192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512x512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [
      { url: "/icons/apple-touch-icon.png", sizes: "180x180", type: "image/png" },
    ],
    shortcut: ["/favicon.ico"],
  },
  openGraph: {
    type: "website",
    locale: "fa_IR",
    url: SITE_URL,
    siteName: "سالمندیار",
    title: "سالمندیار | پلتفرم جامع خدمات پرستاری و مراقبت در منزل",
    description: "ارائه جامع‌ترین خدمات پرستاری و مراقبت در منزل با پرستاران مجرب و دارای مجوز وزارت بهداشت، در تمام شهرهای بزرگ کشور",
    images: [
      {
        url: "/opengraph-image.svg",
        width: 1200,
        height: 630,
        type: "image/svg+xml",
        alt: "سالمندیار - پرستاری و مراقبت در منزل",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "سالمندیار | پلتفرم پرستاری و مراقبت در منزل",
    description: "پرستار در منزل، پانسمان، تزریقات، ICU در منزل با پشتیبانی ۲۴ ساعته",
    creator: "@salmandyar",
    images: [
      {
        url: "/twitter-image.svg",
        width: 1200,
        height: 675,
        type: "image/svg+xml",
        alt: "سالمندیار - پرستاری و مراقبت در منزل",
      },
    ],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
      "max-video-preview": -1,
    },
  },
  category: "health",
  other: {
    "msapplication-TileColor": "#00773B",
    "msapplication-tap-highlight": "no",
    "mobile-web-app-capable": "yes",
  },
};

export const viewport: Viewport = {
  // رنگ نوار وضعیت/مرورگر توسط کامپوننت ThemeMetaSync مدیریت می‌شود (یک متای
  // اختصاصی با نشانه data-theme-sync). عمداً `themeColor` اینجا تعریف نمی‌شود تا
  // React/Next هیچ متای theme-color در <head> hoist نکند؛ در غیر این صورت حذف
  // آن متاها توسط ThemeMetaSync باعث خطای
  // «Cannot read properties of null (reading 'removeChild')» در فاز commit می‌شد.
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  minimumScale: 1,
  userScalable: true,
  viewportFit: "cover",
  colorScheme: "light dark",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="fa" dir="rtl" suppressHydrationWarning>
      <body
        className={`${vazirmatn.className} antialiased bg-white dark:bg-gray-900 transition-colors duration-300`}
        suppressHydrationWarning
      >
        <div className="app-splash" aria-hidden="true" />
        <OrganizationSchema />
        <WebSiteSchema />
        <ThemeProvider
          attribute="class"
          defaultTheme="system"
          enableSystem
          enableColorScheme
          disableTransitionOnChange
        >
          <PWAProvider>
            <QueryProvider >
              <UserProvider>
                <TenantProvider>
                  <ToastProvider />
                  <OfflineBanner />
                  <NavigationHistoryTracker />
                  <RealtimeNotificationListener />
                  <IncompleteProfileModal />
                  {children}
                  <MobileBottomNavigation />
                  <PWAInstallPrompt />
                </TenantProvider>
              </UserProvider>
            </QueryProvider>
          </PWAProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
