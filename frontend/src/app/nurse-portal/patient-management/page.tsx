"use client";

import { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ChevronLeft,
  Filter,
  HeartPulse,
  Plus,
  Search,
  User,
  X,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { nursePortalService } from "@/services/nurse-portal.service";
import { PatientList } from "@/types/patient";
import { NurseVitalSignsForm } from "@/components/nurse-portal/vital-signs-form";
import { PatientSelector } from "@/components/nurse-portal/PatientSelector";
import { ClinicalPanel } from "@/components/nurse-portal/ui/clinical-panel";
import { ClinicalStatusBadge } from "@/components/nurse-portal/ui/clinical-status-badge";
import {
  ClinicalEmptyState,
  ClinicalErrorState,
  ClinicalListSkeleton,
} from "@/components/nurse-portal/ui/clinical-states";
import { formatPatientAge } from "@/utils/patient-display";
import { cn } from "@/lib/utils";

type PatientFilter = "all" | "stable" | "attention";

const PATIENT_FILTERS: { id: PatientFilter; label: string }[] = [
  { id: "all", label: "همه" },
  { id: "stable", label: "پایدار" },
  { id: "attention", label: "نیازمند توجه" },
];

export default function PatientManagementDashboard() {
  const searchParams = useSearchParams();
  const [patients, setPatients] = useState<PatientList[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [hasError, setHasError] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [activeFilter, setActiveFilter] = useState<PatientFilter>("all");
  const [selectedPatientForAdd, setSelectedPatientForAdd] = useState<PatientList | null>(null);
  const [isPatientSelectorOpen, setIsPatientSelectorOpen] = useState(searchParams.get("openVitals") === "1");

  useEffect(() => {
    let isActive = true;
    const fetchPatients = async () => {
      try {
        setIsLoading(true);
        setHasError(false);
        const data = await nursePortalService.getMyPatients();
        if (isActive) setPatients(data);
      } catch (error) {
        console.error(error);
        if (isActive) setHasError(true);
      } finally {
        if (isActive) setIsLoading(false);
      }
    };
    fetchPatients();
    return () => {
      isActive = false;
    };
  }, []);

  const filteredPatients = useMemo(() => {
    const term = searchTerm.trim();
    return patients.filter((patient) => {
      const matchesSearch =
        term.length === 0 ||
        `${patient.firstName} ${patient.lastName}`.includes(term) ||
        (patient.primaryDiagnosis ?? "").includes(term);
      const matchesFilter =
        activeFilter === "all"
          ? true
          : activeFilter === "stable"
            ? patient.currentStatus === "Stable"
            : patient.currentStatus !== "Stable";
      return matchesSearch && matchesFilter;
    });
  }, [patients, searchTerm, activeFilter]);

  return (
    <div className="space-y-4">
      <header className="flex items-end justify-between gap-3 px-1">
        <div>
          <h1 className="text-xl font-black tracking-tight text-clinical-ink">مدیریت بیماران</h1>
          <p className="mt-1 text-xs font-bold text-clinical-muted">پایش و ثبت وضعیت سلامت بیماران تحت مراقبت</p>
        </div>
        <button
          type="button"
          onClick={() => setIsPatientSelectorOpen(true)}
          className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-2xl bg-medical-600 px-4 text-sm font-black text-white shadow-glow-medical transition-colors sm:min-h-12 sm:px-5 lg:min-h-[3.25rem] lg:px-6 lg:text-base"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          ثبت علائم
        </button>
      </header>

      <ClinicalPanel title="لیست بیماران" icon={User} count={filteredPatients.length} noPadding>
        <div className="space-y-3 p-4">
          <div className="relative">
            <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-4">
              <Search className="h-4 w-4 text-clinical-muted-soft" aria-hidden="true" />
            </div>
            <input
              type="text"
              className="block min-h-12 w-full rounded-2xl border border-clinical-line bg-clinical-surface-muted py-3 pr-11 pl-4 text-sm font-bold text-clinical-ink placeholder-clinical-muted-soft outline-none transition-colors focus:border-medical-300 focus:bg-white focus:ring-2 focus:ring-medical-100"
              placeholder="جستجوی نام بیمار یا تشخیص..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>

          <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-hide">
            <Filter className="h-3.5 w-3.5 shrink-0 text-clinical-muted-soft" aria-hidden="true" />
            {PATIENT_FILTERS.map((filter) => (
              <button
                key={filter.id}
                type="button"
                onClick={() => setActiveFilter(filter.id)}
                aria-pressed={activeFilter === filter.id}
                className={cn(
                  "min-h-9 shrink-0 rounded-xl px-4 text-xs font-black whitespace-nowrap transition-colors",
                  activeFilter === filter.id
                    ? "bg-medical-500 text-white shadow-glow-medical"
                    : "border border-clinical-line bg-white text-clinical-muted"
                )}
              >
                {filter.label}
              </button>
            ))}
          </div>

          {isLoading ? (
            <ClinicalListSkeleton rows={5} />
          ) : hasError ? (
            <ClinicalErrorState
              description="لیست بیماران دریافت نشد. لطفاً دوباره تلاش کنید."
              onRetry={() => window.location.reload()}
            />
          ) : filteredPatients.length === 0 ? (
            <ClinicalEmptyState
              icon={User}
              title="بیماری یافت نشد"
              description="عبارت جستجو یا فیلتر را تغییر دهید."
            />
          ) : (
            <ul className="space-y-2">
              {filteredPatients.map((patient) => {
                const isStable = patient.currentStatus === "Stable";
                return (
                  <li key={patient.id}>
                    <div
                      className={cn(
                        "flex items-center gap-3 rounded-2xl border bg-white p-3 shadow-soft-sm",
                        isStable ? "border-clinical-line" : "border-rose-200"
                      )}
                    >
                      <Link
                        href={`/nurse-portal/patient/${patient.id}`}
                        className="group flex min-w-0 flex-1 items-center gap-3"
                      >
                        <span
                          className={cn(
                            "grid h-12 w-12 shrink-0 place-items-center rounded-2xl border text-lg font-black",
                            isStable
                              ? "border-emerald-100 bg-emerald-50 text-emerald-600"
                              : "border-rose-100 bg-rose-50 text-rose-600"
                          )}
                          aria-hidden="true"
                        >
                          {patient.firstName?.charAt(0) ?? <User className="h-6 w-6" />}
                        </span>

                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <h3 className="truncate text-sm font-black text-clinical-ink">
                              {patient.firstName} {patient.lastName}
                            </h3>
                            <span className="shrink-0 rounded-lg border border-clinical-line bg-clinical-surface-muted px-2 py-0.5 text-[10px] font-bold text-clinical-muted">
                              {formatPatientAge(patient.age, undefined)}
                            </span>
                          </div>
                          <div className="mt-1 flex flex-wrap items-center gap-2">
                            <ClinicalStatusBadge tone={isStable ? "normal" : "critical"} size="sm">
                              {isStable ? "پایدار" : "نیازمند توجه"}
                            </ClinicalStatusBadge>
                            <span className="truncate text-[11px] font-medium text-clinical-muted">
                              {patient.primaryDiagnosis || "بدون تشخیص ثبت‌شده"}
                            </span>
                          </div>
                        </div>
                      </Link>

                      <div className="flex shrink-0 items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setSelectedPatientForAdd(patient)}
                          aria-label={`ثبت علائم برای ${patient.firstName} ${patient.lastName}`}
                          className="grid h-10 w-10 place-items-center rounded-xl bg-medical-50 text-medical-600 transition-colors hover:bg-medical-100"
                        >
                          <HeartPulse className="h-4 w-4" aria-hidden="true" />
                        </button>
                        <Link
                          href={`/nurse-portal/patient/${patient.id}`}
                          aria-label={`مشاهده پرونده ${patient.firstName} ${patient.lastName}`}
                          className="grid h-10 w-10 place-items-center rounded-xl border border-clinical-line text-clinical-muted transition-colors hover:bg-clinical-surface-muted"
                        >
                          <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                        </Link>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </ClinicalPanel>

      <AnimatePresence>
        {selectedPatientForAdd && (
          <div className="fixed inset-0 z-50 overflow-y-auto bg-black/40 backdrop-blur-sm">
            <div className="flex min-h-full items-start justify-center p-4 pb-28 pt-8 sm:items-center sm:pb-4 sm:pt-4">
              <motion.div
                initial={{ opacity: 0, scale: 0.95, y: 20 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95, y: 20 }}
                transition={{ type: "spring", stiffness: 260, damping: 24 }}
                className="my-0 w-full max-w-lg sm:my-auto"
              >
                <div className="w-full overflow-hidden rounded-3xl border border-clinical-line bg-white shadow-soft-lg">
                  <div className="flex items-center justify-between gap-3 border-b border-clinical-line px-5 pt-5 pb-3">
                    <h3 className="text-base font-black leading-tight text-clinical-ink">
                      ثبت علائم برای <span className="text-medical-600">{selectedPatientForAdd.firstName} {selectedPatientForAdd.lastName}</span>
                    </h3>
                    <button
                      onClick={() => setSelectedPatientForAdd(null)}
                      aria-label="بستن فرم ثبت علائم"
                      className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-clinical-surface-muted text-clinical-muted transition-colors hover:text-clinical-ink"
                    >
                      <X className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                  <div className="px-3 pb-5 md:px-5">
                    <NurseVitalSignsForm
                      hideHeader
                      patientId={selectedPatientForAdd.id}
                      onSuccess={() => setSelectedPatientForAdd(null)}
                      onCancel={() => setSelectedPatientForAdd(null)}
                    />
                  </div>
                </div>
              </motion.div>
            </div>
          </div>
        )}
      </AnimatePresence>

      <PatientSelector
        isOpen={isPatientSelectorOpen}
        onClose={() => setIsPatientSelectorOpen(false)}
        subtitle="برای ثبت علائم، بیمار را انتخاب کنید"
        onSelect={(patient) => {
          setIsPatientSelectorOpen(false);
          setSelectedPatientForAdd(patient);
        }}
      />
    </div>
  );
}
