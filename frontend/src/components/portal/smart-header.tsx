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

const HERO_IMAGE = "/images/content/content-elderly-caregiver-nurse-companion-helping-senior.jpg";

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
      className="relative z-40 mb-5"
    >
      {/* Background hero image (clipped to rounded corners) */}
      <div className="absolute inset-0 overflow-hidden rounded-[28px] shadow-soft-lg">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={HERO_IMAGE}
          alt=""
          aria-hidden="true"
          className="h-full w-full object-cover"
        />
        {/* Gradient overlays for readability */}
        <div className="absolute inset-0 bg-gradient-to-l from-emerald-900/70 via-teal-900/50 to-transparent" />
        <div className="absolute inset-0 bg-gradient-to-t from-teal-950/60 via-transparent to-transparent" />
      </div>

      <div className="relative p-4 sm:p-6">
        {/* Top row: logo (right) + bell (left) */}
        <div className="mb-8 flex items-start justify-between gap-3">
          {/* Salmandyar logo - top right (first in RTL) */}
          <div className="flex items-center justify-end">
            <div className="flex items-center justify-center rounded-2xl bg-white/90 px-3 py-2 shadow-md ring-1 ring-white/50 backdrop-blur-sm">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/icons/salmandyar-logo.svg"
                alt="سالمندیار"
                className="h-9 w-auto sm:h-11"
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
    </motion.header>
  );
}
