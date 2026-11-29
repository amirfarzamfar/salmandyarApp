"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import {
  Activity,
  AlertTriangle,
  BarChart2,
  Clock,
  Plus,
  X,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { nursePortalService } from "@/services/nurse-portal.service";
import { toast } from "react-hot-toast";
import { VitalsChart } from "./vitals-chart";
import { NurseVitalSignsForm } from "./vital-signs-form";
import { NurseVitalSignsList } from "./vital-signs-list";
import { VitalRangeFilter, useVitalRange } from "@/components/vitals/vital-range-filter";
import {
  VITAL_RANGE_PRESET_OPTIONS,
  filterVitalsByRange,
  formatVitalAxisLabel,
  formatVitalRange,
  shouldShowVitalDate,
} from "@/utils/vital-range";
import { VitalSign, CareLevel } from "@/types/patient";
import { evaluateVitalAlerts } from "@/utils/vital-alerts";
import {
  createHubConnection,
  isRealtimeEnabled,
  reportSignalRError,
  stopHubConnectionSafely,
} from "@/lib/network";
import { ClinicalPanel } from "@/components/nurse-portal/ui/clinical-panel";
import { ClinicalStatusBadge } from "@/components/nurse-portal/ui/clinical-status-badge";
import { ClinicalEmptyState } from "@/components/nurse-portal/ui/clinical-states";
import { cn } from "@/lib/utils";

interface Props {
  patientId: number;
  careLevel?: CareLevel;
}

export function VitalsManager({ patientId, careLevel = CareLevel.Level2 }: Props) {
  const [isAdding, setIsAdding] = useState(false);
  const [showCharts, setShowCharts] = useState(true);
  const [vitals, setVitals] = useState<VitalSign[]>([]);
  const [nextDue, setNextDue] = useState<Date | null>(null);
  const [now, setNow] = useState(new Date());
  const [dismissedAlertKey, setDismissedAlertKey] = useState<string | null>(null);
  const { preset, range, selectPreset, selectCustomRange } = useVitalRange("month");
  const alerts = useMemo(() => evaluateVitalAlerts(vitals), [vitals]);
  const alertKey = useMemo(() => alerts.map((a) => `${a.code}:${a.severity}`).join("|"), [alerts]);
  const showAlertBanner = alerts.length > 0 && dismissedAlertKey !== alertKey;
  const hasCriticalAlert = alerts.some((a) => a.severity === "Critical");

  // Live timer
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 60000);
    return () => clearInterval(timer);
  }, []);

  const fetchVitals = useCallback(async () => {
    try {
      const data = await nursePortalService.getPatientVitals(patientId);
      const sorted = data.sort((a, b) => new Date(b.measuredAt).getTime() - new Date(a.measuredAt).getTime());
      setVitals(sorted);
    } catch (error) {
      console.error(error);
      toast.error("خطا در دریافت علائم حیاتی");
    }
  }, [patientId]);

  useEffect(() => {
    fetchVitals();
  }, [fetchVitals]);

  useEffect(() => {
    if (!patientId || !isRealtimeEnabled()) return;

    const connection = createHubConnection({ hubPath: "/serviceHub" });
    let isActive = true;
    let startPromise: Promise<void> | null = null;

    const startConnection = async () => {
      try {
        startPromise = connection.start();
        await startPromise;
        if (!isActive) {
          await stopHubConnectionSafely(connection);
          return;
        }

        await connection.invoke("JoinPatientGroup", patientId.toString());
        connection.on("ReceiveVitalUpdate", () => {
          fetchVitals();
        });
      } catch (err) {
        if (isActive) {
          reportSignalRError("SignalR vital connection error", err);
        }
      } finally {
        startPromise = null;
      }
    };

    void startConnection();

    return () => {
      isActive = false;
      connection.off("ReceiveVitalUpdate");
      void stopHubConnectionSafely(connection, startPromise);
    };
  }, [patientId, fetchVitals]);

  // Calculate Next Due
  useEffect(() => {
    if (vitals.length === 0) {
      setNextDue(null);
      return;
    }

    const sortedVitals = [...vitals].sort((a, b) => new Date(a.measuredAt).getTime() - new Date(b.measuredAt).getTime());
    const anchorTime = new Date(sortedVitals[0].measuredAt);
    const intervalMs = careLevel * 60 * 60 * 1000;
    const lastMeasured = new Date(sortedVitals[sortedVitals.length - 1].measuredAt).getTime();
    const timeSinceAnchor = lastMeasured - anchorTime.getTime();
    const slotsPassed = Math.floor(timeSinceAnchor / intervalMs);
    const nextSlot = anchorTime.getTime() + (slotsPassed + 1) * intervalMs;

    setNextDue(new Date(nextSlot));
  }, [vitals, careLevel]);

  // Chart data filtered by the selected Persian date range
  const rangedVitals = filterVitalsByRange(vitals, range, (v) => v.measuredAt);
  const showDate = shouldShowVitalDate(range);
  const rangeLabel =
    preset === "custom"
      ? formatVitalRange(range)
      : VITAL_RANGE_PRESET_OPTIONS.find((option) => option.id === preset)?.label ?? "";

  const chartData = [...rangedVitals].reverse().map((v) => ({
    date: formatVitalAxisLabel(v.measuredAt, showDate),
    systolic: v.systolicBloodPressure,
    diastolic: v.diastolicBloodPressure,
    pulse: v.pulseRate,
    o2: v.oxygenSaturation,
    temp: v.bodyTemperature,
    bloodSugar: v.bloodSugar ?? null,
  }));

  const nextDueTone = (() => {
    if (!nextDue) return "neutral" as const;
    const diff = nextDue.getTime() - now.getTime();
    if (diff < 0) return "critical" as const;
    if (diff < 3600000) return "warning" as const;
    return "normal" as const;
  })();

  const nextDueText = (() => {
    if (!nextDue) return "ثبتی انجام نشده";
    const diff = nextDue.getTime() - now.getTime();
    const hours = Math.floor(Math.abs(diff) / (1000 * 60 * 60));
    const mins = Math.floor((Math.abs(diff) % (1000 * 60 * 60)) / (1000 * 60));
    if (diff < 0) return `تأخیر ${hours} ساعت و ${mins} دقیقه`;
    if (diff < 3600000) return `زمان باقی‌مانده ${mins} دقیقه`;
    return `نوبت بعدی ${hours} ساعت دیگر`;
  })();

  return (
    <div className="space-y-4">
      {showAlertBanner ? (
        <div
          className={cn(
            "rounded-2xl border p-4",
            hasCriticalAlert ? "border-rose-200 bg-rose-50" : "border-amber-200 bg-amber-50"
          )}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-2">
              <AlertTriangle
                className={cn("mt-0.5 h-5 w-5 shrink-0", hasCriticalAlert ? "text-rose-600" : "text-amber-600")}
                aria-hidden="true"
              />
              <div>
                <p className={cn("text-sm font-black", hasCriticalAlert ? "text-rose-800" : "text-amber-800")}>
                  هشدار علائم حیاتی
                </p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {alerts.slice(0, 6).map((a) => (
                    <ClinicalStatusBadge
                      key={a.code}
                      tone={a.severity === "Critical" ? "critical" : "warning"}
                      size="sm"
                    >
                      {a.title}
                    </ClinicalStatusBadge>
                  ))}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setDismissedAlertKey(alertKey)}
              aria-label="بستن هشدار"
              className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-white/70 text-clinical-muted transition-colors hover:bg-white"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      ) : null}

      {/* Header / actions */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="flex items-center gap-2 text-base font-black text-clinical-ink">
            <Activity className="h-5 w-5 text-medical-500" aria-hidden="true" />
            علائم حیاتی
          </h2>
          <div className="mt-1.5 flex items-center gap-2">
            <ClinicalStatusBadge tone={nextDueTone} size="sm" icon={Clock}>
              {nextDueText}
            </ClinicalStatusBadge>
          </div>
        </div>

        <div className="flex w-full gap-2 sm:w-auto">
          <button
            type="button"
            onClick={() => setShowCharts((value) => !value)}
            aria-pressed={showCharts}
            aria-label="نمایش یا پنهان کردن نمودارها"
            className={cn(
              "grid h-11 w-11 shrink-0 place-items-center rounded-2xl transition-colors",
              showCharts
                ? "bg-medical-50 text-medical-600"
                : "bg-clinical-surface-muted text-clinical-muted-soft"
            )}
          >
            <BarChart2 className="h-5 w-5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => setIsAdding(true)}
            className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-2xl bg-medical-600 px-4 text-sm font-black text-white shadow-glow-medical sm:flex-none"
          >
            <Plus className="h-5 w-5" aria-hidden="true" />
            ثبت جدید
          </button>
        </div>
      </div>

      {/* Charts */}
      <AnimatePresence>
        {showCharts ? (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden"
          >
            <ClinicalPanel title="نمودار تغییرات" icon={BarChart2}>
              <VitalRangeFilter
                preset={preset}
                range={range}
                onSelectPreset={selectPreset}
                onSelectCustomRange={selectCustomRange}
              />
              {chartData.length > 0 ? (
                <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-3">
                  <VitalsChart data={chartData} type="bp" rangeLabel={rangeLabel} />
                  <VitalsChart data={chartData} type="pulse" rangeLabel={rangeLabel} />
                  <VitalsChart data={chartData} type="bs" rangeLabel={rangeLabel} />
                </div>
              ) : (
                <div className="mt-4 rounded-xl border border-dashed border-clinical-line py-10 text-center text-sm font-medium text-clinical-muted">
                  در بازه انتخاب‌شده داده‌ای ثبت نشده است
                </div>
              )}
            </ClinicalPanel>
          </motion.div>
        ) : null}
      </AnimatePresence>

      {/* History */}
      <ClinicalPanel title="سابقه ثبت‌ها" icon={Activity} count={vitals.length}>
        {vitals.length === 0 ? (
          <ClinicalEmptyState
            icon={Activity}
            title="علائم حیاتی ثبت نشده است"
            description="برای این بیمار هنوز اندازه‌گیری ثبت نشده است."
          />
        ) : (
          <NurseVitalSignsList vitals={vitals} careLevel={careLevel} />
        )}
      </ClinicalPanel>

      {/* Add modal */}
      <AnimatePresence>
        {isAdding ? (
          <div className="fixed inset-0 z-[60] overflow-y-auto bg-black/50 backdrop-blur-sm">
            <div className="flex min-h-full items-start justify-center p-4 pb-28 pt-8 sm:items-center sm:pb-4 sm:pt-4">
              <motion.div
                initial={{ opacity: 0, scale: 0.9, y: 20 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.9, y: 20 }}
                transition={{ type: "spring", stiffness: 260, damping: 24 }}
                className="my-0 w-full max-w-lg sm:my-auto"
              >
                <NurseVitalSignsForm
                  patientId={patientId}
                  expectedTime={nextDue || new Date()}
                  onSuccess={() => {
                    setIsAdding(false);
                    fetchVitals();
                  }}
                  onCancel={() => setIsAdding(false)}
                />
              </motion.div>
            </div>
          </div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
