"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Check, ChevronDown, Search, X } from "lucide-react";
import { cn } from "@/lib/utils";

export interface SearchableSelectOption {
  value: string;
  label: string;
  sublabel?: string;
  /** متن اضافی برای جستجو (مثلاً شماره تماس یا شناسه) که نمایش داده نمی‌شود */
  searchText?: string;
}

interface SearchableSelectProps {
  value: string;
  onChange: (value: string) => void;
  options: SearchableSelectOption[];
  placeholder?: string;
  searchPlaceholder?: string;
  emptyText?: string;
  disabled?: boolean;
  error?: boolean;
  /** اجازه پاک کردن انتخاب؛ به‌طور پیش‌فرض غیرفعال است */
  clearable?: boolean;
  id?: string;
}

export function SearchableSelect({
  value,
  onChange,
  options,
  placeholder = "انتخاب کنید...",
  searchPlaceholder = "جستجو...",
  emptyText = "موردی یافت نشد",
  disabled = false,
  error = false,
  clearable = false,
  id,
}: SearchableSelectProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [highlight, setHighlight] = useState(0);

  const containerRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const selected = useMemo(
    () => options.find((o) => o.value === value) ?? null,
    [options, value],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter((o) => {
      const haystack = (o.searchText ?? `${o.label} ${o.sublabel ?? ""}`).toLowerCase();
      return haystack.includes(q);
    });
  }, [options, query]);

  // بستن منوی بازشده با کلیک بیرون از کامپوننت
  useEffect(() => {
    if (!open) return;
    const onDocMouseDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onDocMouseDown);
    return () => document.removeEventListener("mousedown", onDocMouseDown);
  }, [open]);

  // فوکوس روی فیلد جستجو هنگام باز شدن منو
  useEffect(() => {
    if (!open) return;
    const raf = requestAnimationFrame(() => searchRef.current?.focus());
    return () => cancelAnimationFrame(raf);
  }, [open]);

  // اسکرول به گزینه فعال هنگام حرکت با کیبورد
  useEffect(() => {
    if (!open || !listRef.current) return;
    const el = listRef.current.querySelector<HTMLElement>(`[data-index="${highlight}"]`);
    el?.scrollIntoView({ block: "nearest" });
  }, [highlight, open]);

  const toggleOpen = () => {
    if (disabled) return;
    if (open) {
      setOpen(false);
      return;
    }
    // ریست جستجو و تعیین گزینه فعال هنگام باز شدن منو
    setQuery("");
    const idx = options.findIndex((o) => o.value === value);
    setHighlight(idx >= 0 ? idx : 0);
    setOpen(true);
  };

  const commit = (v: string) => {
    onChange(v);
    setOpen(false);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setHighlight((h) => Math.min(h + 1, Math.max(filtered.length - 1, 0)));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setHighlight((h) => Math.max(h - 1, 0));
    } else if (e.key === "Enter") {
      e.preventDefault();
      const opt = filtered[highlight];
      if (opt) commit(opt.value);
    } else if (e.key === "Escape") {
      e.preventDefault();
      setOpen(false);
    }
  };

  return (
    <div className="relative" ref={containerRef}>
      <button
        id={id}
        type="button"
        disabled={disabled}
        onClick={toggleOpen}
        className={cn(
          "flex w-full items-center justify-between gap-2 rounded-xl border bg-gray-50 p-3 text-right text-sm outline-none transition-all dark:bg-gray-900",
          error
            ? "border-rose-300 focus:ring-2 focus:ring-rose-400 dark:border-rose-700"
            : "border-gray-200 focus:ring-2 focus:ring-teal-500 dark:border-gray-700",
          disabled && "cursor-not-allowed opacity-60",
        )}
      >
        <span className={cn("truncate", selected ? "font-medium text-gray-800 dark:text-gray-100" : "text-gray-400")}>
          {selected ? selected.label : placeholder}
        </span>
        <span className="flex shrink-0 items-center gap-1">
          {clearable && selected && !disabled && (
            <span
              role="button"
              tabIndex={-1}
              onClick={(e) => {
                e.stopPropagation();
                onChange("");
              }}
              className="rounded-full p-0.5 text-gray-400 hover:bg-gray-200 hover:text-gray-600 dark:hover:bg-gray-700"
            >
              <X size={14} />
            </span>
          )}
          <ChevronDown
            size={16}
            className={cn("text-gray-400 transition-transform", open && "rotate-180")}
          />
        </span>
      </button>

      {open && !disabled && (
        <div className="absolute inset-x-0 z-40 mt-2 overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-xl dark:border-gray-700 dark:bg-gray-800">
          <div className="border-b border-gray-100 p-2 dark:border-gray-700">
            <div className="relative">
              <Search className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
              <input
                ref={searchRef}
                type="text"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setHighlight(0);
                }}
                onKeyDown={onKeyDown}
                placeholder={searchPlaceholder}
                className="w-full rounded-xl border border-gray-100 bg-gray-50 py-2 pl-3 pr-9 text-sm outline-none focus:border-teal-400 dark:border-gray-700 dark:bg-gray-900"
              />
            </div>
          </div>

          <div ref={listRef} className="max-h-60 overflow-y-auto overscroll-contain">
            {filtered.length === 0 ? (
              <div className="p-4 text-center text-sm text-gray-400">{emptyText}</div>
            ) : (
              filtered.map((o, i) => {
                const isSelected = o.value === value;
                const isHighlighted = i === highlight;
                return (
                  <button
                    key={o.value}
                    type="button"
                    data-index={i}
                    onMouseEnter={() => setHighlight(i)}
                    onClick={() => commit(o.value)}
                    className={cn(
                      "flex w-full items-center justify-between gap-2 border-b border-gray-50 px-4 py-2.5 text-right text-sm transition-colors last:border-0 dark:border-gray-700/60",
                      isHighlighted && "bg-teal-50 dark:bg-teal-900/30",
                      isSelected && "font-semibold text-teal-700 dark:text-teal-300",
                    )}
                  >
                    <span className="flex min-w-0 flex-col">
                      <span className="truncate">{o.label}</span>
                      {o.sublabel && (
                        <span className="mt-0.5 truncate text-xs font-normal text-gray-400">
                          {o.sublabel}
                        </span>
                      )}
                    </span>
                    {isSelected && <Check size={16} className="shrink-0 text-teal-600 dark:text-teal-400" />}
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
