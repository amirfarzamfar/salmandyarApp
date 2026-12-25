"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  AlertTriangle,
  CalendarDays,
  Check,
  ChevronLeft,
  Clock3,
  History,
  ListChecks,
  PackageX,
  Pill,
  ShieldCheck,
  X,
} from "lucide-react";
import { format } from "date-fns";
import toast from "react-hot-toast";
import DateObject from "react-date-object";
import DatePicker from "react-multi-date-picker";
import persian from "react-date-object/calendars/persian";
import persian_fa from "react-date-object/locales/persian_fa";
import {
  useRecordDoseByNurse,
  useReviewDose,
  useShiftMedicationBoard,
} from "@/features/medications/hooks/useKardex";
import {
  DoseStatus,
  MedicationAdministrationOutcome,
  MedicationDose,
  MedicationStockStatus,
  ShiftSlot,
} from "@/types/medication";
import {
  getDoseEarliestRecordingTime,
  getMedicationDoseStatusPresentation,
  getMedicationDoseStatusTone,
  getShiftSlotLabel,
  isDoseCompleted,
  isDosePendingReview,
  isDoseTooEarlyForRecord,
} from "@/features/medications/lib/administration-ui";
import { ClinicalPanel } from "@/components/nurse-portal/ui/clinical-panel";
import { ClinicalStatusBadge } from "@/components/nurse-portal/ui/clinical-status-badge";
import {
  ClinicalEmptyState,
  ClinicalErrorState,
  ClinicalListSkeleton,
} from "@/components/nurse-portal/ui/clinical-states";
import {
  MedicationDoseDialog,
  type DoseActionRequest,
  type DoseActionValues,
} from "@/components/nurse-portal/medication-dose-dialog";

// تبدیل رشته تاریخ ISO yyyy-MM-dd به DateObject برای DatePicker رسمی شمسی پروژه
const parseDateForPicker = (value?: string) => {
  if (!value) return undefined;
  // مطابق Project Memory: همیشه از گارد امنیتی برای new Date() روی رشته‌های خام استفاده می‌کنیم
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return undefined;
  return new Date(date);
};

// تبدیل خروجی DatePicker شمسی به رشته ISO "YYYY-MM-DD" (همان فرمتی که API انتظار دارد)
const toIsoDateString = (value: DateObject | DateObject[] | null) => {
  const target = Array.isArray(value) ? value[0] : value;
  if (!target || !target.isValid) return undefined;
  const realDate = new Date(target.valueOf());
  const y = realDate.getFullYear();
  const m = String(realDate.getMonth() + 1).padStart(2, "0");
  const d = String(realDate.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
};

const timeOf = (value?: string) => {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleTimeString("fa-IR", { hour: "2-digit", minute: "2-digit" });
};

const isOverdue = (dose: MedicationDose) =>
  dose.status === DoseStatus.Due ||
  dose.status === DoseStatus.Late ||
  Boolean(dose.delayMinutes && dose.delayMinutes > 0);

/** A dose the nurse still has to act on: unrecorded, or awaiting verification. */
const needsNurseAction = (dose: MedicationDose) =>
  isDosePendingReview(dose) || !isDoseCompleted(dose);

const byScheduledTime = (a: MedicationDose, b: MedicationDose) =>
  new Date(a.scheduledTime).getTime() - new Date(b.scheduledTime).getTime();

export function ShiftMedicationBoard() {
  const [selectedDate, setSelectedDate] = useState(format(new Date(), "yyyy-MM-dd"));
  const [pendingOnly, setPendingOnly] = useState(true);
  const [shiftSlot, setShiftSlot] = useState<ShiftSlot | undefined>(undefined);
  const [actionRequest, setActionRequest] = useState<DoseActionRequest | null>(null);

  const { data: doses, isLoading, isError, refetch } = useShiftMedicationBoard(selectedDate, {
    shiftSlot,
    pendingOnly,
  });
  const { mutateAsync: recordDose, isPending: isRecording } = useRecordDoseByNurse();
  const { mutateAsync: reviewDose, isPending: isReviewing } = useReviewDose();
  const isSubmitting = isRecording || isReviewing;

  const { actionItems, completedItems } = useMemo(() => {
    const all = doses ?? [];
    const action = all.filter(needsNurseAction).sort(byScheduledTime);
    const completed = all.filter((dose) => !needsNurseAction(dose)).sort(byScheduledTime);
    return { actionItems: action, completedItems: completed };
  }, [doses]);

  const overdueCount = useMemo(
    () => actionItems.filter(isOverdue).length,
    [actionItems]
  );

  const handleConfirm = async (values: DoseActionValues) => {
    const request = actionRequest;
    if (!request) return;

    try {
      if (request.kind === "record") {
        const isMissed = request.outcome === MedicationAdministrationOutcome.Missed;
        await recordDose({
          doseId: request.dose.id,
          outcome: request.outcome,
          actualAdministrationAt:
            request.outcome === MedicationAdministrationOutcome.Taken
              ? new Date().toISOString()
              : undefined,
          clinicalNotes: values.note || undefined,
          notes: values.note || undefined,
          missedReason: isMissed ? values.reason : undefined,
        });
        toast.success(
          isMissed ? "عدم مصرف دارو ثبت شد" : "ثبت مصرف دارو انجام شد"
        );
      } else {
        await reviewDose({
          doseId: request.dose.id,
          approve: request.approve,
          reason: request.approve ? undefined : values.reason || undefined,
          clinicalNotes: values.note || undefined,
        });
        toast.success(request.approve ? "ثبت بیمار تأیید شد" : "ثبت بیمار رد شد");
      }
      // فقط پس از تأیید سرور بسته می‌شود تا پرستار دچار تصور اشتباه ثبت موفق نشود.
      setActionRequest(null);
    } catch (error: any) {
      // در صورت خطا پنجره باز می‌ماند تا اقدام دوباره قابل انجام باشد.
      toast.error(error?.response?.data?.error || "ثبت وضعیت انجام نشد.");
    }
  };

  const renderDose = (dose: MedicationDose) => {
    const presentation = getMedicationDoseStatusPresentation(dose);
    const tone = getMedicationDoseStatusTone(dose);
    const pendingReview = isDosePendingReview(dose);
    const completed = isDoseCompleted(dose);
    const stockAlert =
      dose.stockStatus === MedicationStockStatus.OutOfStock ||
      dose.isLowStockAlertActive;
    const note = dose.patientComment || dose.clinicalNotes || dose.notes;
    const overdue = isOverdue(dose) && !completed;
    const tooEarly = isDoseTooEarlyForRecord(dose);
    const earliestRecordingAt = tooEarly ? getDoseEarliestRecordingTime(dose) : null;

    return (
      <article
        key={dose.id}
        className="flex flex-col gap-3 p-4 transition-colors hover:bg-clinical-surface-muted"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-start gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-medical-50 text-medical-600">
              <Pill className="h-5 w-5" strokeWidth={2.25} aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-black text-clinical-ink">
                {dose.medicationName}
              </p>
              <p className="mt-0.5 truncate text-xs font-bold text-clinical-muted">
                {dose.patientName}
                {dose.dosage ? ` · ${dose.dosage}` : ""}
                {dose.route ? ` · ${dose.route}` : ""}
              </p>
            </div>
          </div>
          <ClinicalStatusBadge tone={tone}>{presentation.label}</ClinicalStatusBadge>
        </div>

        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[11px] font-bold text-clinical-muted">
          <span className="inline-flex items-center gap-1">
            <Clock3 className="h-3.5 w-3.5" aria-hidden="true" />
            ساعت نوبت: {timeOf(dose.scheduledTime)}
          </span>
          <span>شیفت: {getShiftSlotLabel(dose.scheduledShiftSlot)}</span>
          {dose.delayMinutes ? <span>تأخیر: {dose.delayMinutes} دقیقه</span> : null}
          {!completed && dose.allowedConfirmationUntil ? (
            <span>مهلت تأیید تا {timeOf(dose.allowedConfirmationUntil)}</span>
          ) : null}
        </div>

        {(overdue || stockAlert) && (
          <div className="flex flex-wrap gap-2">
            {overdue ? (
              <ClinicalStatusBadge tone="warning" size="sm">
                از موعد گذشته
              </ClinicalStatusBadge>
            ) : null}
            {stockAlert ? (
              <ClinicalStatusBadge
                tone="critical"
                size="sm"
                icon={
                  dose.stockStatus === MedicationStockStatus.OutOfStock
                    ? PackageX
                    : AlertTriangle
                }
              >
                {dose.stockStatus === MedicationStockStatus.OutOfStock
                  ? "موجودی دارو تمام شده"
                  : "هشدار موجودی کم"}
              </ClinicalStatusBadge>
            ) : null}
          </div>
        )}

        {dose.instructions ? (
          <p className="rounded-xl bg-clinical-surface-muted px-3 py-2 text-[11px] font-medium leading-5 text-clinical-muted">
            دستور: {dose.instructions}
          </p>
        ) : null}

        {note ? (
          <p className="rounded-xl bg-slate-50 px-3 py-2 text-xs font-medium leading-6 text-slate-700">
            {note}
          </p>
        ) : null}

        {completed ? (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-bold text-clinical-muted-soft">
            {dose.recordedByName ? <span>ثبت: {dose.recordedByName}</span> : null}
            {dose.actualAdministrationAt ? (
              <span>زمان ثبت: {timeOf(dose.actualAdministrationAt)}</span>
            ) : null}
          </div>
        ) : null}

        {tooEarly && earliestRecordingAt ? (
          <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] font-bold leading-5 text-amber-800">
            هنوز موعد این نوبت فرا نرسیده است؛ ثبت مصرف فقط از ساعت {timeOf(earliestRecordingAt.toISOString())} (یک ساعت پیش از موعد مقرر) امکان‌پذیر است.
          </p>
        ) : null}

        <div className="flex flex-wrap gap-2">
          {pendingReview ? (
            <>
              <button
                type="button"
                onClick={() => setActionRequest({ kind: "review", dose, approve: true })}
                className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 text-sm font-black text-white sm:flex-none"
              >
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                تأیید ثبت بیمار
              </button>
              <button
                type="button"
                onClick={() => setActionRequest({ kind: "review", dose, approve: false })}
                className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 text-sm font-black text-rose-700 sm:flex-none"
              >
                <X className="h-4 w-4" aria-hidden="true" />
                رد ثبت
              </button>
            </>
          ) : !completed ? (
            <>
              <button
                type="button"
                disabled={tooEarly}
                onClick={() =>
                  setActionRequest({
                    kind: "record",
                    dose,
                    outcome: MedicationAdministrationOutcome.Taken,
                  })
                }
                className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-medical-600 px-4 text-sm font-black text-white disabled:cursor-not-allowed disabled:opacity-50 sm:flex-none"
              >
                <Check className="h-4 w-4" aria-hidden="true" />
                ثبت مصرف
              </button>
              <button
                type="button"
                onClick={() =>
                  setActionRequest({
                    kind: "record",
                    dose,
                    outcome: MedicationAdministrationOutcome.Missed,
                  })
                }
                className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 text-sm font-black text-rose-700 sm:flex-none"
              >
                <X className="h-4 w-4" aria-hidden="true" />
                مصرف‌نشده
              </button>
            </>
          ) : null}

          <Link
            href={`/nurse-portal/patient/${dose.careRecipientId}`}
            className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl border border-clinical-line bg-white px-4 text-sm font-black text-clinical-muted transition-colors hover:bg-clinical-surface-muted sm:flex-none"
          >
            پرونده بیمار
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      </article>
    );
  };

  return (
    <section className="space-y-4">
      <ClinicalPanel
        title="برد دارویی شیفت"
        subtitle="ثبت، تأیید و پیگیری نوبت‌های دارویی بیماران تحت شیفت شما."
        icon={Pill}
        count={doses?.length ?? 0}
      >
        <div className="grid gap-3 sm:grid-cols-3">
          {/* ✅ DatePicker رسمی شمسی پروژه — دقیقاً مثل سایر بخش‌ها */}
          <label className="relative block">
            <span className="sr-only">تاریخ شیفت</span>
            <CalendarDays
              className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-clinical-muted-soft"
              aria-hidden="true"
            />
            <DatePicker
              value={parseDateForPicker(selectedDate)}
              onChange={(value) => {
                const iso = toIsoDateString(value);
                if (iso) setSelectedDate(iso);
              }}
              calendar={persian}
              locale={persian_fa}
              calendarPosition="bottom-right"
              inputClass="w-full rounded-xl border border-clinical-line bg-white px-10 py-3 text-sm font-bold text-clinical-ink outline-none transition-colors focus:border-medical-300 focus:ring-2 focus:ring-medical-100"
            />
          </label>
          <select
            value={shiftSlot ?? ""}
            onChange={(event) =>
              setShiftSlot(event.target.value ? (Number(event.target.value) as ShiftSlot) : undefined)
            }
            aria-label="شیفت"
            className="rounded-xl border border-clinical-line bg-white px-4 py-3 text-sm font-bold text-clinical-ink outline-none transition-colors focus:border-medical-300 focus:ring-2 focus:ring-medical-100"
          >
            <option value="">همه شیفت‌ها</option>
            <option value={ShiftSlot.Morning}>صبح</option>
            <option value={ShiftSlot.Evening}>عصر</option>
            <option value={ShiftSlot.Night}>شب</option>
          </select>
          <button
            type="button"
            onClick={() => setPendingOnly((value) => !value)}
            aria-pressed={pendingOnly}
            className={`min-h-12 rounded-xl px-4 text-sm font-black transition-colors ${
              pendingOnly
                ? "bg-amber-100 text-amber-800"
                : "bg-clinical-surface-muted text-clinical-muted"
            }`}
          >
            {pendingOnly ? "فقط موارد نیازمند اقدام" : "نمایش همه نوبت‌ها"}
          </button>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] font-bold text-clinical-muted">
          <span className="inline-flex items-center gap-1.5">
            <ListChecks className="h-3.5 w-3.5" aria-hidden="true" />
            نیازمند اقدام: {actionItems.length}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Check className="h-3.5 w-3.5" aria-hidden="true" />
            ثبت‌شده: {completedItems.length}
          </span>
          {overdueCount > 0 ? (
            <span className="inline-flex items-center gap-1.5 text-amber-700">
              <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
              از موعد گذشته: {overdueCount}
            </span>
          ) : null}
        </div>
      </ClinicalPanel>

      {isLoading ? (
        <div className="clinical-panel p-4">
          <ClinicalListSkeleton rows={4} />
        </div>
      ) : isError ? (
        <div className="clinical-panel p-4">
          <ClinicalErrorState
            description="برد دارویی این شیفت دریافت نشد. لطفاً دوباره تلاش کنید."
            onRetry={() => void refetch()}
          />
        </div>
      ) : !doses?.length ? (
        <div className="clinical-panel">
          <ClinicalEmptyState
            icon={Pill}
            title="نوبت فعالی برای این بازه یافت نشد"
            description="با تغییر تاریخ یا شیفت، نوبت‌های دارویی بیماران را بررسی کنید."
          />
        </div>
      ) : (
        <div className="space-y-4">
          {actionItems.length > 0 ? (
            <ClinicalPanel
              title="نیازمند اقدام"
              icon={ListChecks}
              count={actionItems.length}
              noPadding
              bodyClassName="divide-y divide-clinical-line"
            >
              {actionItems.map(renderDose)}
            </ClinicalPanel>
          ) : null}

          {completedItems.length > 0 ? (
            <ClinicalPanel
              title="ثبت‌شده"
              icon={History}
              count={completedItems.length}
              noPadding
              bodyClassName="divide-y divide-clinical-line"
            >
              {completedItems.map(renderDose)}
            </ClinicalPanel>
          ) : null}
        </div>
      )}

      <MedicationDoseDialog
        request={actionRequest}
        isSubmitting={isSubmitting}
        onClose={() => setActionRequest(null)}
        onConfirm={(values) => void handleConfirm(values)}
      />
    </section>
  );
}
