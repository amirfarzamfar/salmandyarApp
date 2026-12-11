"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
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
import { carePlanStatusClasses, carePlanStatusLabels, formatCareDate, formatCareTime } from "@/lib/care-plan-format";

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
            className="inline-flex min-h-11 items-center gap-1.5 rounded-2xl border border-gray-200 bg-white px-3 text-xs font-black text-gray-600 disabled:opacity-50"
          >
            <RefreshCw className={cn("h-3.5 w-3.5", isRefreshing && "animate-spin")} />
            به‌روزرسانی
          </button>
          <Link
            href={`/nurse-portal/care-plans/new?patientId=${patientId}`}
            className="inline-flex min-h-11 items-center gap-2 rounded-2xl bg-medical-600 px-4 text-xs font-black text-white shadow-soft-md transition active:scale-95"
          >
            <Plus className="h-4 w-4" />
            برنامه جدید
          </Link>
        </div>
      </div>

      {/* نمای یک‌نگاه */}
      {plansQuery.isPending ? (
        <div className="h-40 animate-pulse rounded-3xl bg-white" />
      ) : plansQuery.isError ? (
        <div className="rounded-3xl border border-amber-100 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          دریافت برنامه‌های مراقبتی با مشکل روبه‌رو شد. کمی بعد دوباره تلاش کنید.
        </div>
      ) : (
        <div className="rounded-3xl border border-gray-100 bg-white p-4 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className={cn("rounded-full border px-2.5 py-1 text-[11px] font-black", overallMeta[overall].className)}>
                {overallMeta[overall].label}
              </span>
              {activePlan && (
                <span className="text-[11px] font-bold text-gray-500">
                  {activePlan.title} · آخرین به‌روزرسانی {formatCareDate(activePlan.updatedAtUtc ?? activePlan.createdAtUtc)}
                </span>
              )}
            </div>
            {activePlan && (
              <Link
                href={`/nurse-portal/care-plans/${activePlan.id}`}
                className="inline-flex items-center gap-1 text-[11px] font-black text-medical-700 hover:text-medical-800"
              >
                مشاهده و ویرایش
                <ChevronLeft className="h-3.5 w-3.5" />
              </Link>
            )}
          </div>

          {activePlan ? (
            <>
              {/* پیشرفت امروز */}
              <div className="mt-3">
                <div className="flex items-center justify-between text-[11px] font-bold text-gray-500">
                  <span>پیشرفت اقدامات امروز</span>
                  <span className="text-gray-700">{progress}٪</span>
                </div>
                <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-gray-100">
                  <div
                    className="h-full rounded-full bg-medical-500 transition-all"
                    style={{ width: `${Math.min(100, Math.max(0, progress))}%` }}
                  />
                </div>
              </div>

              <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
                <Stat label="اقدامات امروز" value={summary?.totalTasks ?? 0} icon={<ClipboardList className="h-3.5 w-3.5" />} />
                <Stat label="انجام‌شده" value={summary?.completedTasks ?? 0} icon={<CheckCircle2 className="h-3.5 w-3.5" />} tone="text-teal-700" />
                <Stat label="باقی‌مانده" value={summary?.remainingTasks ?? 0} icon={<Clock className="h-3.5 w-3.5" />} tone="text-amber-700" />
                <Stat label="عقب‌افتاده" value={overdue} icon={<AlertTriangle className="h-3.5 w-3.5" />} tone={overdue > 0 ? "text-rose-700" : "text-gray-500"} />
              </div>

              {overdue > 0 && (
                <p className="mt-3 flex items-start gap-2 rounded-2xl border border-rose-100 bg-rose-50 px-3 py-2 text-[11px] font-bold leading-5 text-rose-800">
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  {overdue} اقدام امروز از زمان مقرر گذشته و هنوز ثبت نشده است؛ برای پیگیری به بخش «اجرای وظایف» مراجعه کنید.
                </p>
              )}

              {nextAction && (
                <p className="mt-3 flex items-center gap-1.5 rounded-2xl border border-medical-100 bg-medical-50 px-3 py-2 text-[11px] font-bold text-medical-800">
                  <Clock className="h-3.5 w-3.5" />
                  اقدام بعدی: {nextAction.taskTitle} — ساعت {formatCareTime(nextAction.scheduledForUtc)}
                </p>
              )}
            </>
          ) : (
            <p className="mt-3 rounded-2xl border border-dashed border-gray-200 bg-gray-50 px-4 py-3 text-center text-xs leading-6 text-gray-500">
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

function Stat({
  label,
  value,
  icon,
  tone = "text-gray-900",
}: {
  label: string;
  value: number;
  icon: React.ReactNode;
  tone?: string;
}) {
  return (
    <div className="rounded-2xl border border-gray-100 bg-gray-50/60 p-2.5 text-center">
      <p className="flex items-center justify-center gap-1 text-[10px] font-bold text-gray-500">
        {icon}
        {label}
      </p>
      <p className={cn("mt-1 text-lg font-black", tone)}>{value}</p>
    </div>
  );
}
