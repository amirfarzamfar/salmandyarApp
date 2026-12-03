"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { isAxiosError } from "axios";
import { parseISO } from "date-fns";
import { toast } from "react-hot-toast";
import { AlertTriangle, CheckCircle2, ChevronLeft, Clock, Pill } from "lucide-react";
import {
  useConfirmDoseByPatient,
  useKardex,
  useMedicationAlertSettings,
} from "@/features/medications/hooks/useKardex";
import { isDoseCompleted } from "@/features/medications/lib/administration-ui";
import { MedicationDose } from "@/types/medication";
import { formatTehranDateValue } from "@/lib/tehran-date";
import { cn } from "@/lib/utils";

interface PatientTodayMedicationCardProps {
  patientId: number;
}

function getDoseConfirmationWindow(scheduledTime: string, earlyMinutes: number, lateMinutes: number) {
  const scheduled = parseISO(scheduledTime);
  if (Number.isNaN(scheduled.getTime())) return null;
  return {
    earliest: new Date(scheduled.getTime() - earlyMinutes * 60_000),
    latest: new Date(scheduled.getTime() + lateMinutes * 60_000),
  };
}

function formatDoseTime(scheduledTime: string) {
  const scheduled = parseISO(scheduledTime);
  if (Number.isNaN(scheduled.getTime())) return "نامشخص";
  return scheduled.toLocaleTimeString("fa-IR", { hour: "2-digit", minute: "2-digit" });
}

export function PatientTodayMedicationCard({ patientId }: PatientTodayMedicationCardProps) {
  const today = formatTehranDateValue(new Date());
  const { data: doses, isLoading } = useKardex(patientId, today);
  const { mutateAsync: confirmDose } = useConfirmDoseByPatient();
  const { data: alertSettings } = useMedicationAlertSettings();
  const [isConfirming, setIsConfirming] = useState(false);

  const allowEarlyMinutes = alertSettings?.allowEarlyConfirmationMinutes ?? 60;
  const allowLateMinutes = alertSettings?.allowLateConfirmationMinutes ?? 60;

  const nextDose = useMemo<MedicationDose | null>(() => {
    const normalized = (doses ?? []) as MedicationDose[];
    const now = new Date();
    const pending = normalized
      .filter((dose) => !isDoseCompleted(dose))
      .sort((a, b) => parseISO(a.scheduledTime).getTime() - parseISO(b.scheduledTime).getTime());

    const upcoming = pending.find((dose) => {
      const scheduled = parseISO(dose.scheduledTime);
      return !Number.isNaN(scheduled.getTime()) && scheduled >= now;
    });

    return upcoming ?? pending[0] ?? null;
  }, [doses]);

  const doseWindow = nextDose
    ? getDoseConfirmationWindow(nextDose.scheduledTime, allowEarlyMinutes, allowLateMinutes)
    : null;
  const isEarly = !!doseWindow && new Date() < doseWindow.earliest;
  const isExpired = !!doseWindow && new Date() > doseWindow.latest;
  const isOverdue = !!nextDose && !isEarly && !isExpired && parseISO(nextDose.scheduledTime) < new Date();

  const handleConfirm = async () => {
    if (!nextDose) return;
    if (isEarly) {
      toast.error(`ثبت مصرف این دارو فقط از ${formatDoseTime(doseWindow!.earliest.toISOString())} مجاز است.`);
      return;
    }
    if (isExpired) {
      toast.error("مهلت ثبت مصرف این دارو به پایان رسیده است.");
      return;
    }

    try {
      setIsConfirming(true);
      await confirmDose({
        doseId: nextDose.id,
        actualAdministrationAt: new Date().toISOString(),
      });
      toast.success("مصرف دارو ثبت شد و برای پرستار قابل مشاهده است");
    } catch (error: unknown) {
      toast.error((isAxiosError(error) && error.response?.data?.error) || "ثبت مصرف دارو انجام نشد.");
    } finally {
      setIsConfirming(false);
    }
  };

  if (isLoading) {
    return <div className="h-44 animate-pulse rounded-3xl bg-slate-100" />;
  }

  if (!nextDose) {
    return (
      <section className="relative overflow-hidden rounded-3xl border border-teal-100 bg-gradient-to-l from-teal-50 via-white to-emerald-50 p-5 shadow-soft-sm">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -left-10 -top-10 h-28 w-28 rounded-full bg-teal-200/40 blur-2xl"
        />
        <div className="relative flex items-center gap-3">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-teal-500 to-emerald-500 text-white shadow-lg shadow-teal-500/25">
            <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
          </div>
          <div className="min-w-0 flex-1">
            <h2 className="text-base font-black text-slate-900">دارویی برای مصرف باقی نمانده</h2>
            <p className="mt-1 text-sm leading-6 text-slate-600">
              برای امروز نوبت دارویی در انتظاری ثبت نشده است.
            </p>
          </div>
          <Link
            href="/portal/medications"
            className="inline-flex shrink-0 items-center gap-1 rounded-2xl border border-teal-200 bg-white px-3.5 py-2 text-xs font-bold text-teal-800 transition hover:bg-teal-50"
          >
            همه داروها
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      </section>
    );
  }

  const buttonDisabled = isEarly || isExpired || isConfirming;
  const buttonLabel = isConfirming
    ? "در حال ثبت..."
    : isExpired
      ? "مهلت ثبت گذشته"
      : isEarly
        ? "هنوز زمانش نرسیده"
        : "✓ مصرف کردم";

  return (
    <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-teal-600 via-teal-600 to-emerald-600 p-5 text-white shadow-lg shadow-teal-600/25">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-12 -top-12 h-36 w-36 rounded-full bg-emerald-300/30 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-14 -right-10 h-32 w-32 rounded-full bg-teal-200/20 blur-3xl"
      />

      <div className="relative flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white/15 backdrop-blur">
            <Pill className="h-6 w-6" aria-hidden="true" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-black">داروی بعدی شما</h2>
              <span
                className={cn(
                  "rounded-full px-2.5 py-0.5 text-[11px] font-bold",
                  isOverdue ? "bg-amber-300/90 text-amber-950" : "bg-white/20 text-white"
                )}
              >
                {isOverdue ? "زمان مصرف رسیده" : "در انتظار مصرف"}
              </span>
            </div>
            <p className="mt-0.5 text-xs text-white/80">
              برای ثبت مصرف، کافی است دکمه زیر را بزنید.
            </p>
          </div>
        </div>
      </div>

      <div className="relative mt-4 rounded-2xl bg-white/10 p-4 backdrop-blur-sm">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="truncate text-lg font-black">{nextDose.medicationName}</div>
            <div className="mt-1 text-sm text-white/80">
              {nextDose.dosage}
              {nextDose.route ? ` - ${nextDose.route}` : ""}
            </div>
          </div>
          <div className="flex shrink-0 flex-col items-center rounded-2xl bg-white/15 px-3.5 py-2">
            <Clock className="h-4 w-4 text-white/80" aria-hidden="true" />
            <span className="mt-1 text-sm font-black tabular-nums">{formatDoseTime(nextDose.scheduledTime)}</span>
          </div>
        </div>
      </div>

      {isEarly && doseWindow && (
        <div className="relative mt-3 flex items-center gap-2 rounded-2xl bg-white/10 px-3.5 py-2.5 text-xs text-white/90">
          <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
          ثبت مصرف از ساعت {formatDoseTime(doseWindow.earliest.toISOString())} امکان‌پذیر است.
        </div>
      )}

      {isExpired && doseWindow && (
        <div className="relative mt-3 flex items-center gap-2 rounded-2xl bg-amber-400/20 px-3.5 py-2.5 text-xs text-white">
          <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
          مهلت ثبت مصرف تا ساعت {formatDoseTime(doseWindow.latest.toISOString())} بوده و به پایان رسیده است.
        </div>
      )}

      <div className="relative mt-4 flex flex-col gap-2 sm:flex-row sm:items-center">
        <button
          type="button"
          onClick={() => void handleConfirm()}
          disabled={buttonDisabled}
          className={cn(
            "inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-2xl px-5 text-sm font-black transition",
            buttonDisabled
              ? "cursor-not-allowed bg-white/30 text-white/80"
              : "bg-white text-teal-700 shadow-lg shadow-teal-900/10 hover:bg-teal-50"
          )}
        >
          <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
          {buttonLabel}
        </button>
        <Link
          href="/portal/medications"
          className="inline-flex min-h-12 items-center justify-center gap-1 rounded-2xl border border-white/30 bg-white/10 px-4 text-sm font-bold text-white transition hover:bg-white/20"
        >
          همه داروها
          <ChevronLeft className="h-4 w-4" aria-hidden="true" />
        </Link>
      </div>
    </section>
  );
}
