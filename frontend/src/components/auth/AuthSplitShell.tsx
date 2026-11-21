'use client';

import Image from 'next/image';
import { motion } from 'framer-motion';
import { BadgeCheck, Clock3, HeartPulse, ShieldCheck } from 'lucide-react';
import type { ReactNode } from 'react';

export type AuthShellMode = 'login' | 'register' | 'forgot';

const COPY: Record<AuthShellMode, { badge: string; title: string; subtitle: string }> = {
  login: {
    badge: 'خوش آمدید',
    title: 'به سالمندیار خوش آمدید',
    subtitle: 'وارد حساب کاربری خود شوید و مراقبت از عزیزانتان را در آرامش خانه مدیریت کنید.',
  },
  register: {
    badge: 'شروع کنید',
    title: 'همراه شما در مراقبت از عزیزان',
    subtitle: 'در چند دقیقه ثبت‌نام کنید و به خدمات تخصصی پرستاری و مراقبت در منزل دسترسی پیدا کنید.',
  },
  forgot: {
    badge: 'بازیابی حساب',
    title: 'بازگشت به حساب کاربری',
    subtitle: 'نگران نباشید؛ با شماره موبایل یا ایمیل خود، رمز عبور را به‌سادگی بازیابی کنید.',
  },
};

const TRUST_CHIPS = [
  { icon: BadgeCheck, text: 'پرسنل تاییدشده' },
  { icon: Clock3, text: 'پشتیبانی ۲۴ ساعته' },
  { icon: ShieldCheck, text: 'حریم خصوصی محفوظ' },
];

const STATS = [
  { value: '۲,۰۰۰+', label: 'خانواده راضی' },
  { value: '۵۰۰+', label: 'پرستار فعال' },
  { value: '۴.۸', label: 'رضایت کاربران' },
];

export function AuthSplitShell({ mode, children }: { mode: AuthShellMode; children: ReactNode }) {
  const copy = COPY[mode];

  return (
    <div className="relative overflow-hidden">
      {/* گرادینت و بلاب‌های تزئینی پس‌زمینه */}
      <div aria-hidden className="pointer-events-none absolute inset-0">
        <div className="absolute -left-24 -top-24 h-72 w-72 rounded-full bg-teal-200/40 blur-3xl" />
        <div className="absolute -right-24 top-1/3 h-80 w-80 rounded-full bg-cyan-200/40 blur-3xl" />
        <div className="absolute bottom-0 left-1/4 h-72 w-72 rounded-full bg-emerald-100/50 blur-3xl" />
      </div>

      <div className="container relative mx-auto px-4 py-6 sm:px-6 sm:py-10 lg:px-8 lg:py-16">
        <div className="mx-auto grid max-w-6xl items-stretch gap-6 lg:grid-cols-2 lg:gap-12">
          {/* پنل هیرو — فقط در دسکتاپ نمایش داده می‌شود تا فرم در موبایل بدون اسکرول اضافه جا شود */}
          <motion.aside
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: 'easeOut' }}
            className="relative hidden overflow-hidden rounded-3xl bg-gradient-to-br from-teal-600 via-teal-600 to-emerald-600 p-6 text-white shadow-xl shadow-teal-900/10 lg:flex lg:flex-col lg:justify-between lg:p-10"
          >
            <div aria-hidden className="pointer-events-none absolute inset-0">
              <motion.div
                animate={{ y: [0, -14, 0] }}
                transition={{ duration: 7, repeat: Infinity, ease: 'easeInOut' }}
                className="absolute -right-16 -top-16 h-56 w-56 rounded-full bg-white/10 blur-3xl"
              />
              <motion.div
                animate={{ y: [0, 16, 0] }}
                transition={{ duration: 9, repeat: Infinity, ease: 'easeInOut' }}
                className="absolute -bottom-20 -left-10 h-56 w-56 rounded-full bg-cyan-300/20 blur-3xl"
              />
            </div>

            <div className="relative">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-bold ring-1 ring-white/20 backdrop-blur">
                <HeartPulse size={13} />
                {copy.badge}
              </span>
              <h1 className="mt-4 text-2xl font-black leading-tight sm:text-3xl lg:text-4xl">{copy.title}</h1>
              <p className="mt-3 max-w-md text-sm leading-relaxed text-teal-50/90 sm:text-base">{copy.subtitle}</p>

              <ul className="mt-5 flex flex-wrap gap-2">
                {TRUST_CHIPS.map((chip) => (
                  <li
                    key={chip.text}
                    className="inline-flex items-center gap-1.5 rounded-full bg-white/12 px-3 py-1.5 text-xs font-semibold ring-1 ring-white/15"
                  >
                    <chip.icon size={13} />
                    {chip.text}
                  </li>
                ))}
              </ul>
            </div>

            {/* کارت تصویر واقعی + نشان تایید */}
            <div className="relative mt-6">
              <div className="overflow-hidden rounded-2xl ring-1 ring-white/20">
                <Image
                  src="/images/content/hero-elderly-man-green-hijab-caregiver-v2.jpg"
                  alt="مراقبت از سالمند توسط پرستار سالمندیار"
                  width={900}
                  height={600}
                  priority
                  className="h-40 w-full object-cover lg:h-48"
                />
              </div>
              <div className="absolute bottom-3 right-3 flex items-center gap-2 rounded-xl bg-white/95 px-3 py-2 text-slate-900 shadow-lg backdrop-blur">
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-green-100 text-green-600">
                  <BadgeCheck size={16} />
                </span>
                <div className="leading-tight">
                  <p className="text-xs font-bold">پرسنل تاییدشده</p>
                  <p className="text-[10px] text-slate-500">بررسی صلاحیت و سوءپیشینه</p>
                </div>
              </div>
            </div>

            <div className="relative mt-8 grid grid-cols-3 gap-3 border-t border-white/15 pt-5">
              {STATS.map((stat) => (
                <div key={stat.label} className="text-center">
                  <p className="text-lg font-black sm:text-xl">{stat.value}</p>
                  <p className="mt-0.5 text-[11px] text-teal-50/80">{stat.label}</p>
                </div>
              ))}
            </div>
          </motion.aside>

          {/* پنل فرم */}
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.1, ease: 'easeOut' }}
            className="mx-auto flex w-full max-w-md items-center lg:mx-0 lg:max-w-none"
          >
            <div className="w-full rounded-3xl border border-slate-100 bg-white/95 p-5 shadow-xl shadow-slate-200/60 backdrop-blur sm:p-8 lg:p-10">
              {children}
            </div>
          </motion.div>
        </div>
      </div>
    </div>
  );
}
