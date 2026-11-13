"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Bell, ArrowRight, FileText, ChevronLeft } from "lucide-react";
import { motion } from "framer-motion";
import { notificationService } from "@/services/notification.service";
import { patientService } from "@/services/patient.service";
import { NursingReport } from "@/types/patient";

const CAREGIVER_IMAGE = "/images/content/content-professional-nurse-portrait-iranian-woman-with.jpg";

interface DashboardAlertsReportProps {
  patientId: number;
}

function toPersianDigits(value: string | number) {
  return String(value).replace(/[0-9]/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[Number(d)]);
}

export function DashboardAlertsReport({ patientId }: DashboardAlertsReportProps) {
  const unreadQuery = useQuery({
    queryKey: ["notification-unread-count"],
    queryFn: () => notificationService.getUnreadCount(),
    staleTime: 30_000,
  });

  const reportsQuery = useQuery({
    queryKey: ["patient-reports", patientId],
    queryFn: () => patientService.getReports(patientId),
    staleTime: 60_000,
  });

  const latestReport = [...(reportsQuery.data ?? [])]
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())[0] as NursingReport | undefined;

  const unreadCount = unreadQuery.data ?? 0;

  const reportTime = latestReport?.createdAt
    ? new Date(latestReport.createdAt).toLocaleTimeString("fa-IR", {
        hour: "2-digit",
        minute: "2-digit",
        timeZone: "Asia/Tehran",
      })
    : null;

  const reportPreview = latestReport?.content
    ? latestReport.content.replace(/\s+/g, " ").trim().slice(0, 60) + (latestReport.content.length > 60 ? "..." : "")
    : "وضعیت عمومی بیمار پایدار گزارش شد.";

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {/* Alerts card */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
        className="relative overflow-hidden rounded-[24px] bg-gradient-to-br from-amber-50 to-orange-50 p-4 shadow-sm ring-1 ring-amber-100"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2">
            <h3 className="text-base font-black text-amber-900">هشدارها</h3>
            <Bell className="h-5 w-5 text-amber-500" />
          </div>
          {unreadCount > 0 && (
            <span className="flex h-6 min-w-6 items-center justify-center rounded-full bg-red-500 px-1.5 text-[11px] font-black text-white">
              {toPersianDigits(unreadCount > 99 ? "99+" : unreadCount)}
            </span>
          )}
        </div>

        <p className="mt-3 text-sm font-bold leading-6 text-amber-900">
          مصرف داروی عصر فراموش نشود
        </p>
        <p className="mt-1 text-[11px] font-medium text-amber-600/80">تا چند ساعت پیش</p>

        <Link
          href="/portal/notifications"
          className="mt-4 flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-l from-amber-500 to-orange-500 px-4 py-2.5 text-sm font-black text-white shadow-md shadow-orange-500/25 transition hover:shadow-lg hover:shadow-orange-500/30"
        >
          مشاهده همه هشدارها
          <ArrowRight className="h-4 w-4" />
        </Link>
      </motion.div>

      {/* Latest report card */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
        className="relative overflow-hidden rounded-[24px] bg-gradient-to-br from-emerald-50 to-teal-50 p-4 shadow-sm ring-1 ring-emerald-100"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2">
            <h3 className="text-base font-black text-emerald-900">آخرین گزارش مراقبت</h3>
            <FileText className="h-5 w-5 text-emerald-600" />
          </div>
          {reportTime && (
            <span className="text-[11px] font-bold text-emerald-700/70">
              {reportTime} امروز
            </span>
          )}
        </div>

        <p className="mt-3 text-sm leading-6 text-emerald-900/80">{reportPreview}</p>

        <div className="mt-4 flex items-center justify-between gap-3">
          <Link
            href="/portal/reports"
            className="inline-flex items-center gap-1 text-sm font-black text-emerald-700 transition hover:text-emerald-800"
          >
            مشاهده گزارش کامل
            <ChevronLeft className="h-4 w-4" />
          </Link>
          <div className="h-12 w-12 shrink-0 overflow-hidden rounded-full ring-2 ring-white shadow-md">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={CAREGIVER_IMAGE}
              alt="پرستار مراقبت"
              className="h-full w-full object-cover"
            />
          </div>
        </div>
      </motion.div>
    </div>
  );
}
