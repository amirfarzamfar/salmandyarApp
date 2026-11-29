"use client";

import { VitalSign, CareLevel } from "@/types/patient";
import { AlertTriangle, User } from "lucide-react";
import { cn } from "@/lib/utils";
import { motion } from "framer-motion";
import {
  getVitalAlertsForHistory,
  getVitalDisplayStatus,
  getVitalStatusMeta,
} from "@/utils/vital-alerts";
import { VitalHistoryNote } from "@/components/vitals/vital-history-note";
import { evaluateBloodSugar } from "@/utils/blood-sugar";
import { ClinicalStatusBadge, type ClinicalTone } from "@/components/nurse-portal/ui/clinical-status-badge";

interface Props {
  vitals: VitalSign[];
  careLevel: CareLevel;
}

/** Compliance between consecutive measurements — derived from real recorded times. */
function getComplianceStatus(current: VitalSign, prev: VitalSign | undefined, careLevel: CareLevel) {
  if (!prev) {
    return { label: "اولین ثبت", tone: "neutral" as ClinicalTone };
  }

  const diffMs = new Date(current.measuredAt).getTime() - new Date(prev.measuredAt).getTime();
  const intervalMs = careLevel * 60 * 60 * 1000;
  const tolerance = 30 * 60 * 1000;

  if (Math.abs(diffMs - intervalMs) <= tolerance) {
    return { label: "به موقع", tone: "normal" as ClinicalTone };
  }
  if (diffMs > intervalMs + tolerance) {
    const delay = Math.floor((diffMs - intervalMs) / (1000 * 60));
    return { label: `تأخیر ${delay} دقیقه`, tone: "critical" as ClinicalTone };
  }
  return { label: "زودتر از موعد", tone: "warning" as ClinicalTone };
}

export function NurseVitalSignsList({ vitals, careLevel }: Props) {
  return (
    <div className="space-y-3">
      {vitals.map((vital, index) => {
        const prev = vitals[index + 1];
        const compliance = getComplianceStatus(vital, prev, careLevel);
        const alerts = getVitalAlertsForHistory(vitals, index);
        const displayStatus = getVitalDisplayStatus(alerts);
        const statusMeta = getVitalStatusMeta(displayStatus);
        const tone: ClinicalTone = displayStatus;
        const bloodSugarEvaluation = evaluateBloodSugar(vital.bloodSugar, vital.bloodSugarMeasurementType);
        const measured = new Date(vital.measuredAt);
        const isValidDate = !Number.isNaN(measured.getTime());

        return (
          <motion.article
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: Math.min(index, 6) * 0.04 }}
            key={vital.id}
            className="relative overflow-hidden rounded-2xl border border-clinical-line bg-white p-4 shadow-soft-sm"
          >
            <span
              aria-hidden="true"
              className={cn(
                "absolute inset-y-3 right-0 w-1 rounded-l-full",
                tone === "critical" ? "bg-clinical-critical" : tone === "warning" ? "bg-clinical-warning" : "bg-clinical-normal"
              )}
            />

            <div className="flex flex-wrap items-start justify-between gap-2 pr-3">
              <div className="min-w-0">
                <div className="flex items-baseline gap-2">
                  <span className="text-lg font-black tabular-nums text-clinical-ink">
                    {isValidDate
                      ? measured.toLocaleTimeString("fa-IR", { hour: "2-digit", minute: "2-digit" })
                      : "—"}
                  </span>
                  <span className="text-xs font-medium text-clinical-muted">
                    {isValidDate ? measured.toLocaleDateString("fa-IR") : "تاریخ نامعتبر"}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-1 text-clinical-muted">
                <User className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="text-[10px] font-bold">{vital.recorderName}</span>
              </div>
            </div>

            <div className="mt-2 flex flex-wrap items-center gap-1.5 pr-3">
              <ClinicalStatusBadge tone={tone} size="sm">
                {statusMeta.label}
              </ClinicalStatusBadge>
              <ClinicalStatusBadge tone={compliance.tone} size="sm">
                {compliance.label}
              </ClinicalStatusBadge>
              {vital.isLateEntry ? (
                <ClinicalStatusBadge tone="warning" size="sm" icon={AlertTriangle}>
                  ثبت با تأخیر
                </ClinicalStatusBadge>
              ) : null}
            </div>

            <div className="mt-3 grid grid-cols-3 gap-2 pr-3 sm:grid-cols-7">
              <VitalItem label="فشار خون" value={`${vital.systolicBloodPressure}/${vital.diastolicBloodPressure}`} unit="mmHg" />
              <VitalItem label="MAP" value={vital.meanArterialPressure?.toString() || "—"} unit="mmHg" />
              <VitalItem label="ضربان قلب" value={vital.pulseRate.toString()} unit="bpm" />
              <VitalItem
                label="تنفس"
                value={vital.respiratoryRate?.toString() || "—"}
                unit="rpm"
              />
              <VitalItem
                label="دما"
                value={vital.bodyTemperature.toString()}
                unit="°C"
              />
              <VitalItem
                label="اکسیژن"
                value={vital.oxygenSaturation.toString()}
                unit="%"
              />
              <VitalItem
                label="قند خون"
                value={vital.bloodSugar == null ? "ثبت نشده" : vital.bloodSugar.toString()}
                unit="mg/dL"
                caption={vital.bloodSugarMeasurementType === "fasting" ? "ناشتا" : vital.bloodSugarMeasurementType === "random" ? "تصادفی" : undefined}
                badgeLabel={bloodSugarEvaluation?.statusMeta.label}
                tone={bloodSugarEvaluation?.status === "critical" ? "critical" : bloodSugarEvaluation?.status === "warning" ? "warning" : undefined}
              />
            </div>

            {vital.glasgowComaScale != null ? (
              <p className="mt-2 pr-3 text-[11px] font-bold text-clinical-muted">
                سطح هوشیاری (GCS): <span className="text-clinical-ink">{vital.glasgowComaScale}</span>
              </p>
            ) : null}

            {vital.delayReason ? (
              <p className="mt-3 flex items-start gap-2 rounded-xl border border-orange-100 bg-orange-50 px-3 py-2 text-xs font-medium text-orange-700">
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>دلیل تأخیر: {vital.delayReason}</span>
              </p>
            ) : null}

            <VitalHistoryNote
              alerts={alerts}
              patientAcknowledgementNote={vital.patientAcknowledgementNote}
              patientAcknowledgedAt={vital.patientAcknowledgedAt}
              patientAcknowledgedByName={vital.patientAcknowledgedByName}
              className="mt-3"
            />
          </motion.article>
        );
      })}
    </div>
  );
}

function VitalItem({
  label,
  value,
  unit,
  caption,
  badgeLabel,
  tone,
}: {
  label: string;
  value: string;
  unit: string;
  caption?: string;
  badgeLabel?: string;
  tone?: ClinicalTone;
}) {
  const isAbnormal = tone === "critical" || tone === "warning";

  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center rounded-xl border p-2 text-center",
        isAbnormal
          ? tone === "critical"
            ? "border-rose-100 bg-rose-50 text-rose-600"
            : "border-amber-100 bg-amber-50 text-amber-700"
          : "border-clinical-line bg-clinical-surface-muted text-clinical-ink"
      )}
    >
      <span className="mb-0.5 text-[10px] font-bold text-clinical-muted">{label}</span>
      <div className="flex items-baseline gap-0.5">
        <span className="text-sm font-black tabular-nums tracking-tight">{value}</span>
        <span className="text-[9px] opacity-70">{unit}</span>
      </div>
      {(caption || badgeLabel) && (
        <div className="mt-1 flex flex-wrap items-center justify-center gap-1">
          {caption ? <span className="text-[9px] font-medium text-clinical-muted">{caption}</span> : null}
          {badgeLabel && tone ? (
            <ClinicalStatusBadge tone={tone} size="sm">
              {badgeLabel}
            </ClinicalStatusBadge>
          ) : null}
        </div>
      )}
    </div>
  );
}
