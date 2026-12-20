import type { Metadata } from 'next';
import Link from 'next/link';
import { Phone, Mail, MapPin, Clock, ArrowLeft, ShieldCheck } from 'lucide-react';
import Navbar from '@/components/landing/Navbar';
import Footer from '@/components/landing/Footer';
import Breadcrumb from '@/components/seo/Breadcrumb';

const PHONE_DISPLAY = '۰۹۱۲۸۷۱۸۲۳۷';
const PHONE_RAW = '09128718237';
const EMAIL = 'support@salmandyar.com';

export const metadata: Metadata = {
  title: 'تماس با ما | سالمندیار',
  description:
    'راه‌های ارتباط با پشتیبانی سالمندیار: تماس تلفنی شبانه‌روزی، ایمیل و نشانی دفتر مرکزی؛ برای ثبت درخواست پرستار و مراقبت در منزل.',
  keywords: ['تماس با سالمندیار', 'شماره تماس پرستاری در منزل', 'پشتیبانی سالمندیار', 'سالمندیار'],
  alternates: { canonical: '/contact' },
  openGraph: {
    title: 'تماس با ما | سالمندیار',
    description: 'شماره تماس، ایمیل و نشانی دفتر مرکزی سالمندیار برای ثبت درخواست و پشتیبانی.',
    type: 'website',
    url: '/contact',
  },
  twitter: {
    card: 'summary',
    title: 'تماس با ما | سالمندیار',
    description: 'راه‌های ارتباط با پشتیبانی سالمندیار.',
  },
};

export default function ContactPage() {
  return (
    <div className="min-h-screen bg-white text-slate-900">
      <Navbar />
      <main className="pt-28 pb-20">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <Breadcrumb items={[{ name: 'تماس با ما', href: '/contact' }]} />

          <section className="rounded-3xl bg-gradient-to-br from-teal-600 to-teal-700 px-6 py-12 text-white shadow-xl shadow-teal-600/20 sm:px-12">
            <h1 className="text-3xl font-black leading-tight sm:text-4xl">تماس با سالمندیار</h1>
            <p className="mt-4 max-w-2xl leading-loose text-teal-50/95">
              برای مشاوره، ثبت درخواست پرستار یا پیگیری وضعیت خدمت، از هر یک از راه‌های زیر با ما در ارتباط باشید.
              کارشناسان سالمندیار در تمام ساعات شبانه‌روز پاسخگوی شما هستند.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <a
                href={`tel:${PHONE_RAW}`}
                className="inline-flex items-center gap-2 rounded-2xl bg-white px-6 py-3 text-sm font-black text-teal-700 shadow-lg transition hover:bg-teal-50"
              >
                <Phone size={18} />
                تماس فوری {PHONE_DISPLAY}
              </a>
              <Link
                href="/guest-request"
                className="inline-flex items-center gap-1 rounded-2xl border-2 border-white/40 px-6 py-3 text-sm font-black text-white transition hover:bg-white/10"
              >
                ثبت درخواست مشاوره
                <ArrowLeft size={16} />
              </Link>
            </div>
          </section>

          <div className="mt-12 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            <div className="rounded-3xl border border-teal-100 bg-white p-6">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-teal-50 text-teal-600">
                <Phone size={22} />
              </div>
              <h2 className="mt-4 text-base font-black text-slate-800">تماس تلفنی</h2>
              <p className="mt-1 text-sm leading-7 text-slate-600">پشتیبانی شبانه‌روزی، ۷ روز هفته</p>
              <a href={`tel:${PHONE_RAW}`} className="mt-3 inline-block font-black text-teal-700" dir="ltr">
                {PHONE_DISPLAY}
              </a>
            </div>

            <div className="rounded-3xl border border-blue-100 bg-white p-6">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 text-blue-600">
                <Mail size={22} />
              </div>
              <h2 className="mt-4 text-base font-black text-slate-800">پشتیبانی ایمیلی</h2>
              <p className="mt-1 text-sm leading-7 text-slate-600">پاسخ‌گویی در روزهای کاری</p>
              <a href={`mailto:${EMAIL}`} className="mt-3 inline-block font-black text-blue-700" dir="ltr">
                {EMAIL}
              </a>
            </div>

            <div className="rounded-3xl border border-orange-100 bg-white p-6">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-orange-50 text-orange-600">
                <MapPin size={22} />
              </div>
              <h2 className="mt-4 text-base font-black text-slate-800">دفتر مرکزی</h2>
              <p className="mt-1 text-sm leading-7 text-slate-600">تهران، خیابان ولیعصر</p>
              <p className="mt-3 flex items-center gap-1.5 text-xs font-bold text-slate-500">
                <Clock size={14} />
                مراجعه حضوری: روزهای کاری، ۹ تا ۱۸
              </p>
            </div>
          </div>

          <div className="mt-8 flex items-start gap-3 rounded-3xl border border-amber-200/70 bg-amber-50/70 p-6">
            <ShieldCheck size={22} className="mt-0.5 flex-shrink-0 text-amber-600" />
            <p className="text-sm leading-loose text-amber-900/90">
              برای حفظ حریم خصوصی، از ارسال اطلاعات درمانی حساس در پیام‌های عمومی خودداری کنید. جزئیات پروندهٔ
              بیمار تنها در چارچوب ارائهٔ خدمت و با رضایت شما بررسی می‌شود. برای اطلاعات بیشتر صفحهٔ{' '}
              <Link href="/privacy" className="font-bold underline">
                حریم خصوصی
              </Link>{' '}
              را ببینید.
            </p>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
