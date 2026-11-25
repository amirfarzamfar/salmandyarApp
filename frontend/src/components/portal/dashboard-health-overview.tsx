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
      <div className="overflow-hidden rounded-[20px] border border-slate-200 bg-[#173f40] text-white">
        <div className="relative px-5 py-5 sm:px-7 sm:py-6">
          <div className="flex items-center gap-3">
            {/* Checkmark circle */}
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white/10">
              {(patient.currentStatus ?? "").toLowerCase() === "stable"
                ? <CheckCircle2 className="h-7 w-7 text-white" />
                : (patient.currentStatus ?? "").toLowerCase() === "critical"
                  ? <AlertTriangle className="h-7 w-7 text-rose-200" />
                  : <HeartPulse className="h-7 w-7 text-white" />}
            </span>
            <div className="min-w-0 flex-1">
              <h2 className="text-xl font-bold sm:text-2xl">وضعیت {statusLabel}</h2>
              <p className="mt-1 text-sm text-teal-50">وضعیت ثبت‌شده در پرونده سلامت شما</p>
            </div>
            {/* Heart with ECG icon */}
          </div>
        </div>

        {/* Stats white section */}
        <div className="bg-white px-4 py-4 text-slate-800 sm:px-6 sm:py-5">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-xl bg-slate-50 p-3 text-center">
              <AlertTriangle className="mx-auto h-5 w-5 text-amber-500" aria-hidden="true" />
              <p className="mt-1.5 text-xs text-slate-600">هشدار فعال</p>
              <p className="mt-0.5 text-lg font-black tabular-nums sm:text-xl">
                {vitalsQuery.isLoading || vitalsQuery.isError ? "—" : alertCount}
              </p>
            </div>
            <div className="rounded-xl bg-slate-50 p-3 text-center">
              <Pill className="mx-auto h-5 w-5 text-teal-600" aria-hidden="true" />
              <p className="mt-1.5 text-xs text-slate-600">داروهای مصرف‌شده</p>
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
            <div className="rounded-xl bg-slate-50 p-3 text-center">
              <Check className="mx-auto h-5 w-5 text-emerald-600" aria-hidden="true" />
              <p className="mt-1.5 text-xs text-slate-600">مراقبتهای امروز</p>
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
            <div className="rounded-xl bg-slate-50 p-3 text-center">
              <HeartHandshake className="mx-auto h-5 w-5 text-rose-500" aria-hidden="true" />
              <p className="mt-1.5 text-xs text-slate-600">وضعیت عمومی</p>
              <p className="mt-0.5 text-lg font-black tabular-nums sm:text-xl">{generalStatusLabel}</p>
            </div>
          </div>

          <div className="mt-4 border-t border-slate-100 pt-3">
            <div className="mb-2 flex items-center justify-between gap-3">
              <span className="text-sm font-medium leading-6 text-slate-600">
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
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-700 transition hover:bg-teal-100"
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
                className="h-full rounded-full bg-teal-700 transition-[width] duration-200"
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
    <div className="rounded-[20px] border border-slate-200 bg-white p-4 sm:p-6">
      <div className="mb-5 flex items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900">
            برنامه مراقبتی امروز
            <CalendarDays className="h-5 w-5 text-teal-700" aria-hidden="true" />
          </h2>
        </div>
        <span className="inline-flex shrink-0 items-center rounded-full bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-800">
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
          <div className="absolute bottom-5 right-5 top-5 w-px bg-slate-200 sm:bottom-auto sm:left-5 sm:h-px sm:w-auto" aria-hidden="true" />
          <ol className="relative grid gap-4 sm:grid-cols-4 sm:gap-3">
            {timeline.map((item) => (
              <li key={item.id} className="flex items-center gap-3 sm:flex-col sm:text-center">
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
                <span className="min-w-0 flex-1 text-sm font-semibold leading-6 text-slate-700 sm:mt-1 sm:flex-none">
                  {item.title}
                </span>
                <time className="shrink-0 text-sm font-semibold tabular-nums text-slate-600" dateTime={item.time} dir="ltr">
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
