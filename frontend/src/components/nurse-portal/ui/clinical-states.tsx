import { cn } from "@/lib/utils";
import { Inbox, RefreshCw, TriangleAlert, type LucideIcon } from "lucide-react";

export function ClinicalEmptyState({
  icon: Icon = Inbox,
  title,
  description,
  action,
  className,
}: {
  icon?: LucideIcon;
  title: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center gap-2 px-6 py-10 text-center",
        className
      )}
    >
      <span className="grid h-12 w-12 place-items-center rounded-2xl bg-clinical-surface-muted text-clinical-muted-soft">
        <Icon className="h-6 w-6" strokeWidth={2} aria-hidden="true" />
      </span>
      <p className="text-sm font-bold text-clinical-ink">{title}</p>
      {description ? (
        <p className="max-w-xs text-xs font-medium leading-6 text-clinical-muted">
          {description}
        </p>
      ) : null}
      {action ? <div className="mt-2">{action}</div> : null}
    </div>
  );
}

export function ClinicalErrorState({
  title = "خطا در دریافت اطلاعات",
  description = "ارتباط با سرور برقرار نشد. لطفاً دوباره تلاش کنید.",
  onRetry,
  className,
}: {
  title?: string;
  description?: string;
  onRetry?: () => void;
  className?: string;
}) {
  return (
    <div
      role="alert"
      className={cn(
        "flex flex-col items-center justify-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-6 py-8 text-center",
        className
      )}
    >
      <TriangleAlert className="h-6 w-6 text-rose-600" aria-hidden="true" />
      <p className="text-sm font-bold text-rose-800">{title}</p>
      <p className="max-w-xs text-xs font-medium leading-6 text-rose-700">
        {description}
      </p>
      {onRetry ? (
        <button
          type="button"
          onClick={onRetry}
          className="mt-2 inline-flex min-h-11 items-center gap-2 rounded-xl border border-rose-200 bg-white px-4 text-sm font-bold text-rose-700 transition-colors hover:bg-rose-100"
        >
          <RefreshCw className="h-4 w-4" aria-hidden="true" />
          تلاش مجدد
        </button>
      ) : null}
    </div>
  );
}

export function ClinicalSkeleton({ className }: { className?: string }) {
  return <div className={cn("clinical-skeleton", className)} aria-hidden="true" />;
}

/** Loading placeholder that mirrors a list of clinical rows. */
export function ClinicalListSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div className="space-y-2" aria-hidden="true">
      {Array.from({ length: rows }).map((_, index) => (
        <div
          key={index}
          className="flex items-center gap-3 rounded-xl border border-clinical-line bg-white p-3"
        >
          <ClinicalSkeleton className="h-10 w-10 shrink-0 rounded-xl" />
          <div className="flex-1 space-y-2">
            <ClinicalSkeleton className="h-3.5 w-2/3" />
            <ClinicalSkeleton className="h-3 w-1/3" />
          </div>
          <ClinicalSkeleton className="h-6 w-16 shrink-0 rounded-full" />
        </div>
      ))}
    </div>
  );
}
