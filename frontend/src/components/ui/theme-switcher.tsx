"use client";

import * as React from "react";
import { useTheme } from "next-themes";
import { Check, Monitor, Moon, Sun } from "lucide-react";
import { cn } from "@/lib/utils";

/** گزینه‌های تم: روشن، تاریک و مطابق سیستم‌عامل */
type ThemeValue = "light" | "dark" | "system";

const OPTIONS: Array<{ value: ThemeValue; label: string; icon: React.ElementType }> = [
  { value: "light", label: "روشن", icon: Sun },
  { value: "dark", label: "تاریک", icon: Moon },
  { value: "system", label: "مطابق سیستم", icon: Monitor },
];

/** مشترک بی‌اثر: فقط برای تشخیص «mount شدن» بدون setState در effect استفاده می‌شود. */
const emptySubscribe = () => () => {};

interface ThemeSwitcherProps {
  /** `dropdown` = دکمهٔ آیکونی با منوی بازشو، `segmented` = گروه سه‌گزینه‌ای درون‌خطی */
  variant?: "dropdown" | "segmented";
  className?: string;
}

/**
 * انتخاب‌گر تم مشترک با سه حالت (روشن / تاریک / مطابق سیستم).
 * - در حالت «مطابق سیستم»، تغییر تم سیستم‌عامل به‌صورت زنده اعمال می‌شود.
 * - انتخاب کاربر در localStorage (توسط next-themes) ذخیره و پس از Refresh حفظ می‌شود.
 * - پیش از mount (SSR/Hydration) مقدار «مطابق سیستم» نمایش داده می‌شود تا Hydration Mismatch رخ ندهد.
 */
export function ThemeSwitcher({ variant = "dropdown", className }: ThemeSwitcherProps) {
  const { theme, setTheme } = useTheme();
  const [open, setOpen] = React.useState(false);
  const containerRef = React.useRef<HTMLDivElement>(null);
  // روی سرور false و پس از هیدریت شدن true می‌شود (بدون setState در effect).
  const mounted = React.useSyncExternalStore(emptySubscribe, () => true, () => false);

  React.useEffect(() => {
    if (!open) return;
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [open]);

  // پیش از mount مقدار پایدار «system» تا SSR و اولین رندر کلاینت یکسان بمانند.
  const activeValue: ThemeValue = mounted ? ((theme as ThemeValue) ?? "system") : "system";
  const ActiveIcon = OPTIONS.find((option) => option.value === activeValue)?.icon ?? Monitor;

  if (variant === "segmented") {
    return (
      <div
        role="radiogroup"
        aria-label="انتخاب تم"
        className={cn(
          "inline-flex items-center gap-1 rounded-xl border border-border bg-surface p-1",
          className
        )}
      >
        {OPTIONS.map(({ value, label, icon: Icon }) => {
          const isActive = activeValue === value;
          return (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={isActive}
              aria-label={label}
              title={label}
              onClick={() => setTheme(value)}
              className={cn(
                "inline-flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground transition-colors",
                "hover:bg-muted hover:text-foreground",
                isActive && "bg-primary/10 text-primary hover:bg-primary/15 hover:text-primary"
              )}
            >
              <Icon className="h-4 w-4" aria-hidden="true" />
            </button>
          );
        })}
      </div>
    );
  }

  return (
    <div ref={containerRef} className={cn("relative", className)}>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label="تغییر تم (روشن، تاریک، مطابق سیستم)"
        aria-haspopup="menu"
        aria-expanded={open}
        className={cn(
          "inline-flex h-10 w-10 items-center justify-center rounded-xl border border-border bg-surface text-muted-foreground",
          "transition-colors hover:bg-muted hover:text-foreground"
        )}
      >
        <ActiveIcon className="h-5 w-5" aria-hidden="true" />
      </button>

      {open && (
        <div
          role="menu"
          aria-label="انتخاب تم"
          className={cn(
            "absolute end-0 top-full z-50 mt-2 w-44 overflow-hidden rounded-xl border border-border",
            "bg-surface-elevated p-1 shadow-lg"
          )}
        >
          {OPTIONS.map(({ value, label, icon: Icon }) => {
            const isActive = activeValue === value;
            return (
              <button
                key={value}
                type="button"
                role="menuitemradio"
                aria-checked={isActive}
                onClick={() => {
                  setTheme(value);
                  setOpen(false);
                }}
                className={cn(
                  "flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors",
                  "text-foreground hover:bg-muted",
                  isActive && "font-semibold text-primary"
                )}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="flex-1 text-right">{label}</span>
                {isActive && <Check className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
