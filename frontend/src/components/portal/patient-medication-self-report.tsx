"use client";

import { useState } from "react";
import { X, ClipboardPenLine, Pill, Info } from "lucide-react";
import { KardexTimeline } from "@/features/medications/components/kardex/KardexTimeline";
import { MedicationWizard } from "@/features/medications/components/wizard/MedicationWizard";
import { PatientMedicationList } from "@/features/medications/components/patient/PatientMedicationList";
import { useCreateMedication } from "@/features/medications/hooks/useMedications";
import { MedicationFormData } from "@/features/medications/types";
import { PatientSelfServiceFeatureStatus } from "@/types/patient-self-service";
import { toast } from "react-hot-toast";
import { cn } from "@/lib/utils";

interface PatientMedicationSelfReportProps {
  patientId: number;
  feature?: PatientSelfServiceFeatureStatus | null;
  globalMessage?: string | null;
  isLoading?: boolean;
  onSubmitted?: () => void;
}

export function PatientMedicationSelfReport({
  patientId,
  feature,
  globalMessage,
  isLoading = false,
  onSubmitted,
}: PatientMedicationSelfReportProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [showWizard, setShowWizard] = useState(false);
  const { mutateAsync: createMedication } = useCreateMedication();

  const enabled = Boolean(feature?.canSubmitNow);
  const disabledMessage = feature?.message || globalMessage;

  const closeModal = () => setIsOpen(false);

  const handleMedicationCreated = async () => {
    setShowWizard(false);
    onSubmitted?.();
  };

  const handleCreateMedication = async (data: MedicationFormData) => {
    if (!enabled) {
      throw new Error(feature?.message || "امکان ثبت دارو برای شما فعال نیست.");
    }
    await createMedication(data);
  };

  const openWizard = () => {
    if (!enabled) {
      toast.error(feature?.message || "امکان ثبت دارو برای شما فعال نیست.");
      return;
    }
    setShowWizard(true);
  };

  return (
    <>
      <section className="relative overflow-hidden rounded-3xl border border-teal-100 bg-gradient-to-l from-teal-50 via-white to-emerald-50/50 p-5 shadow-soft-sm">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -left-10 -top-10 h-28 w-28 rounded-full bg-teal-200/40 blur-2xl"
        />

        <div className="relative flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-teal-500 to-emerald-500 text-white shadow-lg shadow-teal-500/25">
              <ClipboardPenLine className="h-6 w-6" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base font-black text-slate-900">ثبت دارو توسط شما</h2>
                <span
                  className={cn(
                    "rounded-full px-2.5 py-0.5 text-[11px] font-bold",
                    isLoading
                      ? "bg-slate-100 text-slate-500"
                      : enabled
                        ? "bg-emerald-100 text-emerald-700"
                        : "bg-rose-100 text-rose-700"
                  )}
                >
                  {isLoading ? "در حال بررسی..." : enabled ? "فعال" : "غیرفعال"}
                </span>
              </div>
              <p className="mt-1 text-sm leading-6 text-slate-600">
                مصرف و دوز داروهای خودتان را ثبت و مدیریت کنید.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setIsOpen(true)}
            disabled={!enabled || isLoading}
            className={cn(
              "inline-flex w-full items-center justify-center gap-2 rounded-2xl px-5 py-3 text-sm font-black transition sm:w-auto",
              enabled && !isLoading
                ? "bg-gradient-to-l from-teal-500 to-emerald-500 text-white shadow-lg shadow-teal-500/25 hover:from-teal-600 hover:to-emerald-600"
                : "cursor-not-allowed bg-slate-200 text-slate-500"
            )}
          >
            <Pill className="h-4 w-4" aria-hidden="true" />
            ثبت دارو
          </button>
        </div>

        {!isLoading && !enabled && disabledMessage && (
          <p className="relative mt-4 rounded-2xl border border-rose-100 bg-white/80 px-3.5 py-2.5 text-xs leading-6 text-rose-700">
            {disabledMessage}
          </p>
        )}

        <div className="relative mt-4 flex items-start gap-2 rounded-2xl border border-amber-100 bg-amber-50/80 px-3.5 py-3 text-xs leading-6 text-amber-800">
          <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>
            اگر این بخش برای شما فعال نیست، می‌توانید با درخواست از کارشناسان سالمندیار، قابلیت ثبت علائم و دارو
            توسط خودتان را فعال کنید.
          </span>
        </div>
      </section>

      {isOpen && (
        <div className="fixed inset-0 z-[100] overflow-y-auto bg-black/50 backdrop-blur-sm">
          <div className="flex min-h-full justify-center p-4">
            <div className="relative my-auto w-full max-w-5xl rounded-[2rem] bg-white p-4 md:p-6">
              <button
                type="button"
                onClick={closeModal}
                className="absolute left-4 top-4 z-10 rounded-full bg-slate-100 p-2 text-slate-500 transition hover:bg-slate-200"
              >
                <X className="h-5 w-5" />
              </button>

              <div className="pt-8">
                <div className="mb-4 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                  <div className="text-sm font-bold text-slate-700">
                    برای افزودن داروی جدید، از گزینه زیر استفاده کنید.
                  </div>
                  <button
                    type="button"
                    onClick={openWizard}
                    className="rounded-2xl bg-teal-600 px-4 py-2 text-sm font-bold text-white transition hover:bg-teal-700"
                  >
                    افزودن داروی جدید
                  </button>
                </div>
                <KardexTimeline patientId={patientId} allowEdit={enabled} />
                <div className="mt-8 border-t border-slate-200 pt-6">
                  <PatientMedicationList
                    patientId={patientId}
                    allowEdit={enabled}
                    allowDelete={false}
                    allowInventoryManagement={false}
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {showWizard && (
        <div className="fixed inset-0 z-[110] overflow-y-auto bg-black/60 backdrop-blur-sm">
          <div className="flex min-h-full justify-center p-4">
            <div className="my-auto w-full max-w-5xl">
              <MedicationWizard
                patientId={patientId}
                onSuccess={handleMedicationCreated}
                onCancel={() => setShowWizard(false)}
                onSubmit={handleCreateMedication}
              />
            </div>
          </div>
        </div>
      )}
    </>
  );
}
