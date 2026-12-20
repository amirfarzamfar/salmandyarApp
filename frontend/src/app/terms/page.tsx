import type { Metadata } from 'next';
import Link from 'next/link';
import { FileText, ShieldCheck } from 'lucide-react';
import Navbar from '@/components/landing/Navbar';
import Footer from '@/components/landing/Footer';
import Breadcrumb from '@/components/seo/Breadcrumb';

const LAST_UPDATED = '۱۴۰۴';

export const metadata: Metadata = {
  title: 'قوانین و مقررات | سالمندیار',
  description:
    'قوانین و مقررات استفاده از پلتفرم سالمندیار؛ پذیرش شرایط، توصیف خدمات، مسئولیت‌های کاربران، ثبت درخواست، شرایط پرداخت و مالکیت معنوی.',
  alternates: { canonical: '/terms' },
  openGraph: {
    title: 'قوانین و مقررات | سالمندیار',
    description: 'شرایط استفاده از خدمات و پلتفرم سالمندیار.',
    type: 'website',
    url: '/terms',
  },
  twitter: {
    card: 'summary',
    title: 'قوانین و مقررات | سالمندیار',
    description: 'شرایط استفاده از خدمات و پلتفرم سالمندیار.',
  },
};

const SECTIONS = [
  {
    title: '۱. پذیرش قوانین',
    body: 'با ثبت‌نام، ثبت درخواست یا استفاده از هر یک از خدمات سالمندیار، شما تأیید می‌کنید که این قوانین و مقررات را مطالعه کرده و می‌پذیرید. در صورت عدم پذیرش، لطفاً از استفاده از خدمات خودداری کنید.',
  },
  {
    title: '۲. توصیف خدمات',
    body: 'سالمندیار بستری برای معرفی، هماهنگی و ارائهٔ خدمات پرستاری و مراقبت در منزل است. نوع، دامنه و شرایط دقیق هر خدمت پیش از شروع همکاری به‌صورت شفاف به کاربر اعلام می‌شود.',
  },
  {
    title: '۳. حساب کاربری و مسئولیت‌های کاربر',
    body: 'کاربر متعهد است اطلاعات درست و کامل ثبت کند و از حساب کاربری خود محافظت نماید. هرگونه استفادهٔ غیرمجاز از حساب، باید بلافاصله به پشتیبانی سالمندیار گزارش شود.',
  },
  {
    title: '۴. ثبت درخواست و پرداخت',
    body: 'هزینهٔ هر خدمت بر اساس نوع خدمت، تخصص مراقب، مدت و شیفت موردنیاز و منطقهٔ خدمت تعیین می‌شود. مبلغ نهایی پیش از شروع خدمت به کاربر اعلام می‌گردد و هیچ هزینهٔ پنهانی دریافت نمی‌شود.',
  },
  {
    title: '۵. کیفیت و تعهدات خدمات',
    body: 'سالمندیار در انتخاب و بررسی صلاحیت مراقبان نهایت دقت را به کار می‌گیرد. در صورت نارضایتی، کاربر می‌تواند از طریق پشتیبانی درخواست بررسی و تغییر مراقب ثبت کند.',
  },
  {
    title: '۶. سلب مسئولیت پزشکی',
    body: 'محتوای آموزشی و مقالات منتشرشده در سایت سالمندیار با هدف آگاهی‌بخشی است و جایگزین مشاوره، تشخیص یا درمان توسط پزشک متخصص نیست. در موارد اورژانسی، با مراکز درمانی و اورژانس تماس بگیرید.',
  },
  {
    title: '۷. مالکیت معنوی',
    body: 'تمام محتوای سایت شامل متن، تصاویر، نشان تجاری و نرم‌افزار، متعلق به سالمندیار است و هرگونه استفادهٔ غیرمجاز از آن پیگرد قانونی دارد.',
  },
  {
    title: '۸. تغییر قوانین',
    body: 'سالمندیار حق به‌روزرسانی این قوانین را برای هماهنگی با تغییرات خدمات یا مقررات حفظ می‌کند. نسخهٔ جدید در همین صفحه منتشر می‌شود.',
  },
];

export default function TermsPage() {
  return (
    <div className="min-h-screen bg-white text-slate-900">
      <Navbar />
      <main className="pt-28 pb-20">
        <div className="container mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
          <Breadcrumb items={[{ name: 'قوانین و مقررات', href: '/terms' }]} />

          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-teal-50 text-teal-600">
              <FileText size={22} />
            </div>
            <div>
              <h1 className="text-2xl font-black text-slate-900 sm:text-3xl">قوانین و مقررات</h1>
              <p className="mt-1 text-xs text-slate-500">آخرین به‌روزرسانی: {LAST_UPDATED}</p>
            </div>
          </div>

          <p className="mt-6 leading-loose text-slate-600">
            این صفحه شرایط استفاده از پلتفرم و خدمات سالمندیار را توضیح می‌دهد. لطفاً پیش از استفاده از خدمات،
            آن را به‌دقت مطالعه کنید.
          </p>

          <div className="mt-8 space-y-6">
            {SECTIONS.map((section) => (
              <section key={section.title} className="rounded-3xl border border-gray-100 bg-white p-6">
                <h2 className="text-lg font-black text-slate-800">{section.title}</h2>
                <p className="mt-3 leading-loose text-slate-600">{section.body}</p>
              </section>
            ))}
          </div>

          <div className="mt-8 flex items-start gap-3 rounded-3xl border border-teal-100 bg-teal-50/60 p-6">
            <ShieldCheck size={22} className="mt-0.5 flex-shrink-0 text-teal-600" />
            <p className="text-sm leading-loose text-slate-700">
              برای مطالعهٔ سیاست حفظ اطلاعات کاربران، صفحهٔ{' '}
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
