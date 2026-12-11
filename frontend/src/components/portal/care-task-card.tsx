"use client";

import { AlertTriangle, CheckCircle2, Circle, Clock, Loader2, SkipForward, User, XCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import { CareTaskStatus, type PortalCareTask } from "@/types/care-plan";
import { formatCareTime } from "@/lib/care-plan-format";
import { PortalButton } from "@/components/portal/ui/portal-button";

type TaskVisualState = "pending" | "in_progress" | "completed" | "skipped" | "cancelled" | "overdue";

interface CareTaskCardProps {
  task: PortalCareTask;
  /** اقدام بعدی روز؛ با نشانگر بصری متمایز می‌شود. */
  isNext?: boolean;
  /** آیا ثبت انجام توسط کاربر جاری مجاز است؟ */
  canComplete?: boolean;
  /** در حال ارسال درخواست ثبت انجام همین اقدام. */
  isCompleting?: boolean;
  /** سایر اقدامات هم‌زمان غیرفعال شوند تا ثبت چندباره رخ ندهد. */
  disableActions?: boolean;
  onComplete?: (task: PortalCareTask) => void;
}

const stateMeta: Record<TaskVisualState, { label: string; wrap: string; badge: string; icon: typeof Circle }> = {
  pending: { label: "در انتظار", wrap: "border-slate-100", badge: "bg-slate-100 text-slate-600", icon: Circle },
  in_progress: { label: "در حال انجام", wrap: "border-sky-100", badge: "bg-sky-100 text-sky-700", icon: Clock },
  completed: { label: "انجام‌شده", wrap: "border-teal-100 bg-teal-50/40", badge: "bg-teal-100 text-teal-800", icon: CheckCircle2 },
  skipped: { label: "ردشده", wrap: "border-amber-100", badge: "bg-amber-100 text-amber-800", icon: SkipForward },
  cancelled: { label: "لغوشده", wrap: "border-rose-100 opacity-80", badge: "bg-rose-100 text-rose-700", icon: XCircle },
  overdue: { label: "عقب‌افتاده", wrap: "border-rose-200 bg-rose-50/40", badge: "bg-rose-100 text-rose-700", icon: AlertTriangle },
};

function resolveVisualState(task: PortalCareTask): TaskVisualState {
  switch (task.status) {
    case CareTaskStatus.Completed:
      return "completed";
    case CareTaskStatus.Skipped:
      return "skipped";
    case CareTaskStatus.Cancelled:
      return "cancelled";
    case CareTaskStatus.InProgress:
      return "in_progress";
    default:
      return task.isOverdue ? "overdue" : "pending";
  }
}

export function CareTaskCard({
  task,
  isNext = false,
  canComplete = false,
  isCompleting = false,
  disableActions = false,
  onComplete,
}: CareTaskCardProps) {
  const state = resolveVisualState(task);
  const meta = stateMeta[state];
  const Icon = meta.icon;
  const isActionable =
    canComplete &&
    (task.status === CareTaskStatus.Pending || task.status === CareTaskStatus.InProgress);

  return (
    <article
      className={cn(
        "rounded-3xl border bg-white p-4 shadow-sm sm:p-5",
        meta.wrap,
        isNext && "ring-2 ring-teal-200"
      )}
    >
      <div className="flex items-start gap-3 sm:gap-4">
        <span
          className={cn(
            "mt-0.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl",
            state === "completed" ? "bg-teal-100 text-teal-700" : meta.badge
          )}
          aria-hidden="true"
        >
          <Icon className="h-5 w-5" />
        </span>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-base font-black leading-7 text-slate-900">{task.title}</h3>
            {isNext && (
              <span className="rounded-full bg-teal-600 px-2.5 py-0.5 text-[11px] font-bold text-white">
                اقدام بعدی
              </span>
            )}
          </div>

          <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
            <span className="inline-flex items-center gap-1 font-bold text-slate-700">
              <Clock className="h-3.5 w-3.5" aria-hidden="true" />
              {formatCareTime(task.scheduledForUtc)}
            </span>
            {task.categoryTitle && <span>{task.categoryTitle}</span>}
            {task.assignedToName && (
              <span className="inline-flex items-center gap-1">
                <User className="h-3.5 w-3.5" aria-hidden="true" />
                مسئول: {task.assignedToName}
              </span>
            )}
          </div>

          {task.advice && (
            <p className="mt-2 rounded-2xl bg-slate-50 px-3 py-2 text-sm leading-6 text-slate-600">{task.advice}</p>
          )}

          <div className="mt-3 flex flex-wrap items-center gap-2">
            <span className={cn("rounded-full px-2.5 py-1 text-[11px] font-bold", meta.badge)}>{meta.label}</span>
            {state === "completed" && task.completedAtUtc && (
              <span className="text-[11px] text-teal-700">ثبت‌شده در {formatCareTime(task.completedAtUtc)}</span>
            )}
          </div>

          {isActionable && onComplete && (
            <div className="mt-3">
              <PortalButton
                type="button"
                size="md"
                variant="primary"
                className="w-full sm:w-auto"
                isLoading={isCompleting}
                disabled={disableActions}
                onClick={() => onComplete(task)}
              >
                {isCompleting ? (
                  "در حال ثبت..."
                ) : (
                  <>
                    <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
                    ثبت انجام
                  </>
                )}
              </PortalButton>
            </div>
          )}
        </div>
      </div>
    </article>
  );
}

/** نمایش حالت بارگذاری کارت اقدام برای اسکلتون. */
export function CareTaskCardSkeleton() {
  return (
    <div className="rounded-3xl border border-slate-100 bg-white p-4 shadow-sm sm:p-5">
      <div className="flex items-start gap-3">
        <div className="h-11 w-11 animate-pulse rounded-2xl bg-slate-100" />
        <div className="flex-1 space-y-2">
          <div className="h-4 w-1/2 animate-pulse rounded-full bg-slate-100" />
          <div className="h-3 w-1/3 animate-pulse rounded-full bg-slate-100" />
          <div className="h-10 w-full animate-pulse rounded-2xl bg-slate-50" />
        </div>
      </div>
    </div>
  );
}

/** آیکون چرخان برای دکمه‌های در حال ارسال. */
export function TaskSpinner() {
  return <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />;
}
