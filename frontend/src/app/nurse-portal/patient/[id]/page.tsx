"use client";

import { useState, useEffect, use } from "react";
import Link from "next/link";
import {
  Activity,
  AlertCircle,
  AlertTriangle,
  Calendar,
  ChevronDown,
  ChevronLeft,
  Droplet,
  FlaskConical,
  FileText,
  Info,
  ListChecks,
  MapPin,
  Pill,
  Ruler,
  Stethoscope,
  User,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { useQueryClient } from "@tanstack/react-query";
import { patientService } from "@/services/patient.service";
import {
  createHubConnection,
  isRealtimeEnabled,
  reportSignalRError,
  stopHubConnectionSafely,
} from "@/lib/network";
import { CareLevel, Patient, PatientAllergy } from "@/types/patient";
import { toast } from "react-hot-toast";
import { ThemeSwitcher } from "@/components/ui/theme-switcher";
import { VitalsManager } from "@/components/nurse-portal/vitals-manager";
import { PatientReportsTab } from "@/components/nurse-portal/patient-reports-tab";
import { ServiceTracker } from "@/components/nurse-portal/service-tracker";
import { MedicationTracker } from "@/components/nurse-portal/medication-tracker";
import { PatientLabsTab } from "@/features/labs/PatientLabsTab";
import { PatientCareTasksTab } from "@/components/nurse-portal/patient-care-tasks-tab";
import { PatientCarePlanTab } from "@/components/nurse-portal/patient-care-plan-tab";
import { ClinicalStatusBadge } from "@/components/nurse-portal/ui/clinical-status-badge";
import { ClinicalEmptyState, ClinicalErrorState, ClinicalSkeleton } from "@/components/nurse-portal/ui/clinical-states";
import { formatPatientAge } from "@/utils/patient-display";
import { cn } from "@/lib/utils";

type PatientTab = "vitals" | "meds" | "reports" | "services" | "labs" | "care";

const TABS: { id: PatientTab; label: string; icon: typeof Activity }[] = [
  { id: "vitals", label: "علائم حیاتی", icon: Activity },
  { id: "meds", label: "داروها", icon: Pill },
  { id: "reports", label: "گزارش", icon: FileText },
  { id: "services", label: "خدمات", icon: Calendar },
  { id: "labs", label: "آزمایش‌ها", icon: FlaskConical },
  { id: "care", label: "برنامه مراقبتی", icon: ListChecks },
];

const CARE_LEVEL_LABELS: Record<number, string> = {
  [CareLevel.Level1]: "سطح ۱ — مراقبت ویژه",
  [CareLevel.Level2]: "سطح ۲ — مراقبت گسترده",
  [CareLevel.Level3]: "سطح ۳ — مراقبت متوسط",
  [CareLevel.Level4]: "سطح ۴ — مراقبت پایه",
  [CareLevel.Level5]: "سطح ۵ — مراقبت حداقل",
};

export default function PatientDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [activeTab, setActiveTab] = useState<PatientTab>("vitals");
  const [careView, setCareView] = useState<"plans" | "tasks">("plans");
  const [patient, setPatient] = useState<Patient | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [hasError, setHasError] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let isActive = true;
    const fetchPatient = async () => {
      try {
        setIsLoading(true);
        setHasError(false);
        const data = await patientService.getById(parseInt(id));
        if (isActive) setPatient(data);
      } catch (error) {
        console.error(error);
        if (isActive) {
          setHasError(true);
          toast.error("خطا در دریافت اطلاعات بیمار");
        }
      } finally {
        if (isActive) setIsLoading(false);
      }
    };
    fetchPatient();
    return () => {
      isActive = false;
    };
  }, [id, reloadKey]);

  // به‌روزرسانی زنده: پس از تغییر برنامه یا وضعیت اقدامات بیمار، داده‌های مرتبط بازخوانی می‌شوند.
  const queryClient = useQueryClient();
  useEffect(() => {
    if (!patient || !isRealtimeEnabled()) return;

    const connection = createHubConnection({ hubPath: "/serviceHub" });
    let isActive = true;
    let startPromise: Promise<void> | null = null;
    let retryTimer: ReturnType<typeof setTimeout> | null = null;

    const refreshCareData = () => {
      queryClient.invalidateQueries({ queryKey: ["care-plan-dashboard"] });
      queryClient.invalidateQueries({ queryKey: ["care-plans"] });
      queryClient.invalidateQueries({ queryKey: ["care-tasks"] });
    };

    const startConnection = async () => {
      try {
        startPromise = connection.start();
        await startPromise;
        if (!isActive) {
          await stopHubConnectionSafely(connection);
          return;
        }
        await connection.invoke("JoinPatientGroup", patient.id.toString());
        connection.on("ReceiveCareTaskUpdate", refreshCareData);
        connection.on("ReceiveCarePlanUpdate", refreshCareData);
      } catch (err) {
        if (!isActive) return;
        reportSignalRError("SignalR nurse patient connection error", err);
        retryTimer = setTimeout(() => void startConnection(), 5000);
      } finally {
        startPromise = null;
      }
    };

    void startConnection();

    return () => {
      isActive = false;
      if (retryTimer) clearTimeout(retryTimer);
      connection.off("ReceiveCareTaskUpdate", refreshCareData);
      connection.off("ReceiveCarePlanUpdate", refreshCareData);
      void stopHubConnectionSafely(connection, startPromise);
    };
  }, [patient, queryClient]);

  if (isLoading) {
    return (
      <div className="space-y-4">
        <ClinicalSkeleton className="h-24 w-full rounded-[1.75rem]" />
        <ClinicalSkeleton className="h-40 w-full rounded-[1.75rem]" />
        <ClinicalSkeleton className="h-12 w-full rounded-2xl" />
      </div>
    );
  }

  if (hasError) {
    return (
      <div className="clinical-panel p-4">
        <ClinicalErrorState
          title="پرونده بیمار دریافت نشد"
          description="ارتباط با سرور برای دریافت این پرونده برقرار نشد."
          onRetry={() => setReloadKey((key) => key + 1)}
        />
      </div>
    );
  }

  if (!patient) {
    return (
      <div className="clinical-panel">
        <ClinicalEmptyState
          icon={AlertCircle}
          title="بیمار یافت نشد"
          description="اطلاعاتی برای این شناسه یافت نشد یا دسترسی شما محدود شده است."
          action={
            <Link
              href="/nurse-portal/patient-management"
              className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-clinical-line bg-white px-4 text-sm font-black text-clinical-muted"
            >
              بازگشت به لیست بیماران
            </Link>
          }
        />
      </div>
    );
  }

  const isStable = patient.currentStatus === "Stable";
  const careLevelLabel = CARE_LEVEL_LABELS[patient.careLevel] ?? `سطح ${patient.careLevel}`;

  return (
    <div className="space-y-4">
      {/* Back navigation */}
      <Link
        href="/nurse-portal/patient-management"
        className="inline-flex items-center gap-1 text-xs font-black text-clinical-muted transition-colors hover:text-medical-600"
      >
        <ChevronLeft className="h-4 w-4 rotate-180" aria-hidden="true" />
        مدیریت بیماران
      </Link>

      {/* Patient identity header */}
      <header className="clinical-panel p-4">
        <div className="flex items-start gap-3">
          <span
            className={cn(
              "grid h-14 w-14 shrink-0 place-items-center rounded-2xl border text-xl font-black",
              isStable
                ? "border-emerald-100 bg-emerald-50 text-emerald-600"
                : "border-rose-100 bg-rose-50 text-rose-600"
            )}
            aria-hidden="true"
          >
            {patient.firstName?.charAt(0) ?? <User className="h-6 w-6" />}
          </span>

          <div className="min-w-0 flex-1">
            <h1 className="truncate text-lg font-black text-clinical-ink">
              {patient.firstName} {patient.lastName}
            </h1>
            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
              <ClinicalStatusBadge tone={isStable ? "normal" : "critical"} size="sm">
                {isStable ? "پایدار" : "نیازمند توجه"}
              </ClinicalStatusBadge>
              <span className="inline-flex items-center gap-1 rounded-full border border-clinical-line bg-clinical-surface-muted px-2 py-0.5 text-[11px] font-bold text-clinical-muted">
                پرونده #{patient.id}
              </span>
              <span className="inline-flex items-center gap-1 rounded-full border border-medical-100 bg-medical-50 px-2 py-0.5 text-[11px] font-bold text-medical-700">
                <Activity className="h-3 w-3" aria-hidden="true" />
                {careLevelLabel}
              </span>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <ThemeSwitcher />
          </div>
        </div>

        {patient.isProfileCompleted === false ? (
          <p className="mt-3 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] font-bold leading-5 text-amber-800">
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            پرونده این بیمار هنوز تکمیل نشده است؛ برخی اطلاعات بالینی ممکن است ثبت نشده باشد.
          </p>
        ) : null}
      </header>

      {/* Clinical summary — collapsible (closed by default), sourced from the therapeutic profile */}
      <details className="clinical-panel group overflow-hidden p-0">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3.5 [&::-webkit-details-marker]:hidden">
          <span className="flex min-w-0 items-center gap-3">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-medical-50 text-medical-600">
              <Stethoscope className="h-4 w-4" strokeWidth={2.25} aria-hidden="true" />
            </span>
            <span className="truncate text-sm font-black text-clinical-ink">خلاصه بالینی</span>
          </span>
          <ChevronDown
            className="h-4 w-4 shrink-0 text-clinical-muted transition-transform group-open:rotate-180"
            aria-hidden="true"
          />
        </summary>
        <div className="border-t border-clinical-line p-4">
          <dl className="grid gap-3 sm:grid-cols-2">
            <InfoField icon={Stethoscope} label="تشخیص اصلی" value={patient.primaryDiagnosis} full />
            <InfoField
              icon={Calendar}
              label="سن"
              value={formatPatientAge(patient.age, patient.dateOfBirth)}
            />
            <InfoField icon={User} label="پرستار مسئول" value={patient.responsibleNurseName} />
            <InfoField icon={Droplet} label="گروه خونی" value={patient.bloodGroup} />
            <InfoField
              icon={Ruler}
              label="اطلاعات فیزیکی"
              value={formatPhysicalInfo(patient.height, patient.weight)}
            />
            <InfoField
              icon={AlertTriangle}
              label="حساسیت‌ها (آلرژی)"
              value={formatAllergies(patient.allergies)}
              full
            />
            <InfoField icon={FileText} label="سابقه پزشکی" value={patient.medicalHistory} full />
            <InfoField icon={Activity} label="نیازها" value={patient.needs} full />
            <InfoField icon={MapPin} label="نشانی" value={patient.address} full />
          </dl>
        </div>
      </details>

      {/* Clinical tabs */}
      <div
        role="tablist"
        aria-label="بخش‌های پرونده بیمار"
        className="sticky top-[4.5rem] z-20 flex gap-1.5 overflow-x-auto rounded-2xl border border-clinical-line bg-white/85 p-1.5 shadow-soft-sm backdrop-blur-md scrollbar-hide"
      >
        {TABS.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              role="tab"
              type="button"
              aria-selected={isActive}
              onClick={() => setActiveTab(tab.id)}
              className={cn(
                "inline-flex min-h-11 shrink-0 items-center justify-center gap-1.5 rounded-xl px-3.5 text-xs font-black transition-colors",
                isActive
                  ? "bg-medical-600 text-white shadow-glow-medical"
                  : "text-clinical-muted hover:bg-clinical-surface-muted"
              )}
            >
              <tab.icon className="h-4 w-4" aria-hidden="true" />
              <span className="whitespace-nowrap">{tab.label}</span>
            </button>
          );
        })}
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          key={activeTab}
          role="tabpanel"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.18 }}
        >
          {activeTab === "vitals" && (
            <VitalsManager patientId={patient.id} careLevel={patient.careLevel as CareLevel} />
          )}
          {activeTab === "meds" && <MedicationTracker patientId={patient.id} />}
          {activeTab === "reports" && <PatientReportsTab patientId={patient.id} />}
          {activeTab === "services" && <ServiceTracker patientId={patient.id} />}
          {activeTab === "labs" && <PatientLabsTab patientId={patient.id} canManage={true} />}
          {activeTab === "care" && (
            <div className="space-y-4">
              <div className="flex gap-1.5 rounded-2xl border border-clinical-line bg-clinical-surface-muted p-1.5">
                <button
                  type="button"
                  onClick={() => setCareView("plans")}
                  aria-pressed={careView === "plans"}
                  className={cn(
                    "min-h-11 flex-1 rounded-xl px-3 text-sm font-black transition-colors sm:min-h-12 sm:text-[15px] lg:min-h-[3.25rem] lg:text-base",
                    careView === "plans"
                      ? "bg-medical-600 text-white shadow-soft-md"
                      : "text-clinical-muted"
                  )}
                >
                  برنامه‌های مراقبتی
                </button>
                <button
                  type="button"
                  onClick={() => setCareView("tasks")}
                  aria-pressed={careView === "tasks"}
                  className={cn(
                    "min-h-11 flex-1 rounded-xl px-3 text-sm font-black transition-colors sm:min-h-12 sm:text-[15px] lg:min-h-[3.25rem] lg:text-base",
                    careView === "tasks"
                      ? "bg-medical-600 text-white shadow-soft-md"
                      : "text-clinical-muted"
                  )}
                >
                  اجرای وظایف
                </button>
              </div>
              {careView === "plans" ? (
                <PatientCarePlanTab patientId={patient.id} />
              ) : (
                <PatientCareTasksTab patientId={patient.id} />
              )}
            </div>
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

function formatPhysicalInfo(height?: number | null, weight?: number | null): string | null {
  const parts: string[] = [];
  if (typeof height === "number" && height > 0) parts.push(`قد ${height} سانتی‌متر`);
  if (typeof weight === "number" && weight > 0) parts.push(`وزن ${weight} کیلوگرم`);
  return parts.length > 0 ? parts.join(" • ") : null;
}

function formatAllergies(allergies?: PatientAllergy[] | null): string | null {
  if (!allergies || allergies.length === 0) return null;
  const labels = allergies
    .map((allergy) => (allergy.description?.trim() || allergy.allergyType?.trim() || "").trim())
    .filter((value) => value.length > 0);
  return labels.length > 0 ? labels.join("، ") : null;
}

function InfoField({
  icon: Icon,
  label,
  value,
  full = false,
}: {
  icon: typeof Activity;
  label: string;
  value?: string | null;
  full?: boolean;
}) {
  return (
    <div
      className={cn(
        "rounded-2xl border border-clinical-line bg-clinical-surface-muted p-3",
        full ? "sm:col-span-2" : undefined
      )}
    >
      <dt className="flex items-center gap-1.5 text-[11px] font-black text-clinical-muted">
        <Icon className="h-3.5 w-3.5" aria-hidden="true" />
        {label}
      </dt>
      <dd className="mt-1 text-sm font-bold leading-6 text-clinical-ink">
        {value && value.trim().length > 0 ? value : (
          <span className="text-clinical-muted-soft">ثبت نشده</span>
        )}
      </dd>
    </div>
  );
}
