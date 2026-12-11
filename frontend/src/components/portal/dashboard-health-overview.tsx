"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import {
  AlertTriangle,
  CheckCircle2,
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
  // رنگ Badge وضعیت، هماهنگ با هدر گرادیانی کارت.
  const statusBadgeClass = alertsLoading
    ? "bg-white/90 text-slate-500"
    : hasAlerts
      ? "bg-white text-rose-600"
      : "bg-white text-emerald-700";

  return (
    <section aria-label="برنامه مراقبتی">
      <div className="overflow-hidden rounded-3xl border border-teal-100 bg-white shadow-[0_12px_32px_-14px_rgba(13,148,136,0.45)]">
        {/* هدر گرادیانی فشرده: عنوان برنامه و وضعیت در یک ردیف */}
        <div className="relative flex items-center gap-2.5 bg-gradient-to-br from-teal-700 via-teal-600 to-emerald-500 px-4 py-3 text-white sm:px-5">
          <span className="pointer-events-none absolute -left-6 -top-8 h-24 w-24 rounded-full bg-white/15 blur-2xl" aria-hidden="true" />
          <span
            className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/15 ring-1 ring-inset ring-white/25 backdrop-blur"
            aria-hidden="true"
          >
            <CalendarDays className="h-5 w-5" />
          </span>
          <h2 className="relative min-w-0 flex-1 truncate text-base font-black">برنامه مراقبتی</h2>
          <span className={cn("relative shrink-0 rounded-full px-2 py-0.5 text-[10px] font-black shadow-sm", statusBadgeClass)}>
            {statusLabel}
          </span>
          <Link
            href="/portal/care-plan"
            aria-label="مشاهده برنامه کامل"
            className="relative inline-flex shrink-0 items-center gap-0.5 rounded-lg bg-white/15 px-2 py-1 text-[11px] font-bold text-white ring-1 ring-inset ring-white/20 transition hover:bg-white/25"
          >
            <span className="hidden sm:inline">برنامه کامل</span>
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>

        <div className="px-4 py-3.5 text-slate-800 sm:px-5">
          {carePlanQuery.isPending ? (
            <div className="space-y-3">
              <div className="h-2 animate-pulse rounded-full bg-slate-100" />
              <div className="grid grid-cols-3 gap-2">
                <div className="h-12 animate-pulse rounded-2xl bg-slate-100" />
                <div className="h-12 animate-pulse rounded-2xl bg-slate-100" />
                <div className="h-12 animate-pulse rounded-2xl bg-slate-100" />
              </div>
            </div>
          ) : carePlanQuery.isError ? (
            <div className="rounded-2xl border border-amber-100 bg-amber-50 px-3 py-2.5 text-xs leading-6 text-amber-900" role="status">
              دریافت برنامه مراقبتی با مشکل روبه‌رو شد. کمی بعد دوباره تلاش کنید.
            </div>
          ) : !plan ? (
            <div className="rounded-2xl border border-dashed border-teal-200 bg-teal-50/50 px-4 py-5 text-center">
              <span className="mx-auto mb-1.5 flex h-10 w-10 items-center justify-center rounded-2xl bg-white text-teal-500 shadow-sm">
                <HeartHandshake className="h-5 w-5" />
              </span>
              <p className="text-sm font-bold text-slate-700">برنامه مراقبتی فعالی برای شما ثبت نشده است</p>
              <p className="mt-0.5 text-xs leading-6 text-slate-500">پس از تنظیم برنامه توسط تیم مراقبت، در همین کارت نمایش داده می‌شود.</p>
            </div>
          ) : (
            <>
              {/* پیشرفت — عدد واضح + نوار گرادیانی باریک */}
              <div className="flex items-center gap-3">
                <div
                  className="h-2 min-w-0 flex-1 overflow-hidden rounded-full bg-slate-100"
                  role="progressbar"
                  aria-label="پیشرفت برنامه مراقبتی امروز"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={progress}
                >
                  <div
                    className="h-full rounded-full bg-gradient-to-l from-emerald-400 to-teal-600 transition-[width] duration-300"
                    style={{ width: `${Math.max(0, Math.min(100, progress))}%` }}
                  />
                </div>
                <span className="shrink-0 text-sm font-black tabular-nums text-teal-700">{progress}٪</span>
              </div>

              {/* آمار در سه کاشی رنگی فشرده (یک ردیف) */}
              <div className="mt-3 grid grid-cols-3 gap-2">
                <div className="rounded-2xl bg-slate-50 px-2 py-2 text-center ring-1 ring-inset ring-slate-100">
                  <p className="text-lg font-black leading-none tabular-nums text-slate-800">{total}</p>
                  <p className="mt-1 text-[10px] font-bold text-slate-500">کل</p>
                </div>
                <div className="rounded-2xl bg-gradient-to-b from-emerald-50 to-emerald-100/70 px-2 py-2 text-center ring-1 ring-inset ring-emerald-100">
                  <p className="text-lg font-black leading-none tabular-nums text-emerald-700">{done}</p>
                  <p className="mt-1 text-[10px] font-bold text-emerald-600">انجام‌شده</p>
                </div>
                <div
                  className={cn(
                    "rounded-2xl px-2 py-2 text-center ring-1 ring-inset",
                    remaining > 0 ? "bg-gradient-to-b from-amber-50 to-amber-100/70 ring-amber-100" : "bg-slate-50 ring-slate-100"
                  )}
                >
                  <p className={cn("text-lg font-black leading-none tabular-nums", remaining > 0 ? "text-amber-700" : "text-slate-400")}>
                    {remaining}
                  </p>
                  <p className={cn("mt-1 text-[10px] font-bold", remaining > 0 ? "text-amber-600" : "text-slate-500")}>باقی‌مانده</p>
                </div>
              </div>

              {/* اقدام بعدی — تک‌خطی فشرده */}
              {nextAction ? (
                <p className="mt-3 flex items-center gap-2 rounded-2xl bg-teal-50/70 px-2.5 py-1.5 ring-1 ring-inset ring-teal-100">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-white text-teal-600 shadow-sm" aria-hidden="true">
                    {nextAction.kind === "medication" ? <Pill className="h-3.5 w-3.5" /> : <CalendarDays className="h-3.5 w-3.5" />}
                  </span>
                  <span className="min-w-0 flex-1 truncate text-xs font-bold text-slate-700">اقدام بعدی: {nextAction.title}</span>
                  <time className="shrink-0 text-xs font-black tabular-nums text-teal-700" dir="ltr">
                    {formatTime(nextAction.at)}
                  </time>
                </p>
              ) : (
                <p className="mt-3 flex items-center gap-1.5 rounded-2xl bg-emerald-50 px-2.5 py-1.5 text-xs font-bold text-emerald-700 ring-1 ring-inset ring-emerald-100">
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  همهٔ اقدامات امروز انجام شده است.
                </p>
              )}

              {/* هشدارهای فعال به شکل خلاصه */}
              {hasAlerts && (
                <p className="mt-2.5 flex items-center gap-1.5 rounded-2xl bg-rose-50 px-2.5 py-1.5 text-[11px] font-bold text-rose-700 ring-1 ring-inset ring-rose-100">
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-rose-500" aria-hidden="true" />
                  {alertCount} هشدار فعال علائم حیاتی
                </p>
              )}

              {/* جزئیات برنامه (تاشو) */}
              {(plan.description || plan.primaryCaregiverName) && (
                <details className="group mt-3">
                  <summary className="inline-flex cursor-pointer list-none items-center gap-1 text-[11px] font-bold text-slate-500 [&::-webkit-details-marker]:hidden">
                    جزئیات برنامه
                    <ChevronLeft className="h-3.5 w-3.5 transition-transform group-open:-rotate-90" aria-hidden="true" />
                  </summary>
                  <div className="mt-2 space-y-0.5 rounded-2xl bg-slate-50 px-3 py-2 text-[11px] leading-6 text-slate-600">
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
