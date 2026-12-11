"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import {
  AlertTriangle,
  ChevronLeft,
  HeartHandshake,
  CalendarDays,
  Pill,
} from "lucide-react";
import { CareTaskStatus } from "@/types/care-plan";
import { DoseStatus, MedicationAdministrationOutcome, MedicationDose } from "@/types/medication";
import { Patient } from "@/types/patient";
import { patientService } from "@/services/patient.service";
import { portalCarePlanService } from "@/services/portal-care-plan.service";
import { formatTehranDateValue } from "@/lib/tehran-date";
import { formatCareDate, formatCareDateTime } from "@/lib/care-plan-format";
import { evaluateVitalAlerts } from "@/utils/vital-alerts";
import { useKardex } from "@/features/medications/hooks/useKardex";
import { cn } from "@/lib/utils";

function formatTime(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "--:--"
    : new Intl.DateTimeFormat("fa-IR", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Tehran" }).format(date);
}

function doseStatus(dose: MedicationDose): "done" | "issue" | "pending" {
  if (dose.administrationOutcome === MedicationAdministrationOutcome.Taken) return "done";
  if (
    dose.administrationOutcome === MedicationAdministrationOutcome.Missed ||
    dose.administrationOutcome === MedicationAdministrationOutcome.SkippedByPatient
  ) {
    return "issue";
  }
  return "pending";
}

interface NextAction {
  title: string;
  at: string;
  kind: "task" | "medication";
}

/**
 * کارت یکپارچهٔ «برنامه مراقبتی امروز» در داشبورد بیمار.
 * دو کارت پیشین (وضعیت سلامت + زمان‌بندی روز) در یک کارت واحد ادغام شده‌اند:
 * درصد پیشرفت، اقدامات انجام‌شده از کل، نزدیک‌ترین اقدام بعدی، هشدارهای فعال و دکمهٔ مشاهدهٔ برنامهٔ کامل.
 * منبع داده: برنامهٔ مراقبتی فعال (سرور) + کاردکس دارویی + علائم حیاتی؛ هیچ داده ساختگی نمایش داده نمی‌شود.
 */
export function TodayCarePlanCard({ patient }: { patient: Patient }) {
  const patientId = patient.id;
  const today = formatTehranDateValue(new Date());

  const carePlanQuery = useQuery({
    queryKey: ["portal-care-plan"],
    queryFn: () => portalCarePlanService.getActive(),
  });
  const dosesQuery = useKardex(patientId, today);
  const vitalsQuery = useQuery({
    queryKey: ["vitals", patientId],
    queryFn: () => patientService.getVitals(patientId),
  });

  const plan = carePlanQuery.data ?? null;
  const progress = plan ? Math.round(plan.progressPercent) : 0;
  const total = plan?.todayTasks.length ?? 0;
  const done = plan?.todayTasks.filter((task) => task.status === CareTaskStatus.Completed).length ?? 0;

  // نزدیک‌ترین اقدام بعدی: کمینهٔ زمان بین وظایف در انتظار برنامه و نوبت‌های دارویی مصرف‌نشده.
  const pending: NextAction[] = [];
  for (const task of plan?.todayTasks ?? []) {
    if (task.status === CareTaskStatus.Pending || task.status === CareTaskStatus.InProgress) {
      pending.push({ title: task.title, at: task.scheduledForUtc, kind: "task" });
    }
  }
  const doses = (dosesQuery.data ?? []) as MedicationDose[];
  for (const dose of doses) {
    if (dose.status !== DoseStatus.Cancelled && doseStatus(dose) === "pending") {
      pending.push({ title: dose.medicationName, at: dose.scheduledTime, kind: "medication" });
    }
  }
  pending.sort((left, right) => new Date(left.at).getTime() - new Date(right.at).getTime());
  const nextAction = pending[0] ?? null;

  const latestVitals = [...(vitalsQuery.data ?? [])].sort(
    (left, right) => new Date(right.measuredAt).getTime() - new Date(left.measuredAt).getTime()
  );
  const alertCount = latestVitals.length > 0 ? evaluateVitalAlerts(latestVitals.slice(0, 3)).length : 0;
  const alertsLoading = vitalsQuery.isPending || vitalsQuery.isError;
  const hasAlerts = alertCount > 0;
  // وضعیت سلامت از دادهٔ واقعی (هشدارهای علائم حیاتی) محاسبه می‌شود؛ نه از فیلد static بیمار.
  const statusLabel = alertsLoading ? "در حال بررسی" : hasAlerts ? "نیازمند توجه" : "پایدار";
  const remaining = Math.max(total - done, 0);
  // رنگ Badge وضعیت، هماهنگ با هدر تیرهٔ کارت.
  const statusBadgeClass = alertsLoading
    ? "border-white/25 bg-white/10 text-teal-50"
    : hasAlerts
      ? "border-rose-300/40 bg-rose-400/20 text-rose-50"
      : "border-emerald-300/40 bg-emerald-400/20 text-emerald-50";

  return (
    <section aria-label="برنامه مراقبتی امروز">
      <div className="overflow-hidden rounded-[20px] border border-slate-200 bg-white shadow-sm">
        {/* هدر فشرده: عنوان برنامه و وضعیت در یک ردیف */}
        <div className="flex items-center gap-2.5 bg-[#173f40] px-4 py-3 text-white sm:px-5">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/10" aria-hidden="true">
            <CalendarDays className="h-5 w-5" />
          </span>
          <h2 className="min-w-0 flex-1 truncate text-base font-black">برنامه مراقبتی امروز</h2>
          <span className={cn("shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-bold", statusBadgeClass)}>
            {statusLabel}
          </span>
          <Link
            href="/portal/care-plan"
            aria-label="مشاهده برنامه کامل"
            className="inline-flex shrink-0 items-center gap-0.5 rounded-lg bg-white/10 px-2 py-1 text-[11px] font-bold text-white transition hover:bg-white/20"
          >
            <span className="hidden sm:inline">برنامه کامل</span>
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>

        <div className="px-4 py-3.5 text-slate-800 sm:px-5">
          {carePlanQuery.isPending ? (
            <div className="space-y-2.5">
              <div className="h-1.5 animate-pulse rounded-full bg-slate-100" />
              <div className="h-4 w-2/3 animate-pulse rounded-full bg-slate-100" />
            </div>
          ) : carePlanQuery.isError ? (
            <div className="rounded-xl border border-amber-100 bg-amber-50 px-3 py-2.5 text-xs leading-6 text-amber-900" role="status">
              دریافت برنامه مراقبتی با مشکل روبه‌رو شد. کمی بعد دوباره تلاش کنید.
            </div>
          ) : !plan ? (
            <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 px-4 py-5 text-center">
              <HeartHandshake className="mx-auto mb-1.5 h-6 w-6 text-slate-300" />
              <p className="text-sm font-bold text-slate-700">برنامه مراقبتی فعالی برای شما ثبت نشده است</p>
              <p className="mt-0.5 text-xs leading-6 text-slate-500">پس از تنظیم برنامه توسط تیم مراقبت، در همین کارت نمایش داده می‌شود.</p>
            </div>
          ) : (
            <>
              {/* پیشرفت — عدد واضح + نوار باریک */}
              <div className="flex items-center gap-3">
                <div
                  className="h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-slate-100"
                  role="progressbar"
                  aria-label="پیشرفت برنامه مراقبتی امروز"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={progress}
                >
                  <div
                    className="h-full rounded-full bg-teal-600 transition-[width] duration-200"
                    style={{ width: `${Math.max(0, Math.min(100, progress))}%` }}
                  />
                </div>
                <span className="shrink-0 text-sm font-black tabular-nums text-teal-700">{progress}٪</span>
              </div>

              {/* آمار فشرده در یک ردیف */}
              <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-bold text-slate-500">
                <span className="inline-flex items-center gap-1">
                  کل
                  <span className="text-sm font-black tabular-nums text-slate-900">{total}</span>
                </span>
                <span className="inline-flex items-center gap-1">
                  انجام‌شده
                  <span className="text-sm font-black tabular-nums text-teal-700">{done}</span>
                </span>
                <span className="inline-flex items-center gap-1">
                  باقی‌مانده
                  <span className={cn("text-sm font-black tabular-nums", remaining > 0 ? "text-amber-700" : "text-slate-500")}>
                    {remaining}
                  </span>
                </span>
              </div>

              {/* اقدام بعدی — تک‌خطی فشرده */}
              {nextAction && (
                <p className="mt-3 flex items-center gap-2 text-xs font-bold text-slate-700">
                  {nextAction.kind === "medication" ? (
                    <Pill className="h-3.5 w-3.5 shrink-0 text-teal-600" aria-hidden="true" />
                  ) : (
                    <CalendarDays className="h-3.5 w-3.5 shrink-0 text-teal-600" aria-hidden="true" />
                  )}
                  <span className="min-w-0 flex-1 truncate">اقدام بعدی: {nextAction.title}</span>
                  <time className="shrink-0 tabular-nums text-slate-500" dir="ltr">
                    {formatTime(nextAction.at)}
                  </time>
                </p>
              )}

              {/* هشدارهای فعال به شکل خلاصه */}
              {(alertsLoading || hasAlerts) && (
                <p
                  className={cn(
                    "mt-3 flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-bold",
                    hasAlerts ? "bg-rose-50 text-rose-700" : "bg-slate-50 text-slate-500"
                  )}
                >
                  <AlertTriangle className={cn("h-3.5 w-3.5 shrink-0", hasAlerts ? "text-rose-600" : "text-slate-400")} aria-hidden="true" />
                  {alertsLoading ? "در حال بررسی هشدارهای علائم حیاتی" : `${alertCount} هشدار فعال علائم حیاتی`}
                </p>
              )}

              {/* جزئیات برنامه (تاشو) */}
              {(plan.description || plan.primaryCaregiverName) && (
                <details className="group mt-3">
                  <summary className="inline-flex cursor-pointer list-none items-center gap-1 text-[11px] font-bold text-slate-500 [&::-webkit-details-marker]:hidden">
                    جزئیات برنامه
                    <ChevronLeft className="h-3.5 w-3.5 transition-transform group-open:-rotate-90" aria-hidden="true" />
                  </summary>
                  <div className="mt-2 space-y-0.5 rounded-xl bg-slate-50 px-3 py-2 text-[11px] leading-6 text-slate-600">
                    <p>شروع: {formatCareDate(plan.startDate)}</p>
                    {plan.primaryCaregiverName && <p>مسئول برنامه: {plan.primaryCaregiverName}</p>}
                    {plan.description && <p>{plan.description}</p>}
                  </div>
                </details>
              )}

              {/* زمان آخرین به‌روزرسانی */}
              <p className="mt-3 text-[10px] text-slate-400">
                آخرین به‌روزرسانی:{" "}
                {carePlanQuery.dataUpdatedAt ? formatCareDateTime(new Date(carePlanQuery.dataUpdatedAt).toISOString()) : "—"}
              </p>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
