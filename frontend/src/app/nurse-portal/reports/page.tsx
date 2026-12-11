"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  Calendar,
  ChevronLeft,
  Clock,
  FileText,
  Quote,
  Search,
  User,
  Users,
  X,
} from "lucide-react";
import { toast } from "react-hot-toast";
import { nursePortalService } from "@/services/nurse-portal.service";
import { NursingReport } from "@/types/patient";
import { PatientSelector } from "@/components/nurse-portal/PatientSelector";
import { ReportWriter } from "@/components/nurse-portal/report-writer";
import NursingReportForm from "@/components/patients/NursingReportForm";
import { ClinicalPanel } from "@/components/nurse-portal/ui/clinical-panel";
import { ClinicalStatTile } from "@/components/nurse-portal/ui/clinical-stat-tile";
import {
  ClinicalEmptyState,
  ClinicalErrorState,
  ClinicalListSkeleton,
} from "@/components/nurse-portal/ui/clinical-states";
import { cn } from "@/lib/utils";

type ShiftFilter = "all" | "Morning" | "Evening" | "Night";

const SHIFT_FILTERS: ShiftFilter[] = ["all", "Morning", "Evening", "Night"];

const SHIFT_LABELS: Record<string, string> = {
  Morning: "صبح",
  Evening: "عصر",
  Night: "شب",
};

function shiftLabel(shift?: string): string {
  if (!shift) return "—";
  return SHIFT_LABELS[shift] ?? shift;
}

function formatReportDate(iso?: string): string {
  if (!iso) return "تاریخ نامعتبر";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "تاریخ نامعتبر";
  return d.toLocaleDateString("fa-IR");
}

function formatReportTime(iso?: string): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleTimeString("fa-IR", { hour: "2-digit", minute: "2-digit" });
}

export default function NurseReportsPage() {
  const searchParams = useSearchParams();
  const [reports, setReports] = useState<NursingReport[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [hasError, setHasError] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [searchTerm, setSearchTerm] = useState("");
  const [shiftFilter, setShiftFilter] = useState<ShiftFilter>("all");
  const [patientFilter, setPatientFilter] = useState<number | "all">("all");
  const [isPatientSelectorOpen, setIsPatientSelectorOpen] = useState(
    searchParams.get("new") === "1"
  );
  const [selectedPatientForReport, setSelectedPatientForReport] = useState<number | null>(null);
  const [viewingReport, setViewingReport] = useState<NursingReport | null>(null);
  const [editingReportId, setEditingReportId] = useState<number | null>(null);

  // Helper to normalize report data from backend (handles PascalCase, camelCase, etc.)
  const normalizeReport = (r: any): NursingReport => ({
    id: r.id || r.Id || r.ID || Math.floor(Math.random() * 100000),
    content: r.content || r.Content || r.body || "",
    patientName: r.patientName || r.PatientName || r.patient?.name || "نامشخص",
    shift: r.shift || r.Shift || "Morning",
    createdAt: r.createdAt || r.CreatedAt || new Date().toISOString(),
    careRecipientId: r.careRecipientId || r.CareRecipientId || r.patientId || 0,
    authorName: r.authorName || r.AuthorName,
    canEdit: r.canEdit ?? r.CanEdit ?? false,
  });

  const fetchAllReports = useCallback(async () => {
    try {
      setIsLoading(true);
      setHasError(false);
      const response = await nursePortalService.getAllMyReports();

      // Handle various response structures (array, { data: [] }, { items: [] })
      let reportsData: any[] = [];
      if (Array.isArray(response)) {
        reportsData = response;
      } else if (response && Array.isArray(response.data)) {
        reportsData = response.data;
      } else if (response && Array.isArray(response.items)) {
        reportsData = response.items;
      } else if (response && Array.isArray(response.value)) {
        reportsData = response.value;
      }

      setReports(reportsData.map(normalizeReport));
    } catch (error) {
      console.error("Error fetching reports:", error);
      setHasError(true);
      setReports([]);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAllReports();
  }, [fetchAllReports, reloadKey]);

  const today = useMemo(() => new Date().toISOString().slice(0, 10), []);

  const todayReports = useMemo(
    () => reports.filter((r) => r.createdAt?.slice(0, 10) === today).length,
    [reports, today]
  );

  const patientOptions = useMemo(() => {
    const map = new Map<number, string>();
    reports.forEach((r) => {
      if (!map.has(r.careRecipientId)) map.set(r.careRecipientId, r.patientName);
    });
    return Array.from(map, ([id, name]) => ({ id, name }));
  }, [reports]);

  const filteredReports = useMemo(() => {
    const term = searchTerm.toLowerCase().trim();
    return reports.filter((r) => {
      const matchesTerm =
        term.length === 0 ||
        (r.content || "").toLowerCase().includes(term) ||
        (r.patientName || "").toLowerCase().includes(term) ||
        (r.authorName || "").toLowerCase().includes(term);
      const matchesShift = shiftFilter === "all" || r.shift === shiftFilter;
      const matchesPatient = patientFilter === "all" || r.careRecipientId === patientFilter;
      return matchesTerm && matchesShift && matchesPatient;
    });
  }, [reports, searchTerm, shiftFilter, patientFilter]);

  const hasActiveFilters =
    searchTerm.trim().length > 0 || shiftFilter !== "all" || patientFilter !== "all";

  const openReportForNew = () => setIsPatientSelectorOpen(true);

  return (
    <div className="space-y-5 pb-24">
      {/* Page header */}
      <header className="clinical-panel p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-lg font-black text-clinical-ink">گزارش‌های پرستاری</h1>
            <p className="mt-1 text-xs font-medium text-clinical-muted">
              آرشیو کامل گزارش‌های ثبت‌شده در شیفت‌های شما
            </p>
          </div>
          <button
            type="button"
            onClick={openReportForNew}
            className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-xl bg-medical-600 px-4 text-sm font-black text-white shadow-glow-medical transition-colors hover:bg-medical-700 sm:min-h-12 sm:px-5 lg:min-h-[3.25rem] lg:px-6 lg:text-base"
          >
            <FileText className="h-4 w-4" aria-hidden="true" />
            گزارش جدید
          </button>
        </div>
      </header>

      {/* Summary — derived from real report data only */}
      <section className="grid grid-cols-3 gap-3">
        <ClinicalStatTile icon={FileText} label="کل گزارش‌ها" value={reports.length} tone="neutral" />
        <ClinicalStatTile icon={Calendar} label="گزارش‌های امروز" value={todayReports} tone="info" />
        <ClinicalStatTile icon={Users} label="بیماران گزارش‌شده" value={patientOptions.length} tone="neutral" />
      </section>

      {/* Filters */}
      <ClinicalPanel title="جستجو و فیلتر" icon={Search} noPadding>
        <div className="space-y-3 p-4">
          <div className="relative">
            <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-4">
              <Search className="h-4 w-4 text-clinical-muted-soft" />
            </div>
            <input
              type="text"
              className="block min-h-12 w-full rounded-2xl border border-clinical-line bg-clinical-surface-muted py-3 pr-11 pl-4 text-sm font-bold text-clinical-ink placeholder-clinical-muted-soft outline-none transition-colors focus:border-medical-300 focus:bg-white focus:ring-2 focus:ring-medical-100"
              placeholder="جستجو در متن گزارش، نام بیمار یا ثبت‌کننده..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>

          <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-hide">
            {SHIFT_FILTERS.map((filter) => (
              <button
                key={filter}
                type="button"
                onClick={() => setShiftFilter(filter)}
                aria-pressed={shiftFilter === filter}
                className={cn(
                  "min-h-9 shrink-0 rounded-xl px-4 text-xs font-black whitespace-nowrap transition-colors",
                  shiftFilter === filter
                    ? "bg-medical-500 text-white shadow-glow-medical"
                    : "border border-clinical-line bg-white text-clinical-muted"
                )}
              >
                {filter === "all" ? "همه شیفت‌ها" : SHIFT_LABELS[filter]}
              </button>
            ))}

            {patientOptions.length > 1 ? (
              <select
                value={patientFilter}
                onChange={(e) =>
                  setPatientFilter(e.target.value === "all" ? "all" : Number(e.target.value))
                }
                className="min-h-9 shrink-0 rounded-xl border border-clinical-line bg-white px-3 text-xs font-black text-clinical-muted outline-none focus:border-medical-300"
                aria-label="فیلتر بر اساس بیمار"
              >
                <option value="all">همه بیماران</option>
                {patientOptions.map((patient) => (
                  <option key={patient.id} value={patient.id}>
                    {patient.name}
                  </option>
                ))}
              </select>
            ) : null}
          </div>
        </div>
      </ClinicalPanel>

      {/* Reports list */}
      <ClinicalPanel
        title="تاریخچه گزارش‌ها"
        icon={FileText}
        count={filteredReports.length}
        subtitle={hasActiveFilters ? "نتایج فیلترشده" : "جدیدترین گزارش‌ها در ابتدا"}
        noPadding
      >
        <div className="space-y-3 p-4">
          {isLoading ? (
            <ClinicalListSkeleton rows={4} />
          ) : hasError ? (
            <ClinicalErrorState onRetry={() => setReloadKey((key) => key + 1)} />
          ) : filteredReports.length === 0 ? (
            <ClinicalEmptyState
              icon={FileText}
              title={hasActiveFilters ? "گزارشی مطابق فیلتر یافت نشد" : "هنوز گزارشی ثبت نشده است"}
              description={
                hasActiveFilters
                  ? "عبارت جستجو یا فیلترها را تغییر دهید."
                  : "برای ثبت اولین گزارش، بیمار را انتخاب کنید."
              }
              action={
                hasActiveFilters ? (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchTerm("");
                      setShiftFilter("all");
                      setPatientFilter("all");
                    }}
                    className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-clinical-line bg-white px-4 text-sm font-black text-clinical-muted"
                  >
                    پاک کردن فیلترها
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={openReportForNew}
                    className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-medical-600 px-4 text-sm font-black text-white shadow-glow-medical"
                  >
                    ثبت اولین گزارش
                  </button>
                )
              }
            />
          ) : (
            <ul className="space-y-3">
              {filteredReports.map((report) => (
                <ReportRow
                  key={report.id}
                  report={report}
                  onView={() => setViewingReport(report)}
                  onEdit={() => setEditingReportId(report.id)}
                />
              ))}
            </ul>
          )}
        </div>
      </ClinicalPanel>

      {/* Floating action button (mobile) */}
      <button
        type="button"
        onClick={openReportForNew}
        aria-label="ثبت گزارش جدید"
        className="fixed bottom-24 left-6 z-40 grid h-14 w-14 place-items-center rounded-full bg-medical-600 text-white shadow-soft-lg transition-transform hover:scale-105 active:scale-95 md:hidden"
      >
        <FileText className="h-6 w-6" aria-hidden="true" />
      </button>

      <PatientSelector
        isOpen={isPatientSelectorOpen}
        onClose={() => setIsPatientSelectorOpen(false)}
        subtitle="برای ثبت سریع گزارش، بیمار را انتخاب کنید"
        onSelect={(patient) => {
          setIsPatientSelectorOpen(false);
          setSelectedPatientForReport(patient.id);
        }}
      />

      {selectedPatientForReport && (
        <ReportWriter
          isOpen={true}
          patientId={selectedPatientForReport}
          onClose={() => setSelectedPatientForReport(null)}
          onSuccess={() => {
            setSelectedPatientForReport(null);
            toast.success("گزارش با موفقیت ثبت شد");
            fetchAllReports();
          }}
        />
      )}

      {viewingReport ? (
        <ReportDetailModal report={viewingReport} onClose={() => setViewingReport(null)} />
      ) : null}

      {editingReportId !== null ? (
        <div className="fixed inset-0 z-[100] flex items-end justify-center bg-black/60 backdrop-blur-sm sm:items-center sm:p-4">
          <div className="w-full max-w-4xl">
            <NursingReportForm
              patientId={reports.find((r) => r.id === editingReportId)?.careRecipientId ?? 0}
              reportId={editingReportId}
              onSuccess={() => {
                setEditingReportId(null);
                toast.success("گزارش با موفقیت ویرایش شد");
                fetchAllReports();
              }}
              onCancel={() => setEditingReportId(null)}
            />
          </div>
        </div>
      ) : null}
    </div>
  );
}

function ReportRow({
  report,
  onView,
  onEdit,
}: {
  report: NursingReport;
  onView: () => void;
  onEdit: () => void;
}) {
  const time = formatReportTime(report.createdAt);

  return (
    <li>
      <article className="rounded-2xl border border-clinical-line bg-white p-4 shadow-soft-sm">
        <div className="flex items-start gap-3">
          <span
            className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl border border-medical-100 bg-medical-50 text-base font-black text-medical-600"
            aria-hidden="true"
          >
            {report.patientName?.charAt(0) ?? <User className="h-5 w-5" />}
          </span>

          <div className="min-w-0 flex-1">
            <h3 className="truncate text-sm font-black text-clinical-ink">{report.patientName}</h3>
            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
              <span className="inline-flex items-center gap-1 rounded-full border border-clinical-line bg-clinical-surface-muted px-2 py-0.5 text-[11px] font-bold text-clinical-muted">
                <Clock className="h-3 w-3" aria-hidden="true" />
                شیفت {shiftLabel(report.shift)}
              </span>
              <span className="inline-flex items-center gap-1 rounded-full border border-clinical-line bg-clinical-surface-muted px-2 py-0.5 text-[11px] font-bold text-clinical-muted">
                <Calendar className="h-3 w-3" aria-hidden="true" />
                {formatReportDate(report.createdAt)}
                {time ? ` • ${time}` : ""}
              </span>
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
          {report.canEdit ? (
            <button
              type="button"
              onClick={onEdit}
              className="inline-flex min-h-9 items-center gap-1 rounded-lg px-3 text-xs font-black text-medical-600 transition-colors hover:bg-medical-50"
            >
              ویرایش گزارش
            </button>
          ) : (
            <span className="px-3 text-[11px] font-medium text-clinical-muted-soft">
              قابل ویرایش در شیفت فعلی نیست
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

function ReportDetailModal({ report, onClose }: { report: NursingReport; onClose: () => void }) {
  const time = formatReportTime(report.createdAt);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="جزئیات گزارش"
      className="fixed inset-0 z-[100] flex items-end justify-center bg-black/60 backdrop-blur-sm sm:items-center sm:p-4"
    >
      <div className="flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-t-[2rem] bg-white shadow-soft-lg sm:rounded-[2rem]">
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
          <div className="flex items-center gap-3 rounded-2xl border border-clinical-line bg-clinical-surface-muted p-4">
            <span
              className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl border border-medical-100 bg-white text-lg font-black text-medical-600"
              aria-hidden="true"
            >
              {report.patientName?.charAt(0) ?? <User className="h-5 w-5" />}
            </span>
            <div className="min-w-0">
              <div className="text-[11px] font-black text-clinical-muted">نام بیمار</div>
              <div className="truncate text-base font-black text-clinical-ink">
                {report.patientName}
              </div>
            </div>
          </div>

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
            <p className="text-[11px] font-bold text-clinical-muted">
              ثبت‌شده توسط: <span className="text-clinical-ink">{report.authorName}</span>
            </p>
          ) : null}
        </div>

        <div className="border-t border-clinical-line p-4">
          <button
            type="button"
            onClick={onClose}
            className="min-h-12 w-full rounded-2xl bg-medical-600 text-sm font-black text-white transition-colors hover:bg-medical-700"
          >
            بستن
          </button>
        </div>
      </div>
    </div>
  );
}
