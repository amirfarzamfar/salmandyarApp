"use client";

import { User, HeartPulse } from "lucide-react";
import { motion } from "framer-motion";
import { NotificationCenter } from "@/components/notifications/NotificationCenter";
import { PublicSiteLink } from "@/components/navigation/PublicSiteLink";
import { PortalNavMenu } from "@/components/portal/portal-section-nav";
import { cn } from "@/lib/utils";

interface SmartHeaderProps {
  patientName: string;
  patientStatus?: string | null;
  age?: number | null;
  onAvatarClick?: () => void;
}

export function SmartHeader({ patientName, patientStatus, age, onAvatarClick }: SmartHeaderProps) {
  const hour = new Date().getHours();
  const greeting =
    hour >= 5 && hour < 12
      ? "صبح بخیر"
      : hour >= 12 && hour < 17
        ? "ظهر بخیر"
        : hour >= 17 && hour < 21
          ? "عصر بخیر"
          : "شب بخیر";

  const statusMeta = (() => {
    switch ((patientStatus ?? "").toLowerCase()) {
      case "stable":
        return { label: "پایدار", dot: "bg-emerald-500", className: "border-emerald-100 bg-emerald-50 text-emerald-700" };
      case "critical":
        return { label: "بحرانی", dot: "bg-rose-500", className: "border-rose-100 bg-rose-50 text-rose-700" };
      case "recovering":
        return { label: "در حال بهبود", dot: "bg-amber-500", className: "border-amber-100 bg-amber-50 text-amber-800" };
      default:
        return { label: "نامشخص", dot: "bg-slate-400", className: "border-slate-200 bg-slate-50 text-slate-600" };
    }
  })();

  return (
    <motion.header
      initial={{ opacity: 0, y: -12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
      className="relative z-40 mb-6 rounded-[28px] border border-slate-100 bg-gradient-to-l from-teal-50/80 via-white to-white p-4 shadow-soft-md sm:p-5"
    >
      <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-[28px]">
        <div className="absolute -left-10 -top-12 h-32 w-32 rounded-full bg-teal-200/30 blur-3xl" />
      </div>

      <div className="relative flex items-start justify-between gap-3 sm:items-center">
        <div className="flex min-w-0 flex-1 items-center gap-3 sm:gap-4">
          <button
            type="button"
            onClick={onAvatarClick}
            className="group relative shrink-0 cursor-pointer rounded-2xl"
            aria-label="مشاهده جزئیات پرونده"
          >
            <div className="flex h-14 w-14 items-center justify-center overflow-hidden rounded-2xl bg-gradient-to-br from-teal-400 to-emerald-600 text-white shadow-lg shadow-teal-500/20 transition-transform duration-300 group-active:scale-95 group-hover:scale-105 sm:h-16 sm:w-16">
              <User className="h-7 w-7 sm:h-8 sm:w-8" strokeWidth={1.8} />
            </div>
            <span className="absolute -bottom-0.5 -right-0.5 h-4 w-4 rounded-full border-2 border-white bg-emerald-500">
              <span className="absolute inset-0 animate-ping rounded-full bg-emerald-400/70" />
            </span>
          </button>

          <div className="min-w-0 flex-1">
            <h1 className="truncate text-lg font-black tracking-tight text-slate-800 sm:text-2xl">
              {greeting}، {patientName}
            </h1>
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              <span
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-bold sm:text-xs",
                  statusMeta.className
                )}
              >
                <span className={cn("h-1.5 w-1.5 rounded-full", statusMeta.dot)} />
                <HeartPulse className="h-3.5 w-3.5" />
                {statusMeta.label}
              </span>
              {typeof age === "number" && age > 0 && (
                <span className="inline-flex items-center rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-bold text-slate-600 sm:text-xs">
                  {age} سال
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="shrink-0 self-start sm:self-auto">
          <div className="flex items-center gap-2">
            <PublicSiteLink className="hidden h-10 w-10 px-0 sm:inline-flex sm:h-10 sm:w-auto sm:px-3" />
            <PortalNavMenu className="md:hidden" />
            <NotificationCenter appearance="portal" />
          </div>
        </div>
      </div>
    </motion.header>
  );
}
