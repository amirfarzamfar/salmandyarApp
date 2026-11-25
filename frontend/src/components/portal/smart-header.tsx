"use client";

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
      return { label: "وضعیت پایدار", dotClassName: "bg-emerald-600" };
    case "critical":
      return { label: "نیازمند مراقبت ویژه", dotClassName: "bg-rose-600" };
    case "recovering":
      return { label: "در حال بهبودی", dotClassName: "bg-amber-600" };
    default:
      return { label: "مراقبت فعال", dotClassName: "bg-teal-600" };
  }
}

export function SmartHeader({ patientName, patientStatus, profileImageUrl, onAvatarClick }: SmartHeaderProps) {
  const displayName = patientName?.trim() || "کاربر گرامی";
  const greeting = getTimeGreeting();
  const statusMeta = getStatusMeta(patientStatus);
  const effectiveImageUrl = profileImageUrl ? resolveApiUrl(profileImageUrl) : null;

  return (
    <header
      className="relative z-[40] mb-4 overflow-visible rounded-[20px] border border-slate-200 bg-white"
    >
      <div className="relative flex min-h-24 items-center gap-3 p-4 sm:gap-4 sm:p-5">
        {/* آواتار و اطلاعات بیمار در یک ردیف فشرده */}
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <button
            type="button"
            onClick={onAvatarClick}
            className="group relative flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl focus-visible:outline-teal-700"
            aria-label="مشاهده پروفایل و تغییر عکس"
          >
            <div className="relative h-full w-full overflow-hidden rounded-2xl border border-teal-100 p-0.5">
              <div className="h-full w-full overflow-hidden rounded-[12px] bg-teal-50">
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
            <span className="absolute -bottom-1 -left-1 flex h-6 w-6 items-center justify-center rounded-lg border-2 border-white bg-teal-700 text-white">
              <Camera className="h-2.5 w-2.5" aria-hidden="true" />
            </span>
          </button>

          <button
            type="button"
            onClick={onAvatarClick}
            className="min-w-0 flex-1 rounded-lg text-right"
            aria-label="مشاهده پروفایل بیمار"
          >
            <span className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
              <span className="text-lg font-bold text-slate-900 sm:text-xl">
                {displayName}
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-50 px-2 py-0.5 text-xs font-medium text-slate-600">
                <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${statusMeta.dotClassName}`} aria-hidden="true" />
                <span>{statusMeta.label}</span>
              </span>
            </span>
            <span className="mt-1 block text-sm text-slate-600">
              {greeting}
            </span>
          </button>
        </div>

        <NotificationCenter appearance="portal" />
      </div>
    </header>
  );
}
