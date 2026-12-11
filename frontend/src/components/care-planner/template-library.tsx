"use client";

import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { BookOpenCheck, Check, ChevronDown, Info, Loader2, Search, Sparkles, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { carePlanTemplateService } from "@/services/care-planning.service";
import { CarePlanTemplate, CarePlanTemplateSummary } from "@/types/care-planning";
import { careTaskPriorityLabels, recurrenceTypeLabels } from "@/lib/care-plan-format";

/**
 * کتابخانه تمپلیت‌های هوشمند مراقبتی: مرور، پیش‌نمایش آیتم‌ها، حذف موارد نامرتبط و اعمال روی برنامه.
 * اعمال تمپلیت نیازمند تأیید پرستار است و هرگز خودکار انجام نمی‌شود.
 */
export function CareTemplateLibrary({
  planId,
  existingTitles = [],
  onApplied,
}: {
  planId: number;
  existingTitles?: string[];
  onApplied: (result: { addedCount: number; skippedDuplicateCount: number }) => void;
}) {
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [excluded, setExcluded] = useState<Set<string>>(new Set());

  const templates = useQuery({
    queryKey: ["care-plan-templates", search],
    queryFn: () => carePlanTemplateService.list({ search: search.trim() || undefined, includeInactive: false }),
  });

  const detail = useQuery({
    queryKey: ["care-plan-template", selectedId],
    queryFn: () => carePlanTemplateService.getById(selectedId!),
    enabled: selectedId !== null,
  });

  const normalize = (t: string) => t.trim().replace(/\u200c/g, " ").replace(/\s+/g, " ").toLowerCase();
  const existingSet = useMemo(() => new Set(existingTitles.map(normalize)), [existingTitles]);

  const apply = useMutation({
    mutationFn: (template: CarePlanTemplate) => {
      const excludedCodes: string[] = [];
      const excludedTitles: string[] = [];
      for (const item of template.items) {
        const key = item.actionCode ?? `title:${item.title}`;
        if (excluded.has(key)) {
          if (item.actionCode) excludedCodes.push(item.actionCode);
          else excludedTitles.push(item.title);
        }
      }
      return carePlanTemplateService.apply(planId, {
        templateId: template.id,
        skipDuplicates: true,
        excludedActionCodes: excludedCodes,
        excludedTitles,
      });
    },
    onSuccess: (result) => {
      const parts = [`${result.addedCount} اقدام افزوده شد`];
      if (result.skippedDuplicateCount > 0) parts.push(`${result.skippedDuplicateCount} تکراری نادیده گرفته شد`);
      toast.success(parts.join(" — "));
      onApplied(result);
      qc.invalidateQueries({ queryKey: ["care-tasks", planId] });
    },
    onError: () => toast.error("اعمال تمپلیت انجام نشد"),
  });

  const selectTemplate = (id: number) => {
    setSelectedId(id);
    setExcluded(new Set());
  };

  const toggleItem = (key: string) =>
    setExcluded((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });

  const list: CarePlanTemplateSummary[] = templates.data ?? [];

  return (
    <div className="space-y-3">
      <div className="relative">
        <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="جست‌وجوی تمپلیت مراقبتی..."
          className="min-h-11 w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pr-9 pl-3 text-sm outline-none transition focus:border-teal-400 focus:bg-white"
        />
      </div>

      {templates.isPending ? (
        <div className="h-24 animate-pulse rounded-2xl bg-slate-50" />
      ) : list.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 px-4 py-3 text-center text-xs text-slate-500">
          تمپلیتی یافت نشد.
        </p>
      ) : (
        <ul className="grid gap-2 sm:grid-cols-2">
          {list.map((t) => (
            <li key={t.id}>
              <button
                type="button"
                onClick={() => selectTemplate(t.id)}
                className={cn(
                  "flex h-full w-full flex-col rounded-2xl border p-3 text-right shadow-sm transition",
                  selectedId === t.id ? "border-teal-300 bg-teal-50/60" : "border-slate-100 bg-white hover:border-teal-200",
                )}
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="text-xs font-black text-slate-800">{t.title}</p>
                  <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-500">
                    {t.itemsCount} اقدام
                  </span>
                </div>
                {t.description && <p className="mt-0.5 line-clamp-2 text-[11px] leading-5 text-slate-500">{t.description}</p>}
                <div className="mt-2 flex flex-wrap gap-1">
                  {t.isSystem && (
                    <span className="rounded-full bg-teal-100 px-1.5 py-0.5 text-[9px] font-bold text-teal-700">سیستمی</span>
                  )}
                  {t.conditionTags.slice(0, 4).map((tag) => (
                    <span key={tag} className="rounded-full bg-slate-50 px-1.5 py-0.5 text-[9px] font-bold text-slate-500">
                      {tag}
                    </span>
                  ))}
                </div>
              </button>
            </li>
          ))}
        </ul>
      )}

      {/* پیش‌نمایش و شخصی‌سازی */}
      {selectedId !== null && (
        <div className="rounded-2xl border border-teal-100 bg-teal-50/40 p-3">
          <div className="mb-2 flex items-center justify-between">
            <p className="flex items-center gap-1.5 text-xs font-black text-teal-900">
              <BookOpenCheck className="h-4 w-4" />
              پیش‌نمایش تمپلیت (اقدامات را می‌توانید حذف کنید)
            </p>
            <button type="button" onClick={() => setSelectedId(null)} className="text-slate-400 hover:text-slate-600">
              <X className="h-4 w-4" />
            </button>
          </div>

          {detail.isPending ? (
            <div className="h-20 animate-pulse rounded-xl bg-white/70" />
          ) : detail.data ? (
            <>
              <ul className="max-h-72 space-y-1.5 overflow-y-auto pr-1">
                {detail.data.items.map((item) => {
                  const key = item.actionCode ?? `title:${item.title}`;
                  const isExcluded = excluded.has(key);
                  const duplicate = existingSet.has(normalize(item.title));
                  return (
                    <li
                      key={item.id}
                      className={cn(
                        "flex items-start gap-2 rounded-xl border bg-white p-2 transition",
                        isExcluded ? "border-rose-100 opacity-60" : "border-slate-100",
                      )}
                    >
                      <button
                        type="button"
                        onClick={() => toggleItem(key)}
                        className={cn(
                          "mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition",
                          isExcluded ? "border-rose-300 bg-rose-100 text-rose-600" : "border-teal-500 bg-teal-500 text-white",
                        )}
                        aria-label="حذف/بازگردانی اقدام"
                      >
                        {isExcluded ? <X className="h-3.5 w-3.5" /> : <Check className="h-3.5 w-3.5" />}
                      </button>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <p className={cn("text-[11px] font-bold text-slate-800", isExcluded && "line-through")}>{item.title}</p>
                          <span className="rounded-full bg-slate-100 px-1.5 py-0.5 text-[9px] font-bold text-slate-500">{item.categoryTitle}</span>
                          {duplicate && (
                            <span className="rounded-full bg-amber-100 px-1.5 py-0.5 text-[9px] font-bold text-amber-700">تکراری — نادیده گرفته می‌شود</span>
                          )}
                        </div>
                        <div className="mt-0.5 flex flex-wrap gap-1.5 text-[10px] font-bold text-slate-500">
                          <span>{recurrenceTypeLabels[item.defaultRecurrenceType]}</span>
                          <span>· {careTaskPriorityLabels[item.defaultPriority]}</span>
                          {item.defaultScheduledTime && <span>· ساعت {item.defaultScheduledTime.slice(0, 5)}</span>}
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>

              <div className="mt-2 flex items-center justify-between gap-2">
                <p className="flex items-start gap-1 text-[10px] leading-4 text-slate-500">
                  <Info className="mt-0.5 h-3 w-3 shrink-0" />
                  اعمال تمپلیت با تأیید شما انجام می‌شود و اقدامات تکراری نادیده گرفته می‌شوند.
                </p>
                <button
                  type="button"
                  disabled={apply.isPending}
                  onClick={() => detail.data && apply.mutate(detail.data)}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-teal-600 px-3 py-2 text-[11px] font-bold text-white transition hover:bg-teal-700 disabled:opacity-50"
                >
                  {apply.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
                  اعمال روی برنامه
                </button>
              </div>
            </>
          ) : (
            <p className="text-[11px] text-slate-500">جزئیات تمپلیت یافت نشد.</p>
          )}
        </div>
      )}

      {list.length > 0 && selectedId === null && (
        <p className="flex items-center gap-1 text-[10px] text-slate-400">
          <ChevronDown className="h-3 w-3" />
          یک تمپلیت را انتخاب کنید تا پیش‌نمایش اقدامات آن نمایش داده شود.
        </p>
      )}
    </div>
  );
}
