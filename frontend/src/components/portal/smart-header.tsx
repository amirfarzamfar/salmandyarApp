"use client";

import { Sprout } from "lucide-react";
import { motion } from "framer-motion";
import { NotificationCenter } from "@/components/notifications/NotificationCenter";

interface SmartHeaderProps {
  patientName: string;
  patientStatus?: string | null;
  age?: number | null;
  profileImageUrl?: string | null;
  onAvatarClick?: () => void;
}

const HERO_IMAGE = "/images/content/hero-elderly-man-green-hijab-caregiver-v2.jpg";

function StatusBar() {
  return (
    <div dir="ltr" className="flex items-center justify-between px-5 pt-3 pb-1 text-white">
      <span className="text-[15px] font-semibold tabular-nums tracking-tight">۹:۴۱</span>
      <div className="flex items-center gap-1.5">
        {/* Signal */}
        <svg width="18" height="12" viewBox="0 0 18 12" fill="currentColor" aria-hidden="true">
          <rect x="0" y="8" width="3" height="4" rx="0.5" />
          <rect x="5" y="5.5" width="3" height="6.5" rx="0.5" />
          <rect x="10" y="3" width="3" height="9" rx="0.5" />
          <rect x="15" y="0.5" width="3" height="11.5" rx="0.5" opacity="0.4" />
        </svg>
        {/* Wifi */}
        <svg width="17" height="12" viewBox="0 0 17 12" fill="none" aria-hidden="true">
          <path d="M8.5 11.5a1.2 1.2 0 1 0 0-2.4 1.2 1.2 0 0 0 0 2.4Z" fill="currentColor" />
          <path d="M2.5 6.8a8.5 8.5 0 0 1 12 0" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
          <path d="M5 4.3a5 5 0 0 1 7 0" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
        {/* Battery */}
        <svg width="26" height="12" viewBox="0 0 26 12" fill="none" aria-hidden="true">
          <rect x="0.5" y="0.5" width="22" height="11" rx="3" stroke="currentColor" strokeOpacity="0.5" />
          <rect x="2" y="2" width="17" height="8" rx="1.5" fill="currentColor" />
          <rect x="24" y="4" width="1.5" height="4" rx="0.75" fill="currentColor" fillOpacity="0.5" />
        </svg>
      </div>
    </div>
  );
}

export function SmartHeader({ onAvatarClick }: SmartHeaderProps) {
  const hour = new Date().getHours();

  const dayGreeting =
    hour >= 5 && hour < 12
      ? "روزتون بخیر"
      : hour >= 12 && hour < 17
        ? "روزتون بخیر"
        : hour >= 17 && hour < 21
          ? "عصرتون بخیر"
          : "شبخوش بگیرید";

  return (
    <motion.header
      initial={{ opacity: 0, y: -12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
      className="relative z-[80] overflow-visible rounded-t-[28px]"
    >
      {/* Background hero image */}
      <div className="absolute inset-0 overflow-hidden rounded-t-[28px]">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={HERO_IMAGE}
          alt=""
          aria-hidden="true"
          className="h-full w-full object-cover object-top"
        />
        {/* Gradient overlays for readability */}
        <div className="absolute inset-0 bg-gradient-to-l from-emerald-900/75 via-teal-900/45 to-transparent" />
        <div className="absolute inset-0 bg-gradient-to-t from-teal-950/70 via-transparent to-transparent" />
      </div>

      <div className="relative">
        <StatusBar />

        <div className="px-4 pb-5 pt-2 sm:px-6">
          {/* Top row: logo (right) + bell (left) */}
          <div className="mb-7 flex items-start justify-between gap-3">
            {/* Salmandyar logo - top right (first in RTL) */}
            <div className="flex items-center justify-end">
              <div className="flex items-center justify-center rounded-2xl bg-white/90 px-3 py-2 shadow-md ring-1 ring-white/50 backdrop-blur-sm">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/images/content/salmandyar-logo-v3.jpg"
                  alt="سالمندیار"
                  className="h-12 w-auto sm:h-16"
                />
              </div>
            </div>

            {/* Bell with notification badge - top left (second in RTL) */}
            <div className="flex items-center gap-2">
              <NotificationCenter appearance="portal" />
            </div>
          </div>

          {/* Greeting section (right-aligned) */}
          <button
            type="button"
            onClick={onAvatarClick}
            className="block w-full text-right"
            aria-label="مشاهده جزئیات پرونده"
          >
            <div className="flex items-center justify-end gap-2">
              <h1 className="text-xl font-black tracking-tight text-white sm:text-2xl">
                سلام، {dayGreeting}
              </h1>
              <Sprout className="h-5 w-5 text-emerald-300" />
            </div>
            <p className="mt-1 text-sm font-medium text-teal-50/90">
              مراقبت از شما ادامه دارد...
            </p>
            {/* Decorative wave underline */}
            <div className="mt-2 flex justify-end">
              <svg width="80" height="10" viewBox="0 0 80 10" fill="none" className="text-emerald-300/70">
                <path d="M0 5 Q 10 0, 20 5 T 40 5 T 60 5 T 80 5" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round" />
              </svg>
            </div>
          </button>
        </div>
      </div>
    </motion.header>
  );
}
