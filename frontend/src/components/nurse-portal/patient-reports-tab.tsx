"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Calendar,
  ChevronLeft,
  Clock,
  FileText,
  Lock,
  Pencil,
  Quote,
  ShieldCheck,
  User,
  X,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { toast } from "react-hot-toast";
import { nursePortalService } from "@/services/nurse-portal.service";
import { NursingReport } from "@/types/patient";
import { ReportWriter } from "@/components/nurse-portal/report-writer";
import NursingReportForm from "@/components/patients/NursingReportForm";
import { ClinicalPanel } from "@/components/nurse-portal/ui/clinical-panel";
import {
  ClinicalEmptyState,
  ClinicalErrorState,
  ClinicalListSkeleton,
} from "@/components/nurse-portal/ui/clinical-states";
import { cn } from "@/lib/utils";

interface PatientReportsTabProps {
  patientId: number;
}

const SHIFT_LABELS: Record<string, string> = {
  Morning: "صبح",
  Evening: "عصر",
  Night: "شب",
};

const SHIFT_BADGE: Record<string, string> = {
  Morning: "border-amber-100 bg-amber-50 text-amber-700",
  Evening: "border-sky-100 bg-sky-50 text-sky-700",
  Night: "border-violet-100 bg-violet-50 text-violet-700",
};

function shiftLabel(shift?: string): string {
  if (!shift) return "نامشخص";
  return SHIFT_LABELS[shift] ?? shift;
}

function formatReportDate(iso?: string): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("fa-IR");
}

function formatReportTime(iso?: string): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleTimeString("fa-IR", { hour: "2-digit", minute: "2-digit" });
}

export function PatientReportsTab({ patientId }: PatientReportsTabProps) {
  const [reports, setReports] = useState<NursingReport[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [hasError, setHasError] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [viewingReport, setViewingReport] = useState<NursingReport | null>(null);
  const [editingReportId, setEditingReportId] = useState<number | null>(null);

  useEffect(() => {
    let isActive = true;

    const loadReports = async () => {
      setIsLoading(true);
      setHasError(false);
      try {
        const data = await nursePortalService.getPatientReports(patientId);
        if (!isActive) return;
        const list = Array.isArray(data) ? [...data] : [];
        list.sort(
          (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        );
        setReports(list);
      } catch (error) {
        console.error("Error fetching patient reports:", error);
        if (!isActive) return;
        setHasError(true);
        setReports([]);
      } finally {
        if (isActive) setIsLoading(false);
      }
    };

    loadReports();

    return () => {
      isActive = false;
    };
  }, [patientId, reloadKey]);

  const editableCount = useMemo(
    () => reports.filter((r) => r.canEdit).length,
    [reports]
  );

  return (
    <div className="space-y-4">
      <ClinicalPanel
        title="گزارش‌های پرستاری این بیمار"
        subtitle="تنها گزارش‌هایی که خودتان ثبت کرده‌اید نمایش داده می‌شود"
        icon={ShieldCheck}
        count={reports.length}
        action={
          <ReportWriter
            patientId={patientId}
            onSuccess={() => setReloadKey((key) => key + 1)}
            trigger={
              <button
                type="button"
                className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-medical-600 px-4 text-sm font-black text-white shadow-glow-medical transition-colors hover:bg-medical-700 sm:min-h-12 sm:px-5 lg:min-h-[3.25rem] lg:px-6 lg:text-base"
              >
                <FileText className="h-4 w-4" aria-hidden="true" />
                گزارش جدید
              </button>
            }
          />
        }
      >
        <p className="mb-4 flex items-start gap-2 rounded-xl border border-medical-100 bg-medical-50/60 px-3 py-2 text-[11px] font-bold leading-5 text-medical-700">
          <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          امکان ویرایش هر گزارش تنها تا یک ساعت پس از پایان شیفتِ ثبت آن فعال است؛ پس از آن فقط قابل مشاهده خواهد بود.
        </p>

        {isLoading ? (
          <ClinicalListSkeleton rows={3} />
        ) : hasError ? (
          <ClinicalErrorState
            title="گزارش‌ها دریافت نشد"
            description="ارتباط با سرور برای دریافت گزارش‌های این بیمار برقرار نشد."
            onRetry={() => setReloadKey((key) => key + 1)}
          />
        ) : reports.length === 0 ? (
          <ClinicalEmptyState
            icon={FileText}
            title="هنوز گزارشی ثبت نکرده‌اید"
            description="با ثبت اولین گزارش، تاریخچه گزارش‌های شما برای این بیمار در همین بخش نمایش داده می‌شود."
          />
        ) : (
          <ul className="space-y-3">
            {reports.map((report) => (
              <ReportCard
                key={report.id}
                report={report}
                onView={() => setViewingReport(report)}
                onEdit={() => setEditingReportId(report.id)}
              />
            ))}
          </ul>
        )}

        {editableCount > 0 && !isLoading && !hasError ? (
          <p className="mt-3 text-[11px] font-bold text-clinical-muted">
            {editableCount} گزارش هنوز در بازه ویرایش قرار دارد.
          </p>
        ) : null}
      </ClinicalPanel>

      <AnimatePresence>
        {viewingReport ? (
          <ReportDetailModal
            report={viewingReport}
            onClose={() => setViewingReport(null)}
            onEdit={
              viewingReport.canEdit
                ? () => {
                    const id = viewingReport.id;
                    setViewingReport(null);
                    setEditingReportId(id);
                  }
                : undefined
            }
          />
        ) : null}
      </AnimatePresence>

      <AnimatePresence>
        {editingReportId !== null ? (
          <div className="fixed inset-0 z-[110] flex items-end justify-center bg-black/60 backdrop-blur-sm sm:items-center sm:p-4">
            <motion.div
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 24 }}
              transition={{ duration: 0.18 }}
              className="max-h-[92vh] w-full max-w-4xl overflow-y-auto"
            >
              <NursingReportForm
                patientId={patientId}
                reportId={editingReportId}
                onSuccess={() => {
                  setEditingReportId(null);
                  toast.success("گزارش با موفقیت ویرایش شد");
                  setReloadKey((key) => key + 1);
                }}
                onCancel={() => setEditingReportId(null)}
              />
            </motion.div>
          </div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}

function ReportCard({
  report,
  onView,
  onEdit,
}: {
  report: NursingReport;
  onView: () => void;
  onEdit: () => void;
}) {
  const time = formatReportTime(report.createdAt);
  const canEdit = Boolean(report.canEdit);

  return (
    <li>
      <article className="rounded-2xl border border-clinical-line bg-white p-4 shadow-soft-sm transition-colors hover:border-medical-100">
        <div className="flex items-start gap-3">
          <span
            className={cn(
              "grid h-11 w-11 shrink-0 place-items-center rounded-2xl border text-sm font-black",
              canEdit
                ? "border-emerald-100 bg-emerald-50 text-emerald-600"
                : "border-medical-100 bg-medical-50 text-medical-600"
            )}
            aria-hidden="true"
          >
            <FileText className="h-5 w-5" />
          </span>

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <span
                className={cn(
                  "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-black",
                  SHIFT_BADGE[report.shift] ??
                    "border-clinical-line bg-clinical-surface-muted text-clinical-muted"
                )}
              >
                <Clock className="h-3 w-3" aria-hidden="true" />
                شیفت {shiftLabel(report.shift)}
              </span>
              <span className="inline-flex items-center gap-1 rounded-full border border-clinical-line bg-clinical-surface-muted px-2 py-0.5 text-[11px] font-bold text-clinical-muted">
                <Calendar className="h-3 w-3" aria-hidden="true" />
                {formatReportDate(report.createdAt)}
                {time ? ` • ${time}` : ""}
              </span>
            </div>

            <div className="mt-2">
              {canEdit ? (
                <span className="inline-flex items-center gap-1 rounded-full border border-emerald-100 bg-emerald-50 px-2 py-0.5 text-[11px] font-black text-emerald-700">
                  <Pencil className="h-3 w-3" aria-hidden="true" />
                  قابل ویرایش
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-full border border-clinical-line bg-clinical-surface-muted px-2 py-0.5 text-[11px] font-bold text-clinical-muted-soft">
                  <Lock className="h-3 w-3" aria-hidden="true" />
                  بازه ویرایش پایان یافته
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="relative mt-3 rounded-2xl border border-clinical-line bg-clinical-surface-muted p-4">
          <Quote
            className="pointer-events-none absolute left-3 top-3 h-6 w-6 -scale-x-100 text-clinical-line"
            aria-hidden="true"
          />
          <p className="relative z-10 line-clamp-4 pr-1 text-xs font-medium leading-6 text-clinical-ink">
            {report.content}
          </p>
        </div>

        <div className="mt-3 flex items-center justify-between gap-2 border-t border-clinical-line pt-3">
          {canEdit ? (
            <button
              type="button"
              onClick={onEdit}
              className="inline-flex min-h-9 items-center gap-1 rounded-lg px-3 text-xs font-black text-medical-600 transition-colors hover:bg-medical-50"
            >
              <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
              ویرایش گزارش
            </button>
          ) : (
            <span className="px-1 text-[11px] font-medium text-clinical-muted-soft">
              مشاهده فقط
            </span>
          )}

          <button
            type="button"
            onClick={onView}
            className="inline-flex min-h-9 items-center gap-1 rounded-lg px-3 text-xs font-black text-medical-600 transition-colors hover:bg-medical-50"
          >
            جزئیات کامل
            <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </article>
    </li>
  );
}

function ReportDetailModal({
  report,
  onClose,
  onEdit,
}: {
  report: NursingReport;
  onClose: () => void;
  onEdit?: () => void;
}) {
  const time = formatReportTime(report.createdAt);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="جزئیات گزارش"
      className="fixed inset-0 z-[110] flex items-end justify-center bg-black/60 backdrop-blur-sm sm:items-center sm:p-4"
    >
      <motion.div
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: 24 }}
        transition={{ duration: 0.18 }}
        className="flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-t-[2rem] bg-white shadow-soft-lg sm:rounded-[2rem]"
      >
        <div className="flex items-center justify-between gap-3 border-b border-clinical-line p-4">
          <h2 className="flex items-center gap-2 text-base font-black text-clinical-ink">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-medical-50 text-medical-600">
              <FileText className="h-4 w-4" aria-hidden="true" />
            </span>
            جزئیات گزارش
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="بستن"
            className="grid h-9 w-9 place-items-center rounded-full bg-clinical-surface-muted text-clinical-muted transition-colors hover:bg-rose-50 hover:text-rose-600"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-2xl border border-clinical-line bg-clinical-surface-muted p-4">
              <div className="flex items-center gap-1.5 text-[11px] font-black text-clinical-muted">
                <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                شیفت
              </div>
              <div className="mt-1 text-sm font-black text-clinical-ink">
                {shiftLabel(report.shift)}
              </div>
            </div>
            <div className="rounded-2xl border border-clinical-line bg-clinical-surface-muted p-4">
              <div className="flex items-center gap-1.5 text-[11px] font-black text-clinical-muted">
                <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                تاریخ ثبت
              </div>
              <div className="mt-1 text-sm font-black text-clinical-ink">
                {formatReportDate(report.createdAt)}
                {time ? ` • ${time}` : ""}
              </div>
            </div>
          </div>

          <div>
            <div className="mb-1.5 text-[11px] font-black text-clinical-muted">متن گزارش</div>
            <div className="min-h-[150px] whitespace-pre-wrap rounded-2xl border border-clinical-line bg-white p-4 text-sm font-medium leading-7 text-clinical-ink">
              {report.content}
            </div>
          </div>

          {report.authorName ? (
            <p className="flex items-center gap-1.5 text-[11px] font-bold text-clinical-muted">
              <User className="h-3.5 w-3.5" aria-hidden="true" />
              ثبت‌شده توسط: <span className="text-clinical-ink">{report.authorName}</span>
            </p>
          ) : null}
        </div>

        <div className="flex gap-3 border-t border-clinical-line p-4">
          {onEdit ? (
            <button
              type="button"
              onClick={onEdit}
              className="inline-flex min-h-12 flex-1 items-center justify-center gap-1.5 rounded-2xl bg-medical-600 text-sm font-black text-white transition-colors hover:bg-medical-700"
            >
              <Pencil className="h-4 w-4" aria-hidden="true" />
              ویرایش گزارش
            </button>
          ) : null}
          <button
            type="button"
            onClick={onClose}
            className="min-h-12 flex-1 rounded-2xl border border-clinical-line bg-white text-sm font-black text-clinical-muted transition-colors hover:bg-clinical-surface-muted"
          >
            بستن
          </button>
        </div>
      </motion.div>
    </div>
  );
}
