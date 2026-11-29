import { cn } from "@/lib/utils";
import type { LucideIcon } from "lucide-react";

/**
 * Consistent clinical section container: a titled surface used across the
 * nurse workspace so every module reads the same way.
 */
export function ClinicalPanel({
  title,
  subtitle,
  icon: Icon,
  count,
  action,
  children,
  id,
  className,
  bodyClassName,
  noPadding = false,
}: {
  title: string;
  subtitle?: string;
  icon?: LucideIcon;
  count?: number;
  action?: React.ReactNode;
  children: React.ReactNode;
  id?: string;
  className?: string;
  bodyClassName?: string;
  noPadding?: boolean;
}) {
  return (
    <section id={id} className={cn("clinical-panel overflow-hidden", className)}>
      <header className="clinical-panel-header">
        <div className="flex min-w-0 items-center gap-3">
          {Icon ? (
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-medical-50 text-medical-600">
              <Icon className="h-4 w-4" strokeWidth={2.25} />
            </span>
          ) : null}
          <div className="min-w-0">
            <h2 className="truncate text-sm font-black text-clinical-ink">
              {title}
            </h2>
            {subtitle ? (
              <p className="truncate text-xs font-medium text-clinical-muted">
                {subtitle}
              </p>
            ) : null}
          </div>
          {typeof count === "number" ? (
            <span className="clinical-count">{count}</span>
          ) : null}
        </div>
        {action ? (
          <div className="flex shrink-0 items-center gap-2">{action}</div>
        ) : null}
      </header>
      <div className={cn(noPadding ? undefined : "p-4", bodyClassName)}>
        {children}
      </div>
    </section>
  );
}
