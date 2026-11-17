"use client";

import Link from "next/link";
import {
  BarChart3,
  GraduationCap,
  Search,
  Award,
  CheckCircle2,
  Eye,
  ChevronLeft,
  ChevronRight,
  Users,
  FileText,
  TrendingUp,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { academyService } from "@/services/academy.service";
import {
  AcademyDashboardStatsDto,
  AdminProgressRowDto,
  MandatoryKind,
  PagedResponse,
  TrainingProgressStatus,
  TrainingStatsDto,
} from "@/types/academy";
import {
  MandatoryKindLabel,
  ProgressStatusClass,
  ProgressStatusLabel,
  courseRoleLabel,
  formatPercent,
  formatShamsi,
} from "@/lib/academy-display";
import { cn } from "@/lib/utils";
import { useSearchParams } from "next/navigation";

const PAGE_SIZE = 10;

export default function AdminAcademyReportsPage() {
  const qs = useSearchParams();
  const initialTraining = qs.get("trainingId")
    ? Number(qs.get("trainingId"))
    : "";

  const [dashboard, setDashboard] = useState<AcademyDashboardStatsDto | null>(null);
  const [trainingPage, setTrainingPage] = useState<PagedResponse<TrainingStatsDto> | null>(null);
  const [trainingCat, setTrainingCat] = useState<number | "">("");
  const [trainingSearch, setTrainingSearch] = useState("");
  const [trainingPageNum, setTrainingPageNum] = useState(1);

  const [tab, setTab] = useState<"overview" | "trainings" | "progress">("overview");

  const [progressPage, setProgressPage] = useState<PagedResponse<AdminProgressRowDto> | null>(null);
  const [progressPageNum, setProgressPageNum] = useState(1);
  const [progressRole, setProgressRole] = useState("");
  const [progressTrainingId, setProgressTrainingId] = useState<number | "">(initialTraining as any);
  const [progressCat, setProgressCat] = useState<number | "">("");

  const loadDashboard = async () => {
    try {
      setDashboard(await academyService.getDashboardStats());
    } catch (e) {
      console.error(e);
    }
  };

  const loadTrainings = async () => {
    try {
      const params: Record<string, any> = {
        pageNumber: trainingPageNum,
        pageSize: PAGE_SIZE,
      };
      if (trainingCat !== "") params.categoryId = trainingCat;
      if (trainingSearch.trim()) params.search = trainingSearch;
      setTrainingPage(await academyService.getTrainingStats(params));
    } catch (e: any) {
      console.error(e);
    }
  };

  const loadProgress = async () => {
    try {
      const params: Record<string, any> = {
        pageNumber: progressPageNum,
        pageSize: PAGE_SIZE,
      };
      if (progressRole) params.role = progressRole;
      if (progressTrainingId !== "") params.trainingId = progressTrainingId;
      if (progressCat !== "") params.categoryId = progressCat;
      setProgressPage(await academyService.getAdminProgress(params));
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, []);

  useEffect(() => {
    if (tab === "trainings") loadTrainings();
    if (tab === "progress") loadProgress();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, trainingPageNum, trainingCat, trainingSearch, progressPageNum, progressRole, progressTrainingId, progressCat]);

  const cats = useMemo(
    () => dashboard?.categoryStats ?? [],
    [dashboard],
  );

  return (
    <div className="mx-auto max-w-7xl space-y-6 p-4 md:p-6">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2">
            <BarChart3 className="text-teal-400" />
            گزارش‌ها و آمار آکادمی
          </h1>
          <p className="text-slate-400 mt-1 text-sm">
            پیگیری پیشرفت مطالعه و آزمون پرسنل
          </p>
        </div>
        <div className="flex gap-2">
          <Link
            href="/dashboard/admin/academy"
            className="flex items-center justify-center gap-2 rounded-lg bg-slate-700 px-4 py-2 text-white hover:bg-slate-600 transition-colors"
          >
            <GraduationCap size={16} />
            مدیریت آموزش‌ها
          </Link>
        </div>
      </div>

      {/* KPI Overview */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <Kpi
          icon={<GraduationCap size={20} />}
          color="bg-teal-500/10 text-teal-400"
          label="مجموع آموزش‌ها"
          value={String(dashboard?.totalTrainings ?? 0)}
          sub={`${dashboard?.totalPublishedTrainings ?? 0} منتشر شده`}
        />
        <Kpi
          icon={<Users size={20} />}
          color="bg-indigo-500/10 text-indigo-400"
          label="کل ثبت‌نام‌ها"
          value={String(dashboard?.totalEnrollments ?? 0)}
          sub={`${formatPercent(dashboard?.overallCompletionPercent ?? 0)} پیشرفت کلی`}
        />
        <Kpi
          icon={<Eye size={20} />}
          color="bg-amber-500/10 text-amber-400"
          label="مطالعه تکمیل‌شده"
          value={String(dashboard?.totalStudyCompleted ?? 0)}
          sub="تعداد نفرات"
        />
        <Kpi
          icon={<Award size={20} />}
          color="bg-emerald-500/10 text-emerald-400"
          label="آزمون قبول‌شده"
          value={String(dashboard?.totalExamPassed ?? 0)}
          sub="گواهی صادر شده"
        />
      </div>

      {/* Tabs */}
      <div className="flex gap-2 rounded-2xl bg-slate-800/80 p-2 border border-slate-700/60 overflow-x-auto">
        <TabBtn onClick={() => setTab("overview")} active={tab === "overview"}>
          <TrendingUp size={14} />
          نمای کلی
        </TabBtn>
        <TabBtn onClick={() => setTab("trainings")} active={tab === "trainings"}>
          <FileText size={14} />
          گزارش آموزش‌ها
        </TabBtn>
        <TabBtn onClick={() => setTab("progress")} active={tab === "progress"}>
          <Users size={14} />
          گزارش پیشرفت پرسنل
        </TabBtn>
      </div>

      {/* Overview */}
      {tab === "overview" && (
        <div className="grid gap-6 lg:grid-cols-2">
          <section className="bg-slate-800/80 border border-slate-700/60 rounded-2xl p-5 space-y-4">
            <h2 className="text-white font-black flex items-center gap-2">
              <CheckCircle2 size={18} className="text-teal-400" />
              وضعیت دسته‌بندی‌ها
            </h2>
            <div className="space-y-3">
              {cats.length === 0 && (
                <div className="text-slate-500 text-sm py-4 text-center">
                  هنوز دسته‌بندی‌ای منتشر نشده است.
                </div>
              )}
              {cats.map((c) => (
                <div key={c.categoryId}>
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className="text-slate-300 font-bold">{c.categoryName}</span>
                    <span className="text-slate-400">
                      {c.totalStudyCompleted} مطالعه / {c.totalExamPassed} قبول
                    </span>
                  </div>
                  <div className="h-2.5 w-full rounded-full bg-slate-900/60 overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-teal-400 to-emerald-500 rounded-full"
                      style={{
                        width: `${Math.min(
                          100,
                          (c.totalStudyCompleted / Math.max(1, c.trainingCount * 2)) * 100,
                        )}%`,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section className="bg-slate-800/80 border border-slate-700/60 rounded-2xl p-5 space-y-4">
            <h2 className="text-white font-black flex items-center gap-2">
              <Award size={18} className="text-amber-400" />
              پر تکمیل‌ترین آموزش‌ها
            </h2>
            <div className="space-y-3">
              {!dashboard?.topTrainingsByCompletion ||
              dashboard.topTrainingsByCompletion.length === 0 ? (
                <div className="text-slate-500 text-sm py-4 text-center">
                  هنوز داده‌ای برای نمایش وجود ندارد.
                </div>
              ) : (
                dashboard.topTrainingsByCompletion.slice(0, 6).map((t) => {
                  const mk = Number(t.mandatoryKind) as MandatoryKind;
                  return (
                    <div
                      key={t.trainingId}
                      className="rounded-xl bg-slate-900/40 p-3 border border-slate-700/40 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-white font-bold text-sm truncate">
                          {t.trainingTitle}
                        </span>
                        <span className="text-xs font-black px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-400 whitespace-nowrap">
                          {MandatoryKindLabel[mk]}
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-xs text-slate-400">
                        <span>
                          تکمیل:{" "}
                          <b className="text-slate-200">
                            {formatPercent(t.completionRatePercent)}
                          </b>
                        </span>
                        <span>
                          قبولی:{" "}
                          <b className="text-emerald-300">{formatPercent(t.passRatePercent)}</b>
                        </span>
                        <span>
                          افراد:{" "}
                          <b className="text-indigo-300">{t.totalAssignedPersonnel}</b>
                        </span>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </section>
        </div>
      )}

      {/* Trainings Report */}
      {tab === "trainings" && (
        <section className="bg-slate-800/80 border border-slate-700/60 rounded-2xl space-y-4">
          <div className="p-4 md:p-5 border-b border-slate-700/60 flex flex-wrap items-center gap-3">
            <h3 className="text-white font-black flex items-center gap-2 mr-auto">
              <FileText size={16} className="text-teal-400" />
              آمار تفکیکی هر آموزش
            </h3>
            <div className="relative">
              <Search
                className="absolute top-1/2 right-3 -translate-y-1/2 text-slate-500"
                size={14}
              />
              <input
                value={trainingSearch}
                onChange={(e) => {
                  setTrainingSearch(e.target.value);
                  setTrainingPageNum(1);
                }}
                placeholder="جستجوی آموزش..."
                className="h-9 pr-9 pl-3 rounded-lg bg-slate-900/60 border border-slate-700 text-sm text-white focus:outline-none focus:border-teal-500"
              />
            </div>
            <select
              value={trainingCat}
              onChange={(e) => {
                setTrainingCat(e.target.value === "" ? "" : Number(e.target.value));
                setTrainingPageNum(1);
              }}
              className="h-9 px-3 rounded-lg bg-slate-900/60 border border-slate-700 text-sm text-white focus:outline-none focus:border-teal-500"
            >
              <option value="">همه دسته‌ها</option>
              {cats.map((c) => (
                <option key={c.categoryId} value={c.categoryId}>
                  {c.categoryName}
                </option>
              ))}
            </select>
          </div>
          <div className="overflow-x-auto">
            <table className="table-grid min-w-full text-sm">
              <thead className="bg-slate-900/60 text-slate-400 text-xs uppercase tracking-wider">
                <tr>
                  <th className="px-4 py-3 text-right">آموزش</th>
                  <th className="px-4 py-3">دسته</th>
                  <th className="px-4 py-3 text-center">کل پرسنل</th>
                  <th className="px-4 py-3 text-center">شروع نشده</th>
                  <th className="px-4 py-3 text-center">در حال مطالعه</th>
                  <th className="px-4 py-3 text-center">مطالعه تکمیل</th>
                  <th className="px-4 py-3 text-center">قبول آزمون</th>
                  <th className="px-4 py-3 text-center">رد آزمون</th>
                  <th className="px-4 py-3 text-center">تکمیل</th>
                  <th className="px-4 py-3 text-center">قبولی</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-700/60">
                {trainingPage?.items.map((t: TrainingStatsDto) => (
                  <tr
                    key={t.trainingId}
                    className="hover:bg-slate-900/40 transition-colors"
                  >
                    <td className="px-4 py-3 text-white font-bold max-w-[220px] truncate">
                      {t.trainingTitle}
                    </td>
                    <td className="px-4 py-3 text-slate-300">{t.categoryName}</td>
                    <td className="px-4 py-3 text-center font-bold text-slate-200">
                      {t.totalAssignedPersonnel}
                    </td>
                    <td className="px-4 py-3 text-center text-slate-400">
                      {t.notStartedCount}
                    </td>
                    <td className="px-4 py-3 text-center text-indigo-300">
                      {t.inProgressCount}
                    </td>
                    <td className="px-4 py-3 text-center text-amber-300">
                      {t.studyCompletedCount}
                    </td>
                    <td className="px-4 py-3 text-center text-emerald-300 font-bold">
                      {t.examPassedCount}
                    </td>
                    <td className="px-4 py-3 text-center text-rose-300">
                      {t.examFailedCount}
                    </td>
                    <td className="px-4 py-3 text-center">
                      <PercentBadge value={t.completionRatePercent} tone="teal" />
                    </td>
                    <td className="px-4 py-3 text-center">
                      <PercentBadge value={t.passRatePercent} tone="emerald" />
                    </td>
                  </tr>
                ))}
                {!trainingPage || trainingPage.items.length === 0 ? (
                  <tr>
                    <td colSpan={10} className="text-center py-10 text-slate-500">
                      آموزشی یافت نشد.
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>
          {trainingPage && trainingPage.totalCount > PAGE_SIZE && (
            <Pagination
              pageNumber={trainingPage.pageNumber}
              totalCount={trainingPage.totalCount}
              pageSize={trainingPage.pageSize}
              hasNext={!!trainingPage.hasNext}
              hasPrevious={!!trainingPage.hasPrevious}
              onPrev={() => setTrainingPageNum((p) => Math.max(1, p - 1))}
              onNext={() => setTrainingPageNum((p) => p + 1)}
            />
          )}
        </section>
      )}

      {/* Personnel Progress */}
      {tab === "progress" && (
        <section className="bg-slate-800/80 border border-slate-700/60 rounded-2xl space-y-4">
          <div className="p-4 md:p-5 border-b border-slate-700/60 flex flex-wrap items-center gap-3">
            <h3 className="text-white font-black flex items-center gap-2 mr-auto">
              <Users size={16} className="text-indigo-400" />
              پیشرفت تفکیکی پرسنل
            </h3>
            <select
              value={progressRole}
              onChange={(e) => {
                setProgressRole(e.target.value);
                setProgressPageNum(1);
              }}
              className="h-9 px-3 rounded-lg bg-slate-900/60 border border-slate-700 text-sm text-white focus:outline-none focus:border-teal-500"
            >
              <option value="">همه نقش‌ها</option>
              {[
                { v: "Nurse", l: "پرستار" },
                { v: "AssistantNurse", l: "کمک‌پرستار" },
                { v: "ElderlyCareAssistant", l: "سالمندیار" },
                { v: "Physiotherapist", l: "فیزیوتراپیست" },
              ].map((r) => (
                <option key={r.v} value={r.v}>
                  {r.l}
                </option>
              ))}
            </select>
            <select
              value={progressCat}
              onChange={(e) => {
                setProgressCat(e.target.value === "" ? "" : Number(e.target.value));
                setProgressPageNum(1);
              }}
              className="h-9 px-3 rounded-lg bg-slate-900/60 border border-slate-700 text-sm text-white focus:outline-none focus:border-teal-500"
            >
              <option value="">همه دسته‌ها</option>
              {cats.map((c) => (
                <option key={c.categoryId} value={c.categoryId}>
                  {c.categoryName}
                </option>
              ))}
            </select>
          </div>

          <div className="overflow-x-auto">
            <table className="table-grid min-w-full text-sm">
              <thead className="bg-slate-900/60 text-slate-400 text-xs uppercase tracking-wider">
                <tr>
                  <th className="px-4 py-3 text-right">نام کاربر</th>
                  <th className="px-4 py-3">نقش</th>
                  <th className="px-4 py-3">آموزش</th>
                  <th className="px-4 py-3">اجباری</th>
                  <th className="px-4 py-3 text-center">پیشرفت</th>
                  <th className="px-4 py-3">وضعیت</th>
                  <th className="px-4 py-3">دفعات آزمون</th>
                  <th className="px-4 py-3">نمره آخر</th>
                  <th className="px-4 py-3">آخرین تلاش</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-700/60">
                {progressPage?.items.map((p: AdminProgressRowDto) => {
                  const mk = Number(p.trainingMandatoryKind) as MandatoryKind;
                  const ps = Number(p.progressStatus) as TrainingProgressStatus;
                  return (
                    <tr
                      key={`${p.userId}-${p.trainingId}`}
                      className="hover:bg-slate-900/40 transition-colors"
                    >
                      <td className="px-4 py-3 text-white font-bold">
                        {p.userFullName || p.userId}
                      </td>
                      <td className="px-4 py-3 text-slate-300 text-xs">
                        {p.userRoleDisplayName || courseRoleLabel(p.userRole)}
                      </td>
                      <td className="px-4 py-3 max-w-[220px] truncate text-slate-200">
                        {p.trainingTitle}
                      </td>
                      <td className="px-4 py-3 text-xs">{MandatoryKindLabel[mk]}</td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <div className="w-20 h-2 rounded-full bg-slate-900/60 overflow-hidden">
                            <div
                              className={cn(
                                "h-full rounded-full",
                                ps === TrainingProgressStatus.ExamPassed
                                  ? "bg-emerald-500"
                                  : ps === TrainingProgressStatus.StudyCompleted
                                  ? "bg-amber-500"
                                  : ps === TrainingProgressStatus.ExamFailed
                                  ? "bg-rose-500"
                                  : "bg-teal-500",
                              )}
                              style={{ width: `${p.progressPercent}%` }}
                            />
                          </div>
                          <span className="text-xs text-slate-400 font-bold w-10 text-left">
                            {p.progressPercent}٪
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={cn(
                            "px-2 py-0.5 rounded-full text-[11px] font-black",
                            ProgressStatusClass[ps],
                          )}
                        >
                          {ProgressStatusLabel[ps]}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-slate-300 text-center font-bold">
                        {p.examAttemptsCount}
                      </td>
                      <td className="px-4 py-3 text-center">
                        {p.lastExamScore != null ? (
                          <span
                            className={cn(
                              "font-black",
                              p.lastExamPassed ? "text-emerald-400" : "text-rose-400",
                            )}
                          >
                            {formatPercent(p.lastExamScore)}
                          </span>
                        ) : (
                          <span className="text-slate-500">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-400">
                        {formatShamsi(p.lastExamAttemptedAt)}
                      </td>
                    </tr>
                  );
                })}
                {!progressPage || progressPage.items.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="text-center py-10 text-slate-500">
                      داده‌ای برای نمایش وجود ندارد.
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>

          {progressPage && progressPage.totalCount > PAGE_SIZE && (
            <Pagination
              pageNumber={progressPage.pageNumber}
              totalCount={progressPage.totalCount}
              pageSize={progressPage.pageSize}
              hasNext={!!progressPage.hasNext}
              hasPrevious={!!progressPage.hasPrevious}
              onPrev={() => setProgressPageNum((p) => Math.max(1, p - 1))}
              onNext={() => setProgressPageNum((p) => p + 1)}
            />
          )}
        </section>
      )}
    </div>
  );
}

function Kpi({
  icon,
  color,
  label,
  value,
  sub,
}: {
  icon: React.ReactNode;
  color: string;
  label: string;
  value: string;
  sub: string;
}) {
  return (
    <div className="rounded-2xl bg-slate-800/80 border border-slate-700/60 p-4 flex items-center gap-3 hover:border-teal-500/30 transition-colors">
      <div
        className={cn(
          "w-11 h-11 rounded-xl flex items-center justify-center",
          color,
        )}
      >
        {icon}
      </div>
      <div className="min-w-0">
        <div className="text-xs text-slate-400">{label}</div>
        <div className="text-2xl font-black text-white mt-0.5 leading-none">
          {value}
        </div>
        <div className="text-[11px] text-slate-500 mt-1">{sub}</div>
      </div>
    </div>
  );
}

function TabBtn({
  onClick,
  active,
  children,
}: {
  onClick: () => void;
  active: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "flex items-center gap-2 px-4 py-2 rounded-xl h-10 font-black text-sm whitespace-nowrap transition-colors",
        active
          ? "bg-teal-500 text-white shadow-lg shadow-teal-500/20"
          : "text-slate-300 hover:bg-slate-700/60",
      )}
    >
      {children}
    </button>
  );
}

function PercentBadge({
  value,
  tone,
}: {
  value: number;
  tone: "teal" | "emerald";
}) {
  const cls =
    tone === "emerald"
      ? "bg-emerald-500/10 text-emerald-400 ring-1 ring-emerald-500/20"
      : "bg-teal-500/10 text-teal-400 ring-1 ring-teal-500/20";
  return (
    <span className={cn("inline-flex font-black px-2.5 py-0.5 rounded-full text-xs", cls)}>
      {formatPercent(value)}
    </span>
  );
}

function Pagination({
  pageNumber,
  totalCount,
  pageSize,
  hasNext,
  hasPrevious,
  onPrev,
  onNext,
}: {
  pageNumber: number;
  totalCount: number;
  pageSize: number;
  hasNext: boolean;
  hasPrevious: boolean;
  onPrev: () => void;
  onNext: () => void;
}) {
  return (
    <div className="flex items-center justify-between gap-4 p-4 border-t border-slate-700/60 bg-slate-900/40">
      <div className="text-xs text-slate-400">
        مجموع {totalCount} رکورد — صفحه {pageNumber} از{" "}
        {Math.ceil(totalCount / (pageSize || 1))}
      </div>
      <div className="flex items-center gap-2">
        <button
          onClick={onPrev}
          disabled={!hasPrevious}
          className="p-2 rounded-lg bg-slate-700/60 hover:bg-slate-600 text-slate-300 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
        >
          <ChevronRight size={14} />
        </button>
        <span className="text-sm font-bold text-white min-w-[40px] text-center">
          {pageNumber}
        </span>
        <button
          onClick={onNext}
          disabled={!hasNext}
          className="p-2 rounded-lg bg-slate-700/60 hover:bg-slate-600 text-slate-300 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
        >
          <ChevronLeft size={14} />
        </button>
      </div>
    </div>
  );
}
