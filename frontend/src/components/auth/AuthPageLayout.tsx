import type { ReactNode } from 'react';
import Navbar from '@/components/landing/Navbar';
import Footer from '@/components/landing/Footer';

/**
 * پوسته‌ی سرور برای صفحات احراز هویت (ورود / ثبت‌نام / بازیابی رمز).
 * هدر و فوتر کامل سایت را نمایش می‌دهد و به‌دلیل آنکه Footer یک
 * Server Component است، این پوسته نیز باید در لایه‌ی سرور رندر شود.
 */
export default function AuthPageLayout({ children }: { children: ReactNode }) {
  return (
    <div
      dir="rtl"
      className="flex min-h-screen flex-col bg-gradient-to-b from-slate-50 via-white to-teal-50/40 font-[family-name:var(--font-vazirmatn)]"
    >
      <Navbar />
      <main className="flex-1 pt-16">{children}</main>
      <Footer />
    </div>
  );
}
