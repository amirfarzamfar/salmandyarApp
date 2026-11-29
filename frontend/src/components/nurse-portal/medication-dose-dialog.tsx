"use client";

import { useEffect, useState } from "react";
import { Loader2, ShieldAlert } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import {
  MedicationAdministrationOutcome,
  MedicationDose,
} from "@/types/medication";
import { getShiftSlotLabel } from "@/features/medications/lib/administration-ui";

export type DoseActionRequest =
  | { kind: "record"; dose: MedicationDose; outcome: MedicationAdministrationOutcome }
  | { kind: "review"; dose: MedicationDose; approve: boolean };

export type DoseActionValues = {
  /** Clinical note, optional for a completed action. */
  note: string;
  /** Required whenever the action diverges from "taken" (missed / rejected). */
  reason: string;
};

const TITLES: Record<string, string> = {
  "record:taken": "ثبت مصرف دارو",
  "record:missed": "ثبت عدم مصرف دارو",
  "review:approve": "تأیید ثبت بیمار",
  "review:reject": "رد ثبت بیمار",
};

function resolveKey(request: DoseActionRequest) {
  if (request.kind === "record") {
    return request.outcome === MedicationAdministrationOutcome.Missed
      ? "record:missed"
      : "record:taken";
  }
  return request.approve ? "review:approve" : "review:reject";
}

function timeOf(value?: string) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleTimeString("fa-IR", { hour: "2-digit", minute: "2-digit" });
}

/**
 * Captures the clinical input that accompanies a dose action.
 *
 * Replaces the previous `window.prompt()` flow: the caregiver re-verifies the
 * patient and the medication on screen, supplies a required reason when the
 * action diverges from "taken", and the dialog only closes once the backend
 * confirms the action.
 */
export function MedicationDoseDialog({
  request,
  isSubmitting,
  onClose,
  onConfirm,
}: {
  request: DoseActionRequest | null;
  isSubmitting: boolean;
  onClose: () => void;
  onConfirm: (values: DoseActionValues) => void;
}) {
  const [note, setNote] = useState("");
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setNote("");
    setReason("");
    setError(null);
  }, [request]);

  if (!request) return null;

  const { dose } = request;
  const key = resolveKey(request);
  const reasonRequired = key === "record:missed" || key === "review:reject";

  const handleSubmit = () => {
    if (reasonRequired && reason.trim().length < 2) {
      setError("برای این اقدام، ثبت علت الزامی است.");
      return;
    }
    setError(null);
    onConfirm({ note: note.trim(), reason: reason.trim() });
  };

  return (
    <Dialog open={!!request} onOpenChange={(open) => !open && !isSubmitting && onClose()}>
      <DialogContent className="max-w-md rounded-3xl border-clinical-line p-0 sm:rounded-3xl">
        <DialogHeader className="border-b border-clinical-line px-5 pt-6 pb-4 text-right">
          <DialogTitle className="text-base font-black text-clinical-ink">
            {TITLES[key]}
          </DialogTitle>
          <DialogDescription className="text-xs font-medium leading-6 text-clinical-muted">
            برای جلوگیری از خطای دارویی، اطلاعات بیمار و دارو را دوباره بررسی کنید.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 px-5 pb-5">
          {/* Identity verification block — patient and drug are never ambiguous */}
          <div className="rounded-2xl border border-medical-100 bg-medical-50/60 p-4">
            <div className="flex items-center gap-2 text-[11px] font-black text-medical-700">
              <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
              تأیید هویت بیمار و دارو
            </div>
            <p className="mt-2 text-base font-black text-clinical-ink">{dose.patientName}</p>
            <p className="mt-1 text-sm font-bold text-clinical-ink">
              {dose.medicationName} — {dose.dosage}
            </p>
            <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-[11px] font-bold text-clinical-muted">
              {dose.route ? <span>روش: {dose.route}</span> : null}
              <span>ساعت نوبت: {timeOf(dose.scheduledTime)}</span>
              <span>شیفت: {getShiftSlotLabel(dose.scheduledShiftSlot)}</span>
            </div>
            {dose.instructions ? (
              <p className="mt-2 rounded-xl bg-white/70 px-3 py-2 text-[11px] font-medium leading-5 text-clinical-muted">
                دستور: {dose.instructions}
              </p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-black text-clinical-ink" htmlFor="dose-note">
              یادداشت بالینی (اختیاری)
            </label>
            <textarea
              id="dose-note"
              value={note}
              onChange={(event) => setNote(event.target.value)}
              rows={2}
              className="w-full rounded-2xl border border-clinical-line bg-white px-4 py-3 text-sm font-medium text-clinical-ink outline-none transition-colors focus:border-medical-300 focus:ring-2 focus:ring-medical-100"
              placeholder="توضیح تکمیلی برای این نوبت دارویی"
            />
          </div>

          {reasonRequired ? (
            <div className="space-y-1.5">
              <label className="block text-xs font-black text-rose-700" htmlFor="dose-reason">
                علت (الزامی)
              </label>
              <textarea
                id="dose-reason"
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                rows={2}
                className="w-full rounded-2xl border border-rose-200 bg-white px-4 py-3 text-sm font-medium text-clinical-ink outline-none transition-colors focus:border-rose-300 focus:ring-2 focus:ring-rose-100"
                placeholder="علت عدم مصرف / رد ثبت را ثبت کنید"
              />
            </div>
          ) : null}

          {error ? (
            <p role="alert" className="text-xs font-bold text-rose-600">
              {error}
            </p>
          ) : null}

          {isSubmitting ? (
            <p className="flex items-center gap-2 rounded-xl bg-clinical-surface-muted px-3 py-2 text-[11px] font-bold text-clinical-muted">
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              در حال ثبت در سرور… تا تأیید نشدن، این پنجره بسته نمی‌شود.
            </p>
          ) : null}
        </div>

        <div className="flex flex-col-reverse gap-2 border-t border-clinical-line px-5 py-4 sm:flex-row">
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="min-h-12 flex-1 rounded-2xl border border-clinical-line bg-white text-sm font-black text-clinical-muted transition-colors hover:bg-clinical-surface-muted disabled:opacity-50"
          >
            انصراف
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            disabled={isSubmitting}
            className={cn(
              "flex min-h-12 flex-1 items-center justify-center gap-2 rounded-2xl text-sm font-black text-white transition-opacity disabled:opacity-60",
              reasonRequired ? "bg-rose-600" : "bg-medical-600"
            )}
          >
            {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
            {key === "review:approve" ? "تأیید ثبت" : key === "review:reject" ? "ثبت رد" : "ثبت اقدام"}
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
