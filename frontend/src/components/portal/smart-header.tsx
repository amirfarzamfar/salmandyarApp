"use client";

import { motion } from "framer-motion";
import { Camera, User } from "lucide-react";
import { NotificationCenter } from "@/components/notifications/NotificationCenter";
import { resolveApiUrl } from "@/lib/network";

interface SmartHeaderProps {
  patientName: string;
  patientStatus?: string | null;
  age?: number | null;
  profileImageUrl?: string | null;
  onAvatarClick?: () => void;
}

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
      className="relative z-[40] overflow-visible rounded-2xl bg-gradient-to-bl from-teal-800 via-teal-700 to-emerald-600 shadow-md shadow-teal-900/10"
    >
      <div className="relative flex min-h-[58px] items-center gap-2 px-3 py-1.5 sm:gap-3 sm:px-4">
        {/* آواتار و اطلاعات بیمار در یک ردیف فشرده */}
        <div className="flex min-w-0 flex-1 items-center gap-2.5">
          <button
            type="button"
            onClick={onAvatarClick}
            className="group relative flex h-11 w-11 shrink-0 items-center justify-center rounded-[15px] focus:outline-none focus-visible:ring-2 focus-visible:ring-white/70 focus-visible:ring-offset-2 focus-visible:ring-offset-teal-700"
            aria-label="مشاهده پروفایل و تغییر عکس"
          >
            <div className="relative h-full w-full overflow-hidden rounded-[15px] bg-white/15 p-0.5 ring-1 ring-white/40 transition-transform duration-200 group-hover:scale-105">
              <div className="h-full w-full overflow-hidden rounded-[12px] bg-gradient-to-br from-teal-100 to-emerald-50">
                {effectiveImageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={effectiveImageUrl} alt="عکس پروفایل" className="h-full w-full object-cover" />
                ) : (
                  <div className="flex h-full w-full items-center justify-center">
                    <User className="h-6 w-6 text-teal-600/70" />
                  </div>
                )}
              </div>
            </div>
            <span className="absolute -bottom-0.5 -left-0.5 flex h-5 w-5 items-center justify-center rounded-lg border-2 border-teal-700 bg-teal-500 text-white">
              <Camera className="h-2.5 w-2.5" aria-hidden="true" />
            </span>
          </button>

          <button
            type="button"
            onClick={onAvatarClick}
            className="min-w-0 flex-1 text-right focus:outline-none"
            aria-label="مشاهده پروفایل بیمار"
          >
            <span className="flex min-w-0 items-center gap-1.5">
              <span className="truncate text-sm font-black tracking-tight text-white sm:text-base">
                {displayName}
              </span>
              <span className="inline-flex max-w-[96px] shrink-0 items-center gap-1 rounded-full bg-white/15 px-2 py-0.5 text-[9px] font-bold text-white ring-1 ring-white/20 sm:max-w-none sm:text-[10px]">
                <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${statusMeta.dotClassName}`} aria-hidden="true" />
                <span className="truncate">{statusMeta.label}</span>
              </span>
            </span>
            <span className="mt-0.5 block truncate text-[10px] font-medium text-teal-100/90 sm:text-[11px]">
              {greeting}
            </span>
          </button>
        </div>

        <NotificationCenter appearance="portal" />
      </div>
    </motion.header>
  );
}
