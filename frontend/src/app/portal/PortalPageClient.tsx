"use client";

import { useState, useEffect } from "react";
import { SmartHeader } from "@/components/portal/smart-header";
import { DashboardHealthOverview, CareScheduleTimeline } from "@/components/portal/dashboard-health-overview";
import { HealthSnapshot } from "@/components/portal/health-snapshot";
import { DashboardAlertsReport } from "@/components/portal/dashboard-alerts-report";
import { QuickConnect } from "@/components/portal/quick-connect";
import { VitalSignsChart } from "@/components/portal/vital-signs-chart";
import { VitalSignsHistory } from "@/components/portal/vital-signs-history";
import { MedicationTimeline } from "@/components/portal/medication-timeline";
import { CarePlanCards } from "@/components/portal/care-plan-cards";
import { NursingReportFeed } from "@/components/portal/nursing-report-feed";
import { DocumentCards } from "@/components/portal/document-cards";
import { PrivacyBadge } from "@/components/portal/ui/privacy-badge";
import { cn } from "@/lib/utils";
import { ShieldCheck, ClipboardCheck, ArrowLeft, User, FlaskConical, HeartPulse, Activity, Pill, FolderOpen, Zap } from "lucide-react";
import { motion } from "framer-motion";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { patientService } from "@/services/patient.service";
import { Patient } from "@/types/patient";
import { PatientSelfServiceAccessSummary } from "@/types/patient-self-service";
import { PatientDetailsModal } from "@/components/portal/patient-details-modal";
import { useUser } from "@/components/auth/UserContext";
import { PatientSelfServicePanel } from "@/components/portal/patient-self-service-panel";
import { MedicationAlertBanner } from "@/components/portal/medication-alert-banner";
import { PatientProfileDto, PatientProfileService } from "@/services/patient-profile.service";
import { useElderMode } from "@/components/portal/elder-mode-context";
import {
  createHubConnection,
  isRealtimeEnabled,
  reportSignalRError,
  stopHubConnectionSafely,
} from "@/lib/network";

export default function PortalPageClient() {
  const queryClient = useQueryClient();
  const { isElderMode } = useElderMode();
  const [patient, setPatient] = useState<Patient | null>(null);
  const [patientProfile, setPatientProfile] = useState<PatientProfileDto | null>(null);
  const [accessSummary, setAccessSummary] = useState<PatientSelfServiceAccessSummary | null>(null);
  const [isPatientModalOpen, setIsPatientModalOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const { user, loading: userLoading } = useUser();
  const searchParams = useSearchParams();

  useEffect(() => {
    const fetchPatient = async () => {
        if (!user) {
            setPatient(null);
            setIsLoading(false);
            return;
        }

        try {
            setIsLoading(true);
            const accessiblePatient = await patientService.getAccessiblePatient();
            if (!accessiblePatient) {
                setPatient(null);
                setPatientProfile(null);
                setAccessSummary(null);
                return;
            }

            const [data, selfServiceAccess, myProfile] = await Promise.all([
              patientService.getById(accessiblePatient.id),
              patientService.getSelfServiceAccess(accessiblePatient.id),
              PatientProfileService.getMyProfile().catch(() => null)
            ]);
            setPatient(data);
            setAccessSummary(selfServiceAccess);
            setPatientProfile(myProfile);
        } catch (error) {
            console.error("Failed to fetch patient", error);
            setPatient(null);
            setPatientProfile(null);
            setAccessSummary(null);
        } finally {
            setIsLoading(false);
        }
    };

    if (!userLoading) {
      fetchPatient();
    }
  }, [user, userLoading]);

  const patientId = patient?.id;
  const highlightedVitalIdParam = searchParams.get("vitalId");
  const highlightedVitalId = highlightedVitalIdParam ? Number(highlightedVitalIdParam) : null;
  const highlightedDoseIdParam = searchParams.get("doseId");
  const highlightedDoseId = highlightedDoseIdParam ? Number(highlightedDoseIdParam) : null;
  const medicationAccess = accessSummary?.features.find((feature) => feature.featureKey === "MedicationKardex") ?? null;

  const refreshAccessSummary = async () => {
    if (!patientId) {
      return;
    }

    try {
      const summary = await patientService.getSelfServiceAccess(patientId);
      setAccessSummary(summary);
    } catch (error) {
      console.error("Failed to refresh self-service access", error);
    }
  };

  useEffect(() => {
    if (!patientId || !isRealtimeEnabled()) {
      return;
    }

    const connection = createHubConnection({
      hubPath: "/serviceHub",
    });
    let isActive = true;
    let startPromise: Promise<void> | null = null;

    const startConnection = async () => {
      try {
        startPromise = connection.start();
        await startPromise;
        if (!isActive) {
          await stopHubConnectionSafely(connection);
          return;
        }

        await connection.invoke("JoinPatientGroup", patientId.toString());
        connection.on("ReceiveVitalUpdate", () => {
          void queryClient.invalidateQueries({ queryKey: ["vitals", patientId] });
        });
      } catch (err) {
        if (isActive) {
          reportSignalRError("SignalR portal vital connection error", err);
        }
      } finally {
        startPromise = null;
      }
    };

    void startConnection();

    return () => {
      isActive = false;
      connection.off("ReceiveVitalUpdate");
      void stopHubConnectionSafely(connection, startPromise);
    };
  }, [patientId, queryClient]);

  if (userLoading || isLoading) {
    return (
      <div className="max-w-7xl mx-auto px-4 md:px-8 py-10">
        <div className="animate-pulse space-y-6">
          <div className="h-28 rounded-3xl bg-gray-100" />
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="h-40 rounded-3xl bg-gray-100" />
            <div className="h-40 rounded-3xl bg-gray-100" />
          </div>
        </div>
      </div>
    );
  }

  if (!patientId) {
    return (
      <div className="max-w-3xl mx-auto px-4 md:px-8 py-12">
        <div className="bg-white border border-dashed border-gray-200 rounded-3xl p-8 text-center text-gray-500">
          اطلاعات پرونده بیمار برای این حساب کاربری یافت نشد.
        </div>
      </div>
    );
  }

  // Stagger variants for the main content
  const containerVariants = {
    hidden: { opacity: 0 },
    show: {
      opacity: 1,
      transition: {
        staggerChildren: 0.15
      }
    }
  };

  const itemVariants = {
  hidden: { opacity: 0, y: 20 },
  show: { opacity: 1, y: 0 },
};

  return (
    <div className={cn(
      "transition-all duration-500 ease-in-out selection:bg-medical-100 selection:text-medical-900",
      isElderMode ? "elder-mode" : ""
    )}>
      <PatientDetailsModal 
        isOpen={isPatientModalOpen} 
        onClose={() => setIsPatientModalOpen(false)} 
        patient={patient} 
        profile={patientProfile}
      />

      <div className="mx-auto max-w-5xl px-4 md:px-8">
        <SmartHeader 
            patientName={patient ? `${patient.firstName} ${patient.lastName}` : "کاربر گرامی"} 
            patientStatus={patient?.currentStatus}
            age={patient?.age}
            profileImageUrl={patientProfile?.profileImageUrl}
            onAvatarClick={() => setIsPatientModalOpen(true)}
        />
        <QuickConnect patientId={patientId} />

        <motion.main 
          variants={containerVariants}
          initial="hidden"
          animate="show"
          className="space-y-6 pb-36 pt-2 sm:space-y-8"
        >
          {/* Health status card */}
          <motion.section variants={itemVariants}>
            <DashboardHealthOverview patient={patient} />
          </motion.section>

          {/* Vital signs */}
          <motion.section variants={itemVariants}>
            <HealthSnapshot patientId={patientId} />
          </motion.section>

          {/* Today's care schedule timeline */}
          <motion.section variants={itemVariants}>
            <CareScheduleTimeline patientId={patientId} />
          </motion.section>

          {/* Alerts + Latest report */}
          <motion.section variants={itemVariants}>
            <DashboardAlertsReport patientId={patientId} />
          </motion.section>

          {/* Medication alert banner + self-service panel */}
          <motion.section variants={itemVariants} className="space-y-6">
            <MedicationAlertBanner
              patientId={patientId}
              initialDoseId={Number.isFinite(highlightedDoseId) ? highlightedDoseId : null}
            />

            {accessSummary && (
              <PatientSelfServicePanel
                patientId={patientId}
                accessSummary={accessSummary}
                onRefreshAccess={refreshAccessSummary}
              />
            )}

            {!isElderMode && (
              <div className="space-y-6">
                <div id="portal-vital-chart-section">
                  <VitalSignsChart patientId={patientId} />
                </div>
                <div id="portal-vital-history-section" className="rounded-3xl">
                  <VitalSignsHistory patientId={patientId} highlightedVitalId={Number.isFinite(highlightedVitalId) ? highlightedVitalId : null} />
                </div>
              </div>
            )}
          </motion.section>

          {/* Medication timeline */}
          <motion.section variants={itemVariants} id="portal-medications-section">
            <MedicationTimeline
              patientId={patientId}
              medicationAccess={medicationAccess}
              highlightedDoseId={Number.isFinite(highlightedDoseId) ? highlightedDoseId : null}
            />
          </motion.section>

          {/* Quick access */}
          <motion.section variants={itemVariants} aria-labelledby="quick-access-title">
            <div className="mb-3 flex items-center justify-between">
              <h2 id="quick-access-title" className="flex items-center gap-2 text-lg font-black text-slate-900">
                دسترسی سریع
                <Zap className="h-5 w-5 text-teal-600" aria-hidden="true" />
              </h2>
              <span className="text-xs font-bold text-teal-700">خدمات شما</span>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-5">
              {[
                { title: "علائم حیاتی", description: "نمودار و تاریخچه سلامت", href: "/portal/vitals", icon: HeartPulse, tone: "bg-rose-50 text-rose-700" },
                { title: "برنامه مراقبتی", description: "داروها و خدمات روزانه", href: "/portal/care-plan", icon: Activity, tone: "bg-teal-50 text-teal-700" },
                { title: "داروهای من", description: "نوبت‌های مصرف و سوابق", href: "/portal/medications", icon: Pill, tone: "bg-blue-50 text-blue-700" },
                { title: "آزمایش‌ها", description: "نتایج و روند آزمایش", href: "/portal/labs", icon: FlaskConical, tone: "bg-violet-50 text-violet-700" },
                { title: "گزارش‌های مراقبت", description: "گزارش‌های ثبت‌شده", href: "/portal/reports", icon: ClipboardCheck, tone: "bg-blue-50 text-blue-700" },
                { title: "پرونده پزشکی", description: "اطلاعات سلامت شما", href: "/portal/profile", icon: User, tone: "bg-amber-50 text-amber-700" },
                { title: "مدارک پزشکی", description: "مدارک ثبت‌شده در پرونده", href: "/portal/documents", icon: FolderOpen, tone: "bg-cyan-50 text-cyan-700" },
                { title: "ارزیابی سلامت", description: "پرسشنامه‌های شما", href: "/portal/assessments", icon: ClipboardCheck, tone: "bg-emerald-50 text-emerald-700" },
                { title: "درخواست خدمات", description: "پیگیری خدمات منزل", href: "/portal/home-care", icon: ArrowLeft, tone: "bg-cyan-50 text-cyan-700" },
              ].map(({ title, description, href, icon: Icon, tone }) => (
                <Link
                  key={href}
                  href={href}
                  className="group flex min-h-32 flex-col justify-between rounded-2xl border border-slate-100 bg-white p-4 shadow-sm transition hover:-translate-y-0.5 hover:border-teal-100 hover:shadow-md"
                >
                  <span className={cn("flex h-10 w-10 items-center justify-center rounded-xl", tone)}>
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <span className="mt-3 block">
                    <span className="block text-sm font-black text-slate-800">{title}</span>
                    <span className="mt-1 block text-[11px] leading-5 text-slate-500">{description}</span>
                  </span>
                </Link>
              ))}
            </div>
          </motion.section>

          <div className="grid gap-6 lg:grid-cols-2 lg:gap-8">
            <motion.section variants={itemVariants}>
              <CarePlanCards patientId={patientId} />
            </motion.section>

            <motion.section variants={itemVariants} className="space-y-6">
              <NursingReportFeed patientId={patientId} />
              {!isElderMode && <DocumentCards documents={patientProfile?.documents ?? []} />}
            </motion.section>
          </div>

          {/* Trust Section */}
          <motion.section variants={itemVariants} className="pt-10 border-t border-neutral-warm-200">
            <div className="flex flex-col items-center gap-4 text-center">
              <div className="w-12 h-12 rounded-full bg-medical-50 flex items-center justify-center">
                <ShieldCheck className="w-6 h-6 text-medical-600" />
              </div>
              <div>
                <h3 className="text-gray-800 font-bold">اطلاعات شما در امن‌ترین حالت است</h3>
                <p className="text-sm text-gray-500 max-w-sm mt-1 mx-auto leading-relaxed">
                  تمامی داده‌های پزشکی شما به صورت رمزنگاری شده و طبق استانداردهای جهانی محافظت می‌شود.
                </p>
              </div>
              <PrivacyBadge />
            </div>
          </motion.section>
        </motion.main>
      </div>
    </div>
  );
}
