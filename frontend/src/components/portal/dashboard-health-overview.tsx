"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import {
  Activity,
  AlertTriangle,
  Check,
  ChevronLeft,
  HeartPulse,
  Pill,
  HeartHandshake,
  CheckCircle2,
  Utensils,
  Footprints,
  CalendarDays,
} from "lucide-react";
import { CareServiceStatus } from "@/types/service";
import { CareTaskStatus } from "@/types/care-plan";
import { DoseStatus, MedicationAdministrationOutcome, MedicationDose } from "@/types/medication";
import { CareService, Patient } from "@/types/patient";
import { patientService } from "@/services/patient.service";
import { nursePortalService } from "@/services/nurse-portal.service";
import { portalCarePlanService } from "@/services/portal-care-plan.service";
import { formatTehranDateValue } from "@/lib/tehran-date";
import { evaluateVitalAlerts } from "@/utils/vital-alerts";
import { useKardex } from "@/features/medications/hooks/useKardex";
import { cn } from "@/lib/utils";

interface DashboardHealthOverviewProps {
  patient: Patient;
}

interface CareTimelineItem {
  id: string;
  title: string;
  time: string;
  kind: "service" | "medication";
  status: "done" | "pending" | "issue";
}

const healthStatusMeta: Record<string, { label: string }> = {
  stable: { label: "پایدار" },
  recovering: { label: "در حال بهبود" },
  critical: { label: "نیازمند توجه" },
};

function getStatusLabel(status?: string | null) {
  return healthStatusMeta[(status ?? "").toLowerCase()]?.label ?? "نامشخص";
}

function getGeneralStatusLabel(status?: string | null) {
  switch ((status ?? "").toLowerCase()) {
    case "stable":
      return "خوب";
    case "recovering":
      return "در حال بهبود";
    case "critical":
      return "نیازمند توجه";
    default:
      return "نامشخص";
  }
}

function getLocalDay(value: string) {
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "" : formatTehranDateValue(date);
}

function getServiceDate(service: CareService) {
  return service.scheduledDate ?? service.startTime ?? service.performedAt;
}

function getServiceTime(service: CareService) {
  return service.scheduledStartTime ?? service.startTime ?? service.performedAt;
}

function formatTime(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "--:--"
    : new Intl.DateTimeFormat("fa-IR", {
        hour: "2-digit",
        minute: "2-digit",
        timeZone: "Asia/Tehran",
      }).format(date);
}

function getMedicationStatus(dose: MedicationDose): CareTimelineItem["status"] {
  if (dose.administrationOutcome === MedicationAdministrationOutcome.Taken) return "done";
  if (
    dose.administrationOutcome === MedicationAdministrationOutcome.Missed ||
    dose.administrationOutcome === MedicationAdministrationOutcome.SkippedByPatient
  ) {
    return "issue";
  }
  return "pending";
}

function makeTimeline(
  services: CareService[],
  doses: MedicationDose[],
  today: string
): CareTimelineItem[] {
  const serviceItems = services
    .filter((service) => service.status !== CareServiceStatus.Canceled && getLocalDay(getServiceDate(service)) === today)
    .map((service): CareTimelineItem => ({
      id: `service-${service.id}`,
      title: service.serviceTitle,
      time: getServiceTime(service),
      kind: "service",
      status: service.status === CareServiceStatus.Completed ? "done" : "pending",
    }));

  const medicationItems = doses
    .filter((dose) => dose.status !== DoseStatus.Cancelled)
    .map((dose): CareTimelineItem => ({
      id: `dose-${dose.id}`,
      title: dose.medicationName,
      time: dose.scheduledTime,
      kind: "medication",
      status: getMedicationStatus(dose),
    }));

  return [...serviceItems, ...medicationItems]
    .sort((left, right) => new Date(left.time).getTime() - new Date(right.time).getTime())
    .slice(0, 4);
}

export function DashboardHealthOverview({ patient }: DashboardHealthOverviewProps) {
  const patientId = patient.id;
  const today = formatTehranDateValue(new Date());
  const vitalsQuery = useQuery({
    queryKey: ["vitals", patientId],
    queryFn: () => patientService.getVitals(patientId),
  });
  const servicesQuery = useQuery({
    queryKey: ["patient-services", patientId],
    queryFn: () => nursePortalService.getPatientServices(patientId),
  });
  const dosesQuery = useKardex(patientId, today);
  const carePlanQuery = useQuery({
    queryKey: ["portal-care-plan"],
    queryFn: () => portalCarePlanService.getActive(),
  });

  const latestVitals = [...(vitalsQuery.data ?? [])]
    .sort((left, right) => new Date(right.measuredAt).getTime() - new Date(left.measuredAt).getTime());
  const alertCount = latestVitals.length > 0
    ? evaluateVitalAlerts(latestVitals.slice(0, 3)).length
    : 0;

  const todaysServices = (servicesQuery.data ?? []).filter(
    (service) => service.status !== CareServiceStatus.Canceled && getLocalDay(getServiceDate(service)) === today
  );
  const todaysDoses = ((dosesQuery.data ?? []) as MedicationDose[]).filter(
    (dose) => dose.status !== DoseStatus.Cancelled
  );
  const completedServices = todaysServices.filter((service) => service.status === CareServiceStatus.Completed).length;
  const completedDoses = todaysDoses.filter((dose) => dose.administrationOutcome === MedicationAdministrationOutcome.Taken).length;
  const taskCount = todaysServices.length + todaysDoses.length;
  const completedCount = completedServices + completedDoses;
  const isProgressLoading = servicesQuery.isLoading || dosesQuery.isLoading;
  const hasProgressError = servicesQuery.isError || dosesQuery.isError;
  // نوار پیشرفت از ماژول «برنامه مراقبتی» خوانده می‌شود.
  const carePlan = carePlanQuery.data ?? null;
  const carePlanProgress = carePlan ? Math.round(carePlan.progressPercent) : null;
  const carePlanTaskTotal = carePlan?.todayTasks.length ?? 0;
  const carePlanTaskDone = carePlan?.todayTasks.filter((task) => task.status === CareTaskStatus.Completed).length ?? 0;
  const statusLabel = getStatusLabel(patient.currentStatus);
  const generalStatusLabel = getGeneralStatusLabel(patient.currentStatus);

  return (
    <section className="space-y-4" aria-label="خلاصه وضعیت سلامت و برنامه روزانه">
      {/* Health status card */}
      <div className="overflow-hidden rounded-[28px] bg-gradient-to-l from-emerald-600 via-teal-600 to-teal-700 text-white shadow-[0_18px_50px_-26px_rgba(15,118,110,0.65)]">
        <div className="relative px-5 py-5 sm:px-7 sm:py-6">
          <div className="flex items-center gap-3">
            {/* Checkmark circle */}
            <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-emerald-400/40 ring-4 ring-white/15">
              <CheckCircle2 className="h-8 w-8 text-white" strokeWidth={2.5} />
            </span>
            <div className="min-w-0 flex-1">
              <h2 className="text-2xl font-black tracking-tight sm:text-3xl">وضعیت {statusLabel}</h2>
              <p className="mt-0.5 text-xs text-teal-50/80">همه چیز طبق برنامه پیش می‌رود</p>
            </div>
            {/* Heart with ECG icon */}
            <div className="relative shrink-0">
              <div className="absolute inset-0 animate-pulse rounded-full bg-emerald-400/40 blur-xl" />
              <div className="relative flex h-14 w-14 items-center justify-center rounded-full bg-white/10 ring-1 ring-white/20">
                <HeartPulse className="h-7 w-7 text-white" />
              </div>
            </div>
          </div>
        </div>

        {/* Stats white section */}
        <div className="bg-white px-3 py-4 text-slate-800 sm:px-5">
          <div className="grid grid-cols-4 gap-1">
            <div className="px-1 text-center">
              <AlertTriangle className="mx-auto h-5 w-5 text-amber-500" aria-hidden="true" />
              <p className="mt-1.5 text-[10px] text-slate-500 sm:text-xs">هشدار فعال</p>
              <p className="mt-0.5 text-lg font-black tabular-nums sm:text-xl">
                {vitalsQuery.isLoading || vitalsQuery.isError ? "—" : alertCount}
              </p>
            </div>
            <div className="border-r border-slate-100 px-1 text-center">
              <Pill className="mx-auto h-5 w-5 text-teal-600" aria-hidden="true" />
              <p className="mt-1.5 text-[10px] text-slate-500 sm:text-xs">داروهای مصرف‌شده</p>
              <p className="mt-0.5 text-lg font-black tabular-nums sm:text-xl">
                {dosesQuery.isLoading || dosesQuery.isError ? (
                  "—"
                ) : (
                  <>
                    {completedDoses}
                    <span className="text-sm font-semibold text-slate-400"> از {todaysDoses.length}</span>
                  </>
                )}
              </p>
            </div>
            <div className="border-r border-slate-100 px-1 text-center">
              <Check className="mx-auto h-5 w-5 text-emerald-600" aria-hidden="true" />
              <p className="mt-1.5 text-[10px] text-slate-500 sm:text-xs">مراقبتهای امروز</p>
              <p className="mt-0.5 text-lg font-black tabular-nums sm:text-xl">
                {isProgressLoading || hasProgressError ? (
                  "—"
                ) : (
                  <>
                    {completedCount}
                    <span className="text-sm font-semibold text-slate-400"> از {taskCount}</span>
                  </>
                )}
              </p>
            </div>
            <div className="border-r border-slate-100 px-1 text-center">
              <HeartHandshake className="mx-auto h-5 w-5 text-rose-500" aria-hidden="true" />
              <p className="mt-1.5 text-[10px] text-slate-500 sm:text-xs">وضعیت عمومی</p>
              <p className="mt-0.5 text-lg font-black tabular-nums sm:text-xl">{generalStatusLabel}</p>
            </div>
          </div>

          <div className="mt-4 border-t border-slate-100 pt-3">
            <div className="mb-2 flex items-center justify-between gap-3">
              <span className="text-xs font-bold text-slate-600">
                {carePlanQuery.isLoading
                  ? "در حال دریافت برنامه مراقبتی..."
                  : carePlanQuery.isError
                    ? "دریافت برنامه مراقبتی با مشکل روبه‌رو شد."
                    : carePlanProgress === null
                      ? "برنامه مراقبتی فعالی ثبت نشده است."
                      : `${carePlanProgress}٪ از برنامه مراقبتی امروز انجام شده است (${carePlanTaskDone} از ${carePlanTaskTotal}).`}
              </span>
              <Link
                href="/portal/care-plan"
                className="flex h-7 w-7 items-center justify-center rounded-full bg-teal-50 text-teal-700 transition hover:bg-teal-100"
                aria-label="مشاهده جزئیات برنامه مراقبتی"
              >
                <ChevronLeft className="h-4 w-4" />
              </Link>
            </div>
            <div
              className="h-2.5 overflow-hidden rounded-full bg-slate-100"
              role="progressbar"
              aria-label="پیشرفت برنامه مراقبتی امروز"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={carePlanProgress ?? 0}
            >
              <div
                className="h-full rounded-full bg-gradient-to-l from-emerald-500 to-teal-600 transition-[width] duration-500"
                style={{ width: `${carePlanProgress ?? 0}%` }}
              />
            </div>
          </div>
        </div>
      </div>

    </section>
  );
}

interface CareScheduleTimelineProps {
  patientId: number;
}

export function CareScheduleTimeline({ patientId }: CareScheduleTimelineProps) {
  const today = formatTehranDateValue(new Date());
  const servicesQuery = useQuery({
    queryKey: ["patient-services", patientId],
    queryFn: () => nursePortalService.getPatientServices(patientId),
  });
  const dosesQuery = useKardex(patientId, today);

  const isProgressLoading = servicesQuery.isLoading || dosesQuery.isLoading;
  const hasProgressError = servicesQuery.isError || dosesQuery.isError;
  const timeline = makeTimeline(
    servicesQuery.data ?? [],
    (dosesQuery.data ?? []) as MedicationDose[],
    today
  );

  return (
    <div className="rounded-[28px] border border-slate-100 bg-white p-4 shadow-sm sm:p-5">
      <div className="mb-5 flex items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-base font-black text-slate-900">
            برنامه مراقبتی امروز
            <CalendarDays className="h-5 w-5 text-teal-700" aria-hidden="true" />
          </h2>
        </div>
        <span className="inline-flex items-center rounded-full bg-amber-100 px-2.5 py-1 text-[10px] font-bold text-amber-700">
          در انتظار
        </span>
      </div>

      {isProgressLoading ? (
        <div className="space-y-3" aria-label="در حال دریافت برنامه امروز">
          <div className="h-12 animate-pulse rounded-2xl bg-slate-100" />
          <div className="h-12 animate-pulse rounded-2xl bg-slate-100" />
        </div>
      ) : hasProgressError ? (
        <div className="rounded-2xl border border-amber-100 bg-amber-50 px-4 py-3 text-sm leading-6 text-amber-900" role="status">
          دریافت برنامه امروز با مشکل روبه‌رو شد. کمی بعد دوباره تلاش کنید.
        </div>
      ) : timeline.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 px-4 py-5 text-center text-sm text-slate-500">
          برای امروز دارو یا خدمت برنامه‌ریزی‌شده‌ای ثبت نشده است.
        </div>
      ) : (
        <div className="relative">
          {/* connecting line */}
          <div className="absolute top-5 right-5 left-5 h-0.5 bg-slate-100" aria-hidden="true" />
          <ol className="relative grid grid-cols-4 gap-1">
            {timeline.map((item) => (
              <li key={item.id} className="flex flex-col items-center text-center">
                <span
                  className={cn(
                    "relative z-10 flex h-10 w-10 shrink-0 items-center justify-center rounded-full ring-4 ring-white",
                    item.status === "done"
                      ? "bg-emerald-100 text-emerald-700"
                      : item.status === "issue"
                        ? "bg-amber-100 text-amber-700"
                        : "bg-teal-100 text-teal-700"
                  )}
                >
                  {item.kind === "medication" ? (
                    <Pill className="h-4 w-4" />
                  ) : item.title.includes("غذا") || item.title.includes("صبحانه") || item.title.includes("وعده") ? (
                    <Utensils className="h-4 w-4" />
                  ) : item.title.includes("حرکت") || item.title.includes("پیاده") || item.title.includes("تمرین") ? (
                    <Footprints className="h-4 w-4" />
                  ) : item.title.includes("فشار") ? (
                    <Activity className="h-4 w-4" />
                  ) : (
                    <Activity className="h-4 w-4" />
                  )}
                </span>
                <span className="mt-2 block max-w-full truncate text-[11px] font-bold text-slate-700 sm:text-xs">
                  {item.title}
                </span>
                <time className="mt-0.5 text-[10px] font-semibold text-slate-400" dir="ltr">
                  {formatTime(item.time)}
                </time>
              </li>
            ))}
          </ol>
        </div>
      )}
    </div>
  );
}
