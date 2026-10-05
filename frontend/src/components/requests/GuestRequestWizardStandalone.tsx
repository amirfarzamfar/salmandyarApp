'use client';

import { motion } from 'framer-motion';
import { Lock, PartyPopper, PhoneCall, ShieldCheck, Sparkles } from 'lucide-react';
import GuestRequestWizard, { GuestRequestAttributionSource } from './GuestRequestWizard';

interface GuestRequestWizardStandaloneProps {
  source?: GuestRequestAttributionSource;
  landingPage?: string;
  serviceSlug?: string;
  serviceDefinitionId?: number;
  preselectedServiceOptionId?: number;
}

export default function GuestRequestWizardStandalone({
  source = 'organic',
  landingPage,
  serviceSlug,
  serviceDefinitionId,
  preselectedServiceOptionId,
}: GuestRequestWizardStandaloneProps) {
  return (
    <div className="relative">
      <div className="absolute inset-0 bg-gradient-to-br from-teal-50/70 via-white to-blue-50/60 rounded-3xl" aria-hidden />
      <div className="absolute -top-10 -left-10 w-56 h-56 rounded-full bg-teal-200/40 blur-3xl" aria-hidden />
      <div className="absolute -bottom-10 -right-10 w-56 h-56 rounded-full bg-blue-200/40 blur-3xl" aria-hidden />

      <div className="relative rounded-3xl border border-white/70 bg-white/70 backdrop-blur-xl p-5 sm:p-8 lg:p-10 shadow-2xl shadow-slate-900/5">
        <div className="hidden sm:flex items-center justify-between gap-4 mb-8">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <Sparkles className="h-4 w-4 text-teal-600" />
              <span className="text-xs font-bold text-teal-700 bg-teal-50 px-3 py-1 rounded-full border border-teal-100">
                ثبت درخواست در کمتر از ۱ دقیقه
              </span>
            </div>
            <h2 className="text-2xl font-black text-slate-900 leading-tight">
              درخواست خدمت بدون نیاز به ثبت‌نام
            </h2>
            <p className="mt-2 text-sm leading-7 text-slate-600 max-w-xl">
              مثل یک گفت‌وگوی کوتاه با دستیار هوشمند. چند سؤال ضروری را مرحله‌به‌مرحله پاسخ دهید و درخواست شما با کد پیگیری ثبت می‌شود.
            </p>
          </div>
          <div className="hidden lg:flex flex-col gap-3">
            <div className="flex items-center gap-2 px-4 py-3 rounded-2xl bg-white border border-slate-100 shadow-sm">
              <ShieldCheck size={20} className="text-blue-600 shrink-0" />
              <span className="text-sm font-bold text-slate-700">بدون ساخت حساب کاربری</span>
            </div>
            <div className="flex items-center gap-2 px-4 py-3 rounded-2xl bg-white border border-slate-100 shadow-sm">
              <Lock size={20} className="text-emerald-600 shrink-0" />
              <span className="text-sm font-bold text-slate-700">اطلاعات شما محرمانه است</span>
            </div>
            <div className="flex items-center gap-2 px-4 py-3 rounded-2xl bg-white border border-slate-100 shadow-sm">
              <PhoneCall size={20} className="text-rose-600 shrink-0" />
              <span className="text-sm font-bold text-slate-700">تأیید تلفنی ۲۴ ساعته</span>
            </div>
          </div>
        </div>

        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: 'easeOut' }}
          className="rounded-2xl border border-slate-100 bg-white/90 p-5 sm:p-6 shadow-sm"
        >
          <GuestRequestWizard
            source={source}
            landingPage={landingPage}
            serviceSlug={serviceSlug}
            serviceDefinitionId={serviceDefinitionId}
            preselectedServiceOptionId={preselectedServiceOptionId}
            onCompleted={() => {
              if (typeof window !== 'undefined') {
                void window.setTimeout(() => window.scrollTo({ top: 0, behavior: 'smooth' }), 300);
              }
            }}
          />
        </motion.div>

        <div className="mt-6 flex flex-wrap items-center justify-center gap-x-6 gap-y-3 text-xs text-slate-500">
          <div className="inline-flex items-center gap-1.5">
            <PartyPopper size={14} className="text-amber-500" />
            اولین مراقبت شما تضمین کیفیت دارد
          </div>
          <div className="w-1 h-1 rounded-full bg-slate-300" />
          <div>دارای مجوز رسمی از وزارت بهداشت، درمان و آموزش پزشکی</div>
        </div>
      </div>
    </div>
  );
}
