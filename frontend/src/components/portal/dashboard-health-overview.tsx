"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import {
  AlertTriangle,
  Check,
  ChevronLeft,
  Clock,
  HeartHandshake,
  CalendarDays,
  Pill,
  Activity,
} from "lucide-react";
import { CareTaskStatus } from "@/types/care-plan";
import { DoseStatus, MedicationAdministrationOutcome, MedicationDose } from "@/types/medication";
import { Patient } from "@/types/patient";
import { patientService } from "@/services/patient.service";
import { portalCarePlanService } from "@/services/portal-care-plan.service";
import { formatTehranDateValue } from "@/lib/tehran-date";
import { evaluateVitalAlerts } from "@/utils/vital-alerts";
import { useKardex } from "@/features/medications/hooks/useKardex";
import { cn } from "@/lib/utils";

const healthStatusMeta: Record<string, { label: string }> = {
  stable: { label: "پایدار" },
  recovering: { label: "در حال بهبود" },
  critical: { label: "نیازمند توجه" },
};

function getStatusLabel(status?: string | null) {
  return healthStatusMeta[(status ?? "").toLowerCase()]?.label ?? "نامشخص";
}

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
  const statusLabel = getStatusLabel(patient.currentStatus);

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

  return (
    <section aria-label="برنامه مراقبتی امروز">
      <div className="overflow-hidden rounded-[20px] border border-slate-200 bg-[#173f40] text-white">
        <div className="relative px-5 py-5 sm:px-7 sm:py-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white/10">
                <CalendarDays className="h-6 w-6 text-white" />
              </span>
              <div className="min-w-0">
                <h2 className="text-xl font-bold sm:text-2xl">برنامه مراقبتی امروز</h2>
                <p className="mt-1 text-sm text-teal-50">
                  وضعیت {statusLabel} · {formatTehranDateValue(new Date())}
                </p>
              </div>
            </div>
            <Link
              href="/portal/care-plan"
              className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-white/10 px-3 py-2 text-xs font-bold text-white transition hover:bg-white/20"
            >
              مشاهده برنامه کامل
              <ChevronLeft className="h-4 w-4" />
            </Link>
          </div>
        </div>

        <div className="bg-white px-4 py-4 text-slate-800 sm:px-6 sm:py-5">
          {carePlanQuery.isPending ? (
            <div className="space-y-3">
              <div className="h-16 animate-pulse rounded-2xl bg-slate-100" />
              <div className="h-10 animate-pulse rounded-2xl bg-slate-100" />
            </div>
          ) : carePlanQuery.isError ? (
            <div className="rounded-2xl border border-amber-100 bg-amber-50 px-4 py-3 text-sm leading-6 text-amber-900" role="status">
              دریافت برنامه مراقبتی با مشکل روبه‌رو شد. کمی بعد دوباره تلاش کنید.
            </div>
          ) : !plan ? (
            <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 px-4 py-6 text-center">
              <HeartHandshake className="mx-auto mb-2 h-7 w-7 text-slate-300" />
              <p className="text-sm font-bold text-slate-700">برنامه مراقبتی فعالی برای شما ثبت نشده است</p>
              <p className="mt-1 text-xs leading-6 text-slate-500">پس از تنظیم برنامه توسط تیم مراقبت، در همین کارت نمایش داده می‌شود.</p>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="rounded-xl bg-slate-50 p-3 text-center">
                  <Check className="mx-auto h-5 w-5 text-emerald-600" aria-hidden="true" />
                  <p className="mt-1.5 text-xs text-slate-600">اقدامات انجام‌شده</p>
                  <p className="mt-0.5 text-lg font-black tabular-nums sm:text-xl">
                    {done}
                    <span className="text-sm font-semibold text-slate-400"> از {total}</span>
                  </p>
                </div>
                <div className="rounded-xl bg-slate-50 p-3 text-center">
                  <Activity className="mx-auto h-5 w-5 text-teal-600" aria-hidden="true" />
                  <p className="mt-1.5 text-xs text-slate-600">درصد پیشرفت</p>
                  <p className="mt-0.5 text-lg font-black tabular-nums sm:text-xl">{progress}٪</p>
                </div>
                <div className="rounded-xl bg-slate-50 p-3 text-center">
                  <AlertTriangle className={cn("mx-auto h-5 w-5", hasAlerts ? "text-rose-500" : "text-amber-500")} aria-hidden="true" />
                  <p className="mt-1.5 text-xs text-slate-600">هشدار فعال</p>
                  <p className="mt-0.5 text-lg font-black tabular-nums sm:text-xl">{alertsLoading ? "—" : alertCount}</p>
                </div>
                <div className="rounded-xl bg-slate-50 p-3 text-center">
                  <Clock className="mx-auto h-5 w-5 text-sky-600" aria-hidden="true" />
                  <p className="mt-1.5 text-xs text-slate-600">اقدام بعدی</p>
                  <p className="mt-0.5 truncate text-sm font-bold text-slate-800" dir="ltr">
                    {nextAction ? formatTime(nextAction.at) : "—"}
                  </p>
                </div>
              </div>

              <div className="mt-4 rounded-2xl border border-teal-100 bg-teal-50/60 p-3">
                <p className="text-[11px] font-bold text-teal-800">نزدیک‌ترین اقدام بعدی</p>
                {nextAction ? (
                  <p className="mt-1 flex items-center gap-2 text-sm font-bold text-slate-800">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white text-teal-700">
                      {nextAction.kind === "medication" ? <Pill className="h-4 w-4" /> : <CalendarDays className="h-4 w-4" />}
                    </span>
                    <span className="min-w-0 flex-1 truncate">{nextAction.title}</span>
                    <time className="shrink-0 text-xs font-black tabular-nums text-teal-800" dir="ltr">
                      {formatTime(nextAction.at)}
                    </time>
                  </p>
                ) : (
                  <p className="mt-1 text-sm font-semibold text-teal-800">همهٔ اقدامات امروز انجام شده است.</p>
                )}
              </div>

              <div className="mt-4 border-t border-slate-100 pt-3">
                <div className="mb-2 flex items-center justify-between gap-3">
                  <span className="text-sm font-medium leading-6 text-slate-600">
                    {done} از {total} اقدام امروز انجام شده است.
                  </span>
                </div>
                <div
                  className="h-2.5 overflow-hidden rounded-full bg-slate-100"
                  role="progressbar"
                  aria-label="پیشرفت برنامه مراقبتی امروز"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={progress}
                >
                  <div className="h-full rounded-full bg-teal-700 transition-[width] duration-200" style={{ width: `${progress}%` }} />
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
