import { cn } from "@/lib/utils";
import {
  AlertOctagon,
  AlertTriangle,
  CheckCircle2,
  Circle,
  Clock,
  Info,
  type LucideIcon,
} from "lucide-react";

export type ClinicalTone =
  | "normal"
  | "warning"
  | "critical"
  | "info"
  | "pending"
  | "neutral";

type ToneConfig = {
  icon: LucideIcon;
  className: string;
  defaultLabel: string;
};

/**
 * Colour is never the only signal of clinical state: every tone carries a
 * distinct icon, and callers always render a text label alongside it.
 */
const TONE_CONFIG: Record<ClinicalTone, ToneConfig> = {
  normal: {
    icon: CheckCircle2,
    className: "border-emerald-200 bg-emerald-50 text-emerald-700",
    defaultLabel: "نرمال",
  },
  warning: {
    icon: AlertTriangle,
    className: "border-amber-200 bg-amber-50 text-amber-800",
    defaultLabel: "هشدار",
  },
  critical: {
    icon: AlertOctagon,
    className: "border-rose-200 bg-rose-50 text-rose-700",
    defaultLabel: "بحرانی",
  },
  info: {
    icon: Info,
    className: "border-sky-200 bg-sky-50 text-sky-700",
    defaultLabel: "اطلاع",
  },
  pending: {
    icon: Clock,
    className: "border-slate-200 bg-slate-50 text-slate-600",
    defaultLabel: "در انتظار",
  },
  neutral: {
    icon: Circle,
    className: "border-slate-200 bg-slate-50 text-slate-600",
    defaultLabel: "",
  },
};

const SIZE_CLASSES = {
  sm: "gap-1 px-2 py-0.5 text-[11px]",
  md: "gap-1.5 px-2.5 py-1 text-xs",
} as const;

export function ClinicalStatusBadge({
  tone,
  children,
  icon,
  size = "md",
  className,
}: {
  tone: ClinicalTone;
  /** Visible label. Falls back to the tone's default label. */
  children?: React.ReactNode;
  /** Override the tone's icon when a more specific one fits (e.g. a pill). */
  icon?: LucideIcon;
  size?: keyof typeof SIZE_CLASSES;
  className?: string;
}) {
  const config = TONE_CONFIG[tone];
  const Icon = icon ?? config.icon;
  const label = children ?? config.defaultLabel;

  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border font-bold leading-none whitespace-nowrap",
        SIZE_CLASSES[size],
        config.className,
        className
      )}
    >
      <Icon
        aria-hidden="true"
        className={size === "sm" ? "h-3 w-3" : "h-3.5 w-3.5"}
        strokeWidth={2.5}
      />
      {label ? <span>{label}</span> : null}
    </span>
  );
}
