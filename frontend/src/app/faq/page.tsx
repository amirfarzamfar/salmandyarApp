import type { Metadata } from 'next';
import Link from 'next/link';
import { ChevronDown, HelpCircle, Phone, MessageSquareText, ArrowLeft, Search } from 'lucide-react';
import Navbar from '@/components/landing/Navbar';
import Footer from '@/components/landing/Footer';
import Breadcrumb from '@/components/seo/Breadcrumb';
import { FAQSchema } from '@/lib/seo/structured-data';
import type { FAQItem } from '@/lib/types/content';

const PHONE_DISPLAY = '۰۹۱۲۸۷۱۸۲۳۷';
const PHONE_RAW = '09128718237';

export const metadata: Metadata = {
  title: 'سوالات متداول | سالمندیار',
  description:
    'پاسخ پرتکرارترین پرسش‌های کاربران سالمندیار درباره هزینه خدمات پرستاری در منزل، نحوه ثبت درخواست، اعزام پرستار، مدارک مراقبان و مناطق تحت پوشش.',
  keywords: [
    'سوالات متداول پرستاری در منزل',
    'هزینه پرستار در منزل',
    'نحوه درخواست پرستار',
    'اعزام پرستار',
    'سالمندیار',
  ],
  alternates: { canonical: '/faq' },
  openGraph: {
    title: 'سوالات متداول | سالمندیار',
    description: 'پاسخ پرسش‌های رایج درباره خدمات پرستاری و مراقبت در منزل سالمندیار.',
    type: 'website',
    url: '/faq',
  },
  twitter: {
    card: 'summary',
    title: 'سوالات متداول | سالمندیار',
    description: 'پاسخ پرسش‌های رایج درباره خدمات پرستاری و مراقبت در منزل سالمندیار.',
  },
};

/**
 * سوالات متداول عمومی پلتفرم. پاسخ‌ها توصیفی و مبتنی بر فرآیند واقعی ارائهٔ
 * خدمات سالمندیار هستند و از درج اعداد، آمار یا وعده‌های تأییدنشده پرهیز شده است.
 */
const FAQ_ITEMS: FAQItem[] = [
  {
    id: 1,
    displayOrder: 1,
    question: 'خدمات سالمندیار شامل چه مواردی است؟',
    answer:
      'سالمندیار خدمات پرستاری و مراقبت در منزل ارائه می‌دهد؛ از جمله مراقبت از سالمند، مراقبت از بیمار، تزریقات، پانسمان، سرم‌تراپی، مراقبت‌های ویژه (ICU) در منزل و فیزیوتراپی در منزل. فهرست کامل خدمات در صفحه «خدمات پرستاری» قابل مشاهده است.',
  },
  {
    id: 2,
    displayOrder: 2,
    question: 'چگونه می‌توانم درخواست پرستار یا مراقب ثبت کنم؟',
    answer:
      'می‌توانید از طریق فرم «درخواست مشاوره» در سایت یا با تماس با شماره پشتیبانی درخواست خود را ثبت کنید. پس از دریافت درخواست، کارشناسان سالمندیار برای بررسی نیاز سالمند و هماهنگی اعزام با شما تماس می‌گیرند.',
  },
  {
    id: 3,
    displayOrder: 3,
    question: 'هزینه خدمات چگونه محاسبه می‌شود؟',
    answer:
      'هزینه بر اساس نوع خدمت، تخصص مراقب، مدت و شیفت موردنیاز (روزانه یا شبانه‌روزی) و منطقهٔ شما تعیین می‌شود. برای اطلاع از هزینهٔ دقیق با کارشناسان تماس بگیرید؛ هیچ مبلغ ثابتی پیش از بررسی نیاز شما اعلام نمی‌شود.',
  },
  {
    id: 4,
    displayOrder: 4,
    question: 'مراقبان سالمندیار چه مدارکی دارند؟',
    answer:
      'پیش از شروع همکاری، مدارک هویتی، مهارت‌ها و صلاحیت حرفه‌ای مراقبان توسط کارشناسان سالمندیار بررسی می‌شود. توضیح مراحل بررسی مدارک در صفحه «همکاری با ما» آمده است.',
  },
  {
    id: 5,
    displayOrder: 5,
    question: 'مناطق تحت پوشش سالمندیار کدام‌اند؟',
    answer:
      'خدمات در شهرهای فعال سالمندیار ارائه می‌شود. فهرست شهرها و مناطق تحت پوشش در صفحهٔ «شهرهای تحت پوشش» به‌روزرسانی می‌شود و پیش از ثبت نهایی درخواست، پوشش منطقهٔ شما بررسی و اطلاع داده می‌شود.',
  },
  {
    id: 6,
    displayOrder: 6,
    question: 'اعزام پرستار چقدر زمان می‌برد؟',
    answer:
      'زمان اعزام به نوع خدمت و منطقهٔ شما بستگی دارد. کارشناسان پس از ثبت و بررسی درخواست، بازهٔ زمانی تقریبی اعزام را به شما اعلام می‌کنند.',
  },
  {
    id: 7,
    displayOrder: 7,
    question: 'آیا می‌توانم مراقب را پس از شروع خدمت تغییر دهم؟',
    answer:
      'در صورت نارضایتی، امکان بررسی درخواست و تغییر مراقب توسط تیم پشتیبانی سالمندیار فراهم است.',
  },
  {
    id: 8,
    displayOrder: 8,
    question: 'اطلاعات بیماران و خانواده‌ها چگونه محافظت می‌شود؟',
    answer:
      'اطلاعات ثبت‌شده تنها برای ارائهٔ خدمت استفاده می‌شود و مطابق سیاست حریم خصوصی سایت محافظت می‌گردد. جزئیات کامل در صفحهٔ «حریم خصوصی» آمده است.',
  },
];

export default function FaqPage() {
  return (
    <div className="min-h-screen bg-white text-slate-900">
      <FAQSchema faqs={FAQ_ITEMS} pageUrl="/faq" />
      <Navbar />
      <main className="pt-28 pb-20">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <Breadcrumb items={[{ name: 'سوالات متداول', href: '/faq' }]} />

          <section className="rounded-3xl bg-gradient-to-br from-teal-600 via-teal-600 to-teal-700 px-6 py-12 text-white shadow-xl shadow-teal-600/20 sm:px-12">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/15 px-3 py-1.5 text-xs font-bold backdrop-blur">
              <HelpCircle size={14} />
              راهنمای کاربران
            </div>
            <h1 className="mt-5 text-3xl font-black leading-tight sm:text-4xl">سوالات متداول سالمندیار</h1>
            <p className="mt-4 max-w-2xl leading-loose text-teal-50/95">
              پاسخ کوتاه و شفاف به پرسش‌های رایج دربارهٔ خدمات پرستاری و مراقبت در منزل. اگر پاسخ سؤال خود را
              پیدا نکردید، کارشناسان ما آمادهٔ پاسخ‌گویی هستند.
            </p>
          </section>

          <div className="mt-12 grid grid-cols-1 gap-8 lg:grid-cols-12">
            <div className="lg:col-span-8">
              <div className="space-y-3">
                {FAQ_ITEMS.map((faq) => (
                  <details
                    key={faq.id}
                    className="group overflow-hidden rounded-2xl border border-gray-100 bg-white transition-all hover:border-teal-200 open:border-teal-100 open:shadow-lg"
                  >
                    <summary className="flex cursor-pointer items-center justify-between gap-4 p-5 font-black text-gray-900 transition marker:content-[''] hover:bg-teal-50/30 sm:p-6">
                      <span className="flex items-start gap-3 leading-relaxed">
                        <MessageSquareText size={18} className="mt-1 flex-shrink-0 text-teal-500" />
                        {faq.question}
                      </span>
                      <ChevronDown size={20} className="flex-shrink-0 text-gray-400 transition group-open:rotate-180 group-open:text-teal-500" />
                    </summary>
                    <div className="border-t border-gray-100 px-5 pb-6 pt-4 leading-loose text-gray-700 sm:px-6">{faq.answer}</div>
                  </details>
                ))}
              </div>
            </div>

            <aside className="lg:col-span-4">
              <div className="rounded-3xl border border-teal-100 bg-gradient-to-br from-teal-50 to-emerald-50 p-6">
                <h2 className="text-lg font-black text-slate-800">پاسخ سؤال خود را پیدا نکردید؟</h2>
                <p className="mt-2 text-sm leading-7 text-slate-600">
                  کارشناسان سالمندیار در تمام ساعات شبانه‌روز پاسخگوی شما هستند.
                </p>
                <div className="mt-5 space-y-3">
                  <a
                    href={`tel:${PHONE_RAW}`}
                    className="flex items-center justify-center gap-2 rounded-2xl bg-teal-600 px-5 py-3 text-sm font-black text-white shadow-md transition hover:bg-teal-700"
                  >
                    <Phone size={17} />
                    {PHONE_DISPLAY}
                  </a>
                  <Link
                    href="/contact"
                    className="flex items-center justify-center gap-1 rounded-2xl border border-teal-200 bg-white px-5 py-3 text-sm font-black text-teal-700 transition hover:bg-teal-50"
                  >
                    راه‌های تماس با ما
                    <ArrowLeft size={15} />
                  </Link>
                </div>
              </div>

              <div className="mt-4 rounded-3xl border border-gray-100 bg-white p-6">
                <h2 className="flex items-center gap-2 text-base font-black text-slate-800">
                  <Search size={17} className="text-teal-500" />
                  مطالب مرتبط
                </h2>
                <ul className="mt-3 space-y-2 text-sm">
                  <li>
                    <Link href="/services" className="text-slate-600 transition hover:text-teal-700">
                      همهٔ خدمات پرستاری
                    </Link>
                  </li>
                  <li>
                    <Link href="/cooperation" className="text-slate-600 transition hover:text-teal-700">
                      همکاری با ما
                    </Link>
                  </li>
                  <li>
                    <Link href="/articles" className="text-slate-600 transition hover:text-teal-700">
                      مجله سلامت سالمندیار
                    </Link>
                  </li>
                </ul>
              </div>
            </aside>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
