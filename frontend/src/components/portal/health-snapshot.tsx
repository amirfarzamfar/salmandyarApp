"use client";

import { type ComponentType, useMemo, useState } from "react";
import Link from "next/link";
import { PortalCard } from "./ui/portal-card";
import { Activity, Heart, Thermometer, Droplet, AlertTriangle, CheckCircle2, X, ChevronLeft } from "lucide-react";
import { AreaChart, Area, ResponsiveContainer } from "recharts";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { patientService } from "@/services/patient.service";
import { toast } from "react-hot-toast";
import { evaluateVitalAlerts, getVitalDisplayStatus, getVitalStatusMeta } from "@/utils/vital-alerts";
import { evaluateBloodSugar } from "@/utils/blood-sugar";
import { VitalSign, VitalSignAlert } from "@/types/patient";
import { getVitalAcknowledgementErrorMessage, normalizePatientAcknowledgementNote } from "@/utils/vital-acknowledgement";
import { cn } from "@/lib/utils";

// Helper to generate chart data from history
type VitalChartKey = keyof Pick<VitalSign, "systolicBloodPressure" | "pulseRate" | "oxygenSaturation" | "bodyTemperature" | "bloodSugar">;

const getChartData = (vitals: VitalSign[], key: VitalChartKey, limit = 10) => {
  if (!vitals || vitals.length === 0) return [];

  // Sort by date ascending
  const sorted = [...vitals].sort((a, b) => new Date(a.recordedAt).getTime() - new Date(b.recordedAt).getTime());
  // Take last N
  const slice = sorted.slice(-limit);

  return slice.map(v => {
    const raw = v[key];
    return { value: typeof raw === "number" ? raw : null };
  });
};

interface VitalCardProps {
  title: string;
  value: string | number;
  unit: string;
  icon: ComponentType<{ className?: string; strokeWidth?: number | string }>;
  iconClassName: string;
  cardClassName: string;
  strokeColor: string;
  statusLabel: string;
  data: Array<{ value: number | null }>;
  statusClassName: string;
  hideBottomChart?: boolean;
  className?: string;
}

const VitalCard = ({
  title,
  value,
  unit,
  icon: Icon,
  iconClassName,
  cardClassName,
  strokeColor,
  statusLabel,
  data,
  statusClassName,
  hideBottomChart,
  className,
}: VitalCardProps) => {
  return (
    <Link href="/portal/vitals" className={cn("block h-full rounded-2xl focus-visible:outline-teal-600", className)}>
      <div
        className={cn(
          "relative h-full overflow-hidden rounded-2xl border p-4 transition-colors hover:border-teal-300 sm:p-5",
          cardClassName
        )}
      >
        <div className="flex flex-col items-start">
          <div className={cn("flex h-11 w-11 items-center justify-center rounded-full", iconClassName)}>
            <Icon className="h-5 w-5" strokeWidth={1.8} />
          </div>

          <span className="mt-3 block text-sm font-semibold text-slate-600">{title}</span>

          <div className="mt-2 flex flex-wrap items-baseline gap-1.5" dir="ltr">
            <span className="text-2xl font-bold leading-none tabular-nums text-slate-900 sm:text-[28px]">{value}</span>
            <span className="text-xs font-medium text-slate-600">{unit}</span>
          </div>

          <span
            className={cn(
              "mt-3 inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs font-medium",
              statusClassName
            )}
          >
            {["خطرناک", "غیرنرمال"].includes(statusLabel)
              ? <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
              : statusLabel !== "ثبت نشده" && <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />}
            {statusLabel}
          </span>
        </div>

        {!hideBottomChart && data.length > 0 && (
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-8 opacity-10">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data}>
                <defs>
                  <linearGradient id={`gradient-${title}`} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={strokeColor} stopOpacity={0.8} />
                    <stop offset="95%" stopColor={strokeColor} stopOpacity={0} />
                  </linearGradient>
                </defs>
                <Area
                  type="monotone"
                  dataKey="value"
                  stroke={strokeColor}
                  fill={`url(#gradient-${title})`}
                  strokeWidth={3}
                  dot={false}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </Link>
  );
};

interface HealthSnapshotProps {
  patientId: number;
}

export function HealthSnapshot({ patientId }: HealthSnapshotProps) {
  const queryClient = useQueryClient();
  const [ackNote, setAckNote] = useState("");
  const [dismissedAlertKey, setDismissedAlertKey] = useState(() => {
    if (typeof window === "undefined") {
      return "";
    }

    return window.sessionStorage.getItem(`portal-vital-alert-dismissed:${patientId}`) ?? "";
  });
  const { data: vitals, isLoading, isError } = useQuery({
    queryKey: ["vitals", patientId],
    queryFn: () => patientService.getVitals(patientId),
  });

  const acknowledgeMutation = useMutation({
    mutationFn: ({ vitalSignId, note }: { vitalSignId: number; note: string }) =>
      patientService.acknowledgeVitalSign(patientId, vitalSignId, note),
    onSuccess: () => {
      toast.success("تایید مشاهده هشدار ثبت شد.");
      setAckNote("");
      void queryClient.invalidateQueries({ queryKey: ["vitals", patientId] });
    },
    onError: (error) => {
      console.error("Acknowledge vital sign failed", error);
      toast.error(getVitalAcknowledgementErrorMessage(error), { duration: 7000 });
    },
  });

  const sortedVitals = useMemo(
    () => (vitals ? [...vitals].sort((a, b) => new Date(b.measuredAt).getTime() - new Date(a.measuredAt).getTime()) : []),
    [vitals]
  );

  const latestVital = sortedVitals[0] ?? null;
  const latestAlerts = useMemo(
    () => (sortedVitals.length > 0 ? evaluateVitalAlerts(sortedVitals.slice(0, 3)) : []),
    [sortedVitals]
  );
  const latestAlertKey = useMemo(
    () => (latestVital && latestAlerts.length > 0 ? `${latestVital.id}:${latestAlerts.map((alert) => `${alert.code}-${alert.severity}`).join("|")}` : ""),
    [latestAlerts, latestVital]
  );
  const latestStatusMeta = getVitalStatusMeta(getVitalDisplayStatus(latestAlerts));
  const acknowledgementPending = Boolean(latestVital && latestAlerts.length > 0 && !latestVital.patientAcknowledgedAt);
  const normalizedAcknowledgementNote = normalizePatientAcknowledgementNote(latestVital?.patientAcknowledgementNote);
  const filterAlerts = (predicate: (alert: VitalSignAlert) => boolean) => latestAlerts.filter(predicate);
  const getTrendLabel = (alerts: VitalSignAlert[], fallback: string) => {
    if (alerts.some((alert) => alert.severity === "Critical")) return "خطرناک";
    if (alerts.length > 0) return "غیرنرمال";
    return fallback;
  };

  const bloodPressureAlerts = filterAlerts((alert) => ["SBP", "DBP", "MAP"].some((code) => alert.code.startsWith(code)));
  const pulseAlerts = filterAlerts((alert) => alert.code.startsWith("PR") || alert.code.startsWith("PULSE"));
  const oxygenAlerts = filterAlerts((alert) => alert.code.startsWith("SPO2"));
  const temperatureAlerts = filterAlerts((alert) => alert.code.startsWith("TEMP"));
  const bloodSugarEvaluation = evaluateBloodSugar(latestVital?.bloodSugar, latestVital?.bloodSugarMeasurementType);
  const showInlineAlert = Boolean(latestAlertKey) && dismissedAlertKey !== latestAlertKey;

  const handleDismissAlert = () => {
    if (!latestAlertKey || typeof window === "undefined") {
      return;
    }

    window.sessionStorage.setItem(`portal-vital-alert-dismissed:${patientId}`, latestAlertKey);
    setDismissedAlertKey(latestAlertKey);
  };

  if (isLoading) {
    return (
      <div className="relative space-y-4">
        <div className="flex items-center justify-between px-2">
          <div className="h-6 w-32 animate-pulse rounded bg-gray-200"></div>
          <div className="h-4 w-24 animate-pulse rounded bg-gray-200"></div>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 md:gap-4 lg:grid-cols-5">
          {[1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="h-32 animate-pulse rounded-2xl bg-gray-100 md:h-40"></div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="relative space-y-4">
      <div className="flex items-center justify-between px-1">
        <h2 className="flex items-center gap-2 text-base font-black text-slate-800 md:text-lg">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-teal-50 text-teal-600">
            <Activity size={18} />
          </span>
          علائم حیاتی
        </h2>
        <Link
          href="/portal/vitals"
          className="inline-flex min-h-11 items-center gap-1 rounded-xl bg-white px-3 py-2 text-xs font-bold text-teal-700 transition hover:bg-teal-50"
        >
          مشاهده جزئیات
          <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </div>
      {isError && (
        <div role="status" className="rounded-2xl border border-amber-100 bg-amber-50 px-4 py-3 text-sm leading-6 text-amber-900">
          دریافت آخرین علائم حیاتی با مشکل روبه‌رو شد. کمی بعد دوباره تلاش کنید.
        </div>
      )}

      {showInlineAlert && latestVital && latestAlerts.length > 0 && (
        <PortalCard className={`relative overflow-hidden border ${latestStatusMeta.cardClassName}`}>
          <div className={cn("absolute inset-x-0 top-0 h-1 bg-gradient-to-r",
            getVitalDisplayStatus(latestAlerts) === "critical" ? "from-rose-500 to-red-500" : "from-amber-400 to-orange-500")}
          />
          <button
            type="button"
            onClick={handleDismissAlert}
            aria-label="پنهان کردن هشدار"
            className="absolute left-3 top-3 z-20 inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/70 bg-white/95 text-gray-500 shadow-sm transition hover:text-gray-800"
          >
            <X className="h-4 w-4" />
          </button>
          <div className="space-y-4 p-4 sm:p-5">
            <div className="flex items-start gap-3 pl-10 sm:pl-12">
              <span className={cn("mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/70", latestStatusMeta.accentClassName)}>
                <AlertTriangle className="h-5 w-5" />
              </span>
              <div className="space-y-1">
                <div className="font-black text-gray-900">
                  وضعیت آخرین ثبت علائم حیاتی: {latestStatusMeta.label}
                </div>
                <div className="text-sm text-gray-700">
                  {latestAlerts.map((alert) => alert.message).join("، ")}
                </div>
                <div className="text-xs text-gray-500">
                  اگر این هشدار را دیده‌اید، لطفا اقدام انجام‌شده را ثبت کنید. بعداً هم از بخش اعلان‌ها در زنگوله قابل مشاهده است.
                </div>
              </div>
            </div>

            {acknowledgementPending ? (
              <div className="space-y-3 rounded-2xl bg-white/70 p-3">
                <textarea
                  value={ackNote}
                  onChange={(event) => setAckNote(event.target.value)}
                  rows={3}
                  className="w-full rounded-2xl border border-gray-200 px-3 py-2 text-sm outline-none focus:border-medical-400 focus:ring-2 focus:ring-medical-100"
                  placeholder="مثلا با پرستار تماس گرفتم، استراحت کردم یا اکسیژن را بررسی کردم."
                />
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <span className="text-xs text-gray-500">اقدام انجام‌شده را کوتاه و شفاف ثبت کنید.</span>
                  <button
                    type="button"
                    onClick={() => latestVital && acknowledgeMutation.mutate({ vitalSignId: latestVital.id, note: ackNote })}
                    disabled={ackNote.trim().length === 0 || acknowledgeMutation.isPending}
                    className="inline-flex w-full items-center justify-center rounded-xl bg-medical-600 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-medical-700 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
                  >
                    {acknowledgeMutation.isPending ? "در حال ثبت..." : "تایید مشاهده و ثبت اقدام"}
                  </button>
                </div>
              </div>
            ) : normalizedAcknowledgementNote ? (
              <div className="flex items-start gap-3 rounded-2xl bg-white/70 p-3">
                <CheckCircle2 className="mt-0.5 h-5 w-5 text-emerald-600" />
                <div className="space-y-1 text-sm text-gray-700">
                  <div className="font-bold text-gray-900">تایید مشاهده ثبت شده است</div>
                  <div>{normalizedAcknowledgementNote}</div>
                  <div className="text-xs text-gray-500">
                    {latestVital.patientAcknowledgedByName ? `ثبت توسط ${latestVital.patientAcknowledgedByName}` : "ثبت توسط بیمار"}
                    {latestVital.patientAcknowledgedAt
                      ? ` در ${new Date(latestVital.patientAcknowledgedAt).toLocaleString("fa-IR")}`
                      : ""}
                  </div>
                </div>
              </div>
            ) : null}
          </div>
        </PortalCard>
      )}

      <div
        className={cn(
          "grid grid-cols-2 gap-3 sm:grid-cols-4 md:gap-4",
          latestVital?.bloodSugar != null ? "lg:grid-cols-5" : "lg:grid-cols-4"
        )}
      >
        <VitalCard
          title="دمای بدن"
          value={latestVital ? latestVital.bodyTemperature : "--"}
          unit="°C"
          icon={Thermometer}
          iconClassName="bg-sky-100 text-sky-700"
          cardClassName="border-slate-200 bg-white"
          strokeColor="#0ea5e9"
          statusClassName={latestVital ? getVitalStatusMeta(getVitalDisplayStatus(temperatureAlerts)).badgeClassName : "border-slate-200 bg-slate-50 text-slate-600"}
          statusLabel={latestVital ? getTrendLabel(temperatureAlerts, "طبیعی") : "ثبت نشده"}
          data={getChartData(sortedVitals, "bodyTemperature")}
          hideBottomChart
        />
        <VitalCard
          title="اکسیژن خون"
          value={latestVital ? latestVital.oxygenSaturation : "--"}
          unit="%"
          icon={Droplet}
          iconClassName="bg-violet-100 text-violet-700"
          cardClassName="border-slate-200 bg-white"
          strokeColor="#8b5cf6"
          statusClassName={latestVital ? getVitalStatusMeta(getVitalDisplayStatus(oxygenAlerts)).badgeClassName : "border-slate-200 bg-slate-50 text-slate-600"}
          statusLabel={latestVital ? getTrendLabel(oxygenAlerts, "طبیعی") : "ثبت نشده"}
          data={getChartData(sortedVitals, "oxygenSaturation")}
          hideBottomChart
        />
        <VitalCard
          title="ضربان قلب"
          value={latestVital ? latestVital.pulseRate : "--"}
          unit="BPM"
          icon={Heart}
          iconClassName="bg-rose-100 text-rose-700"
          cardClassName="border-slate-200 bg-white"
          strokeColor="#f43f5e"
          statusClassName={latestVital ? getVitalStatusMeta(getVitalDisplayStatus(pulseAlerts)).badgeClassName : "border-slate-200 bg-slate-50 text-slate-600"}
          statusLabel={latestVital ? getTrendLabel(pulseAlerts, "طبیعی") : "ثبت نشده"}
          data={getChartData(sortedVitals, "pulseRate")}
          hideBottomChart
        />
        <VitalCard
          title="فشار خون"
          value={latestVital ? `${latestVital.systolicBloodPressure}/${latestVital.diastolicBloodPressure}` : "--/--"}
          unit="mmHg"
          icon={Activity}
          iconClassName="bg-teal-100 text-teal-700"
          cardClassName="border-slate-200 bg-white"
          strokeColor="#14b8a6"
          statusClassName={latestVital ? getVitalStatusMeta(getVitalDisplayStatus(bloodPressureAlerts)).badgeClassName : "border-slate-200 bg-slate-50 text-slate-600"}
          statusLabel={latestVital ? getTrendLabel(bloodPressureAlerts, "طبیعی") : "ثبت نشده"}
          data={getChartData(sortedVitals, "systolicBloodPressure")}
          hideBottomChart
        />
        {/* کارت قند خون: هم‌ردیف با سایر کارت‌ها؛ در موبایل/تبلت عرض باقی‌ماندهٔ ردیف را پر می‌کند */}
        {latestVital?.bloodSugar != null && (
          <VitalCard
            title="قند خون"
            value={latestVital.bloodSugar}
            unit="mg/dL"
            icon={Droplet}
            iconClassName="bg-amber-100 text-amber-700"
            cardClassName="border-slate-200 bg-white"
            strokeColor="#f59e0b"
            statusClassName={bloodSugarEvaluation?.statusMeta.badgeClassName ?? "bg-gray-100 text-gray-500 border-gray-200"}
            statusLabel={bloodSugarEvaluation?.statusMeta.label ?? "طبیعی"}
            data={getChartData(sortedVitals, "bloodSugar")}
            hideBottomChart
            className="col-span-2 sm:col-span-4 lg:col-span-1"
          />
        )}
      </div>
    </div>
  );
}
