import Link from 'next/link';
import { Handshake, Wallet, Sparkles, ArrowLeft } from 'lucide-react';

type Props = {
  variant?: 'banner' | 'compact';
  className?: string;
};

/**
 * دکمه‌های فراخوان استخدام/همکاری که در صفحه مقاله استفاده می‌شوند.
 * همه دکمه‌ها به صفحه واقعی همکاری (/cooperation) متصل هستند.
 */
export default function RecruitmentCTA({ variant = 'banner', className = '' }: Props) {
  if (variant === 'compact') {
    return (
      <div className={`p-6 rounded-3xl bg-gradient-to-br from-emerald-600 via-teal-600 to-teal-700 text-white relative overflow-hidden shadow-xl shadow-teal-600/20 ${className}`}>
        <div className="absolute -top-16 -right-16 w-40 h-40 rounded-full bg-white/10 blur-2xl" />
        <div className="relative">
          <div className="w-11 h-11 rounded-2xl bg-white/15 border border-white/20 flex items-center justify-center mb-3">
            <Handshake size={20} />
          </div>
          <p className="text-sm font-bold mb-1 text-teal-50/90">فرصت همکاری</p>
          <p className="text-xl font-black mb-3 leading-tight">به خانواده سالمندیار بپیوندید</p>
          <p className="text-sm text-teal-50/95 mb-5 leading-relaxed">
            فرصت همکاری با درآمد تا ۶۰ میلیون تومان، وابسته به شرایط همکاری.
          </p>
          <Link
            href="/cooperation"
            className="flex items-center justify-center gap-2 w-full py-3 rounded-xl bg-white text-teal-700 font-black hover:shadow-xl transition"
          >
            <Handshake size={16} />
            استخدام در سالمندیار
          </Link>
          <Link
            href="/cooperation#roles"
            className="flex items-center justify-center gap-2 w-full py-2.5 mt-2 rounded-xl bg-teal-500/30 border border-teal-400/30 font-bold text-sm hover:bg-teal-500/50 transition"
          >
            مشاهده فرصت‌های همکاری
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className={`my-10 rounded-3xl bg-gradient-to-br from-emerald-50 via-white to-teal-50 border-2 border-teal-200/60 p-6 sm:p-8 relative overflow-hidden ${className}`}>
      <div className="absolute -top-20 -left-16 w-56 h-56 rounded-full bg-emerald-200/20 blur-3xl" />
      <div className="relative">
        <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-emerald-600 text-white text-xs font-black mb-4 shadow shadow-emerald-500/20">
          <Sparkles size={13} />
          فرصت همکاری و استخدام
        </div>
        <h3 className="text-xl sm:text-2xl font-black text-gray-900 mb-3 leading-snug">
          می‌خواهید در سالمندیار همکاری کنید و درآمد داشته باشید؟
        </h3>
        <p className="text-gray-600 leading-loose mb-6 max-w-2xl">
          اگر پرستار، کمک‌پرستار، فیزیوتراپیست یا مراقب سالمند هستید، می‌توانید به تیم سالمندیار بپیوندید.
          فرصت همکاری با درآمد تا ۶۰ میلیون تومان، وابسته به شرایط همکاری.
        </p>
        <div className="flex flex-col sm:flex-row flex-wrap gap-3">
          <Link
            href="/cooperation"
            className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-full bg-gradient-to-l from-emerald-500 to-teal-600 text-white font-black shadow-lg shadow-teal-500/25 hover:shadow-xl hover:-translate-y-0.5 transition"
          >
            <Handshake size={17} />
            استخدام در سالمندیار
          </Link>
          <Link
            href="/cooperation#benefits"
            className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-full border-2 border-teal-600 text-teal-700 font-bold hover:bg-teal-50 transition"
          >
            <Wallet size={17} />
            همکاری و کسب درآمد
          </Link>
          <Link
            href="/cooperation#roles"
            className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-full text-gray-600 font-bold hover:bg-gray-50 hover:text-teal-700 transition"
          >
            مشاهده فرصت‌های همکاری
            <ArrowLeft size={15} />
          </Link>
        </div>
      </div>
    </div>
  );
}
