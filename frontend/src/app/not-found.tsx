import type { Metadata } from 'next';
import Link from 'next/link';
import {
  Home,
  Phone,
  BookOpen,
  Stethoscope,
  MapPin,
  Activity,
  ClipboardCheck,
  Compass,
  ChevronDown,
  HeartHandshake,
  HelpCircle,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import Navbar from '@/components/landing/Navbar';
import Footer from '@/components/landing/Footer';
import { getSitePageBySlug } from '@/lib/content-api';

export const metadata: Metadata = {
  title: 'صفحه مورد نظر پیدا نشد',
  description:
    'صفحه‌ای که به دنبال آن بودید پیدا نشد. از خدمات، مجله سلامت و راهنماهای سالمندیار استفاده کنید یا با پشتیبانی ۲۴ ساعته تماس بگیرید.',
  robots: { index: false, follow: true },
};

const PHONE_DISPLAY = '۰۹۱۲۸۷۱۸۲۳۷';
const PHONE_RAW = '09128718237';

const QUICK_LINKS: { title: string; desc: string; href: string; icon: LucideIcon }[] = [
  { title: 'همه خدمات', desc: 'پرستاری، پزشکی و توانبخشی در منزل', href: '/services', icon: Stethoscope },
  { title: 'مجله سلامت', desc: 'مقالات آموزشی مراقبت از سالمند', href: '/articles', icon: BookOpen },
  { title: 'بیماری‌ها', desc: 'راهنمای بیماری‌های شایع سالمندان', href: '/diseases', icon: Activity },
  { title: 'شهرهای تحت پوشش', desc: 'خدمات ما در تهران، کرج و اطراف', href: '/cities', icon: MapPin },
  { title: 'تست‌های سلامت', desc: 'ارزیابی سریع وضعیت سلامت سالمند', href: '/health-tests', icon: ClipboardCheck },
  { title: 'ابزارهای سلامت', desc: 'ابزارهای کاربردی برای مراقبت', href: '/tools', icon: Compass },
];

export default async function NotFound() {
  let heading = 'صفحه‌ای که دنبالش بودید پیدا نشد';
  let description =
    'ممکن است آدرس اشتباه تایپ شده باشد، این صفحه جابه‌جا شده باشد یا دیگر در دسترس نباشد. نگران نباشید؛ از مسیرهای پیشنهادی زیر ادامه دهید یا با کارشناسان سالمندیار تماس بگیرید.';
  let ctaText = 'بازگشت به صفحه اصلی';
  let ctaLink = '/';
  let faqs: { question: string; answer: string }[] = [];

  try {
    const page = await getSitePageBySlug('404');
    if (page) {
      heading = page.serviceDefinition?.title || heading;
      description = page.longDescription || description;
      ctaText = page.primaryCtaText || ctaText;
      ctaLink = page.primaryCtaLink || ctaLink;
      faqs = [...(page.faqs || [])]
        .sort((a, b) => a.displayOrder - b.displayOrder)
        .map((f) => ({ question: f.question, answer: f.answer }));
    }
  } catch {
    // در صورت بروز خطا، محتوای پیش‌فرض نمایش داده می‌شود تا صفحه ۴۰۴ هرگز نشکند.
  }

  const phoneHref = `tel:${PHONE_RAW}`;

  return (
    <div className="min-h-screen bg-white text-slate-900">
      <Navbar />

      <main>
        {/* بخش اصلی ۴۰۴ */}
        <section className="relative overflow-hidden bg-gradient-to-br from-teal-50 via-white to-blue-50/50 pt-32 pb-16">
          <div className="pointer-events-none absolute top-0 right-0 h-[500px] w-[500px] rounded-full bg-teal-200/20 blur-3xl" />
          <div className="pointer-events-none absolute bottom-0 left-0 h-[400px] w-[400px] rounded-full bg-blue-200/20 blur-3xl" />

          <div className="container relative mx-auto px-4 sm:px-6 lg:px-8">
            <div className="mx-auto max-w-3xl text-center">
              <span className="mb-6 inline-flex items-center gap-1.5 rounded-full bg-teal-600 px-3 py-1.5 text-xs font-bold text-white shadow-lg shadow-teal-600/20">
                <Compass size={14} />
                خطای ۴۰۴ — مسیر پیدا نشد
              </span>

              <div className="mb-4 flex items-center justify-center" aria-hidden="true">
                <span className="bg-gradient-to-l from-teal-600 via-teal-500 to-emerald-500 bg-clip-text text-8xl font-black leading-none text-transparent sm:text-9xl">
                  ۴۰۴
                </span>
              </div>

              <h1 className="mb-5 text-3xl font-black leading-snug text-gray-900 sm:text-4xl lg:text-5xl">
                {heading}
              </h1>

              <p className="mx-auto mb-8 max-w-2xl text-lg leading-relaxed text-gray-600">
                {description}
              </p>

              <div className="flex flex-col flex-wrap justify-center gap-3 sm:flex-row">
                <Link
                  href={ctaLink}
                  className="inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-l from-teal-600 to-teal-700 px-8 py-4 text-lg font-black text-white shadow-xl shadow-teal-600/25 transition-all hover:scale-[1.02] hover:shadow-2xl"
                >
                  <Home size={20} />
                  {ctaText}
                </Link>
                <a
                  href={phoneHref}
                  className="inline-flex items-center justify-center gap-2 rounded-2xl border-2 border-teal-200 bg-white px-8 py-4 text-lg font-black text-teal-700 shadow-sm transition-all hover:border-teal-500 hover:bg-teal-50"
                >
                  <Phone size={20} />
                  تماس فوری {PHONE_DISPLAY}
                </a>
              </div>

              <p className="mt-6 inline-flex items-center gap-1.5 text-sm text-gray-500">
                <HeartHandshake size={16} className="text-teal-500" />
                پشتیبانی سالمندیار ۲۴ ساعته، ۷ روز هفته در کنار شماست
              </p>
            </div>
          </div>
        </section>

        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          {/* مسیرهای پیشنهادی */}
          <section className="border-t border-gray-100 py-16">
            <div className="mx-auto mb-10 max-w-2xl text-center">
              <p className="mb-3 inline-block rounded-full border border-teal-100 bg-teal-50 px-3 py-1.5 text-xs font-black uppercase tracking-wider text-teal-600">
                شاید دنبال این‌ها بودید
              </p>
              <h2 className="text-3xl font-black leading-tight text-gray-900 sm:text-4xl">
                مسیرهای پیشنهادی سالمندیار
              </h2>
            </div>

            <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
              {QUICK_LINKS.map((link) => {
                const IconComp = link.icon;
                return (
                  <Link
                    key={link.href}
                    href={link.href}
                    className="group rounded-3xl border border-gray-100 bg-gradient-to-br from-white to-gray-50/50 p-6 transition-all hover:border-teal-100 hover:shadow-xl"
                  >
                    <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-teal-100 to-teal-50 text-teal-600 shadow-lg transition group-hover:scale-105">
                      <IconComp size={26} />
                    </div>
                    <h3 className="mb-2 text-lg font-black text-gray-900 transition group-hover:text-teal-700">
                      {link.title}
                    </h3>
                    <p className="text-sm leading-relaxed text-gray-600">{link.desc}</p>
                    <span className="mt-4 inline-block text-xs font-bold text-teal-600">
                      مشاهده ←
                    </span>
                  </Link>
                );
              })}
            </div>
          </section>

          {/* سوالات متداول */}
          {faqs.length > 0 && (
            <section className="border-t border-gray-100 py-16">
              <div className="mx-auto mb-10 max-w-2xl text-center">
                <p className="mb-3 inline-block rounded-full border border-teal-100 bg-teal-50 px-3 py-1.5 text-xs font-black uppercase tracking-wider text-teal-600">
                  راهنمای سریع
                </p>
                <h2 className="text-3xl font-black leading-tight text-gray-900 sm:text-4xl">
                  پرسش‌های پرتکرار در این وضعیت
                </h2>
              </div>

              <div className="mx-auto max-w-3xl space-y-3">
                {faqs.map((faq, idx) => (
                  <details
                    key={idx}
                    className="group overflow-hidden rounded-2xl border border-gray-100 bg-white transition-all hover:border-teal-200 open:border-teal-100 open:shadow-lg"
                  >
                    <summary className="flex cursor-pointer items-center justify-between gap-4 p-5 font-black text-gray-900 transition marker:content-[''] hover:bg-teal-50/30 sm:p-6">
                      <span className="flex items-start gap-3 leading-relaxed">
                        <span className="mt-0.5 flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-lg bg-teal-50 text-xs font-black text-teal-600">
                          <HelpCircle size={15} />
                        </span>
                        {faq.question}
                      </span>
                      <ChevronDown
                        size={20}
                        className="flex-shrink-0 text-gray-400 transition group-open:rotate-180 group-open:text-teal-500"
                      />
                    </summary>
                    <div className="border-t border-gray-100 px-5 pb-6 pt-4 leading-loose text-gray-700 sm:px-6 sm:pr-[52px]">
                      {faq.answer}
                    </div>
                  </details>
                ))}
              </div>
            </section>
          )}

          {/* فراخوان پایانی */}
          <section className="relative my-16 overflow-hidden rounded-[2.5rem] bg-gradient-to-br from-teal-600 via-teal-700 to-teal-800 p-10 text-white shadow-2xl sm:p-16">
            <div
              className="absolute inset-0 opacity-20"
              style={{
                backgroundImage:
                  'radial-gradient(circle at 20% 20%, white 0%, transparent 40%), radial-gradient(circle at 80% 80%, white 0%, transparent 40%)',
              }}
            />
            <div className="relative grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
              <div className="lg:col-span-7">
                <h2 className="mb-5 text-3xl font-black leading-tight sm:text-4xl">
                  نمی‌دانید کدام خدمت مناسب سالمند شماست؟
                </h2>
                <p className="mb-6 max-w-xl text-lg leading-relaxed text-teal-100">
                  کارشناسان سالمندیار ابتدا با شما گفتگو می‌کنند، نیاز سالمند را ارزیابی می‌کنند و سپس
                  مناسب‌ترین گزینه را پیشنهاد می‌دهند؛ بدون هیچ هزینه‌ای پیش از شروع خدمت.
                </p>
                <div className="flex flex-col flex-wrap gap-3 sm:flex-row">
                  <Link
                    href="/guest-request"
                    className="inline-flex items-center justify-center gap-2 rounded-2xl bg-white px-8 py-4 text-lg font-black text-teal-700 shadow-xl transition-all hover:scale-[1.02] hover:shadow-2xl"
                  >
                    <HeartHandshake size={20} />
                    درخواست مشاوره رایگان
                  </Link>
                  <a
                    href={phoneHref}
                    className="inline-flex items-center justify-center gap-2 rounded-2xl border-2 border-teal-400/40 bg-teal-500/30 px-8 py-4 text-lg font-black text-white backdrop-blur transition-all hover:bg-teal-500/50"
                  >
                    <Phone size={20} />
                    مشاورهٔ رایگان تلفنی
                  </a>
                </div>
              </div>
              <div className="lg:col-span-5">
                <div className="rounded-3xl border border-white/20 bg-white/10 p-6 backdrop-blur-xl">
                  <p className="mb-5 flex items-center gap-2 text-xl font-black">
                    <Compass size={22} className="text-teal-200" />
                    راه‌های سریع دسترسی
                  </p>
                  <ul className="space-y-3">
                    {[
                      'از منوی بالای سایت وارد بخش مورد نظر شوید',
                      'همهٔ خدمات در صفحهٔ «همه خدمات» فهرست شده است',
                      'برای یافتن مطالب، از مجله سلامت استفاده کنید',
                      'شهرهای تحت پوشش را در صفحهٔ شهرها ببینید',
                      'در صورت نیاز با پشتیبانی تماس بگیرید',
                    ].map((item) => (
                      <li key={item} className="flex items-start gap-2.5">
                        <span className="mt-1.5 h-1.5 w-1.5 flex-shrink-0 rounded-full bg-teal-300" />
                        <span className="text-sm leading-relaxed text-white/95">{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          </section>
        </div>
      </main>

      <Footer />
    </div>
  );
}
