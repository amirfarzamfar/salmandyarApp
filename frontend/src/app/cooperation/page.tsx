import type { Metadata } from 'next';
import Link from 'next/link';
import Navbar from '@/components/landing/Navbar';
import Footer from '@/components/landing/Footer';
import Breadcrumb from '@/components/seo/Breadcrumb';
import { Button } from '@/components/ui/Button';
import {
  Handshake, Wallet, Clock, ShieldCheck, GraduationCap, HeartHandshake, Users,
  Stethoscope, Activity, Brain, HeartPulse, CheckCircle2, ArrowLeft, Phone, Sparkles,
} from 'lucide-react';

export const metadata: Metadata = {
  title: 'همکاری با ما و استخدام در سالمندیار | فرصت کسب درآمد',
  description:
    'به خانواده سالمندیار بپیوندید. فرصت همکاری و کسب درآمد برای پرستار، کمک‌پرستار، فیزیوتراپیست و مراقب سالمند؛ درآمد تا ۶۰ میلیون تومان، وابسته به شرایط همکاری.',
  keywords: [
    'همکاری با سالمندیار',
    'استخدام پرستار در منزل',
    'کسب درآمد پرستاری',
    'شغل پرستار سالمند',
    'کار برای فیزیوتراپیست',
    'استخدام مراقب سالمند',
    'همکاری پرستار در منزل',
  ],
  alternates: { canonical: '/cooperation' },
  openGraph: {
    title: 'همکاری با ما و استخدام در سالمندیار',
    description: 'فرصت همکاری و کسب درآمد در سالمندیار برای پرستار، کمک‌پرستار، فیزیوتراپیست و مراقب سالمند.',
    type: 'website',
    url: '/cooperation',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'همکاری با ما و استخدام در سالمندیار',
    description: 'فرصت همکاری و کسب درآمد در سالمندیار برای پرستار، کمک‌پرستار، فیزیوتراپیست و مراقب سالمند.',
  },
};

const benefits = [
  {
    icon: Wallet,
    title: 'کسب درآمد متناسب با شرایط شما',
    text: 'میزان درآمد بر اساس مهارت، نوع خدمت، تعداد شیفت و شرایط همکاری تعیین می‌شود؛ نه به‌صورت حقوق قطعی و تضمین‌شده.',
  },
  {
    icon: Clock,
    title: 'انتخاب شیفت و ساعت کاری',
    text: 'شیفت‌های روزانه، شبانه‌روزی یا جبرانی را متناسب با برنامه زندگی خود انتخاب کنید و از انعطاف زمانی بهره ببرید.',
  },
  {
    icon: GraduationCap,
    title: 'آموزش و مسیر رشد حرفه‌ای',
    text: 'به آکادمی آموزشی سالمندیار دسترسی دارید و می‌توانید مهارت‌های تخصصی و گواهی‌های دوره‌های پرستاری را ارتقا دهید.',
  },
  {
    icon: ShieldCheck,
    title: 'بیمه و قرارداد شفاف',
    text: 'تکلیف همکاری، سابقه کاری و حقوق شما با فرآیند ارزیابی مشخص و مستند می‌شود تا با خیال راحت فعالیت کنید.',
  },
  {
    icon: Users,
    title: 'پشتیبانی تیم مراقبت',
    text: 'تیم پشتیبانی و سوپروایزرهای سالمندیار در طول همکاری همراه شما هستند و مشاوره تخصصی دریافت می‌کنید.',
  },
  {
    icon: HeartHandshake,
    title: 'معنا و رضایت حرفه‌ای',
    text: 'با مراقبت از سالمند و بیمار در منزل، زندگی خانواده‌ها را بهبود می‌بخشید و به سالمندان عزیزمان خدمت می‌کنید.',
  },
];

const roles = [
  { icon: Stethoscope, title: 'پرستار', text: 'ارائه خدمات پرستاری تخصصی، تزریقات، پانسمان و مراقبت‌های ویژه در منزل.' },
  { icon: HeartPulse, title: 'کمک‌پرستار', text: 'همراهی بیمار و سالمند، کمک به فعالیت‌های روزمره و کنترل علائم حیاتی.' },
  { icon: Brain, title: 'سالمندیار', text: 'مراقبت روزمره، همراهی و پرستاری پایه از سالمند در محیط خانه.' },
  { icon: Activity, title: 'فیزیوتراپیست', text: 'تمرینات توانبخشی، فیزیوتراپی حرکتی و بازتوانی پس از سکته و جراحی.' },
];

const steps = [
  { title: 'ثبت‌نام و انتخاب نقش', text: 'در صفحه ثبت‌نام، نقش حرفه‌ای خود (پرستار، کمک‌پرستار، سالمندیار یا فیزیوتراپیست) را انتخاب و حساب کاربری بسازید.' },
  { title: 'تکمیل پروفایل همکاری', text: 'اطلاعات هویتی، مهارت‌ها، سابقه کار و مدارک را در پروفایل استخدامی خود تکمیل و بارگذاری کنید.' },
  { title: 'بررسی و تأیید', text: 'کارشناسان سالمندیار مدارک و مهارت‌های شما را بررسی می‌کنند و نتیجه به شما اطلاع داده می‌شود.' },
  { title: 'شروع همکاری و کسب درآمد', text: 'پس از تأیید، متناسب با تخصص، شیفت و شرایط همکاری، پروژه‌های مراقبتی به شما تخصیص داده می‌شود.' },
];

export default function CooperationPage() {
  return (
    <div className="min-h-screen bg-white text-slate-900">
      <Navbar />
      <main className="pt-28 pb-20">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <Breadcrumb items={[{ name: 'همکاری با ما', href: '/cooperation' }]} />

          {/* Hero */}
          <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-emerald-600 via-teal-600 to-teal-700 px-6 py-12 sm:px-12 sm:py-16 text-white shadow-xl shadow-teal-600/20">
            <div className="absolute -top-24 -right-20 w-72 h-72 rounded-full bg-white/10 blur-3xl" />
            <div className="absolute -bottom-24 -left-16 w-72 h-72 rounded-full bg-amber-300/20 blur-3xl" />
            <div className="relative max-w-3xl">
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/15 border border-white/25 text-xs font-bold mb-5 backdrop-blur">
                <Sparkles size={14} />
                فرصت همکاری و استخدام
              </div>
              <h1 className="text-3xl sm:text-5xl font-black leading-tight mb-5">
                به خانواده <span className="text-amber-300">سالمندیار</span> بپیوندید
              </h1>
              <p className="text-lg sm:text-xl font-bold text-amber-200 mb-4 leading-relaxed">
                فرصت همکاری با درآمد تا ۶۰ میلیون تومان
              </p>
              <p className="text-teal-50/95 leading-loose mb-8 max-w-2xl">
                با همکاری در سالمندیار، متناسب با مهارت، نوع خدمات و شرایط کاری خود فرصت کسب درآمد داشته باشید.
                مبلغ ذکرشده سقف تقریبی بر اساس شرایط همکاری است و به‌صورت حقوق قطعی یا تضمین‌شده ارائه نمی‌شود.
              </p>
              <div className="flex flex-col sm:flex-row flex-wrap gap-3">
                <Link href="/register" className="sm:w-auto">
                  <Button size="lg" className="w-full sm:w-auto bg-white text-teal-700 hover:bg-teal-50 shadow-lg">
                    <Handshake size={18} />
                    استخدام در سالمندیار
                  </Button>
                </Link>
                <a href="#roles" className="sm:w-auto">
                  <Button size="lg" variant="ghost" className="w-full sm:w-auto text-white border-2 border-white/40 hover:bg-white/10">
                    مشاهده فرصت‌های همکاری
                  </Button>
                </a>
              </div>
            </div>
          </section>

          {/* Benefits */}
          <section id="benefits" className="mt-16 scroll-mt-28">
            <div className="text-center max-w-2xl mx-auto mb-10">
              <h2 className="text-2xl sm:text-3xl font-black text-gray-900 mb-3">چرا همکاری با سالمندیار؟</h2>
              <p className="text-gray-600 leading-relaxed">
                همکاری با سالمندیار تنها یک شغل نیست؛ فرصتی برای خدمت به سالمندان و رشد حرفه‌ای شماست.
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {benefits.map((b) => (
                <div
                  key={b.title}
                  className="group p-6 rounded-2xl bg-gradient-to-br from-white to-teal-50/40 border border-gray-100 hover:border-teal-200 hover:shadow-xl hover:shadow-teal-500/5 transition-all duration-300"
                >
                  <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white flex items-center justify-center shadow-lg shadow-teal-500/20 mb-4 group-hover:scale-110 transition">
                    <b.icon size={22} />
                  </div>
                  <h3 className="font-black text-gray-900 mb-2">{b.title}</h3>
                  <p className="text-sm text-gray-600 leading-relaxed">{b.text}</p>
                </div>
              ))}
            </div>
          </section>

          {/* Roles */}
          <section id="roles" className="mt-16 scroll-mt-28">
            <div className="text-center max-w-2xl mx-auto mb-10">
              <h2 className="text-2xl sm:text-3xl font-black text-gray-900 mb-3">فرصت‌های همکاری سالمندیار</h2>
              <p className="text-gray-600 leading-relaxed">
                در هر یک از نقش‌های زیر می‌توانید به تیم سالمندیار بپیوندید:
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              {roles.map((r) => (
                <div key={r.title} className="flex items-start gap-4 p-6 rounded-2xl bg-white border border-gray-100 hover:border-teal-200 hover:shadow-lg transition-all">
                  <div className="w-12 h-12 shrink-0 rounded-2xl bg-teal-50 text-teal-600 flex items-center justify-center">
                    <r.icon size={22} />
                  </div>
                  <div>
                    <h3 className="font-black text-gray-900 mb-1">{r.title}</h3>
                    <p className="text-sm text-gray-600 leading-relaxed">{r.text}</p>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Steps */}
          <section id="steps" className="mt-16 scroll-mt-28">
            <div className="text-center max-w-2xl mx-auto mb-10">
              <h2 className="text-2xl sm:text-3xl font-black text-gray-900 mb-3">مسیر همکاری در ۴ گام</h2>
              <p className="text-gray-600 leading-relaxed">از ثبت‌نام تا شروع فعالیت، مسیر روشن و شفاف است.</p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {steps.map((s, idx) => (
                <div key={s.title} className="relative p-6 rounded-2xl bg-gradient-to-br from-teal-50/60 to-white border border-teal-100">
                  <div className="w-10 h-10 rounded-full bg-gradient-to-br from-emerald-500 to-teal-600 text-white flex items-center justify-center font-black mb-4 shadow-lg shadow-teal-500/20">
                    {idx + 1}
                  </div>
                  <h3 className="font-black text-gray-900 mb-2 text-sm sm:text-base">{s.title}</h3>
                  <p className="text-sm text-gray-600 leading-relaxed">{s.text}</p>
                </div>
              ))}
            </div>
          </section>

          {/* Income note */}
          <section className="mt-16 rounded-3xl bg-amber-50/70 border border-amber-200/70 p-6 sm:p-8">
            <div className="flex items-start gap-3">
              <CheckCircle2 size={22} className="text-amber-600 shrink-0 mt-0.5" />
              <div>
                <h3 className="font-black text-amber-900 mb-2">شفافیت درآمد</h3>
                <p className="text-sm text-amber-900/90 leading-loose">
                  عبارت «درآمد تا ۶۰ میلیون تومان» یک سقف تقریبی و وابسته به شرایط همکاری است؛ عواملی مانند تخصص،
                  تعداد شیفت، شبانه‌روزی بودن خدمات، سابقه کاری و مناطق تحت پوشش بر میزان درآمد اثر می‌گذارند.
                  این مبلغ حقوق قطعی، ثابت یا تضمین‌شده نیست و پس از بررسی مدارک و شرایط، جزئیات دقیق همکاری به شما اعلام می‌شود.
                </p>
              </div>
            </div>
          </section>

          {/* Final CTA */}
          <section className="mt-16 rounded-3xl bg-gradient-to-br from-teal-600 to-teal-700 text-white p-8 sm:p-12 text-center relative overflow-hidden shadow-xl shadow-teal-600/20">
            <div className="absolute inset-0 opacity-20" style={{ backgroundImage: 'radial-gradient(circle at 30% 10%, white 0%, transparent 50%)' }} />
            <div className="relative max-w-2xl mx-auto">
              <h2 className="text-2xl sm:text-3xl font-black mb-4">آماده شروع همکاری هستید؟</h2>
              <p className="text-teal-50/95 leading-relaxed mb-8">
                همین حالا حساب کاربری خود را بسازید و پروفایل همکاری‌تان را تکمیل کنید تا کارشناسان سالمندیار با شما تماس بگیرند.
              </p>
              <div className="flex flex-col sm:flex-row flex-wrap justify-center gap-3">
                <Link href="/register" className="sm:w-auto">
                  <Button size="lg" className="w-full sm:w-auto bg-white text-teal-700 hover:bg-teal-50 shadow-lg">
                    <Handshake size={18} />
                    همکاری و کسب درآمد
                  </Button>
                </Link>
                <a href="tel:09128718237" className="sm:w-auto">
                  <Button size="lg" variant="ghost" className="w-full sm:w-auto text-white border-2 border-white/40 hover:bg-white/10">
                    <Phone size={18} />
                    ۰۹۱۲۸۷۱۸۲۳۷
                  </Button>
                </a>
              </div>
              <p className="mt-6 text-xs text-teal-100/80 flex items-center justify-center gap-1.5">
                <ArrowLeft size={12} />
                پس از ثبت‌نام، پروفایل همکاری خود را در پنل کاربری تکمیل کنید.
              </p>
            </div>
          </section>
        </div>
      </main>
      <Footer />
    </div>
  );
}
