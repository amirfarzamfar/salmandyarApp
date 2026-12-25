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
    body: 'سالمندیار به حریم خصوصی کاربران، سالمندان، بیماران و خانواده‌های آن‌ها احترام می‌گذارد. این سیاست توضیح می‌دهد هنگام استفاده از اپلیکیشن، وب‌سایت و خدمات مراقبت در منزل چه اطلاعاتی جمع‌آوری می‌شود، چگونه از آن استفاده و محافظت می‌کنیم، چه مدت نگهداری می‌شود و شما چه حقوقی دارید. با استفاده از خدمات سالمندیار، این سیاست را می‌پذیرید.',
  },
  {
    title: '۲. اطلاعات حساب کاربری',
    body: 'برای ساخت و مدیریت حساب، اطلاعات هویتی پایه شامل نام و نام خانوادگی، شمارهٔ موبایل و در صورت ارائه، ایمیل ثبت می‌شود. شمارهٔ موبایل برای احراز هویت، ارسال کد ورود و اطلاع‌رسانی دربارهٔ وضعیت درخواست‌ها به کار می‌رود. ایمیل نیز برای اطلاع‌رسانی و پشتیبانی استفاده می‌شود.',
  },
  {
    title: '۳. شمارهٔ تلفن و اطلاعات تماس',
    body: 'شمارهٔ تلفن همراه و در صورت نیاز شمارهٔ تماس دیگر، برای هماهنگی خدمت، تأیید هویت، ارتباط مراقب با خانواده و پیگیری درخواست‌ها استفاده می‌شود. این اطلاعات تنها در اختیار افراد مرتبط با ارائهٔ خدمت و تیم پشتیبانی قرار می‌گیرد.',
  },
  {
    title: '۴. اطلاعات درخواست‌های خدمات و پرونده‌های مراقبتی',
    body: 'هنگام ثبت درخواست خدمت، اطلاعات مرتبط با نوع خدمت، آدرس و منطقهٔ محل ارائهٔ خدمت، زمان‌بندی و وضعیت مراقبت ثبت می‌شود. اطلاعات سلامت و درمانی بیمار تنها در حد نیاز و با رعایت اصل حداقل‌سازی داده ثبت و در پروندهٔ مراقبتی نگهداری می‌شود و در معرض دید عمومی قرار نمی‌گیرد.',
  },
  {
    title: '۵. اطلاعات پرستاران و ارائه‌دهندگان خدمات',
    body: 'پرستاران و ارائه‌دهندگان خدمات برای بررسی صلاحیت، مدارک هویتی، مدرک تحصیلی، پروانهٔ کار و سوابق حرفه‌ای خود را بارگذاری می‌کنند. این اطلاعات برای احراز صلاحیت، تطبیق با درخواست‌ها و ارائهٔ پروفایل حرفه‌ای (بدون افشای اطلاعات حساس) پردازش می‌شود.',
  },
  {
    title: '۶. تصاویر و فایل‌های بارگذاری‌شده',
    body: 'کاربران ممکن است تصویر پروفایل، مدارک، نسخهٔ پزشکی یا سایر فایل‌های مرتبط با خدمت را بارگذاری کنند. این فایل‌ها برای تأیید صلاحیت، ارائهٔ دقیق‌تر خدمت و پیگیری نگهداری می‌شوند و تنها در اختیار افراد مجاز و در چارچوب ارائهٔ خدمت قرار می‌گیرند.',
  },
  {
    title: '۷. نحوهٔ پردازش و مدت نگهداری اطلاعات',
    body: 'اطلاعات جمع‌آوری‌شده برای ارائه و هماهنگی خدمات، احراز صلاحیت، پشتیبانی، بهبود کیفیت و اطلاع‌رسانی دربارهٔ وضعیت درخواست‌ها پردازش می‌شود. اطلاعات تنها تا زمانی که برای ارائهٔ خدمت یا رعایت الزامات قانونی و حسابداری لازم است نگهداری و سپس حذف یا ناشناس‌سازی می‌شود.',
  },
  {
    title: '۸. اشتراک‌گذاری اطلاعات با ارائه‌دهندگان خدمات و اشخاص ثالث',
    body: 'اطلاعات کاربران فروخته نمی‌شود. اشتراک‌گذاری اطلاعات تنها در چارچوب ارائهٔ خدمت (برای مراقب یا ارائه‌دهندهٔ مربوطه)، استفاده از سرویس‌دهندگان فنی و زیرساخت، الزام قانونی یا با رضایت صریح کاربر انجام می‌گیرد. در هر مورد، دسترسی تنها در حدی است که برای ارائهٔ آن خدمت ضروری باشد.',
  },
  {
    title: '۹. امنیت اطلاعات',
    body: 'دسترسی به اطلاعات کاربران با ابزارهای احراز هویت و کنترل دسترسی مبتنی بر نقش در سمت سرور محدود شده است و ارتباط‌ها از طریق اتصال امن منتقل می‌شود. تلاش می‌کنیم داده‌ها در برابر دسترسی غیرمجاز، تغییر یا افشا محافظت شوند، هرچند هیچ روش انتقال یا نگهداری داده کاملاً بدون ریسک نیست.',
  },
  {
    title: '۱۰. حقوق کاربران',
    body: 'شما می‌توانید دربارهٔ اطلاعات ثبت‌شدهٔ خود پرسش داشته باشید، از آن نسخه دریافت کنید یا درخواست اصلاح و حذف آن را ثبت نمایید. برای اعمال این حقوق از طریق اطلاعات تماس پشتیبانی در همین صفحه با ما در ارتباط باشید.',
  },
  {
    title: '۱۱. حذف حساب و اطلاعات',
    body: 'می‌توانید درخواست حذف حساب کاربری و داده‌های مرتبط را از داخل اپلیکیشن یا وب‌سایت ثبت کنید. با حذف حساب، اطلاعات شخصی شما حذف یا ناشناس‌سازی می‌شود؛ تنها داده‌هایی که نگهداری آن‌ها بر اساس الزام قانونی یا حسابداری لازم است برای مدت معین حفظ می‌گردد. جزئیات و روش درخواست در صفحهٔ «حذف حساب کاربری» آمده است.',
  },
  {
    title: '۱۲. اطلاعات تماس پشتیبانی',
    body: 'برای هرگونه پرسش، درخواست یا اعمال حقوق حریم خصوصی می‌توانید از طریق تلفن ۰۹۱۲۸۷۱۸۲۳۷ یا ایمیل support@salmandyar.com با پشتیبانی سالمندیار در ارتباط باشید. این سیاست ممکن است به‌روزرسانی شود و نسخهٔ جدید در همین صفحه منتشر می‌شود.',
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
              یا راه‌های ارتباطی زیر با سالمندیار در ارتباط باشید:
            </p>
            <ul className="mt-3 space-y-1.5 text-sm text-slate-700">
              <li>
                تلفن پشتیبانی:{' '}
                <a href="tel:09128718237" className="font-bold text-teal-700 underline" dir="ltr">
                  ۰۹۱۲۸۷۱۸۲۳۷
                </a>
              </li>
              <li>
                ایمیل:{' '}
                <a href="mailto:support@salmandyar.com" className="font-bold text-teal-700 underline" dir="ltr">
                  support@salmandyar.com
                </a>
              </li>
            </ul>
            <p className="mt-3 text-sm leading-loose text-slate-700">
              برای درخواست حذف حساب و داده‌های مرتبط، صفحهٔ{' '}
              <Link href="/account-deletion" className="font-bold text-teal-700 underline">
                حذف حساب کاربری
              </Link>{' '}
              را ببینید. شرایط استفاده از خدمات نیز در صفحهٔ{' '}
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
