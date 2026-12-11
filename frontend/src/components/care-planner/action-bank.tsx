"use client";

import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { Check, ChevronDown, Layers, Loader2, Plus, Search } from "lucide-react";
import { cn } from "@/lib/utils";
import { careActionDefinitionService } from "@/services/care-planning.service";
import { carePlanService } from "@/services/care-plan.service";
import { careTaskService } from "@/services/care-task.service";
import { CareActionDefinition } from "@/types/care-planning";
import {
  CreateCareTaskDto,
  CareTaskOutputType,
  CareTaskPriority,
  CareTaskRecurrenceType,
} from "@/types/care-plan";
import { careTaskPriorityLabels, outputTypeLabels, recurrenceTypeLabels } from "@/lib/care-plan-format";

/** ساعت را در قالب مورد انتظار بک‌اند نگه می‌دارد («HH:mm»). */
const normalizeTime = (t: string) => t.slice(0, 5);

/** تبدیل تعریف اقدام بانک به DTO وظیفه واقعی برنامه (با مقادیر پیش‌فرض). */
function toTaskDto(definition: CareActionDefinition, planId: number, orderIndex: number): CreateCareTaskDto {
  const instructions = [definition.description, definition.goal ? `هدف: ${definition.goal}` : null, definition.recordingCriteria]
    .filter(Boolean)
    .join("\n");

  return {
    carePlanId: planId,
    categoryId: definition.categoryId,
    title: definition.title,
    instructions,
    assignedToUserId: null,
    assignedRole: definition.defaultAssignedRole ?? null,
    taskStartDate: new Date().toISOString().slice(0, 10) + "T00:00:00",
    taskEndDate: null,
    scheduledTime: definition.defaultScheduledTime ? normalizeTime(definition.defaultScheduledTime) : "08:00",
    windowMinutes: 60,
    recurrenceType: definition.defaultRecurrenceType ?? CareTaskRecurrenceType.Daily,
    recurrenceInterval: 1,
    weekDays: [],
    dayOfMonth: null,
    priority: definition.defaultPriority ?? CareTaskPriority.Normal,
    requiresSupervisorApproval: false,
    outputType: definition.recommendedOutputType ?? CareTaskOutputType.None,
    requiresEvidence: definition.requiresEvidence,
    warnIfNotExecuted: true,
    isMedicationTask: false,
    medicationItemId: null,
    vitalMetric: null,
    isVisibleToPatient: definition.isVisibleToPatient,
    orderIndex,
  };
}

/**
 * بانک اقدامات مراقبتی: جست‌وجوی سریع، فیلتر دسته‌بندی، افزودن یک‌کلیکی یا گروهی اقدام به برنامه.
 * همه اقدامات از بانک ساختاریافته سرور خوانده می‌شوند (بدون داده ساختگی).
 */
export function CareActionBank({
  planId,
  existingTitles = [],
  onAdded,
}: {
  planId: number;
  /** عنوان‌های موجود برنامه برای علامت‌گذاری اقدامات تکراری. */
  existingTitles?: string[];
  onAdded: () => void;
}) {
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [categoryId, setCategoryId] = useState<number | null>(null);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [openId, setOpenId] = useState<number | null>(null);

  const definitions = useQuery({
    queryKey: ["care-action-bank", search, categoryId],
    queryFn: () =>
      careActionDefinitionService.list({
        search: search.trim() || undefined,
        categoryId: categoryId ?? undefined,
        includeInactive: false,
      }),
  });

  const categories = useQuery({
    queryKey: ["care-action-categories"],
    queryFn: () => carePlanService.getCategories(),
  });

  const list = definitions.data ?? [];

  const normalize = (t: string) => t.trim().replace(/\u200c/g, " ").replace(/\s+/g, " ").toLowerCase();
  const existingSet = useMemo(() => new Set(existingTitles.map(normalize)), [existingTitles]);

  const addOne = useMutation({
    mutationFn: (definition: CareActionDefinition) => careTaskService.createTask(toTaskDto(definition, planId, Date.now() % 100000)),
    onSuccess: () => {
      toast.success("اقدام به برنامه افزوده شد");
      qc.invalidateQueries({ queryKey: ["care-tasks", planId] });
      onAdded();
    },
    onError: () => toast.error("افزودن اقدام انجام نشد"),
  });

  const addGroup = useMutation({
    mutationFn: async (defs: CareActionDefinition[]) => {
      let order = 100000;
      for (const def of defs) {
        await careTaskService.createTask(toTaskDto(def, planId, order++));
      }
      return defs.length;
    },
    onSuccess: (count) => {
      toast.success(`${count} اقدام به برنامه افزوده شد`);
      setSelected(new Set());
      qc.invalidateQueries({ queryKey: ["care-tasks", planId] });
      onAdded();
    },
    onError: () => toast.error("افزودن گروهی اقدامات انجام نشد"),
  });

  const toggleSelect = (id: number) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  return (
    <div className="space-y-3">
      {/* جست‌وجو و فیلتر */}
      <div className="space-y-2">
        <div className="relative">
          <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="جست‌وجوی اقدام مراقبتی..."
            className="min-h-11 w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pr-9 pl-3 text-sm outline-none transition focus:border-teal-400 focus:bg-white"
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setCategoryId(null)}
            className={cn(
              "rounded-full border px-2.5 py-1 text-[11px] font-bold transition",
              categoryId === null ? "border-teal-300 bg-teal-100 text-teal-800" : "border-slate-200 bg-white text-slate-500",
            )}
          >
            همه دسته‌ها
          </button>
          {(categories.data ?? []).map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setCategoryId(c.id === categoryId ? null : c.id)}
              className={cn(
                "rounded-full border px-2.5 py-1 text-[11px] font-bold transition",
                categoryId === c.id ? "border-teal-300 bg-teal-100 text-teal-800" : "border-slate-200 bg-white text-slate-500",
              )}
            >
              {c.title}
            </button>
          ))}
        </div>
      </div>

      {/* نوار افزودن گروهی */}
      {selected.size > 0 && (
        <div className="flex items-center justify-between rounded-2xl border border-teal-200 bg-teal-50 px-3 py-2">
          <span className="text-[11px] font-bold text-teal-800">{selected.size} اقدام انتخاب شده است</span>
          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={() => setSelected(new Set())}
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-bold text-slate-500"
            >
              پاک‌کردن
            </button>
            <button
              type="button"
              disabled={addGroup.isPending}
              onClick={() => addGroup.mutate(list.filter((d) => selected.has(d.id)))}
              className="inline-flex items-center gap-1 rounded-lg bg-teal-600 px-2.5 py-1 text-[11px] font-bold text-white disabled:opacity-50"
            >
              {addGroup.isPending ? <Loader2 className="h-3 w-3 animate-spin" /> : <Plus className="h-3 w-3" />}
              افزودن گروهی
            </button>
          </div>
        </div>
      )}

      {/* فهرست اقدامات */}
      {definitions.isPending ? (
        <div className="h-24 animate-pulse rounded-2xl bg-slate-50" />
      ) : list.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 px-4 py-3 text-center text-xs text-slate-500">
          اقدامی با این فیلتر یافت نشد.
        </p>
      ) : (
        <ul className="max-h-[26rem] space-y-2 overflow-y-auto pr-1">
          {list.map((def) => {
            const duplicate = existingSet.has(normalize(def.title));
            const isSelected = selected.has(def.id);
            const isOpen = openId === def.id;
            return (
              <li key={def.id} className="rounded-2xl border border-slate-100 bg-white p-3 shadow-sm">
                <div className="flex items-start gap-2.5">
                  <button
                    type="button"
                    onClick={() => toggleSelect(def.id)}
                    className={cn(
                      "mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition",
                      isSelected ? "border-teal-500 bg-teal-500 text-white" : "border-slate-300 bg-white",
                    )}
                    aria-label="انتخاب اقدام"
                  >
                    {isSelected && <Check className="h-3.5 w-3.5" />}
                  </button>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <p className="text-xs font-black text-slate-800">{def.title}</p>
                      <span className="rounded-full bg-slate-100 px-1.5 py-0.5 text-[9px] font-bold text-slate-500">
                        {def.categoryTitle}
                      </span>
                      {duplicate && (
                        <span className="rounded-full bg-amber-100 px-1.5 py-0.5 text-[9px] font-bold text-amber-700">
                          مشابه در برنامه
                        </span>
                      )}
                    </div>
                    {def.description && <p className="mt-0.5 line-clamp-2 text-[11px] leading-5 text-slate-500">{def.description}</p>}
                    <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[10px] font-bold text-slate-500">
                      <span className="rounded-md bg-slate-50 px-1.5 py-0.5">{recurrenceTypeLabels[def.defaultRecurrenceType]}</span>
                      <span className="rounded-md bg-slate-50 px-1.5 py-0.5">{careTaskPriorityLabels[def.defaultPriority]}</span>
                      {def.defaultScheduledTime && <span className="rounded-md bg-slate-50 px-1.5 py-0.5">ساعت {def.defaultScheduledTime.slice(0, 5)}</span>}
                      <span className="rounded-md bg-slate-50 px-1.5 py-0.5">{outputTypeLabels[def.recommendedOutputType]}</span>
                    </div>

                    <button
                      type="button"
                      onClick={() => setOpenId(isOpen ? null : def.id)}
                      className="mt-1.5 inline-flex items-center gap-1 text-[10px] font-bold text-slate-400 hover:text-teal-700"
                    >
                      <ChevronDown className={cn("h-3 w-3 transition", isOpen && "rotate-180")} />
                      جزئیات اقدام
                    </button>
                    {isOpen && (
                      <div className="mt-1.5 space-y-1 rounded-xl bg-slate-50 p-2 text-[10px] leading-5 text-slate-600">
                        {def.goal && <p><span className="font-bold text-slate-500">هدف: </span>{def.goal}</p>}
                        {def.recordingCriteria && <p><span className="font-bold text-slate-500">معیار ثبت: </span>{def.recordingCriteria}</p>}
                        {def.alertCondition && <p className="text-rose-700"><span className="font-bold">شرط هشدار: </span>{def.alertCondition}</p>}
                        {!def.goal && !def.recordingCriteria && !def.alertCondition && <p className="text-slate-400">جزئیات بیشتری ثبت نشده است.</p>}
                      </div>
                    )}
                  </div>
                  <button
                    type="button"
                    disabled={addOne.isPending && addOne.variables?.id === def.id}
                    onClick={() => addOne.mutate(def)}
                    className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-slate-900 px-2.5 py-1.5 text-[10px] font-bold text-white transition hover:bg-teal-700 disabled:opacity-50"
                  >
                    {addOne.isPending && addOne.variables?.id === def.id ? (
                      <Loader2 className="h-3 w-3 animate-spin" />
                    ) : (
                      <Plus className="h-3 w-3" />
                    )}
                    افزودن
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <p className="flex items-center gap-1 text-[10px] text-slate-400">
        <Layers className="h-3 w-3" />
        اقدامات از بانک ساختاریافته سرور خوانده می‌شوند و پس از افزودن، در «وظایف برنامه» قابل ویرایش‌اند.
      </p>
    </div>
  );
}
