"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { Plus, Target, Trash2 } from "lucide-react";
import { carePlanService } from "@/services/care-plan.service";
import { CareGoal, CareGoalStatus, CareGoalType, CreateCareGoalDto } from "@/types/care-plan";
import { combineDateAndTime, formatCareDate, goalStatusLabels, goalTypeLabels } from "@/lib/care-plan-format";
import { Card, EmptyState, Field, SectionTitle, inputClass } from "./care-plan-shared";
import JalaliDateInput from "@/components/admin/ads/JalaliDateInput";

const emptyGoal: CreateCareGoalDto = {
  title: "",
  description: "",
  type: CareGoalType.ShortTerm,
  metricName: "",
  metricUnit: "",
  baselineValue: "",
  targetValue: "",
  dueDate: null,
  orderIndex: 0,
};

export function CareGoalsPanel({ planId }: { planId: number }) {
  const qc = useQueryClient();
  const [form, setForm] = useState<CreateCareGoalDto>(emptyGoal);

  const list = useQuery({
    queryKey: ["care-goals", planId],
    queryFn: () => carePlanService.getGoals(planId),
  });

  const invalidate = () => qc.invalidateQueries({ queryKey: ["care-goals", planId] });

  const create = useMutation({
    mutationFn: () => carePlanService.createGoal(planId, { ...form, orderIndex: (list.data?.length ?? 0) }),
    onSuccess: () => {
      toast.success("هدف افزوده شد");
      setForm(emptyGoal);
      invalidate();
    },
    onError: () => toast.error("افزودن هدف انجام نشد"),
  });

  const updateStatus = useMutation({
    mutationFn: ({ goal, status }: { goal: CareGoal; status: CareGoalStatus }) =>
      carePlanService.updateGoal(planId, goal.id, {
        title: goal.title,
        description: goal.description,
        type: goal.type,
        metricName: goal.metricName,
        metricUnit: goal.metricUnit,
        baselineValue: goal.baselineValue,
        targetValue: goal.targetValue,
        dueDate: goal.dueDate,
        orderIndex: goal.orderIndex,
        status,
      }),
    onSuccess: invalidate,
    onError: () => toast.error("به‌روزرسانی وضعیت هدف انجام نشد"),
  });

  const remove = useMutation({
    mutationFn: (goalId: number) => carePlanService.deleteGoal(planId, goalId),
    onSuccess: () => {
      toast.success("هدف حذف شد");
      invalidate();
    },
    onError: () => toast.error("حذف هدف انجام نشد"),
  });

  const goals = list.data ?? [];

  return (
    <Card>
      <SectionTitle title="اهداف مراقبتی" icon={<Target className="h-4 w-4 text-teal-600" />} />

      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        <input className={inputClass} placeholder="عنوان هدف" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
        <select className={inputClass} value={form.type} onChange={(e) => setForm({ ...form, type: Number(e.target.value) as CareGoalType })}>
          <option value={CareGoalType.ShortTerm}>کوتاه‌مدت</option>
          <option value={CareGoalType.LongTerm}>بلندمدت</option>
        </select>
        <input className={inputClass} placeholder="شاخص (مثلاً وزن)" value={form.metricName ?? ""} onChange={(e) => setForm({ ...form, metricName: e.target.value })} />
        <input className={inputClass} placeholder="مقدار هدف" value={form.targetValue ?? ""} onChange={(e) => setForm({ ...form, targetValue: e.target.value })} />
        <input className={`${inputClass} lg:col-span-3`} placeholder="توضیحات" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
        <JalaliDateInput
          value={form.dueDate ? form.dueDate.slice(0, 10) : ""}
          onChange={(v) => setForm({ ...form, dueDate: v ? combineDateAndTime(v, "00:00") : null })}
        />
      </div>
      <button
        type="button"
        onClick={() => create.mutate()}
        disabled={create.isPending || form.title.trim().length < 2}
        className="mt-3 inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white disabled:opacity-40"
      >
        <Plus className="h-4 w-4" /> افزودن هدف
      </button>

      <div className="mt-4 space-y-2">
        {list.isPending ? (
          <div className="h-16 animate-pulse rounded-2xl bg-slate-50" />
        ) : goals.length === 0 ? (
          <EmptyState title="هدفی ثبت نشده است" description="اهداف کوتاه‌مدت و بلندمدت بیمار را اضافه کنید." />
        ) : (
          goals.map((goal) => (
            <div key={goal.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-100 bg-slate-50/60 p-3">
              <div className="min-w-0">
                <p className="truncate text-sm font-bold text-slate-800">{goal.title}</p>
                <p className="mt-0.5 text-[11px] text-slate-500">
                  {goalTypeLabels[goal.type]}
                  {goal.metricName ? ` · ${goal.metricName}` : ""}
                  {goal.targetValue ? ` → ${goal.targetValue}` : ""}
                  {goal.dueDate ? ` · مهلت ${formatCareDate(goal.dueDate)}` : ""}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <select
                  className="rounded-xl border border-slate-200 bg-white px-2 py-1.5 text-[11px] font-bold"
                  value={goal.status}
                  onChange={(e) => updateStatus.mutate({ goal, status: Number(e.target.value) as CareGoalStatus })}
                >
                  {Object.entries(goalStatusLabels).map(([k, label]) => (
                    <option key={k} value={k}>
                      {label}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => remove.mutate(goal.id)}
                  className="rounded-xl border border-rose-100 bg-rose-50 p-2 text-rose-600 transition hover:bg-rose-100"
                  aria-label="حذف هدف"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </Card>
  );
}
