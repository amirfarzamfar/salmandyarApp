"use client";

import { type ComponentType, useMemo, useState } from "react";
import { PortalCard } from "./ui/portal-card";
import { Activity, Heart, Thermometer, Droplet, RefreshCw, AlertTriangle, CheckCircle2, X } from "lucide-react";
import { AreaChart, Area, ResponsiveContainer } from "recharts";
import { motion } from "framer-motion";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { patientService } from "@/services/patient.service";
import { formatDistanceToNow } from "date-fns";
import { faIR } from "date-fns/locale";
import { toast } from "react-hot-toast";
import { evaluateVitalAlerts, getVitalDisplayStatus, getVitalStatusMeta } from "@/utils/vital-alerts";
import { evaluateBloodSugar } from "@/utils/blood-sugar";
import { VitalSign, VitalSignAlert } from "@/types/patient";
import { getVitalAcknowledgementErrorMessage, normalizePatientAcknowledgementNote } from "@/utils/vital-acknowledgement";
import { cn } from "@/lib/utils";

// Helper to generate chart data from history
type VitalChartKey = keyof Pick<VitalSign, "systolicBloodPressure" | "pulseRate" | "oxygenSaturation" | "bodyTemperature" | "bloodSugar">;

const getChartData = (vitals: VitalSign[], key: VitalChartKey, limit = 10) => {
  if (!vitals || vitals.length === 0) return Array(10).fill({ value: 0 });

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
  accent: string;
  iconClassName: string;
  strokeColor: string;
  statusLabel: string;
  data: Array<{ value: number | null }>;
  statusClassName: string;
  subtitle?: string;
}

const VitalCard = ({
  title,
  value,
  unit,
  icon: Icon,
  accent,
  iconClassName,
  strokeColor,
  statusLabel,
  data,
  statusClassName,
  subtitle,
}: VitalCardProps) => {
  return (
    <motion.div
      whileHover={{ y: -3 }}
      className="relative overflow-hidden rounded-2xl border border-slate-100 bg-white p-3.5 shadow-sm transition-shadow duration-300 hover:shadow-md sm:p-4"
    >
      <div className={cn("absolute inset-x-0 top-0 h-1 bg-gradient-to-r opacity-90", accent)} />

      <div className="mb-3 flex items-start justify-between">
        <div className={cn("flex h-10 w-10 items-center justify-center rounded-xl", iconClassName)}>
          <Icon className="h-5 w-5" strokeWidth={1.8} />
        </div>
        <span className={cn("rounded-full border px-2 py-0.5 text-[10px] font-bold sm:text-[11px]", statusClassName)}>
          {statusLabel}
        </span>
      </div>

      <div className="space-y-1">
        <span className="block text-[11px] font-bold tracking-wide text-slate-400 sm:text-xs">{title}</span>
        <div className="flex items-end gap-1">
          <span className="text-xl font-black leading-none text-slate-800 sm:text-2xl">{value}</span>
          <span className="mb-0.5 text-[11px] font-bold text-slate-400 sm:text-xs">{unit}</span>
        </div>
        {subtitle ? <span className="block text-[10px] font-medium text-slate-400">{subtitle}</span> : null}
      </div>

      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-12 opacity-15">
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
    </motion.div>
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
  // #region debug-point C:portal-health-mount
  useMemo(() => {
    fetch("http://127.0.0.1:7777/event", {
      method: "POST",
      body: JSON.stringify({
        sessionId: "vitals-realtime-sync",
        runId: "pre-fix",
        hypothesisId: "C",
        location: "health-snapshot:mount",
        msg: "[DEBUG] Portal health snapshot mounted",
        data: { patientId },
        ts: Date.now()
      })
    }).catch(() => {});
    return null;
  }, [patientId]);
  // #endregion
  const { data: vitals, isLoading } = useQuery({
    queryKey: ["vitals", patientId],
    queryFn: async () => {
      // #region debug-point C:portal-vitals-fetch
      fetch("http://127.0.0.1:7777/event", {
        method: "POST",
        body: JSON.stringify({
          sessionId: "vitals-realtime-sync",
          runId: "pre-fix",
          hypothesisId: "C",
          location: "health-snapshot:queryFn",
          msg: "[DEBUG] Portal health snapshot fetching vitals",
          data: { patientId },
          ts: Date.now()
        })
      }).catch(() => {});
      // #endregion
      return patientService.getVitals(patientId);
    },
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
  const lastUpdate = latestVital
    ? formatDistanceToNow(new Date(latestVital.recordedAt), { addSuffix: true, locale: faIR })
    : "نامشخص";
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
      <div className="relative z-1 mb-8 space-y-4">
        <div className="flex items-center justify-between px-2">
          <div className="h-6 w-32 animate-pulse rounded bg-gray-200"></div>
          <div className="h-4 w-24 animate-pulse rounded bg-gray-200"></div>
        </div>
        <div className="grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-5">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-32 animate-pulse rounded-2xl bg-gray-100 md:h-40"></div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="relative z-1 mb-8 space-y-4">
      <div className="flex items-center justify-between px-1">
        <h2 className="flex items-center gap-2 text-base font-black text-slate-800 md:text-lg">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-teal-50 text-teal-600">
            <Activity size={18} />
          </span>
          وضعیت سلامت شما
        </h2>
        <div className="flex items-center gap-1 text-[10px] text-gray-400 md:text-xs">
          <RefreshCw className="h-3 w-3" />
          <span>بروزرسانی: {lastUpdate}</span>
        </div>
      </div>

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

      <div className="grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-5">
        <VitalCard
          title="فشار خون"
          value={latestVital ? `${latestVital.systolicBloodPressure}/${latestVital.diastolicBloodPressure}` : "--/--"}
          unit="mmHg"
          icon={Activity}
          accent="from-blue-500 to-blue-600"
          iconClassName="bg-blue-50 text-blue-600"
          strokeColor="#3b82f6"
          statusClassName={getVitalStatusMeta(getVitalDisplayStatus(bloodPressureAlerts)).badgeClassName}
          statusLabel={getTrendLabel(bloodPressureAlerts, "نرمال")}
          data={getChartData(sortedVitals, "systolicBloodPressure")}
        />
        <VitalCard
          title="ضربان قلب"
          value={latestVital ? latestVital.pulseRate : "--"}
          unit="bpm"
          icon={Heart}
          accent="from-rose-500 to-rose-600"
          iconClassName="bg-rose-50 text-rose-600"
          strokeColor="#f43f5e"
          statusClassName={getVitalStatusMeta(getVitalDisplayStatus(pulseAlerts)).badgeClassName}
          statusLabel={getTrendLabel(pulseAlerts, "نرمال")}
          data={getChartData(sortedVitals, "pulseRate")}
        />
        <VitalCard
          title="اکسیژن خون"
          value={latestVital ? latestVital.oxygenSaturation : "--"}
          unit="%"
          icon={Droplet}
          accent="from-sky-500 to-sky-600"
          iconClassName="bg-sky-50 text-sky-600"
          strokeColor="#0ea5e9"
          statusClassName={getVitalStatusMeta(getVitalDisplayStatus(oxygenAlerts)).badgeClassName}
          statusLabel={getTrendLabel(oxygenAlerts, "نرمال")}
          data={getChartData(sortedVitals, "oxygenSaturation")}
        />
        <VitalCard
          title="دما"
          value={latestVital ? latestVital.bodyTemperature : "--"}
          unit="°C"
          icon={Thermometer}
          accent="from-orange-500 to-orange-600"
          iconClassName="bg-orange-50 text-orange-600"
          strokeColor="#f97316"
          statusClassName={getVitalStatusMeta(getVitalDisplayStatus(temperatureAlerts)).badgeClassName}
          statusLabel={getTrendLabel(temperatureAlerts, "نرمال")}
          data={getChartData(sortedVitals, "bodyTemperature")}
        />
        <VitalCard
          title="قند خون"
          value={latestVital?.bloodSugar == null ? "ثبت نشده" : latestVital.bloodSugar}
          unit="mg/dL"
          icon={Droplet}
          accent="from-amber-500 to-amber-600"
          iconClassName="bg-amber-50 text-amber-600"
          strokeColor="#f59e0b"
          subtitle={bloodSugarEvaluation?.measurementLabel}
          statusClassName={latestVital?.bloodSugar == null ? "bg-gray-100 text-gray-500 border-gray-200" : bloodSugarEvaluation?.statusMeta.badgeClassName ?? "bg-gray-100 text-gray-500 border-gray-200"}
          statusLabel={latestVital?.bloodSugar == null ? "ثبت نشده" : bloodSugarEvaluation?.statusMeta.label ?? "ثبت شده"}
          data={getChartData(sortedVitals, "bloodSugar")}
        />
      </div>
    </div>
  );
}
