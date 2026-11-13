"use client";

import { motion } from "framer-motion";
import { Camera, ShieldCheck, User } from "lucide-react";
import Link from "next/link";
import { NotificationCenter } from "@/components/notifications/NotificationCenter";
import { resolveApiUrl } from "@/lib/network";

interface SmartHeaderProps {
  patientName: string;
  patientStatus?: string | null;
  age?: number | null;
  profileImageUrl?: string | null;
  onAvatarClick?: () => void;
}

const LOGO_IMAGE = "/images/content/salmandyar-logo-new.jpg";

function getTimeGreeting(): string {
  const hour = new Date().getHours();
  if (hour >= 5 && hour < 12) return "صبح‌ت بخیر";
  if (hour >= 12 && hour < 17) return "ظهرت بخیر";
  if (hour >= 17 && hour < 21) return "عصرت بخیر";
  return "شبت بخیر";
}

function getStatusMeta(status?: string | null): { label: string; dotClassName: string } {
  switch ((status ?? "").toLowerCase()) {
    case "stable":
      return { label: "وضعیت پایدار", dotClassName: "bg-emerald-300" };
    case "critical":
      return { label: "نیازمند مراقبت ویژه", dotClassName: "bg-rose-400" };
    case "recovering":
      return { label: "در حال بهبودی", dotClassName: "bg-amber-300" };
    default:
      return { label: "مراقبت فعال", dotClassName: "bg-teal-300" };
  }
}

export function SmartHeader({ patientName, patientStatus, profileImageUrl, onAvatarClick }: SmartHeaderProps) {
  const displayName = patientName?.trim() || "کاربر گرامی";
  const greeting = getTimeGreeting();
  const statusMeta = getStatusMeta(patientStatus);
  const effectiveImageUrl = profileImageUrl ? resolveApiUrl(profileImageUrl) : null;

  return (
    <motion.header
      initial={{ opacity: 0, y: -12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
      className="relative z-[80] overflow-visible rounded-b-[32px] rounded-t-[28px] bg-gradient-to-bl from-teal-800 via-teal-700 to-emerald-600 shadow-lg shadow-teal-900/10"
    >
      {/* پس‌زمینه تزئینی: هاله‌های ملایم + بافت نقطه‌ای */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-b-[32px] rounded-t-[28px]">
        <div className="absolute -right-14 -top-16 h-52 w-52 rounded-full bg-emerald-300/25 blur-3xl" />
        <div className="absolute -left-20 top-6 h-44 w-44 rounded-full bg-teal-200/20 blur-3xl" />
        <div
          className="absolute inset-0 opacity-[0.16]"
          style={{
            backgroundImage: "radial-gradient(circle at 1px 1px, rgba(255,255,255,0.9) 1px, transparent 0)",
            backgroundSize: "18px 18px",
          }}
        />
      </div>

      <div className="relative px-4 pb-4 pt-3 sm:px-6">
        {/* لوگوی سالمندیار */}
        <div className="mb-3 flex justify-center">
          <Link
            href="/"
            aria-label="رفتن به صفحه اصلی سالمندیار"
            className="rounded-2xl bg-white/95 px-4 py-1.5 shadow-lg shadow-teal-950/10 ring-1 ring-white/60 transition-transform hover:scale-[1.02] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-teal-700"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={LOGO_IMAGE}
              alt="سالمندیار"
              className="h-auto w-32 sm:w-40"
            />
          </Link>
        </div>

        {/* بخش پروفایل: آواتار + سلام + اعلان‌ها */}
        <div className="flex items-center gap-3 sm:gap-4">
          <button
            type="button"
            onClick={onAvatarClick}
            className="group relative flex shrink-0 items-center justify-center focus:outline-none focus-visible:ring-2 focus-visible:ring-white/70 focus-visible:ring-offset-2 focus-visible:ring-offset-teal-700"
            aria-label="مشاهده پروفایل و تغییر عکس"
          >
            <div className="relative h-14 w-14 overflow-hidden rounded-[19px] bg-white/15 p-0.5 shadow-xl ring-1 ring-white/40 transition-transform duration-300 group-hover:scale-105 sm:h-16 sm:w-16">
              <div className="h-full w-full overflow-hidden rounded-[16px] bg-gradient-to-br from-teal-100 to-emerald-50">
                {effectiveImageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={effectiveImageUrl} alt="عکس پروفایل" className="h-full w-full object-cover" />
                ) : (
                  <div className="flex h-full w-full items-center justify-center">
                    <User className="h-7 w-7 text-teal-600/70 sm:h-8 sm:w-8" />
                  </div>
                )}
              </div>
              {/* نشانگر آنلاین/فعال */}
              <span className="absolute bottom-0.5 right-0.5 h-3 w-3 rounded-full border-2 border-white bg-emerald-400 sm:h-3.5 sm:w-3.5" />
            </div>
            {/* آیکون دوربین */}
            <span className="absolute -bottom-1 -left-1 flex h-6 w-6 items-center justify-center rounded-xl border-2 border-white bg-teal-500 text-white shadow-md transition-colors group-hover:bg-teal-400 sm:h-7 sm:w-7">
              <Camera className="h-3 w-3 sm:h-3.5 sm:w-3.5" aria-hidden="true" />
            </span>
          </button>

          <button
            type="button"
            onClick={onAvatarClick}
            className="min-w-0 flex-1 text-right focus:outline-none"
            aria-label="مشاهده پروفایل بیمار"
          >
            <p className="text-[13px] font-medium text-teal-100/90">{greeting}</p>
            <h1 className="mt-0.5 truncate text-lg font-black tracking-tight text-white sm:text-xl">
              {displayName}
            </h1>
            <span className="mt-1.5 inline-flex items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-bold text-white/95 ring-1 ring-white/20 backdrop-blur-sm">
              <span className={`h-2 w-2 rounded-full ${statusMeta.dotClassName}`} aria-hidden="true" />
              {statusMeta.label}
            </span>
          </button>

          <div className="flex shrink-0 items-center">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white/15 ring-1 ring-white/20 backdrop-blur-sm sm:h-12 sm:w-12">
              <NotificationCenter appearance="portal" />
            </div>
          </div>
        </div>

        {/* نوار اعتماد */}
        <div className="mt-3 flex items-center gap-1.5 border-t border-white/15 pt-2.5 text-[11px] font-medium text-teal-50/80">
          <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
          <span>اطلاعات سلامت شما محرمانه و امن نگهداری می‌شود</span>
        </div>
      </div>
    </motion.header>
  );
}
