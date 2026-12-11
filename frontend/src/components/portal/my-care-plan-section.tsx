"use client";

import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Clock,
  HeartPulse,
  Lightbulb,
  RefreshCw,
  Target,
} from "lucide-react";
import { toast } from "react-hot-toast";
import { portalCarePlanService } from "@/services/portal-care-plan.service";
import { careTaskService } from "@/services/care-task.service";
import { CareTaskStatus, type PortalCareTask } from "@/types/care-plan";
import { carePlanStatusClasses, carePlanStatusLabels, formatCareDate, formatCareDateTime, formatCareTime, goalStatusLabels, goalTypeLabels } from "@/lib/care-plan-format";
import { getStoredToken } from "@/lib/auth-session";
import { getJwtPermissions } from "@/lib/auth-jwt";
import {
  createHubConnection,
  isRealtimeEnabled,
  reportSignalRError,
  stopHubConnectionSafely,
} from "@/lib/network";
import { PortalCard } from "@/components/portal/ui/portal-card";
import { PortalButton } from "@/components/portal/ui/portal-button";
import { CardSkeleton } from "@/components/portal/ui/skeleton";
import { EmptyState } from "@/components/portal/ui/empty-state";
import { CareTaskCard, CareTaskCardSkeleton } from "@/components/portal/care-task-card";
import { cn } from "@/lib/utils";

const EXECUTE_PERMISSION = "care_plans.execute";

/** مشترک noop برای خواندن امن مجوز از کلاینت (بدون منبع تغییری خارجی). */
const noopSubscribe = () => () => {};

/** آیا کاربر جاری مجوز ثبت انجام اقدام را دارد؟ (فقط کلاینت؛ اسنپ‌شات سرور همیشه false است.) */
function readCanExecute(): boolean {
  if (typeof window === "undefined") return false;
  return getJwtPermissions(getStoredToken()).includes(EXECUTE_PERMISSION);
}

/** کلید تاریخ بر پایهٔ UTC — منطبق با مدل روزِ بک‌اند (Occurrenceها بر مبنای UTC تولید می‌شوند). */
function toUtcDateKey(date: Date) {
  return date.toISOString().slice(0, 10);
}

function shiftUtcDate(key: string, days: number) {
  const base = new Date(`${key}T00:00:00Z`);
  base.setUTCDate(base.getUTCDate() + days);
  return toUtcDateKey(base);
}

function describeDate(key: string, todayKey: string) {
  if (key === todayKey) return "امروز";
  if (key === shiftUtcDate(todayKey, -1)) return "دیروز";
  if (key === shiftUtcDate(todayKey, 1)) return "فردا";
  const date = new Date(`${key}T00:00:00Z`);
  return date.toLocaleDateString("fa-IR", { timeZone: "UTC", weekday: "long", day: "numeric", month: "long" });
}

interface MyCarePlanSectionProps {
  patientId?: number;
}

/**
 * بخش یکپارچهٔ «برنامه مراقبتی من» در پنل بیمار. تنها منبع دادهٔ آن
 * <c>PortalCarePlan</c> است که از <c>CareTaskOccurrence</c> واقعی تغذیه می‌شود.
 */
export function MyCarePlanSection({ patientId }: MyCarePlanSectionProps) {
  const qc = useQueryClient();
  const todayKey = useMemo(() => toUtcDateKey(new Date()), []);
  const [selectedDate, setSelectedDate] = useState(todayKey);
  // مجوز ثبت انجام اقدام از JWT خوانده می‌شود (فقط کلاینت؛ بدون افکت برای جلوگیری از رندر آبشاری).
  const canComplete = useSyncExternalStore(noopSubscribe, readCanExecute, () => false);

  const planQuery = useQuery({
    queryKey: ["portal-care-plan"],
    queryFn: () => portalCarePlanService.getActive(),
  });

  const adviceQuery = useQuery({
    queryKey: ["portal-care-plan-advice"],
    queryFn: () => portalCarePlanService.getAdvice(),
  });

  const dailyQuery = useQuery({
    queryKey: ["portal-care-plan-daily", selectedDate],
    queryFn: () => portalCarePlanService.getDaily(selectedDate),
    enabled: Boolean(planQuery.data),
  });

  const invalidateAll = useCallback(() => {
    qc.invalidateQueries({ queryKey: ["portal-care-plan"] });
    qc.invalidateQueries({ queryKey: ["portal-care-plan-advice"] });
    qc.invalidateQueries({ queryKey: ["portal-care-plan-daily"] });
  }, [qc]);

  // به‌روزرسانی زندهٔ اطلاعات پس از تغییر برنامه یا وضعیت اقدامات.
  useEffect(() => {
    if (!patientId || !isRealtimeEnabled()) return;
    const connection = createHubConnection({ hubPath: "/serviceHub" });
    let isActive = true;
    let startPromise: Promise<void> | null = null;
    let retryTimer: ReturnType<typeof setTimeout> | null = null;

    const startConnection = async () => {
      try {
        startPromise = connection.start();
        await startPromise;
        if (!isActive) {
          await stopHubConnectionSafely(connection);
          return;
        }
        await connection.invoke("JoinPatientGroup", patientId.toString());
        connection.on("ReceiveCareTaskUpdate", invalidateAll);
        connection.on("ReceiveCarePlanUpdate", invalidateAll);
      } catch (err) {
        if (!isActive) return;
        reportSignalRError("SignalR care plan connection error", err);
        retryTimer = setTimeout(() => void startConnection(), 5000);
      } finally {
        startPromise = null;
      }
    };

    void startConnection();

    return () => {
      isActive = false;
      if (retryTimer) clearTimeout(retryTimer);
      connection.off("ReceiveCareTaskUpdate", invalidateAll);
      connection.off("ReceiveCarePlanUpdate", invalidateAll);
      void stopHubConnectionSafely(connection, startPromise);
    };
  }, [patientId, invalidateAll]);

  const completeMutation = useMutation({
    mutationFn: (occurrenceId: number) =>
      careTaskService.complete(occurrenceId, { notes: null, lateReason: null, results: [] }),
    onSuccess: () => {
      toast.success("انجام اقدام ثبت شد.");
      invalidateAll();
    },
    onError: () => toast.error("ثبت انجام اقدام انجام نشد؛ دوباره تلاش کنید."),
  });

  const handleComplete = useCallback(
    (task: PortalCareTask) => {
      if (!canComplete || completeMutation.isPending) return;
      completeMutation.mutate(task.occurrenceId);
    },
    [canComplete, completeMutation]
  );

  if (planQuery.isPending) {
    return (
      <div className="space-y-4">
        <CardSkeleton />
        <CardSkeleton />
      </div>
    );
  }

  if (planQuery.isError) {
    return (
      <PortalCard className="border border-rose-100 bg-rose-50/60 p-6 text-center">
        <p className="text-sm font-black text-rose-800">دریافت برنامه مراقبتی با مشکل روبه‌رو شد.</p>
        <p className="mt-1 text-xs leading-6 text-rose-600">اتصال اینترنت خود را بررسی کنید و دوباره تلاش کنید.</p>
        <div className="mt-4 flex justify-center">
          <PortalButton type="button" variant="secondary" onClick={() => void planQuery.refetch()}>
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            تلاش دوباره
          </PortalButton>
        </div>
      </PortalCard>
    );
  }

  const plan = planQuery.data;

  if (!plan) {
    return (
      <PortalCard className="border border-slate-100 bg-white">
        <EmptyState
          icon={HeartPulse}
          title="هنوز برنامه مراقبتی فعالی برای شما تنظیم نشده است"
          description="پس از تنظیم و انتشار برنامه توسط تیم مراقبت، اقدامات روزانه، اهداف و توصیه‌ها در همین بخش نمایش داده می‌شود."
        />
      </PortalCard>
    );
  }

  // اقدامات روز انتخاب‌شده، مرتب‌شده بر اساس ساعت اجرا (منبع یکسان: CareTaskOccurrence).
  const tasks = [...(dailyQuery.data?.tasks ?? plan.todayTasks)].sort(
    (a, b) => new Date(a.scheduledForUtc).getTime() - new Date(b.scheduledForUtc).getTime(),
  );
  const isToday = selectedDate === todayKey;
  const totalTasks = dailyQuery.data?.totalTasks ?? tasks.length;
  const completedTasks = dailyQuery.data?.completedTasks ?? tasks.filter((t) => t.status === CareTaskStatus.Completed).length;
  const remainingTasks = Math.max(totalTasks - completedTasks, 0);
  const progressPercent = dailyQuery.data?.progressPercent ?? (totalTasks > 0 ? (completedTasks / totalTasks) * 100 : 0);

  // اقدام بعدی: اولین اقدام در انتظار/در حال انجام روز، بر اساس ساعت اجرا.
  const nextTask =
    tasks.find((t) => t.status === CareTaskStatus.Pending || t.status === CareTaskStatus.InProgress) ?? null;
  const nextTaskId = nextTask?.occurrenceId ?? null;
  const overdueCount = tasks.filter((t) => t.isOverdue && t.status === CareTaskStatus.Pending).length;

  const advice = adviceQuery.data ?? [];

  return (
    <div className="space-y-4">
      <PortalCard className="border border-slate-100 bg-white p-4 sm:p-5">
        {/* ردیف ۱: عنوان و وضعیت در یک ردیف */}
        <div className="flex items-center gap-2">
          <h2 className="flex min-w-0 flex-1 items-center gap-2 text-base font-black text-slate-900">
            <HeartPulse className="h-4 w-4 shrink-0 text-teal-600" aria-hidden="true" />
            <span className="truncate">{plan.title}</span>
          </h2>
          <span className={cn("shrink-0 rounded-full border px-2.5 py-0.5 text-[11px] font-bold", carePlanStatusClasses[plan.status])}>
            {carePlanStatusLabels[plan.status]}
          </span>
          <PortalButton
            type="button"
            variant="ghost"
            size="icon"
            className="h-10 w-10 shrink-0 rounded-xl"
            aria-label="به‌روزرسانی برنامه"
            onClick={invalidateAll}
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
          </PortalButton>
        </div>

        {/* ردیف ۲: پیشرفت — عدد واضح + نوار باریک */}
        <div className="mt-3 flex items-center gap-3">
          <div
            className="h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-slate-100"
            role="progressbar"
            aria-label="پیشرفت اقدامات"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(progressPercent)}
          >
            <div
              className="h-full rounded-full bg-teal-500 transition-[width] duration-200"
              style={{ width: `${Math.max(0, Math.min(100, progressPercent))}%` }}
            />
          </div>
          <span className="shrink-0 text-sm font-black tabular-nums text-teal-700">{Math.round(progressPercent)}٪</span>
        </div>

        {/* ردیف ۳: آمار در یک ردیف فشرده */}
        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-bold text-slate-500">
          <span className="inline-flex items-center gap-1">
            کل
            <span className="text-sm font-black tabular-nums text-slate-900">{totalTasks}</span>
          </span>
          <span className="inline-flex items-center gap-1">
            انجام‌شده
            <span className="text-sm font-black tabular-nums text-teal-700">{completedTasks}</span>
          </span>
          <span className="inline-flex items-center gap-1">
            باقی‌مانده
            <span className={cn("text-sm font-black tabular-nums", remainingTasks > 0 ? "text-amber-700" : "text-slate-500")}>
              {remainingTasks}
            </span>
          </span>
        </div>

        {/* هشدار خلاصهٔ اقدامات عقب‌افتاده */}
        {overdueCount > 0 && (
          <p className="mt-3 flex items-center gap-1.5 rounded-lg bg-rose-50 px-2.5 py-1.5 text-[11px] font-bold text-rose-700">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            {overdueCount} اقدام از زمان مقرر گذشته و ثبت نشده است
          </p>
        )}

        {/* جزئیات برنامه (تاشو) */}
        {(plan.description || plan.primaryCaregiverName) && (
          <details className="group mt-3">
            <summary className="inline-flex cursor-pointer list-none items-center gap-1 text-[11px] font-bold text-slate-500 [&::-webkit-details-marker]:hidden">
              جزئیات برنامه
              <ChevronLeft className="h-3.5 w-3.5 transition-transform group-open:-rotate-90" aria-hidden="true" />
            </summary>
            <div className="mt-2 space-y-0.5 rounded-xl bg-slate-50 px-3 py-2 text-[11px] leading-6 text-slate-600">
              <p>شروع: {formatCareDate(plan.startDate)}</p>
              {plan.primaryCaregiverName && <p>مسئول برنامه: {plan.primaryCaregiverName}</p>}
              {plan.description && <p>{plan.description}</p>}
            </div>
          </details>
        )}

        {/* زمان آخرین به‌روزرسانی */}
        <p className="mt-3 text-[10px] text-slate-400">
          آخرین به‌روزرسانی: {planQuery.dataUpdatedAt ? formatCareDateTime(new Date(planQuery.dataUpdatedAt).toISOString()) : "—"}
        </p>
      </PortalCard>

      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="flex items-center gap-2 text-sm font-black text-slate-800">
            <CalendarDays className="h-4 w-4 text-teal-600" aria-hidden="true" />
            اقدامات {describeDate(selectedDate, todayKey)}
          </h3>
          <div className="flex items-center gap-1.5">
            <PortalButton
              type="button"
              variant="secondary"
              size="icon"
              aria-label="روز قبل"
              onClick={() => setSelectedDate((prev) => shiftUtcDate(prev, -1))}
            >
              <ChevronRight className="h-5 w-5" aria-hidden="true" />
            </PortalButton>
            <PortalButton
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setSelectedDate(todayKey)}
              disabled={isToday}
            >
              امروز
            </PortalButton>
            <PortalButton
              type="button"
              variant="secondary"
              size="icon"
              aria-label="روز بعد"
              onClick={() => setSelectedDate((prev) => shiftUtcDate(prev, 1))}
            >
              <ChevronLeft className="h-5 w-5" aria-hidden="true" />
            </PortalButton>
          </div>
        </div>

        {isToday && nextTask && (
          <PortalCard className="border border-teal-200 bg-teal-50/70">
            <div className="flex items-center gap-3">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-teal-600 text-white" aria-hidden="true">
                <Clock className="h-6 w-6" />
              </span>
              <div className="min-w-0">
                <p className="text-[11px] font-bold text-teal-700">اقدام بعدی شما</p>
                <p className="truncate text-base font-black leading-7 text-teal-900">{nextTask.title}</p>
                <p className="text-xs font-bold text-teal-700">ساعت {formatCareTime(nextTask.scheduledForUtc)}</p>
              </div>
            </div>
          </PortalCard>
        )}

        {dailyQuery.isPending && tasks.length === 0 ? (
          <div className="space-y-3">
            <CareTaskCardSkeleton />
            <CareTaskCardSkeleton />
          </div>
        ) : dailyQuery.isError ? (
          <PortalCard className="border border-rose-100 bg-rose-50/60 p-5 text-center text-sm text-rose-700">
            دریافت اقدامات این روز انجام نشد.
            <button
              type="button"
              onClick={() => void dailyQuery.refetch()}
              className="mr-2 font-bold text-rose-800 underline"
            >
              تلاش دوباره
            </button>
          </PortalCard>
        ) : tasks.length === 0 ? (
          <PortalCard className="border border-dashed border-slate-200 bg-white">
            <EmptyState
              icon={CalendarDays}
              title={isToday ? "برای امروز اقدامی ثبت نشده است" : "برای این روز اقدامی ثبت نشده است"}
              description="در صورت نیاز به تغییر برنامه، با تیم مراقبت در تماس باشید."
            />
          </PortalCard>
        ) : (
          <div className="space-y-3">
            {tasks.map((task) => (
              <CareTaskCard
                key={task.occurrenceId}
                task={task}
                isNext={isToday && task.occurrenceId === nextTaskId}
                canComplete={canComplete}
                isCompleting={completeMutation.isPending && completeMutation.variables === task.occurrenceId}
                disableActions={completeMutation.isPending}
                onComplete={handleComplete}
              />
            ))}
          </div>
        )}
      </section>

      {plan.goals.length > 0 && (
        <section className="space-y-3">
          <h3 className="flex items-center gap-2 text-sm font-black text-slate-800">
            <Target className="h-4 w-4 text-teal-600" aria-hidden="true" />
            اهداف مراقبتی
          </h3>
          <div className="grid gap-3 sm:grid-cols-2">
            {plan.goals.map((goal) => (
              <PortalCard key={goal.id} className="border border-slate-100 bg-white" noPadding>
                <div className="p-4 sm:p-5">
                  <p className="text-sm font-bold text-slate-800">{goal.title}</p>
                  <p className="mt-1 text-[11px] text-slate-500">
                    {goalTypeLabels[goal.type]} · {goalStatusLabels[goal.status]}
                    {goal.targetValue ? ` · هدف: ${goal.targetValue}` : ""}
                  </p>
                  {goal.description && <p className="mt-1.5 text-xs leading-6 text-slate-600">{goal.description}</p>}
                </div>
              </PortalCard>
            ))}
          </div>
        </section>
      )}

      {advice.length > 0 && (
        <section className="space-y-3">
          <h3 className="flex items-center gap-2 text-sm font-black text-slate-800">
            <Lightbulb className="h-4 w-4 text-amber-500" aria-hidden="true" />
            توصیه‌های مراقبتی
          </h3>
          <div className="space-y-3">
            {advice.map((item, index) => (
              <PortalCard key={`${item.title}-${index}`} className="border-r-4 border-amber-200 bg-white">
                <p className="text-sm font-bold text-slate-800">{item.title}</p>
                <p className="mt-1 text-sm leading-6 text-slate-600">{item.advice}</p>
              </PortalCard>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
