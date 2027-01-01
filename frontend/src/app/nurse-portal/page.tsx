"use client";

import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  Clock,
  FileText,
  Filter,
  HeartPulse,
  ListChecks,
  Search,
  User,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useUser } from "@/components/auth/UserContext";
import { nursePortalService } from "@/services/nurse-portal.service";
import { careTaskService } from "@/services/care-task.service";
import { CareTaskStatus } from "@/types/care-plan";
import {
  careTaskPriorityClasses,
  careTaskPriorityLabels,
  careTaskStatusClasses,
  careTaskStatusLabels,
  formatCareTime,
} from "@/lib/care-plan-format";
import { safeFormatJalali } from "@/lib/assignment-status";
import { NursingReport, PatientList } from "@/types/patient";
import { ThemeSwitcher } from "@/components/ui/theme-switcher";
import { UserProfileModal } from "@/components/common/UserProfileModal";
import { PatientSelector } from "@/components/nurse-portal/PatientSelector";
import { ReportWriter } from "@/components/nurse-portal/report-writer";
import { ShiftMedicationBoard } from "@/components/nurse-portal/shift-medication-board";
import { MandatoryAcademyBanner } from "@/components/nurse-portal/MandatoryAcademyBanner";
import {
  CaregiverDashboardDto,
  caregiverProfileService,
} from "@/services/caregiver-profile.service";
import { translateRole } from "@/utils/role-translation";
import { formatPatientAge } from "@/utils/patient-display";
import { ClinicalPanel } from "@/components/nurse-portal/ui/clinical-panel";
import { ClinicalStatTile } from "@/components/nurse-portal/ui/clinical-stat-tile";
import { ClinicalStatusBadge } from "@/components/nurse-portal/ui/clinical-status-badge";
import {
  ClinicalErrorState,
  ClinicalListSkeleton,
} from "@/components/nurse-portal/ui/clinical-states";

const EMPLOYMENT_FALLBACK: CaregiverDashboardDto = {
  profileCompletionPercentage: 0,
  documentVerificationStatus: "ارسال نشده",
  employmentStatus: "پیش‌نویس",
  performanceScore: 0,
  shiftCount: 0,
  lastActivityAt: undefined,
};

type PatientFilter = "all" | "stable" | "attention";

const PATIENT_FILTERS: { id: PatientFilter; label: string }[] = [
  { id: "all", label: "همه" },
  { id: "stable", label: "پایدار" },
  { id: "attention", label: "نیازمند توجه" },
];

export default function NursePortalPage() {
  const { user } = useUser();

  const [searchTerm, setSearchTerm] = useState("");
  const [activeFilter, setActiveFilter] = useState<PatientFilter>("all");
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
  const [isPatientSelectorOpen, setIsPatientSelectorOpen] = useState(false);
  const [selectedPatientForReport, setSelectedPatientForReport] = useState<number | null>(null);

  const today = useMemo(() => new Date().toISOString().slice(0, 10), []);
  const jalaliToday = useMemo(() => safeFormatJalali(new Date(), "yyyy/MM/dd", "—"), []);

  const patientsQuery = useQuery({
    queryKey: ["nurse-patients"],
    queryFn: () => nursePortalService.getMyPatients(),
  });

  const tasksQuery = useQuery({
    queryKey: ["care-occurrences", { date: today, assignedTo: user?.id }],
    queryFn: () =>
      careTaskService.getOccurrences({ date: today, assignedTo: user?.id ?? undefined }),
    enabled: !!user,
  });

  const reportsQuery = useQuery({
    queryKey: ["my-reports"],
    queryFn: () => nursePortalService.getAllMyReports() as Promise<NursingReport[]>,
  });

  const employmentQuery = useQuery({
    queryKey: ["caregiver-dashboard"],
    queryFn: () => caregiverProfileService.getMyDashboard(),
    retry: false,
  });

  const patients = patientsQuery.data ?? [];
  const tasks = tasksQuery.data ?? [];
  const reports = reportsQuery.data ?? [];
  const employment = employmentQuery.data ?? EMPLOYMENT_FALLBACK;

  const criticalPatients = useMemo(
    () => patients.filter((p) => p.currentStatus !== "Stable"),
    [patients]
  );

  const shift = useMemo(() => {
    const done = tasks.filter(
      (t) => t.status === CareTaskStatus.Completed || t.status === CareTaskStatus.Skipped
    ).length;
    const remaining = tasks.filter(
      (t) => t.status === CareTaskStatus.Pending || t.status === CareTaskStatus.InProgress
    ).length;
    const overdue = tasks.filter(
      (t) => t.isOverdue && t.status !== CareTaskStatus.Completed && t.status !== CareTaskStatus.Cancelled
    ).length;
    return { total: tasks.length, done, remaining, overdue };
  }, [tasks]);

  const todayReports = useMemo(
    () => reports.filter((r) => r.createdAt?.slice(0, 10) === today).length,
    [reports, today]
  );

  const filteredPatients = useMemo(() => {
    const term = searchTerm.trim();
    return patients.filter((p) => {
      const matchesSearch =
        term.length === 0 ||
        `${p.firstName} ${p.lastName}`.includes(term) ||
        (p.primaryDiagnosis ?? "").includes(term);
      const matchesFilter =
        activeFilter === "all"
          ? true
          : activeFilter === "stable"
            ? p.currentStatus === "Stable"
            : p.currentStatus !== "Stable";
      return matchesSearch && matchesFilter;
    });
  }, [patients, searchTerm, activeFilter]);

  const upcomingTasks = useMemo(() => {
    const priority: Record<CareTaskStatus, number> = {
      [CareTaskStatus.Pending]: 0,
      [CareTaskStatus.InProgress]: 1,
      [CareTaskStatus.Completed]: 2,
      [CareTaskStatus.Skipped]: 3,
      [CareTaskStatus.Cancelled]: 4,
    };
    return [...tasks]
      .sort((a, b) => {
        if (a.isOverdue !== b.isOverdue) return a.isOverdue ? -1 : 1;
        if (priority[a.status] !== priority[b.status]) return priority[a.status] - priority[b.status];
        return a.scheduledForUtc.localeCompare(b.scheduledForUtc);
      })
      .slice(0, 6);
  }, [tasks]);

  const userInitial = user?.firstName?.charAt(0) || user?.lastName?.charAt(0) || "U";

  const getTimeGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return "صبح بخیر";
    if (hour < 18) return "عصر بخیر";
    return "شب بخیر";
  };

  const greetingName = useMemo(() => {
    if (!user) return "پرستار";
    const roleFa = translateRole(user.role) || "پرستار";
    return user.firstName ? `${roleFa} ${user.firstName}` : roleFa;
  }, [user]);

  const shiftProgress = shift.total > 0 ? Math.round((shift.done / shift.total) * 100) : 0;

  return (
    <div className="space-y-5">
      {/* Clinical shift banner — who I am, what day it is, how the shift is going */}
      <header className="relative overflow-hidden rounded-2xl border border-medical-100 bg-gradient-to-br from-medical-500 to-medical-600 p-4 text-white shadow-glow-medical sm:rounded-[1.75rem] sm:p-5">
        <div className="absolute -left-8 -top-10 h-40 w-40 rounded-full bg-white/10 blur-3xl" />
        <div className="relative z-10">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-xs font-bold text-white/85">
                <span className="h-2 w-2 animate-pulse rounded-full bg-white" />
                <span>
                  {getTimeGreeting()}، {greetingName}
                </span>
              </div>
              <h1 className="mt-1 text-xl font-black tracking-tight sm:text-2xl">داشبورد مراقبت</h1>
              <p className="mt-1 text-xs font-bold text-white/80">امروز {jalaliToday}</p>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <ThemeSwitcher />
              <button
                type="button"
                onClick={() => user && setIsProfileModalOpen(true)}
                className="grid h-10 w-10 place-items-center rounded-2xl bg-white/15 text-lg font-black ring-1 ring-white/25 transition-transform hover:scale-105 sm:h-11 sm:w-11"
                title={user ? "مشاهده پروفایل" : "کاربر یافت نشد"}
              >
                {userInitial}
              </button>
            </div>
          </div>

          {shift.total > 0 ? (
            <div className="mt-4">
              <div className="flex items-center justify-between text-[11px] font-bold text-white/85">
                <span>
                  پیشرفت اقدامات امروز ({shift.done} از {shift.total})
                </span>
                <span className="tabular-nums">{shiftProgress}%</span>
              </div>
              <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-white/20">
                <div
                  className="h-full rounded-full bg-white transition-all duration-500"
                  style={{ width: `${shiftProgress}%` }}
                />
              </div>
            </div>
          ) : null}
        </div>
      </header>

      <MandatoryAcademyBanner />

      {/* Shift summary — every number comes from a real API response */}
      <section className="space-y-3">
        <h2 className="px-1 text-sm font-black text-clinical-ink">خلاصه شیفت</h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
          <ClinicalStatTile
            icon={User}
            label="بیماران تحت مراقبت"
            value={patients.length}
            tone="neutral"
            href="/nurse-portal/patient-management"
          />
          <ClinicalStatTile
            icon={HeartPulse}
            label="نیازمند توجه"
            value={criticalPatients.length}
            tone={criticalPatients.length > 0 ? "critical" : "normal"}
            href="/nurse-portal/patient-management"
          />
          <ClinicalStatTile
            icon={ListChecks}
            label="وظایف امروز"
            value={shift.total}
            tone="info"
            href="/nurse-portal/care-tasks"
          />
          <ClinicalStatTile
            icon={Clock}
            label="اقدامات باقی‌مانده"
            value={shift.remaining}
            tone={shift.remaining > 0 ? "pending" : "normal"}
            href="/nurse-portal/care-tasks"
          />
          <ClinicalStatTile
            icon={AlertTriangle}
            label="اقدامات عقب‌افتاده"
            value={shift.overdue}
            tone={shift.overdue > 0 ? "critical" : "normal"}
            href="/nurse-portal/care-tasks"
          />
          <ClinicalStatTile
            icon={FileText}
            label="گزارش‌های امروز"
            value={todayReports}
            tone="info"
            href="/nurse-portal/reports"
          />
        </div>
      </section>

      {/* Quick clinical actions — every entry performs a real navigation */}
      <section className="space-y-3">
        <h2 className="px-1 text-sm font-black text-clinical-ink">دسترسی سریع</h2>
        <div className="grid grid-cols-3 gap-3">
          <Link
            href="/nurse-portal/patient-management"
            className="flex flex-col items-center gap-2 rounded-2xl border border-clinical-line bg-white p-3 text-center shadow-soft-sm transition-shadow hover:shadow-soft-md"
          >
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-emerald-50 text-emerald-600">
              <Activity size={20} />
            </span>
            <span className="text-xs font-black text-clinical-ink">مدیریت بیماران</span>
          </Link>
          <button
            type="button"
            onClick={() => setIsPatientSelectorOpen(true)}
            className="flex flex-col items-center gap-2 rounded-2xl border border-clinical-line bg-white p-3 text-center shadow-soft-sm transition-shadow hover:shadow-soft-md"
          >
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-sky-50 text-sky-600">
              <FileText size={20} />
            </span>
            <span className="text-xs font-black text-clinical-ink">ثبت گزارش</span>
          </button>
          <Link
            href="/nurse-portal/care-tasks"
            className="flex flex-col items-center gap-2 rounded-2xl border border-clinical-line bg-white p-3 text-center shadow-soft-sm transition-shadow hover:shadow-soft-md"
          >
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-amber-50 text-amber-600">
              <ListChecks size={20} />
            </span>
            <span className="text-xs font-black text-clinical-ink">وظایف مراقبتی</span>
          </Link>
        </div>
      </section>

      {/* Shift tasks — timeline of today's real care-task occurrences */}
      <ClinicalPanel
        title="وظایف شیفت"
        subtitle="اقدامات برنامه‌ریزی‌شده امروز به ترتیب زمان"
        icon={ListChecks}
        count={tasks.length}
        action={
          <Link
            href="/nurse-portal/care-tasks"
            className="text-[11px] font-black text-medical-600 hover:text-medical-700"
          >
            مشاهده همه
          </Link>
        }
      >
        {tasksQuery.isPending ? (
          <ClinicalListSkeleton rows={4} />
        ) : tasksQuery.isError ? (
          <ClinicalErrorState onRetry={() => tasksQuery.refetch()} />
        ) : upcomingTasks.length === 0 ? (
          <div className="flex flex-col items-center gap-2 py-8 text-center">
            <CheckCircle2 className="h-8 w-8 text-emerald-500" />
            <p className="text-sm font-bold text-clinical-ink">وظیفه‌ای برای امروز ثبت نشده است</p>
            <p className="text-xs font-medium text-clinical-muted">برنامه مراقبتی بیماران را بررسی کنید.</p>
          </div>
        ) : (
          <ol className="space-y-2">
            {upcomingTasks.map((task) => (
              <li key={task.id} className="clinical-row items-start">
                <div className="flex flex-col items-center pt-1">
                  <span className="rounded-lg bg-clinical-surface-muted px-2 py-1 text-[11px] font-black tabular-nums text-clinical-muted">
                    {formatCareTime(task.scheduledForUtc)}
                  </span>
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold text-clinical-ink">{task.taskTitle}</p>
                  <p className="mt-0.5 truncate text-[11px] font-medium text-clinical-muted">
                    {task.careRecipientName}
                    {task.categoryTitle ? ` • ${task.categoryTitle}` : ""}
                  </p>
                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
                    {task.isOverdue && task.status !== CareTaskStatus.Completed ? (
                      <ClinicalStatusBadge tone="critical" size="sm" icon={AlertTriangle}>
                        عقب‌افتاده
                      </ClinicalStatusBadge>
                    ) : null}
                    <span
                      className={cn(
                        "rounded-full border px-2 py-0.5 text-[10px] font-bold",
                        careTaskPriorityClasses[task.priority]
                      )}
                    >
                      {careTaskPriorityLabels[task.priority]}
                    </span>
                    <span
                      className={cn(
                        "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-bold",
                        careTaskStatusClasses[task.status]
                      )}
                    >
                      {task.status === CareTaskStatus.Completed ? (
                        <CheckCircle2 className="h-3 w-3" />
                      ) : null}
                      {careTaskStatusLabels[task.status]}
                    </span>
                  </div>
                </div>
              </li>
            ))}
          </ol>
        )}
      </ClinicalPanel>

      {/* Patients under care */}
      <ClinicalPanel
        title="بیماران تحت مراقبت"
        subtitle="خلاصه بالینی قابل اسکن برای هر بیمار"
        icon={User}
        count={filteredPatients.length}
        noPadding
      >
        <div className="space-y-3 p-4">
          <div className="relative">
            <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-4">
              <Search className="h-4 w-4 text-clinical-muted-soft" />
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
            <Filter className="h-3.5 w-3.5 shrink-0 text-clinical-muted-soft" />
            {PATIENT_FILTERS.map((filter) => (
              <button
                key={filter.id}
                type="button"
                onClick={() => setActiveFilter(filter.id)}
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

          {patientsQuery.isPending ? (
            <ClinicalListSkeleton rows={4} />
          ) : patientsQuery.isError ? (
            <ClinicalErrorState onRetry={() => patientsQuery.refetch()} />
          ) : filteredPatients.length === 0 ? (
            <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-clinical-line py-10 text-center">
              <User className="h-10 w-10 text-clinical-muted-soft" />
              <p className="text-sm font-black text-clinical-ink">بیماری یافت نشد</p>
              <p className="text-xs font-medium text-clinical-muted">عبارت جستجو یا فیلتر را تغییر دهید.</p>
            </div>
          ) : (
            <ul className="space-y-2">
              {filteredPatients.map((patient) => (
                <PatientRow key={patient.id} patient={patient} />
              ))}
            </ul>
          )}
        </div>
      </ClinicalPanel>

      <ShiftMedicationBoard />

      {/* Professional status — real caregiver-profile metrics */}
      <ClinicalPanel title="وضعیت حرفه‌ای" icon={FileText}>
        <div className="grid grid-cols-3 gap-3">
          <MiniMetric label="تکمیل پروفایل" value={`${employment.profileCompletionPercentage}%`} />
          <MiniMetric label="وضعیت مدارک" value={employment.documentVerificationStatus} />
          <MiniMetric label="تعداد شیفت‌ها" value={String(employment.shiftCount)} />
        </div>

        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <div className="rounded-2xl border border-clinical-line bg-clinical-surface-muted p-4">
            <div className="text-[11px] font-black text-clinical-muted">وضعیت استخدام</div>
            <div className="mt-1 text-base font-black text-clinical-ink">{employment.employmentStatus}</div>
          </div>
          <div className="rounded-2xl border border-clinical-line bg-clinical-surface-muted p-4">
            <div className="text-[11px] font-black text-clinical-muted">امتیاز عملکرد</div>
            <div className="mt-1 text-base font-black text-clinical-ink">{employment.performanceScore}</div>
          </div>
        </div>

        <Link
          href="/nurse-portal/employment-profile"
          className="mt-3 flex items-center justify-between rounded-2xl border border-medical-100 bg-gradient-to-br from-medical-50 to-white p-4 transition-shadow hover:shadow-soft-sm"
        >
          <div>
            <div className="text-xs font-black text-medical-600">پروفایل استخدامی</div>
            <div className="mt-1 text-sm font-black text-clinical-ink">ادامه یا ویرایش اطلاعات</div>
            <div className="mt-0.5 text-[11px] font-medium text-clinical-muted">
              آخرین فعالیت:{" "}
              {employment.lastActivityAt
                ? safeFormatJalali(new Date(employment.lastActivityAt), "yyyy/MM/dd - HH:mm", "—")
                : "هنوز فعالیتی ثبت نشده"}
            </div>
          </div>
          <ChevronLeft className="h-5 w-5 shrink-0 text-medical-400" />
        </Link>
      </ClinicalPanel>

      {user && (
        <UserProfileModal
          user={user}
          isOpen={isProfileModalOpen}
          onClose={() => setIsProfileModalOpen(false)}
        />
      )}

      <PatientSelector
        isOpen={isPatientSelectorOpen}
        onClose={() => setIsPatientSelectorOpen(false)}
        subtitle="برای ثبت گزارش، بیمار را انتخاب کنید"
        onSelect={(patient) => {
          setIsPatientSelectorOpen(false);
          setSelectedPatientForReport(patient.id);
        }}
      />

      {selectedPatientForReport && (
        <ReportWriter
          patientId={selectedPatientForReport}
          isOpen={true}
          onClose={() => setSelectedPatientForReport(null)}
          onSuccess={() => setSelectedPatientForReport(null)}
        />
      )}
    </div>
  );
}

function MiniMetric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-clinical-line bg-white p-3 text-center">
      <div className="truncate text-sm font-black text-clinical-ink">{value}</div>
      <div className="mt-0.5 truncate text-[10px] font-bold text-clinical-muted">{label}</div>
    </div>
  );
}

function PatientRow({ patient }: { patient: PatientList }) {
  const isStable = patient.currentStatus === "Stable";

  return (
    <li>
      <Link
        href={`/nurse-portal/patient/${patient.id}`}
        className={cn(
          "group flex items-center gap-3 rounded-2xl border bg-white p-3 shadow-soft-sm transition-shadow hover:shadow-soft-md",
          isStable ? "border-clinical-line" : "border-rose-200"
        )}
      >
        <span
          className={cn(
            "grid h-12 w-12 shrink-0 place-items-center rounded-2xl border text-lg font-black",
            isStable
              ? "border-emerald-100 bg-emerald-50 text-emerald-600"
              : "border-rose-100 bg-rose-50 text-rose-600"
          )}
        >
          {patient.firstName?.charAt(0) ?? <User className="h-6 w-6" />}
        </span>

        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2">
            <h3 className="truncate text-base font-black text-clinical-ink">
              {patient.firstName} {patient.lastName}
            </h3>
            <span className="shrink-0 rounded-lg border border-clinical-line bg-clinical-surface-muted px-2 py-0.5 text-[10px] font-bold text-clinical-muted">
              {formatPatientAge(patient.age, (patient as { dateOfBirth?: string }).dateOfBirth)}
            </span>
          </div>

          <div className="mt-1 flex flex-wrap items-center gap-2">
            <ClinicalStatusBadge tone={isStable ? "normal" : "critical"} size="sm">
              {isStable ? "پایدار" : "نیازمند توجه"}
            </ClinicalStatusBadge>
            {patient.primaryDiagnosis ? (
              <span className="truncate text-xs font-medium text-clinical-muted">
                {patient.primaryDiagnosis}
              </span>
            ) : null}
          </div>

          {patient.responsibleNurseName ? (
            <p className="mt-1 truncate text-[10px] font-bold text-clinical-muted-soft">
              پرستار مسئول: {patient.responsibleNurseName}
            </p>
          ) : null}
        </div>

        <ChevronLeft className="h-5 w-5 shrink-0 text-clinical-muted-soft transition-colors group-hover:text-medical-500" />
      </Link>
    </li>
  );
}
