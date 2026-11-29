import Link from "next/link";
import { cn } from "@/lib/utils";
import type { LucideIcon } from "lucide-react";
import type { ClinicalTone } from "./clinical-status-badge";

const TONE_STYLES: Record<ClinicalTone, { icon: string; value: string }> = {
  normal: { icon: "bg-emerald-50 text-emerald-600", value: "text-emerald-700" },
  warning: { icon: "bg-amber-50 text-amber-600", value: "text-amber-700" },
  critical: { icon: "bg-rose-50 text-rose-600", value: "text-rose-700" },
  info: { icon: "bg-sky-50 text-sky-600", value: "text-sky-700" },
  pending: { icon: "bg-slate-100 text-slate-500", value: "text-slate-700" },
  neutral: { icon: "bg-medical-50 text-medical-600", value: "text-clinical-ink" },
};

/**
 * Compact shift-metric tile. `value` and `hint` are always rendered from real
 * data — never a placeholder — so the caregiver can trust the number.
 */
export function ClinicalStatTile({
  icon: Icon,
  label,
  value,
  hint,
  tone = "neutral",
  href,
  className,
}: {
  icon: LucideIcon;
  label: string;
  value: React.ReactNode;
  hint?: string;
  tone?: ClinicalTone;
  href?: string;
  className?: string;
}) {
  const styles = TONE_STYLES[tone];

  const body = (
    <>
      <span
        className={cn(
          "grid h-9 w-9 shrink-0 place-items-center rounded-xl",
          styles.icon
        )}
      >
        <Icon className="h-4 w-4" strokeWidth={2.25} aria-hidden="true" />
      </span>
      <div className="min-w-0">
        <p className="text-lg font-black leading-tight tabular-nums">
          <span className={styles.value}>{value}</span>
        </p>
        <p className="truncate text-[11px] font-bold text-clinical-muted">
          {label}
        </p>
        {hint ? (
          <p className="truncate text-[10px] font-medium text-clinical-muted-soft">
            {hint}
          </p>
        ) : null}
      </div>
    </>
  );

  const base = cn(
    "flex items-center gap-3 rounded-2xl border border-clinical-line bg-white p-3 shadow-soft-sm",
    href && "transition-shadow hover:shadow-soft-md",
    className
  );

  if (href) {
    return (
      <Link href={href} className={base}>
        {body}
      </Link>
    );
  }

  return <div className={base}>{body}</div>;
}
