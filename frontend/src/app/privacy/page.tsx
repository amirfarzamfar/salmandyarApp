import type { Metadata } from 'next';
import Link from 'next/link';
import { ShieldCheck, Lock, Cookie, UserCheck } from 'lucide-react';
import Navbar from '@/components/landing/Navbar';
import Footer from '@/components/landing/Footer';
import Breadcrumb from '@/components/seo/Breadcrumb';

const LAST_UPDATED = '۱۴۰۴';

export const metadata: Metadata = {
  title: 'حریم خصوصی | سالمندیار',
  description:
    'سیاست حریم خصوصی سالمندیار: داده‌هایی که جمع‌آوری می‌کنیم، نحوه استفاده، محرمانگی اطلاعات درمانی بیماران، کوکی‌ها، امنیت داده‌ها و حقوق کاربران.',
  alternates: { canonical: '/privacy' },
  openGraph: {
    title: 'حریم خصوصی | سالمندیار',
    description: 'سیاست حفظ و محافظت از اطلاعات کاربران و بیماران در سالمندیار.',
    type: 'website',
    url: '/privacy',
  },
  twitter: {
    card: 'summary',
    title: 'حریم خصوصی | سالمندیار',
    description: 'سیاست حفظ و محافظت از اطلاعات کاربران و بیماران در سالمندیار.',
  },
};

const SECTIONS = [
  {
    title: '۱. مقدمه',
    body: 'سالمندیار به حریم خصوصی کاربران و خانواده‌ها احترام می‌گذارد. این سیاست توضیح می‌دهد چه اطلاعاتی جمع‌آوری می‌شود، چگونه از آن استفاده و محافظت می‌کنیم و شما چه حقوقی دارید.',
  },
  {
    title: '۲. اطلاعاتی که جمع‌آوری می‌کنیم',
    body: 'بسته به نوع استفاده از خدمات، ممکن است اطلاعات هویتی و تماس، اطلاعات مربوط به درخواست خدمت و اطلاعات پروفایل کاربری ثبت شود. در ارائهٔ خدمات درمانی در منزل، اطلاعات مرتبط با وضعیت بیمار تنها در حد نیاز به ارائهٔ خدمت ثبت می‌گردد.',
  },
  {
    title: '۳. نحوهٔ استفاده از اطلاعات',
    body: 'اطلاعات جمع‌آوری‌شده برای ارائه و هماهنگی خدمات، پشتیبانی، بهبود کیفیت و اطلاع‌رسانی دربارهٔ وضعیت درخواست‌ها استفاده می‌شود و در اختیار افراد غیرمرتبط قرار نمی‌گیرد.',
  },
  {
    title: '۴. محرمانگی اطلاعات درمانی',
    body: 'اطلاعات سلامت و درمانی بیماران محرمانه است. این اطلاعات تنها در چارچوب ارائهٔ خدمت و با رعایت اصل حداقل‌سازی داده در اختیار مراقب مربوطه قرار می‌گیرد و در معرض دید عمومی یا خزنده‌های موتورهای جستجو قرار نمی‌گیرد.',
  },
  {
    title: '۵. کوکی‌ها و فناوری‌های مشابه',
    body: 'از کوکی‌ها برای حفظ وضعیت ورود کاربر، بهبود تجربهٔ استفاده و تحلیل کارکرد سایت استفاده می‌شود. می‌توانید کوکی‌ها را از تنظیمات مرورگر خود مدیریت کنید.',
  },
  {
    title: '۶. اشتراک‌گذاری با اشخاص ثالث',
    body: 'اطلاعات کاربران با اشخاص ثالث فروخته نمی‌شود. اشتراک‌گذاری تنها در چارچوب ارائهٔ خدمت، الزامات قانونی یا با رضایت صریح کاربر انجام می‌گیرد.',
  },
  {
    title: '۷. امنیت داده‌ها',
    body: 'دسترسی به اطلاعات کاربران با ابزارهای احراز هویت و کنترل دسترسی سمت سرور محدود شده است و تلاش می‌شود داده‌ها در برابر دسترسی غیرمجاز محافظت شوند.',
  },
  {
    title: '۸. حقوق کاربران',
    body: 'کاربران می‌توانند دربارهٔ اطلاعات ثبت‌شدهٔ خود پرسش داشته باشند یا درخواست اصلاح آن را ثبت کنند. برای این کار از طریق صفحهٔ تماس با ما با پشتیبانی سالمندیار در ارتباط باشید.',
  },
];

export default function PrivacyPage() {
  return (
    <div className="min-h-screen bg-white text-slate-900">
      <Navbar />
      <main className="pt-28 pb-20">
        <div className="container mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
          <Breadcrumb items={[{ name: 'حریم خصوصی', href: '/privacy' }]} />

          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-teal-50 text-teal-600">
              <ShieldCheck size={22} />
            </div>
            <div>
              <h1 className="text-2xl font-black text-slate-900 sm:text-3xl">سیاست حریم خصوصی</h1>
              <p className="mt-1 text-xs text-slate-500">آخرین به‌روزرسانی: {LAST_UPDATED}</p>
            </div>
          </div>

          <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="flex items-center gap-2 rounded-2xl border border-gray-100 bg-white p-4">
              <Lock size={18} className="text-teal-600" />
              <span className="text-xs font-bold text-slate-600">دسترسی محدود سمت سرور</span>
            </div>
            <div className="flex items-center gap-2 rounded-2xl border border-gray-100 bg-white p-4">
              <UserCheck size={18} className="text-teal-600" />
              <span className="text-xs font-bold text-slate-600">احترام به اطلاعات بیمار</span>
            </div>
            <div className="flex items-center gap-2 rounded-2xl border border-gray-100 bg-white p-4">
              <Cookie size={18} className="text-teal-600" />
              <span className="text-xs font-bold text-slate-600">کوکی فقط برای کارکرد سایت</span>
            </div>
          </div>

          <div className="mt-8 space-y-6">
            {SECTIONS.map((section) => (
              <section key={section.title} className="rounded-3xl border border-gray-100 bg-white p-6">
                <h2 className="text-lg font-black text-slate-800">{section.title}</h2>
                <p className="mt-3 leading-loose text-slate-600">{section.body}</p>
              </section>
            ))}
          </div>

          <div className="mt-8 rounded-3xl border border-teal-100 bg-teal-50/60 p-6">
            <p className="text-sm leading-loose text-slate-700">
              در صورت وجود پرسش دربارهٔ این سیاست یا اطلاعات خود، از طریق صفحهٔ{' '}
              <Link href="/contact" className="font-bold text-teal-700 underline">
                تماس با ما
              </Link>{' '}
              با سالمندیار در ارتباط باشید. شرایط استفاده از خدمات نیز در صفحهٔ{' '}
              <Link href="/terms" className="font-bold text-teal-700 underline">
                قوانین و مقررات
              </Link>{' '}
              آمده است.
            </p>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
