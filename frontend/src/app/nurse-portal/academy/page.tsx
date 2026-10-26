"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useSearchParams } from "next/navigation";
import {
  Search,
  BookOpen,
  ChevronLeft,
  Filter,
  Clock,
  GraduationCap,
  Loader2,
  AlertCircle,
  CheckCircle2,
  CircleAlert,
  Sparkles,
  ListTodo,
  PlusCircle,
  Award,
  RotateCcw,
} from "lucide-react";
import { toast } from "react-hot-toast";
import { cn } from "@/lib/utils";
import { academyService } from "@/services/academy.service";
import type {
  PagedResponse,
  TrainingCategory,
  TrainingProgressStatus,
  TrainingSummary,
  UserProgressDashboardSummary,
} from "@/types/academy";
import {
  formatEstimatedDuration,
  formatShamsi,
  MandatoryKindClass,
  MandatoryKindLabel,
  ProgressStatusClass,
  ProgressStatusLabel,
} from "@/lib/academy-display";

type TabKey = "all" | "new" | "in-progress" | "needs-exam" | "completed";

const TAB_META: Record<
  TabKey,
  { label: string; icon: typeof BookOpen; progressFilter?: TrainingProgressStatus | null }
> = {
  all: { label: "همه", icon: ListTodo },
  new: { label: "جدید", icon: Sparkles, progressFilter: 0 /* NotStarted */ },
  "in-progress": { label: "در حال مطالعه", icon: BookOpen, progressFilter: 1 /* InProgress */ },
  "needs-exam": { label: "نیازمند آزمون", icon: GraduationCap, progressFilter: 2 /* StudyCompleted */ },
  completed: { label: "تکمیل‌شده", icon: Award, progressFilter: 3 /* ExamPassed */ },
};

export default function NurseAcademyListPage() {
  const search = useSearchParams();
  const initTab: TabKey = (search.get("tab") as TabKey) || "all";

  const [tab, setTab] = useState<TabKey>(initTab);
  const [query, setQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<number | null>(null);
  const [categories, setCategories] = useState<TrainingCategory[]>([]);
  const [dash, setDash] = useState<UserProgressDashboardSummary | null>(null);
  const [page, setPage] = useState(1);
  const [pageSize] = useState(24);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [data, setData] = useState<PagedResponse<TrainingSummary> | null>(null);

  const progressFilter = useMemo(
    () => TAB_META[tab]?.progressFilter ?? null,
    [tab],
  );

  const loadAll = async () => {
    try {
      setLoading(true);
      setError(false);
      const [cats, dashboard, list] = await Promise.all([
        academyService.getCategories(false).catch(() => []),
        academyService.getMyProgressDashboard().catch(() => null),
        academyService.getMyTrainings({
          pageNumber: page,
          pageSize,
          search: query || undefined,
          categoryId: selectedCategory || undefined,
          progressStatus: progressFilter ?? undefined,
        }),
      ]);
      setCategories(cats as TrainingCategory[]);
      setDash(dashboard);
      setData(list);
    } catch {
      setError(true);
      toast.error("خطا در دریافت لیست آموزش‌ها");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadAll();
  }, [page, selectedCategory, progressFilter]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    void loadAll();
  };

  const items = data?.items ?? [];
  const overall = dash?.overallProgressPercent ?? 0;
  const totalCount = data?.totalCount ?? 0;
  const totalItems = data?.items.length ?? 0;

  return (
    <div className="space-y-5 px-4 md:px-0 pb-28 md:pb-10">
      {/* Header */}
      <div className="pt-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
          <div className="inline-flex items-center gap-2 text-medical-600 dark:text-medical-400 text-sm font-bold">
            <BookOpen className="h-4 w-4" />
            <span>آکادمی سالمندیار</span>
          </div>
          <h1 className="mt-1 text-3xl font-black tracking-tight text-gray-900 dark:text-gray-100">
            آموزش‌های من
          </h1>
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
            آموزش‌های اختصاصی نقش خود را مشاهده و تکمیل کنید تا صلاحیت کاری خود را ارتقاء دهید.
          </p>
          </div>
          <div className="flex items-center gap-3">
            <div className="rounded-3xl border border-gray-100 dark:border-gray-800 bg-white dark:bg-gray-900 px-4 py-3 shadow-soft-sm">
              <div className="text-[11px] font-black uppercase tracking-widest text-gray-400">
                پیشرفت کلی
              </div>
              <div className="mt-1 flex items-baseline gap-2">
                <span className="text-2xl font-black text-gray-900 dark:text-white">{overall}٪</span>
                <span className="text-xs text-gray-500 dark:text-gray-400">
                  تکمیل شده
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Progress banner for mandatory pending */}
      {dash && dash.totalMandatoryPending > 0 && (
        <Link
          href="/nurse-portal/academy?tab=new"
          className={cn(
            "flex items-center justify-between gap-3 rounded-3xl border px-4 py-4",
            "border-rose-200 dark:border-rose-900/50 bg-gradient-to-br from-rose-50 to-white dark:from-rose-950/30 dark:to-gray-900 shadow-soft-sm",
          )}
        >
          <div className="flex items-center gap-3">
            <div className="h-11 w-11 rounded-2xl bg-rose-100 dark:bg-rose-900/40 text-rose-600 dark:text-rose-300 flex items-center justify-center ring-1 ring-rose-200/60">
              <CircleAlert className="h-6 w-6" />
            </div>
            <div>
              <div className="font-black text-rose-900 dark:text-rose-100">
                آموزش‌های اجباری تکمیل نشده
              </div>
              <div className="text-sm text-rose-800/80 dark:text-rose-200/80">
                شما {dash.totalMandatoryPending} آموزش اجباری تکمیل نشده دارید.
              </div>
            </div>
          </div>
          <div className="shrink-0 inline-flex items-center gap-1 rounded-2xl bg-rose-500/15 text-rose-700 dark:text-rose-200 px-3 py-2 text-sm font-bold">
            <span>مشاهده</span>
            <ChevronLeft className="h-4 w-4 -scale-x-100" />
          </div>
        </Link>
      )}

      {/* Search + Filters */}
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <form onSubmit={handleSearch} className="flex-1 max-w-xl w-full">
          <label className="relative block">
            <Search className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="جست‌وجو در آموزش‌ها، دسته‌بندی و توضیحات..."
              className="h-12 w-full pr-12 pl-4 rounded-3xl bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 text-right shadow-soft-sm outline-none focus:border-medical-300 dark:focus:border-medical-700 focus:ring-2 focus:ring-medical-200/40 transition-all"
            />
          </label>
        </form>
        <div className="flex items-center gap-2">
          <div className="relative">
            <select
              value={selectedCategory ?? ""}
              onChange={(e) => {
                setPage(1);
                setSelectedCategory(e.target.value ? Number(e.target.value) : null);
              }}
              className="h-12 appearance-none rounded-3xl pr-10 pl-4 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 text-sm font-bold text-gray-700 dark:text-gray-200 shadow-soft-sm outline-none"
            >
              <option value="">همه دسته‌ها</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <Filter className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="relative">
        <div className="flex gap-2 overflow-x-auto scrollbar-hide -mx-1 px-1 pb-1">
          {(Object.keys(TAB_META) as TabKey[]).map((t) => {
            const meta = TAB_META[t];
            const Icon = meta.icon;
            const active = tab === t;
            return (
              <button
                key={t}
                onClick={() => {
                  setTab(t);
                  setPage(1);
                }}
                className={cn(
                  "shrink-0 inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl text-sm font-bold transition-all",
                  active
                    ? "bg-medical-500 text-white shadow-glow-medical"
                    : "bg-white dark:bg-gray-900 text-gray-600 dark:text-gray-300 border border-gray-200 dark:border-gray-800 hover:bg-gray-50 dark:hover:bg-gray-800",
                )}
              >
                <Icon className="h-4 w-4" />
                <span>{meta.label}</span>
                {t === "new" && dash && dash.totalMandatoryPending > 0 && (
                  <span className="h-5 min-w-[1.25rem inline-flex items-center justify-center rounded-full bg-white/20 text-white text-[11px] font-black px-1.5">
                    {dash.totalMandatoryPending}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Content */}
      <div>
        {loading ? (
          <AcademySkeletons />
        ) : error ? (
          <ErrorState onRetry={() => void loadAll()} />
        ) : totalCount === 0 ? (
          <EmptyState activeTab={tab} />
        ) : (
          <>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {items.map((t) => (
                <TrainingCard key={t.id} training={t} dashboard={dash} />
              ))}
            </div>

            {/* Pagination */}
            {totalCount > pageSize && (
              <div className="mt-6 flex items-center justify-between">
                <div className="text-xs text-gray-500">
                  {pageSize * (page - 1) + 1}-
                  {Math.min(pageSize * page, totalCount)} از {totalCount}
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="h-10 px-4 rounded-2xl bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 text-sm font-bold disabled:opacity-50"
                  >
                    قبلی
                  </button>
                  <span className="text-sm font-black text-gray-700 dark:text-gray-200">صفحه {page}</span>
                  <button
                    type="button"
                    disabled={page * pageSize >= totalCount}
                    onClick={() => setPage((p) => p + 1)}
                    className="h-10 px-4 rounded-2xl bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 text-sm font-bold disabled:opacity-50"
                  >
                    بعدی
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

function AcademySkeletons() {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {Array.from({ length: 8 }).map((_, i) => (
        <div
          key={i}
          className="rounded-[1.75rem border border-gray-100 dark:border-gray-800 bg-white dark:bg-gray-900 p-3 animate-pulse"
        >
          <div className="h-40 w-full rounded-3xl bg-gray-100 dark:bg-gray-800" />
          <div className="mt-4 space-y-3 px-1 pb-2">
            <div className="h-4 w-1/2 rounded-full bg-gray-100 dark:bg-gray-800" />
            <div className="h-5 w-4/5 rounded-full bg-gray-100 dark:bg-gray-800" />
            <div className="h-3.5 w-full rounded-full bg-gray-100 dark:bg-gray-800" />
            <div className="h-2.5 w-2/3 rounded-full bg-gray-100 dark:bg-gray-800" />
            <div className="h-10 w-full rounded-full bg-gray-100 dark:bg-gray-800" />
          </div>
        </div>
      ))}
    </div>
  );
}

function ErrorState({ onRetry }: { onRetry: () => void }) {
  return (
    <div className="rounded-[1.75rem] border border-rose-200/70 dark:border-rose-900/50 bg-rose-50 dark:bg-rose-950/20 p-8 text-center">
      <AlertCircle className="mx-auto h-10 w-10 text-rose-500" />
      <h3 className="mt-3 font-black text-rose-900 dark:text-rose-100">خطا در دریافت اطلاعات</h3>
      <p className="mt-1 text-sm text-rose-800/80 dark:text-rose-200/80">
        ارتباط اینترنت خود را بررسی کنید و دوباره تلاش کنید.
      </p>
      <button
        type="button"
        onClick={onRetry}
        className="mt-4 h-11 px-5 inline-flex items-center gap-2 rounded-2xl bg-rose-500 text-white font-bold hover:bg-rose-600 shadow-soft-md"
      >
        تلاش مجدد
      </button>
    </div>
  );
}

function EmptyState({ activeTab }: { activeTab: TabKey }) {
  const labels: Record<TabKey, string> = {
    all: "هنوز آموزشی برای شما منتشر نشده است.",
    new: "آموزش جدیدی برای شروع مطالعه وجود ندارد.",
    "in-progress": "شما در حال حاضر هیچ آموزشی مطالعه نمی‌کنید.",
    "needs-exam": "آموزشی در انتظار آزمون ندارید.",
    completed: "هنوز آموزشی را تکمیل نکرده‌اید.",
  };
  return (
    <div className="rounded-[1.75rem] border border-dashed border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900/60 py-14 text-center">
      <CheckCircle2 className="mx-auto h-12 w-12 text-gray-300 dark:text-gray-600" />
      <h3 className="mt-4 font-black text-gray-800 dark:text-gray-100">هیچ آموزشی یافت نشد</h3>
      <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">{labels[activeTab]}</p>
    </div>
  );
}

function TrainingCard({
  training,
  dashboard,
}: {
  training: TrainingSummary;
  dashboard: UserProgressDashboardSummary | null;
}) {
  const progressItem = dashboard?.all.find((p) => p.trainingId === training.id);
  const progress = progressItem?.progressPercent ?? 0;
  const status = progressItem?.status ?? 0;
  const statusLabel = progressItem
    ? ProgressStatusLabel[progressItem.status]
    : ProgressStatusLabel[0];
  const statusClass = progressItem
    ? ProgressStatusClass[progressItem.status]
    : ProgressStatusClass[0];

  const studyCompleted = status === 2;
  const passed = status === 3;
  const hasExam = !!training.assessmentFormId;

  return (
    <div className="group relative flex flex-col rounded-[1.75rem] border border-gray-100 dark:border-gray-800 bg-white dark:bg-gray-900 shadow-soft-sm hover:shadow-soft-lg hover:-translate-y-0.5 transition-all overflow-hidden">
      <Link
        href={`/nurse-portal/academy/${training.id}`}
        className="relative block aspect-[16/9] bg-gradient-to-br from-gray-100 dark:from-gray-800 overflow-hidden"
      >
        {training.coverImageUrl ? (
          <Image
            src={training.coverImageUrl}
            alt={training.title}
            fill
            sizes="(max-width: 768px) 100vw, 360px"
            className="object-cover transition-transform duration-500 group-hover:scale-105"
          />
        ) : (
          <div className="absolute inset-0 flex items-center justify-center">
            <BookOpen className="h-12 w-12 text-gray-300 dark:text-gray-600" />
          </div>
        )}
        <div className="absolute top-3 right-3 flex flex-wrap gap-1.5">
          <span
            className={cn(
              "inline-flex items-center rounded-full px-2.5 py-1 text-[11px] font-black",
              MandatoryKindClass[training.mandatoryKind],
            )}
          >
            {MandatoryKindLabel[training.mandatoryKind]}
          </span>
          {!progressItem && training.isMandatory && (
            <PlusCircle className="h-4 w-4 text-rose-500 fill-rose-50" />
          )}
        </div>
        <div className="absolute top-3 left-3">
          <span className="inline-flex items-center gap-1 rounded-full bg-black/50 backdrop-blur-md text-white text-[11px] font-black px-2.5 py-1">
            <Clock className="h-3.5 w-3.5" />
            {formatEstimatedDuration(training.estimatedDurationMinutes)}
          </span>
        </div>
      </Link>

      <div className="flex flex-col flex-1 p-4 gap-3">
        <Link href={`/nurse-portal/academy/${training.id}`}>
          <div className="flex items-start justify-between gap-2">
            <span className="text-[11px] font-black uppercase tracking-wider text-gray-400">
              {training.categoryName}
            </span>
            <span className={cn("rounded-full px-2 py-0.5 text-[10px] font-black", statusClass)}>
              {statusLabel}
            </span>
          </div>
          <h3 className="mt-1 font-black text-gray-900 dark:text-gray-100 leading-tight line-clamp-2 min-h-[2.75rem]">
            {training.title}
          </h3>
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400 line-clamp-2">
            {training.shortDescription || "توضیحی برای این آموزش ارائه نشده است."}
          </p>
        </Link>

        <div className="mt-auto space-y-3 pt-2">
          <div>
            <div className="flex items-center justify-between text-[11px] font-bold text-gray-500 dark:text-gray-400 mb-1.5">
              <span>پیشرفت مطالعه</span>
              <span>{progress}٪</span>
            </div>
            <div className="h-2.5 w-full rounded-full bg-gray-100 dark:bg-gray-800 overflow-hidden">
              <div
                className={cn(
                  "h-full rounded-full transition-all duration-500",
                  status === 3
                    ? "bg-gradient-to-r from-emerald-400 to-emerald-500"
                    : status === 2
                    ? "bg-gradient-to-r from-amber-400 to-amber-500"
                    : status === 4
                    ? "bg-gradient-to-r from-rose-400 to-rose-500"
                    : "bg-gradient-to-r from-medical-400 to-medical-500",
                )}
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>

          {/* Action buttons for completed study / passed */}
          {(studyCompleted || passed) && (
            <div className="grid grid-cols-2 gap-2">
              {passed ? (
                <Link
                  href={`/nurse-portal/academy/${training.id}/certificate`}
                  className="col-span-2 h-10 inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-400 to-amber-500 text-white text-xs font-black shadow-soft-sm hover:from-amber-500 hover:to-amber-600"
                >
                  <Award className="h-4 w-4" />
                  مشاهده گواهی
                </Link>
              ) : (
                <>
                  {hasExam ? (
                    <Link
                      href={`/nurse-portal/academy/${training.id}/exam`}
                      className="h-10 inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-bold shadow-soft-sm"
                    >
                      <GraduationCap className="h-4 w-4" />
                      آزمون
                    </Link>
                  ) : (
                    <div className="h-10 inline-flex items-center justify-center gap-1.5 rounded-xl bg-gray-100 dark:bg-gray-800 text-gray-500 text-xs font-bold">
                      <CheckCircle2 className="h-4 w-4" />
                      بدون آزمون
                    </div>
                  )}
                  <Link
                    href={`/nurse-portal/academy/${training.id}`}
                    className="h-10 inline-flex items-center justify-center gap-1.5 rounded-xl bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-200 text-xs font-bold hover:bg-gray-50 dark:hover:bg-gray-700"
                  >
                    <RotateCcw className="h-4 w-4" />
                    مطالعه دوباره
                  </Link>
                </>
              )}
            </div>
          )}

          <div className="flex items-center justify-between text-[11px] text-gray-500 dark:text-gray-400">
            <span>{training.publishedAt ? `انتشار: ${formatShamsi(training.publishedAt)}` : " "}</span>
            {training.assessmentFormId && (
              <span className="inline-flex items-center gap-1">
                <GraduationCap className="h-3.5 w-3.5" />
                <span>دارای آزمون</span>
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
