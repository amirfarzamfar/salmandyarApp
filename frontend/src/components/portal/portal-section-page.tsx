"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import DatePicker from "react-multi-date-picker";
import persian from "react-date-object/calendars/persian";
import persian_fa from "react-date-object/locales/persian_fa";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, CalendarDays, FileText, Search, ShieldCheck } from "lucide-react";
import { patientService } from "@/services/patient.service";
import { PatientProfileService } from "@/services/patient-profile.service";
import { formatTehranDateValue } from "@/lib/tehran-date";
import { NursingReport } from "@/types/patient";
import { VitalSignsChart } from "@/components/portal/vital-signs-chart";
import { VitalSignsHistory } from "@/components/portal/vital-signs-history";
import { NursingReportDetailModal } from "@/components/portal/nursing-report-detail-modal";
import { CarePlanCards } from "@/components/portal/care-plan-cards";
import { PatientCarePlanView } from "@/components/portal/patient-care-plan-view";
import { MedicationTimeline } from "@/components/portal/medication-timeline";
import { PatientVitalsSelfReport } from "@/components/portal/patient-vitals-self-report";
import { PatientMedicationSelfReport } from "@/components/portal/patient-medication-self-report";
import { DocumentCards } from "@/components/portal/document-cards";
import { PortalCard } from "@/components/portal/ui/portal-card";
import { LowStockNotificationBanner } from "@/components/notifications/LowStockNotificationBanner";
import { cn } from "@/lib/utils";

export type PortalSectionKey = "vitals" | "reports" | "care-plan" | "medications" | "documents";

const sectionMeta: Record<PortalSectionKey, { title: string; description: string }> = {
  vitals: { title: "علائم حیاتی", description: "آخرین اندازه‌گیری‌ها، تاریخچه و روند تغییرات" },
  reports: { title: "گزارش‌های مراقبت", description: "گزارش‌های ثبت‌شده توسط تیم مراقبت" },
  "care-plan": { title: "برنامه مراقبتی", description: "خدمات برنامه‌ریزی‌شده و نوبت‌های دارویی" },
  medications: { title: "داروهای من", description: "برنامه امروز، ثبت مصرف و سوابق دارویی" },
  documents: { title: "مدارک پزشکی", description: "مدارک بارگذاری‌شده در پرونده سلامت" },
};

interface PortalSectionPageProps {
  section: PortalSectionKey;
}

export function PortalSectionPage({ section }: PortalSectionPageProps) {
  const [selectedReport, setSelectedReport] = useState<NursingReport | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedShift, setSelectedShift] = useState("All");
  const [selectedDate, setSelectedDate] = useState("");
  const patientQuery = useQuery({
    queryKey: ["portal-accessible-patient"],
    queryFn: () => patientService.getAccessiblePatient(),
  });
  const patientId = patientQuery.data?.id;

  const reportsQuery = useQuery({
    queryKey: ["patient-reports", patientId],
    queryFn: () => patientService.getReports(patientId!),
    enabled: section === "reports" && Boolean(patientId),
  });
  const profileQuery = useQuery({
    queryKey: ["patient-profile", "me"],
    queryFn: () => PatientProfileService.getMyProfile(),
    enabled: section === "documents",
  });
  const selfServiceQuery = useQuery({
    queryKey: ["portal-self-service-access", patientId],
    queryFn: () => patientService.getSelfServiceAccess(patientId!),
    enabled: (section === "vitals" || section === "medications") && Boolean(patientId),
  });

  const vitalsFeature = selfServiceQuery.data?.features.find((feature) => feature.featureKey === "VitalSigns") ?? null;
  const kardexFeature = selfServiceQuery.data?.features.find((feature) => feature.featureKey === "MedicationKardex") ?? null;

  const filteredReports = useMemo(() => {
    const normalizedSearch = searchTerm.trim().toLocaleLowerCase("fa-IR");
    return [...(reportsQuery.data ?? [])]
      .filter((report) => {
        const matchesSearch =
          !normalizedSearch ||
          report.content.toLocaleLowerCase("fa-IR").includes(normalizedSearch) ||
          (report.authorName ?? "").toLocaleLowerCase("fa-IR").includes(normalizedSearch);
        const matchesShift = selectedShift === "All" || report.shift === selectedShift;
        const reportDay = formatTehranDateValue(new Date(report.createdAt));
        const matchesDate = !selectedDate || reportDay === selectedDate;
        return matchesSearch && matchesShift && matchesDate;
      })
      .sort((left, right) => new Date(right.createdAt).getTime() - new Date(left.createdAt).getTime());
  }, [reportsQuery.data, searchTerm, selectedDate, selectedShift]);

  const meta = sectionMeta[section];

  if (patientQuery.isPending) {
    return (
      <div className="space-y-4 px-4 py-6">
        <div className="h-24 animate-pulse rounded-3xl bg-white" />
        <div className="h-72 animate-pulse rounded-3xl bg-white" />
      </div>
    );
  }

  if (patientQuery.isError) {
    return (
      <div className="px-4 py-6">
        <SectionMessage message="دریافت پرونده بیمار با مشکل روبه‌رو شد. کمی بعد دوباره تلاش کنید." tone="error" />
      </div>
    );
  }

  if (!patientId) {
    return (
      <div className="px-4 py-6">
        <SectionMessage message="پرونده بیماری برای این حساب کاربری در دسترس نیست." tone="neutral" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 pb-8 pt-1 sm:px-6">
      <header className="flex items-start gap-3 rounded-[20px] border border-slate-200 bg-white p-5 sm:items-center sm:p-6">
        <Link
          href="/portal"
          aria-label="بازگشت به خانه"
          className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-teal-50 text-teal-800 transition hover:bg-teal-100"
        >
          <ArrowRight className="h-5 w-5" aria-hidden="true" />
        </Link>
        <div className="min-w-0">
          <h1 className="text-xl font-bold text-slate-900">{meta.title}</h1>
          <p className="mt-1 text-sm leading-6 text-slate-600">{meta.description}</p>
        </div>
      </header>

      {section === "vitals" && (
        <div className="space-y-5">
          <PatientVitalsSelfReport
            patientId={patientId}
            feature={vitalsFeature}
            globalMessage={selfServiceQuery.data?.statusMessage}
            isLoading={selfServiceQuery.isPending}
            onSubmitted={() => void selfServiceQuery.refetch()}
          />
          <VitalSignsChart patientId={patientId} />
          <VitalSignsHistory patientId={patientId} />
        </div>
      )}

      {section === "reports" && (
        <section className="space-y-4">
          <PortalCard className="border border-slate-100 bg-white p-4 shadow-sm sm:p-5">
            <div className="mb-4 flex items-center gap-2">
              <Search className="h-5 w-5 text-teal-700" aria-hidden="true" />
              <h2 className="font-black text-slate-900">جست‌وجو و فیلتر گزارش‌ها</h2>
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <label className="relative sm:col-span-1">
                <span className="sr-only">جست‌وجو در گزارش‌ها</span>
                <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
                <input
                  value={searchTerm}
                  onChange={(event) => setSearchTerm(event.target.value)}
                  placeholder="جست‌وجوی متن یا نام ثبت‌کننده"
                  className="min-h-11 w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-3 pr-10 text-sm outline-none transition focus:border-teal-400 focus:bg-white"
                />
              </label>
              <label>
                <span className="sr-only">فیلتر شیفت</span>
                <select
                  value={selectedShift}
                  onChange={(event) => setSelectedShift(event.target.value)}
                  className="min-h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none focus:border-teal-400"
                >
                  <option value="All">همه شیفت‌ها</option>
                  <option value="Morning">شیفت صبح</option>
                  <option value="Evening">شیفت عصر</option>
                  <option value="Night">شیفت شب</option>
                </select>
              </label>
              <label>
                <span className="sr-only">فیلتر تاریخ</span>
                <DatePicker
                  value={selectedDate ? new Date(`${selectedDate}T12:00:00`) : ""}
                  onChange={(date) => setSelectedDate(date?.isValid ? formatTehranDateValue(date.toDate()) : "")}
                  calendar={persian}
                  locale={persian_fa}
                  format="YYYY/MM/DD"
                  calendarPosition="bottom-right"
                  inputClass="min-h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none focus:border-teal-400"
                  containerClassName="w-full"
                  placeholder="انتخاب تاریخ"
                />
              </label>
            </div>
            {selectedDate && (
              <button
                type="button"
                onClick={() => setSelectedDate("")}
                className="mt-3 rounded-lg px-2 py-1 text-xs font-bold text-teal-800 hover:bg-teal-50"
              >
                پاک‌کردن فیلتر تاریخ
              </button>
            )}
          </PortalCard>

          {reportsQuery.isPending ? (
            <div className="h-48 animate-pulse rounded-3xl bg-white" />
          ) : reportsQuery.isError ? (
            <SectionMessage message="دریافت گزارش‌های مراقبتی انجام نشد." tone="error" />
          ) : filteredReports.length === 0 ? (
            <SectionMessage message="گزارشی با این جست‌وجو و فیلترها پیدا نشد." tone="neutral" />
          ) : (
            <div className="space-y-3">
              {filteredReports.map((report) => (
                <button
                  key={report.id}
                  type="button"
                  onClick={() => setSelectedReport(report)}
                  className="flex w-full items-start gap-3 rounded-2xl border border-slate-100 bg-white p-4 text-right shadow-sm transition hover:border-teal-200 hover:shadow-md"
                >
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
                    <FileText className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-sm font-black text-slate-900">گزارش مراقبت</span>
                      <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-bold text-slate-600">
                        {report.shift === "Morning" ? "صبح" : report.shift === "Evening" ? "عصر" : "شب"}
                      </span>
                    </span>
                    <span className="mt-1 block text-xs text-slate-500">
                      {report.authorName || "پرستار"} · {new Date(report.createdAt).toLocaleString("fa-IR", { timeZone: "Asia/Tehran" })}
                    </span>
                    <span className="mt-2 block line-clamp-2 text-sm leading-6 text-slate-700">{report.content}</span>
                  </span>
                </button>
              ))}
            </div>
          )}
          <NursingReportDetailModal
            report={selectedReport}
            isOpen={selectedReport !== null}
            onClose={() => setSelectedReport(null)}
          />
        </section>
      )}

      {section === "care-plan" && (
        <div className="space-y-5">
          <PatientCarePlanView patientId={patientId} />
          <CarePlanCards patientId={patientId} />
          <MedicationTimeline patientId={patientId} />
        </div>
      )}

      {section === "medications" && (
        <div className="space-y-5">
          <LowStockNotificationBanner appearance="portal" />
          <PatientMedicationSelfReport
            patientId={patientId}
            feature={kardexFeature}
            globalMessage={selfServiceQuery.data?.statusMessage}
            isLoading={selfServiceQuery.isPending}
            onSubmitted={() => void selfServiceQuery.refetch()}
          />
          <MedicationTimeline patientId={patientId} />
        </div>
      )}

      {section === "documents" && (
        profileQuery.isPending ? (
          <div className="h-48 animate-pulse rounded-3xl bg-white" />
        ) : profileQuery.isError ? (
          <SectionMessage message="دریافت مدارک پرونده انجام نشد." tone="error" />
        ) : (
          <DocumentCards documents={profileQuery.data?.documents ?? []} />
        )
      )}
    </div>
  );
}

function SectionMessage({ message, tone }: { message: string; tone: "error" | "neutral" }) {
  return (
    <div
      role="status"
      className={cn(
        "rounded-3xl border p-6 text-center text-sm leading-7",
        tone === "error"
          ? "border-rose-100 bg-rose-50 text-rose-800"
          : "border-dashed border-slate-200 bg-white text-slate-600"
      )}
    >
      {tone === "neutral" && <CalendarDays className="mx-auto mb-2 h-6 w-6 text-slate-400" aria-hidden="true" />}
      {tone === "error" && <ShieldCheck className="mx-auto mb-2 h-6 w-6 text-rose-500" aria-hidden="true" />}
      {message}
    </div>
  );
}
