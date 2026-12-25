import type { Metadata } from 'next';
import Link from 'next/link';
import { UserX, Info } from 'lucide-react';
import Navbar from '@/components/landing/Navbar';
import Footer from '@/components/landing/Footer';
import Breadcrumb from '@/components/seo/Breadcrumb';
import AccountDeletionActions from '@/components/account/AccountDeletionActions';

const LAST_UPDATED = '۱۴۰۴';

export const metadata: Metadata = {
  title: 'حذف حساب کاربری | سالمندیار',
  description:
    'راهنمای حذف حساب کاربری و داده‌های مرتبط در سالمندیار؛ شرایط، مدت نگهداری اطلاعات، روش درخواست از داخل اپلیکیشن و وب‌سایت و راه‌های تماس با پشتیبانی.',
  alternates: { canonical: '/account-deletion' },
  openGraph: {
    title: 'حذف حساب کاربری | سالمندیار',
    description: 'روش درخواست حذف حساب کاربری و اطلاعات مرتبط در سالمندیار.',
    type: 'website',
    url: '/account-deletion',
  },
  twitter: {
    card: 'summary',
    title: 'حذف حساب کاربری | سالمندیار',
    description: 'روش درخواست حذف حساب کاربری و اطلاعات مرتبط در سالمندیار.',
  },
};

const SECTIONS = [
  {
    title: '۱. حذف حساب و داده‌های مرتبط',
    body: 'با حذف حساب کاربری، اطلاعات هویتی و تماس شما (مانند نام، شمارهٔ موبایل و ایمیل)، پروفایل کاربری و دسترسی شما به سرویس‌های سالمندیار حذف می‌شود. اطلاعات پرونده‌های مراقبتی و اسناد بارگذاری‌شده نیز بر اساس این درخواست حذف یا ناشناس‌سازی می‌شوند.',
  },
  {
    title: '۲. شرایط و مدت نگهداری اطلاعات',
    body: 'برخی داده‌ها ممکن است برای رعایت الزامات قانونی، مالی و حسابداری برای مدت معین نگهداری شوند. در این موارد اطلاعات به‌جای حذف کامل، محدود و ناشناس‌سازی می‌شود و تنها افراد مجاز و در چارچوب قانون به آن دسترسی خواهند داشت. پس از پایان مدت نگهداری، این داده‌ها به‌صورت امن حذف می‌شوند.',
  },
  {
    title: '۳. روش درخواست از داخل اپلیکیشن',
    body: 'اگر وارد حساب کاربری خود هستید، می‌توانید با استفاده از گزینهٔ «حذف حساب کاربری من» در همین صفحه و تأیید دوسطحی، درخواست حذف را ثبت کنید. پس از حذف موفق، از حساب کاربری خارج و اطلاعات شما حذف یا ناشناس‌سازی می‌شود.',
  },
  {
    title: '۴. روش درخواست از طریق وب‌سایت',
    body: 'در صورتی که به حساب کاربری خود دسترسی ندارید، می‌توانید از طریق راه‌های ارتباطی پشتیبانی در همین صفحه، درخواست حذف حساب را ارسال کنید. پس از اطمینان از هویت شما، درخواست بررسی و اجرا می‌شود.',
  },
  {
    title: '۵. اطلاعات تماس پشتیبانی',
    body: 'برای پیگیری درخواست حذف حساب یا هر پرسشی دربارهٔ آن، از طریق تلفن ۰۹۱۲۸۷۱۸۲۳۷ یا ایمیل support@salmandyar.com با پشتیبانی سالمندیار در ارتباط باشید.',
  },
];

export default function AccountDeletionPage() {
  return (
    <div className="min-h-screen bg-white text-slate-900">
      <Navbar />
      <main className="pt-28 pb-20">
        <div className="container mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
          <Breadcrumb items={[{ name: 'حذف حساب کاربری', href: '/account-deletion' }]} />

          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-teal-50 text-teal-600">
              <UserX size={22} />
            </div>
            <div>
              <h1 className="text-2xl font-black text-slate-900 sm:text-3xl">حذف حساب کاربری</h1>
              <p className="mt-1 text-xs text-slate-500">آخرین به‌روزرسانی: {LAST_UPDATED}</p>
            </div>
          </div>

          <p className="mt-6 leading-loose text-slate-600">
            این صفحه روش حذف حساب کاربری و داده‌های مرتبط با آن در پلتفرم سالمندیار را توضیح می‌دهد.
            پیش از ثبت درخواست، لطفاً توضیحات زیر را مطالعه کنید.
          </p>

          <div className="mt-8 space-y-6">
            {SECTIONS.map((section) => (
              <section key={section.title} className="rounded-3xl border border-gray-100 bg-white p-6">
                <h2 className="text-lg font-black text-slate-800">{section.title}</h2>
                <p className="mt-3 leading-loose text-slate-600">{section.body}</p>
              </section>
            ))}
          </div>

          <div className="mt-8">
            <AccountDeletionActions />
          </div>

          <div className="mt-8 flex items-start gap-3 rounded-3xl border border-teal-100 bg-teal-50/60 p-6">
            <Info size={22} className="mt-0.5 flex-shrink-0 text-teal-600" />
            <p className="text-sm leading-loose text-slate-700">
              برای مطالعهٔ جزئیات بیشتر دربارهٔ داده‌ها و حقوق شما، صفحهٔ{' '}
              <Link href="/privacy" className="font-bold text-teal-700 underline">
                حریم خصوصی
              </Link>{' '}
              را ببینید. در صورت وجود هرگونه پرسش، از طریق صفحهٔ{' '}
              <Link href="/contact" className="font-bold text-teal-700 underline">
                تماس با ما
              </Link>{' '}
              با ما در ارتباط باشید.
            </p>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
