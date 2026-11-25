"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Bell, ArrowRight, FileText, ChevronLeft, AlertTriangle, Clock3 } from "lucide-react";
import {
  notificationService,
  NotificationType,
  UserNotification,
} from "@/services/notification.service";
import { patientService } from "@/services/patient.service";
import { NursingReport } from "@/types/patient";

interface DashboardAlertsReportProps {
  patientId: number;
}

function toPersianDigits(value: string | number) {
  return String(value).replace(/[0-9]/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[Number(d)]);
}

const tehranDayKeyFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Tehran",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

function tehranDayKey(date: Date): string {
  return tehranDayKeyFormatter.format(date);
}

/** زمان نسبی اعلان (همین حالا / چند دقیقه پیش / دیروز / تاریخ). */
function formatRelativeTime(iso?: string | null): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;

  const diffMinutes = Math.floor((Date.now() - date.getTime()) / 60_000);
  if (diffMinutes < 1) return "همین حالا";
  if (diffMinutes < 60) return `${toPersianDigits(diffMinutes)} دقیقه پیش`;

  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `${toPersianDigits(diffHours)} ساعت پیش`;

  const diffDays = Math.floor(diffHours / 24);
  if (diffDays === 1) return "دیروز";
  if (diffDays < 7) return `${toPersianDigits(diffDays)} روز پیش`;

  return new Intl.DateTimeFormat("fa-IR", { day: "numeric", month: "long" }).format(date);
}

/** مهر زمانی گزارش (ساعت + امروز/دیروز/تاریخ) بر اساس تقویم تهران. */
function formatReportTimestamp(iso?: string | null): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;

  const time = date.toLocaleTimeString("fa-IR", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Tehran",
  });

  const dayKey = tehranDayKey(date);
  const now = new Date();
  if (dayKey === tehranDayKey(now)) return `${time} امروز`;
  if (dayKey === tehranDayKey(new Date(now.getTime() - 86_400_000))) return `${time} دیروز`;

  return new Intl.DateTimeFormat("fa-IR", { day: "numeric", month: "long" }).format(date);
}

interface NotificationTone {
  label: string;
  icon: typeof Bell;
  card: string;
  heading: string;
  iconColor: string;
  body: string;
  meta: string;
  button: string;
}

const NOTIFICATION_TONES: Record<NotificationType, NotificationTone> = {
  [NotificationType.Alert]: {
    label: "هشدار سلامت",
    icon: AlertTriangle,
    card: "bg-rose-50 ring-rose-200",
    heading: "text-rose-900",
    iconColor: "text-rose-500",
    body: "text-rose-900/90",
    meta: "text-rose-600/80",
    button: "bg-rose-700 hover:bg-rose-800",
  },
  [NotificationType.Reminder]: {
    label: "یادآوری",
    icon: Clock3,
    card: "bg-amber-50 ring-amber-200",
    heading: "text-amber-900",
    iconColor: "text-amber-500",
    body: "text-amber-900/90",
    meta: "text-amber-600/80",
    button: "bg-amber-800 hover:bg-amber-900",
  },
  [NotificationType.Assessment]: {
    label: "گزارش جدید",
    icon: FileText,
    card: "bg-indigo-50 ring-indigo-200",
    heading: "text-indigo-900",
    iconColor: "text-indigo-500",
    body: "text-indigo-900/90",
    meta: "text-indigo-600/80",
    button: "bg-indigo-700 hover:bg-indigo-800",
  },
  [NotificationType.System]: {
    label: "اطلاع‌رسانی",
    icon: Bell,
    card: "bg-white ring-slate-200",
    heading: "text-slate-800",
    iconColor: "text-slate-500",
    body: "text-slate-700/90",
    meta: "text-slate-500/80",
    button: "bg-teal-700 hover:bg-teal-800",
  },
};

export function DashboardAlertsReport({ patientId }: DashboardAlertsReportProps) {
  const notificationsQuery = useQuery({
    queryKey: ["portal-notifications"],
    queryFn: () => notificationService.getMyNotifications(false),
    staleTime: 30_000,
  });

  const reportsQuery = useQuery({
    queryKey: ["patient-reports", patientId],
    queryFn: () => patientService.getReports(patientId),
    staleTime: 60_000,
  });

  const notifications = [...(notificationsQuery.data ?? [])].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
  const latestNotification: UserNotification | undefined =
    notifications.find((notification) => !notification.isRead) ?? notifications[0];
  const unreadCount = notifications.filter((notification) => !notification.isRead).length;

  const tone = latestNotification
    ? NOTIFICATION_TONES[latestNotification.type] ?? NOTIFICATION_TONES[NotificationType.System]
    : NOTIFICATION_TONES[NotificationType.System];
  const ToneIcon = tone.icon;
  const notificationTime = formatRelativeTime(latestNotification?.createdAt);
  const alertMessage = latestNotification?.message?.replace(/\s+/g, " ").trim() ?? "";
  const alertPreview = alertMessage
    ? alertMessage.slice(0, 80) + (alertMessage.length > 80 ? "..." : "")
    : null;

  const latestReport = [...(reportsQuery.data ?? [])]
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())[0] as NursingReport | undefined;

  const reportTimestamp = formatReportTimestamp(latestReport?.createdAt);
  const reportPreview = reportsQuery.isPending
    ? "در حال دریافت آخرین گزارش مراقبت..."
    : reportsQuery.isError
      ? "دریافت گزارش مراقبت انجام نشد. از بخش گزارش‌ها دوباره تلاش کنید."
      : latestReport?.content
    ? latestReport.content.replace(/\s+/g, " ").trim().slice(0, 60) +
      (latestReport.content.length > 60 ? "..." : "")
    : latestReport
      ? "این گزارش بدون متن ثبت شده است."
      : "هنوز گزارشی از مراقبت ثبت نشده است.";
  const reportIsEmpty = !latestReport;

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {/* Alerts card */}
      <div
        className={`relative flex flex-col overflow-hidden rounded-[20px] p-5 ring-1 ${tone.card}`}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2">
            <h3 className={`text-base font-black ${tone.heading}`}>{tone.label}</h3>
            <ToneIcon className={`h-5 w-5 ${tone.iconColor}`} />
          </div>
          {unreadCount > 0 && (
            <span className="flex h-6 min-w-6 items-center justify-center rounded-full bg-red-500 px-1.5 text-[11px] font-black text-white">
              {toPersianDigits(unreadCount > 99 ? "99+" : unreadCount)}
            </span>
          )}
        </div>

        {notificationsQuery.isPending ? (
          <div className="mt-4 h-16 animate-pulse rounded-xl bg-slate-100" aria-label="در حال دریافت اعلان‌ها" />
        ) : notificationsQuery.isError ? (
          <p className="mt-3 text-sm leading-7 text-slate-700" role="status">
            دریافت اعلان‌ها انجام نشد. از بخش اعلان‌ها دوباره تلاش کنید.
          </p>
        ) : latestNotification ? (
          <>
            <p className={`mt-3 text-sm font-bold leading-6 ${tone.body}`}>
              {latestNotification.title}
            </p>
            {alertPreview && (
              <p className={`mt-1 text-[12px] font-medium leading-5 ${tone.meta}`}>{alertPreview}</p>
            )}
            {notificationTime && (
              <p className={`mt-1 text-[11px] font-medium ${tone.meta}`}>{notificationTime}</p>
            )}
          </>
        ) : (
          <p className={`mt-3 text-sm font-bold leading-6 ${tone.body}`}>
            در حال حاضر اعلان یا هشدار جدیدی ندارید.
          </p>
        )}

        <Link
          href="/portal/notifications"
          className={`mt-4 flex min-h-12 w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold text-white transition-colors ${tone.button}`}
        >
          مشاهده همه اعلان‌ها
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>

      {/* Latest report card */}
      <div
        className="relative flex flex-col overflow-hidden rounded-[20px] bg-white p-5 ring-1 ring-slate-200"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-center gap-2">
            <h3 className="text-base font-bold text-slate-900">آخرین گزارش مراقبت</h3>
            <FileText className="h-5 w-5 text-emerald-600" />
          </div>
          {reportTimestamp && (
            <span className="text-[11px] font-bold text-emerald-700/70">{reportTimestamp}</span>
          )}
        </div>

        <p className="mt-3 flex-1 text-sm leading-7 text-slate-600">{reportPreview}</p>

        <div className="mt-4 flex items-center justify-between gap-3">
          <Link
            href="/portal/reports"
            className="inline-flex min-h-12 items-center gap-1 rounded-xl px-2 text-sm font-bold text-teal-700 transition hover:bg-teal-50"
          >
            {reportIsEmpty ? "مشاهده گزارش‌ها" : "مشاهده گزارش کامل"}
            <ChevronLeft className="h-4 w-4" />
          </Link>
          <FileText className="h-5 w-5 shrink-0 text-teal-700" aria-hidden="true" />
        </div>
      </div>
    </div>
  );
}
