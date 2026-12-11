"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import {
  Activity,
  AlertTriangle,
  ChevronLeft,
  ClipboardList,
  Clock,
  ListChecks,
  Plus,
  RefreshCw,
  User,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { carePlanService } from "@/services/care-plan.service";
import { carePlanDashboardService } from "@/services/care-plan-dashboard.service";
import { CarePlanStatus, CareTaskStatus } from "@/types/care-plan";
import { carePlanStatusClasses, carePlanStatusLabels, formatCareDate, formatCareDateTime, formatCareTime } from "@/lib/care-plan-format";

/** وضعیت کلی برنامه مراقبتی بیمار در یک نگاه. */
type OverallState = "active" | "draft" | "inactive" | "none";

const overallMeta: Record<OverallState, { label: string; className: string }> = {
  active: { label: "برنامه فعال", className: "border-teal-200 bg-teal-50 text-teal-700" },
  draft: { label: "پیش‌نویس", className: "border-slate-200 bg-slate-100 text-slate-600" },
  inactive: { label: "غیرفعال / آرشیو", className: "border-amber-200 bg-amber-50 text-amber-700" },
  none: { label: "فاقد برنامه", className: "border-rose-200 bg-rose-50 text-rose-700" },
};

/**
 * بخش «برنامه مراقبتی» در پرونده بیمار (پنل پرستار):
 * نمای یک‌نگاه (وضعیت برنامه، پیشرفت و اقدامات امروز و عقب‌افتاده) + فهرست برنامه‌ها.
 * داده‌ها از API سرور خوانده می‌شوند (منبع واقعی CareTaskOccurrence).
 */
export function PatientCarePlanTab({ patientId }: { patientId: number }) {
  const today = new Date().toISOString().slice(0, 10);

  const plansQuery = useQuery({
    queryKey: ["care-plans", { patientId }],
    queryFn: () => carePlanService.getPaged({ patientId, pageNumber: 1, pageSize: 50 }),
  });

  const summaryQuery = useQuery({
    queryKey: ["care-plan-dashboard", { patientId, date: today }],
    queryFn: () => carePlanDashboardService.getSummary({ patientId, date: today }),
  });

  const items = plansQuery.data?.items ?? [];
  const activePlan = items.find((p) => p.status === CarePlanStatus.Active) ?? null;
  const draftPlan = items.find((p) => p.status === CarePlanStatus.Draft) ?? null;

  const overall: OverallState = activePlan
    ? "active"
    : draftPlan
      ? "draft"
      : items.length > 0
        ? "inactive"
        : "none";

  const summary = summaryQuery.data;
  const progress = summary ? Math.round(summary.progressPercent) : 0;
  const overdue = summary?.overdueTasks ?? 0;
  const nextAction = summary?.timeline.find((t) => t.status !== CareTaskStatus.Completed && !t.isOverdue) ?? null;

  const isRefreshing = plansQuery.isFetching || summaryQuery.isFetching;
  const refetchAll = () => {
    plansQuery.refetch();
    summaryQuery.refetch();
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-black text-gray-900 dark:text-gray-100">برنامه مراقبتی بیمار</h2>
          <p className="mt-0.5 text-xs text-gray-500 dark:text-gray-400">مرور وضعیت، پیشرفت و اقدامات برنامه‌های مراقبتی</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={refetchAll}
            disabled={isRefreshing}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-2xl border border-gray-200 bg-white px-3.5 text-sm font-black text-gray-600 transition-colors hover:border-gray-300 hover:text-gray-700 disabled:opacity-50 sm:min-h-12 sm:px-4 lg:min-h-[3.25rem] lg:px-5 lg:text-base"
          >
            <RefreshCw className={cn("h-3.5 w-3.5", isRefreshing && "animate-spin")} />
            به‌روزرسانی
          </button>
          <Link
            href={`/nurse-portal/care-plans/new?patientId=${patientId}`}
            className="inline-flex min-h-11 items-center gap-2 rounded-2xl bg-medical-600 px-4 text-sm font-black text-white shadow-soft-md transition active:scale-95 sm:min-h-12 sm:px-5 lg:min-h-[3.25rem] lg:px-6 lg:text-base"
          >
            <Plus className="h-4 w-4" />
            برنامه جدید
          </Link>
        </div>
      </div>

      {/* نمای یک‌نگاه */}
      {plansQuery.isPending ? (
        <div className="h-28 animate-pulse rounded-2xl bg-white" />
      ) : plansQuery.isError ? (
        <div className="rounded-3xl border border-amber-100 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          دریافت برنامه‌های مراقبتی با مشکل روبه‌رو شد. کمی بعد دوباره تلاش کنید.
        </div>
      ) : (
        <div className="rounded-2xl border border-gray-100 bg-white p-3.5 shadow-sm">
          {/* ردیف ۱: وضعیت + عنوان در یک ردیف */}
          <div className="flex items-center gap-2">
            <span className={cn("shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-black", overallMeta[overall].className)}>
              {overallMeta[overall].label}
            </span>
            {activePlan && <h3 className="min-w-0 flex-1 truncate text-sm font-black text-gray-900">{activePlan.title}</h3>}
            {activePlan && (
              <Link
                href={`/nurse-portal/care-plans/${activePlan.id}`}
                className="inline-flex shrink-0 items-center gap-0.5 text-[11px] font-black text-medical-700 hover:text-medical-800"
              >
                <span className="hidden sm:inline">مشاهده و ویرایش</span>
                <ChevronLeft className="h-4 w-4" />
              </Link>
            )}
          </div>

          {activePlan ? (
            <>
              {/* ردیف ۲: پیشرفت — عدد واضح + نوار باریک */}
              <div className="mt-2.5 flex items-center gap-3">
                <div
                  className="h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-gray-100"
                  role="progressbar"
                  aria-label="پیشرفت اقدامات امروز"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={progress}
                >
                  <div
                    className="h-full rounded-full bg-medical-500 transition-all"
                    style={{ width: `${Math.min(100, Math.max(0, progress))}%` }}
                  />
                </div>
                <span className="shrink-0 text-sm font-black tabular-nums text-gray-700">{progress}٪</span>
              </div>

              {/* ردیف ۳: آمار در یک ردیف فشرده */}
              <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-bold text-gray-500">
                <span className="inline-flex items-center gap-1">
                  کل
                  <span className="text-sm font-black tabular-nums text-gray-900">{summary?.totalTasks ?? 0}</span>
                </span>
                <span className="inline-flex items-center gap-1">
                  انجام‌شده
                  <span className="text-sm font-black tabular-nums text-teal-700">{summary?.completedTasks ?? 0}</span>
                </span>
                <span className="inline-flex items-center gap-1">
                  باقی‌مانده
                  <span className={cn("text-sm font-black tabular-nums", (summary?.remainingTasks ?? 0) > 0 ? "text-amber-700" : "text-gray-500")}>
                    {summary?.remainingTasks ?? 0}
                  </span>
                </span>
              </div>

              {/* هشدار خلاصه */}
              {overdue > 0 && (
                <p className="mt-2.5 flex items-center gap-1.5 rounded-lg bg-rose-50 px-2.5 py-1.5 text-[11px] font-bold text-rose-700">
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                  {overdue} اقدام امروز عقب‌افتاده و ثبت‌نشده است
                </p>
              )}

              {/* جزئیات بیشتر (تاشو) */}
              {(nextAction || overdue > 0) && (
                <details className="group mt-2.5">
                  <summary className="inline-flex cursor-pointer list-none items-center gap-1 text-[11px] font-bold text-gray-500 [&::-webkit-details-marker]:hidden">
                    جزئیات بیشتر
                    <ChevronLeft className="h-3.5 w-3.5 transition-transform group-open:-rotate-90" />
                  </summary>
                  <div className="mt-2 space-y-1 rounded-xl bg-gray-50 px-3 py-2 text-[11px] font-bold leading-5 text-gray-600">
                    {nextAction && (
                      <p className="flex items-center gap-1.5">
                        <Clock className="h-3.5 w-3.5 shrink-0 text-medical-600" />
                        اقدام بعدی: {nextAction.taskTitle} — ساعت {formatCareTime(nextAction.scheduledForUtc)}
                      </p>
                    )}
                    {overdue > 0 && <p className="text-rose-700">برای پیگیری، به بخش «اجرای وظایف» مراجعه کنید.</p>}
                  </div>
                </details>
              )}

              {/* زمان آخرین به‌روزرسانی */}
              <p className="mt-2.5 text-[10px] text-gray-400">
                آخرین به‌روزرسانی: {formatCareDateTime(activePlan.updatedAtUtc ?? activePlan.createdAtUtc)}
              </p>
            </>
          ) : (
            <p className="mt-2.5 rounded-2xl border border-dashed border-gray-200 bg-gray-50 px-4 py-3 text-center text-xs leading-6 text-gray-500">
              {draftPlan
                ? "برنامه‌ای در وضعیت پیش‌نویس وجود دارد اما هنوز منتشر نشده است؛ پس از انتشار، اقدامات برای بیمار نمایش داده می‌شود."
                : "برای این بیمار برنامه مراقبتی فعالی ثبت نشده است. با «برنامه جدید» شروع کنید."}
            </p>
          )}
        </div>
      )}

      {/* فهرست برنامه‌ها */}
      {!plansQuery.isPending && !plansQuery.isError && items.length > 0 && (
        <div className="grid gap-3 sm:grid-cols-2">
          {items.map((plan) => (
            <Link
              key={plan.id}
              href={`/nurse-portal/care-plans/${plan.id}`}
              className="group rounded-3xl border border-gray-100 bg-white p-4 shadow-sm transition hover:border-medical-200"
            >
              <div className="flex items-start justify-between gap-2">
                <h3 className="text-sm font-black text-gray-900 group-hover:text-medical-700">{plan.title}</h3>
                <span className={cn("rounded-full border px-2.5 py-1 text-[11px] font-bold", carePlanStatusClasses[plan.status])}>
                  {carePlanStatusLabels[plan.status]}
                </span>
              </div>
              <p className="mt-2 flex items-center gap-1.5 text-xs text-gray-600">
                <User className="h-3.5 w-3.5 text-gray-400" />
                {plan.careRecipientName}
              </p>
              <p className="mt-1 text-[11px] text-gray-400">
                نسخه {plan.version} · از {formatCareDate(plan.startDate)}
                {plan.primaryCaregiverName ? ` · مسئول: ${plan.primaryCaregiverName}` : ""}
              </p>
              <div className="mt-3 flex flex-wrap items-center gap-2 text-[11px]">
                <span className="inline-flex items-center gap-1 rounded-full bg-gray-100 px-2 py-0.5 font-bold text-gray-600">
                  <ListChecks className="h-3 w-3" /> {plan.activeTasksCount} وظیفه فعال
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 font-bold text-amber-700">
                  <Activity className="h-3 w-3" /> {plan.pendingOccurrencesToday} در انتظار امروز
                </span>
                <ChevronLeft className="ml-auto h-4 w-4 text-gray-300 transition group-hover:text-medical-500" />
              </div>
            </Link>
          ))}
        </div>
      )}

      {!plansQuery.isPending && !plansQuery.isError && items.length === 0 && (
        <div className="flex flex-col items-center gap-2 rounded-3xl border border-dashed border-gray-200 bg-white p-10 text-center">
          <ClipboardList className="h-8 w-8 text-gray-300" />
          <p className="text-sm font-bold text-gray-700">هنوز برنامه مراقبتی برای این بیمار ثبت نشده است</p>
          <p className="text-xs text-gray-400">برای شروع، یک برنامه مراقبتی جدید ایجاد کنید.</p>
        </div>
      )}
    </div>
  );
}
