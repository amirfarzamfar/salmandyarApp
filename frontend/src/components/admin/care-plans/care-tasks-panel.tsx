"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { Activity, ListChecks, Pencil, Plus, Power, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { carePlanService } from "@/services/care-plan.service";
import { careTaskService } from "@/services/care-task.service";
import {
  CareTask,
  CareTaskOutputType,
  CareTaskPriority,
  CareTaskRecurrenceType,
  CareVitalMetric,
  CreateCareTaskDto,
  UpdateCareTaskDto,
  vitalMetricLabelValues,
} from "@/types/care-plan";
import {
  WEEK_DAYS,
  careTaskPriorityLabels,
  formatCareTime,
  outputTypeLabels,
  recurrenceTypeLabels,
  vitalMetricLabels,
  weekDayLabels,
} from "@/lib/care-plan-format";
import { Card, EmptyState, Field, SectionTitle, inputClass, useCaregiverOptions } from "./care-plan-shared";
import JalaliDateInput from "@/components/admin/ads/JalaliDateInput";

/** ساعت را در قالب مورد انتظار بک‌اند نگه می‌دارد («HH:mm»). */
const normalizeTime = (t: string) => t.slice(0, 5);

const defaults: CreateCareTaskDto = {
  carePlanId: 0,
  categoryId: 0,
  title: "",
  instructions: "",
  assignedToUserId: null,
  assignedRole: null,
  taskStartDate: new Date().toISOString(),
  taskEndDate: null,
  scheduledTime: "08:00",
  windowMinutes: 60,
  recurrenceType: CareTaskRecurrenceType.Daily,
  recurrenceInterval: 1,
  weekDays: [],
  dayOfMonth: null,
  priority: CareTaskPriority.Normal,
  requiresSupervisorApproval: false,
  outputType: CareTaskOutputType.None,
  requiresEvidence: false,
  warnIfNotExecuted: true,
  isMedicationTask: false,
  medicationItemId: null,
  vitalMetric: null,
  isVisibleToPatient: true,
  orderIndex: 0,
};

/** تبدیل وظیفه موجود به DTO ویرایش (با امکان بازنویسی بعضی فیلدها). */
function toUpdateDto(task: CareTask, overrides: Partial<UpdateCareTaskDto> = {}): UpdateCareTaskDto {
  return {
    carePlanId: task.carePlanId,
    categoryId: task.categoryId,
    title: task.title,
    instructions: task.instructions,
    assignedToUserId: task.assignedToUserId,
    assignedRole: task.assignedRole,
    taskStartDate: task.taskStartDate,
    taskEndDate: task.taskEndDate,
    scheduledTime: normalizeTime(task.scheduledTime.slice(0, 5)),
    windowMinutes: task.windowMinutes,
    recurrenceType: task.recurrenceType,
    recurrenceInterval: task.recurrenceInterval,
    weekDays: task.weekDays,
    dayOfMonth: task.dayOfMonth,
    priority: task.priority,
    requiresSupervisorApproval: task.requiresSupervisorApproval,
    outputType: task.outputType,
    requiresEvidence: task.requiresEvidence,
    warnIfNotExecuted: task.warnIfNotExecuted,
    isMedicationTask: task.isMedicationTask,
    medicationItemId: task.medicationItemId,
    vitalMetric: task.vitalMetric ?? null,
    isVisibleToPatient: task.isVisibleToPatient,
    orderIndex: task.orderIndex,
    ...overrides,
    isActive: overrides.isActive ?? task.isActive,
  };
}

export function CareTasksPanel({ planId }: { planId: number }) {
  const qc = useQueryClient();
  const [form, setForm] = useState<CreateCareTaskDto>({ ...defaults, carePlanId: planId });
  const [showForm, setShowForm] = useState(false);

  const categories = useQuery({
    queryKey: ["care-categories", planId],
    queryFn: () => carePlanService.getCategories(planId),
  });

  const tasks = useQuery({
    queryKey: ["care-tasks", planId],
    queryFn: () => careTaskService.getTasks({ planId }),
  });

  const caregivers = useCaregiverOptions("Nurse");

  const invalidate = () => qc.invalidateQueries({ queryKey: ["care-tasks", planId] });

  const create = useMutation({
    mutationFn: () => careTaskService.createTask({ ...form, carePlanId: planId, orderIndex: tasks.data?.length ?? 0 }),
    onSuccess: () => {
      toast.success("وظیفه افزوده شد");
      setForm({ ...defaults, carePlanId: planId });
      setShowForm(false);
      invalidate();
    },
    onError: () => toast.error("افزودن وظیفه انجام نشد"),
  });

  const toggle = useMutation({
    mutationFn: (task: CareTask) => careTaskService.updateTask(task.id, toUpdateDto(task, { isActive: !task.isActive })),
    onSuccess: invalidate,
    onError: () => toast.error("تغییر وضعیت وظیفه انجام نشد"),
  });

  // ویرایش سریع درون‌خطی یک اقدام بدون باز کردن صفحه دیگر.
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editForm, setEditForm] = useState<UpdateCareTaskDto | null>(null);

  const beginEdit = (task: CareTask) => {
    setEditingId(task.id);
    setEditForm(toUpdateDto(task));
  };
  const cancelEdit = () => {
    setEditingId(null);
    setEditForm(null);
  };

  const saveEdit = useMutation({
    mutationFn: () => careTaskService.updateTask(editingId!, editForm!),
    onSuccess: () => {
      toast.success("اقدام به‌روزرسانی شد");
      cancelEdit();
      invalidate();
    },
    onError: () => toast.error("به‌روزرسانی اقدام انجام نشد"),
  });

  const list = tasks.data ?? [];
  const canSubmit = form.title.trim().length >= 2 && form.categoryId > 0;

  return (
    <Card>
      <SectionTitle
        title="وظایف و اقدامات"
        icon={<ListChecks className="h-4 w-4 text-teal-600" />}
        action={
          <button
            type="button"
            onClick={() => setShowForm((s) => !s)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3 py-1.5 text-[11px] font-bold text-white"
          >
            <Plus className="h-3.5 w-3.5" /> وظیفه جدید
          </button>
        }
      />

      {showForm && (
        <div className="mb-4 grid gap-3 rounded-2xl border border-teal-100 bg-teal-50/40 p-3 sm:grid-cols-2 lg:grid-cols-4">
          <Field label="دسته‌بندی">
            <select className={inputClass} value={form.categoryId} onChange={(e) => setForm({ ...form, categoryId: Number(e.target.value) })}>
              <option value={0}>انتخاب کنید...</option>
              {(categories.data ?? []).map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title}
                </option>
              ))}
            </select>
          </Field>
          <Field label="عنوان وظیفه">
            <input className={inputClass} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
          </Field>
          <Field label="مسئول اجرا">
            <select className={inputClass} value={form.assignedToUserId ?? ""} onChange={(e) => setForm({ ...form, assignedToUserId: e.target.value || null })}>
              <option value="">تخصیص‌نیافته</option>
              {caregivers.users.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.firstName} {u.lastName}
                </option>
              ))}
            </select>
          </Field>
          <Field label="ساعت اجرا">
            <input type="time" className={inputClass} value={form.scheduledTime.slice(0, 5)} onChange={(e) => setForm({ ...form, scheduledTime: normalizeTime(e.target.value) })} />
          </Field>
          <Field label="تکرار">
            <select className={inputClass} value={form.recurrenceType} onChange={(e) => setForm({ ...form, recurrenceType: Number(e.target.value) as CareTaskRecurrenceType })}>
              {Object.entries(recurrenceTypeLabels).map(([k, label]) => (
                <option key={k} value={k}>
                  {label}
                </option>
              ))}
            </select>
          </Field>
          <Field label="اولویت">
            <select className={inputClass} value={form.priority} onChange={(e) => setForm({ ...form, priority: Number(e.target.value) as CareTaskPriority })}>
              {Object.entries(careTaskPriorityLabels).map(([k, label]) => (
                <option key={k} value={k}>
                  {label}
                </option>
              ))}
            </select>
          </Field>
          <Field label="نوع خروجی">
            <select className={inputClass} value={form.outputType} onChange={(e) => setForm({ ...form, outputType: Number(e.target.value) as CareTaskOutputType })}>
              {Object.entries(outputTypeLabels).map(([k, label]) => (
                <option key={k} value={k}>
                  {label}
                </option>
              ))}
            </select>
          </Field>
          <Field label="متریک پایش (اختیاری)">
            <select className={inputClass} value={form.vitalMetric ?? ""} onChange={(e) => setForm({ ...form, vitalMetric: e.target.value === "" ? null : (Number(e.target.value) as CareVitalMetric) })}>
              <option value="">—</option>
              {vitalMetricLabelValues.map((m) => (
                <option key={m} value={m}>
                  {vitalMetricLabels[m]}
                </option>
              ))}
            </select>
          </Field>
          <Field label="تاریخ شروع">
            <JalaliDateInput value={form.taskStartDate ? form.taskStartDate.slice(0, 10) : ""} onChange={(v) => setForm({ ...form, taskStartDate: v ? `${v}T00:00:00` : "" })} />
          </Field>
          <div className="sm:col-span-2">
            <Field label="دستورالعمل اجرا">
              <textarea className={`${inputClass} min-h-16`} value={form.instructions} onChange={(e) => setForm({ ...form, instructions: e.target.value })} />
            </Field>
          </div>
          {form.recurrenceType === CareTaskRecurrenceType.SelectedWeekDays && (
            <div className="sm:col-span-2 lg:col-span-4">
              <p className="mb-1 text-xs font-bold text-slate-700">روزهای هفته</p>
              <div className="flex flex-wrap gap-2">
                {WEEK_DAYS.map((day) => {
                  const active = form.weekDays.includes(day);
                  return (
                    <button
                      key={day}
                      type="button"
                      onClick={() =>
                        setForm({
                          ...form,
                          weekDays: active ? form.weekDays.filter((d) => d !== day) : [...form.weekDays, day],
                        })
                      }
                      className={`rounded-xl border px-3 py-1.5 text-[11px] font-bold transition ${
                        active ? "border-teal-300 bg-teal-100 text-teal-800" : "border-slate-200 bg-white text-slate-600"
                      }`}
                    >
                      {weekDayLabels[day]}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
          <div className="flex flex-wrap gap-3 sm:col-span-2 lg:col-span-4">
            {([
              ["requiresSupervisorApproval", "نیاز به تأیید سوپروایزر"],
              ["requiresEvidence", "نیاز به ثبت مدرک/شواهد"],
              ["warnIfNotExecuted", "هشدار در صورت عدم اجرا"],
              ["isMedicationTask", "وظیفه دارویی"],
              ["isVisibleToPatient", "نمایش به بیمار"],
            ] as const).map(([key, label]) => (
              <label key={key} className="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-600">
                <input
                  type="checkbox"
                  className="h-4 w-4 accent-teal-600"
                  checked={Boolean(form[key])}
                  onChange={(e) => setForm({ ...form, [key]: e.target.checked })}
                />
                {label}
              </label>
            ))}
          </div>
          <div className="sm:col-span-2 lg:col-span-4">
            <button
              type="button"
              onClick={() => create.mutate()}
              disabled={!canSubmit || create.isPending}
              className="rounded-xl bg-teal-600 px-4 py-2 text-xs font-bold text-white disabled:opacity-40"
            >
              {create.isPending ? "در حال ذخیره..." : "ذخیره وظیفه"}
            </button>
          </div>
        </div>
      )}

      <div className="space-y-2">
        {tasks.isPending ? (
          <div className="h-16 animate-pulse rounded-2xl bg-slate-50" />
        ) : list.length === 0 ? (
          <EmptyState title="وظیفه‌ای ثبت نشده است" description="اقدامات زمان‌بندی‌شده برنامه را تعریف کنید." />
        ) : (
          list.map((task) => {
            const isEditing = editingId === task.id && editForm !== null;
            return (
              <div key={task.id} className="rounded-2xl border border-slate-100 bg-white p-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="flex items-center gap-2 truncate text-sm font-bold text-slate-800">
                      {task.title}
                      {!task.isActive && <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] text-slate-500">غیرفعال</span>}
                    </p>
                    <p className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                      <span>{task.categoryTitle}</span>
                      <span>· {formatCareTime(task.scheduledTime)}</span>
                      <span>· {recurrenceTypeLabels[task.recurrenceType]}</span>
                      <span>· {careTaskPriorityLabels[task.priority]}</span>
                      {task.vitalMetric !== null && task.vitalMetric !== undefined && (
                        <span className="inline-flex items-center gap-1 text-teal-700">
                          <Activity className="h-3 w-3" /> {vitalMetricLabels[task.vitalMetric]}
                        </span>
                      )}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => (isEditing ? cancelEdit() : beginEdit(task))}
                      className={cn(
                        "inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-[11px] font-bold transition",
                        isEditing
                          ? "border-teal-200 bg-teal-50 text-teal-700"
                          : "border-slate-200 text-slate-600 hover:border-teal-200 hover:text-teal-700",
                      )}
                    >
                      {isEditing ? <X className="h-3.5 w-3.5" /> : <Pencil className="h-3.5 w-3.5" />}
                      {isEditing ? "بستن" : "ویرایش سریع"}
                    </button>
                    <button
                      type="button"
                      onClick={() => toggle.mutate(task)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-[11px] font-bold text-slate-600 transition hover:border-rose-200 hover:text-rose-600"
                    >
                      <Power className="h-3.5 w-3.5" /> {task.isActive ? "غیرفعال‌سازی" : "فعال"}
                    </button>
                  </div>
                </div>

                {isEditing && editForm && (
                  <div className="mt-3 grid gap-3 rounded-2xl border border-teal-100 bg-teal-50/40 p-3 sm:grid-cols-2 lg:grid-cols-3">
                    <Field label="عنوان اقدام">
                      <input className={inputClass} value={editForm.title} onChange={(e) => setEditForm({ ...editForm, title: e.target.value })} />
                    </Field>
                    <Field label="ساعت اجرا">
                      <input
                        type="time"
                        className={inputClass}
                        value={editForm.scheduledTime.slice(0, 5)}
                        onChange={(e) => setEditForm({ ...editForm, scheduledTime: normalizeTime(e.target.value) })}
                      />
                    </Field>
                    <Field label="مسئول اجرا">
                      <select
                        className={inputClass}
                        value={editForm.assignedToUserId ?? ""}
                        onChange={(e) => setEditForm({ ...editForm, assignedToUserId: e.target.value || null })}
                      >
                        <option value="">تخصیص‌نیافته</option>
                        {caregivers.users.map((u) => (
                          <option key={u.id} value={u.id}>
                            {u.firstName} {u.lastName}
                          </option>
                        ))}
                      </select>
                    </Field>
                    <Field label="تکرار">
                      <select
                        className={inputClass}
                        value={editForm.recurrenceType}
                        onChange={(e) => setEditForm({ ...editForm, recurrenceType: Number(e.target.value) as CareTaskRecurrenceType })}
                      >
                        {Object.entries(recurrenceTypeLabels).map(([k, label]) => (
                          <option key={k} value={k}>
                            {label}
                          </option>
                        ))}
                      </select>
                    </Field>
                    <Field label="اولویت">
                      <select
                        className={inputClass}
                        value={editForm.priority}
                        onChange={(e) => setEditForm({ ...editForm, priority: Number(e.target.value) as CareTaskPriority })}
                      >
                        {Object.entries(careTaskPriorityLabels).map(([k, label]) => (
                          <option key={k} value={k}>
                            {label}
                          </option>
                        ))}
                      </select>
                    </Field>
                    <Field label="تاریخ پایان (اختیاری)">
                      <JalaliDateInput
                        value={editForm.taskEndDate ? editForm.taskEndDate.slice(0, 10) : ""}
                        onChange={(v) => setEditForm({ ...editForm, taskEndDate: v ? `${v}T23:59:00` : null })}
                      />
                    </Field>
                    <div className="sm:col-span-2 lg:col-span-3">
                      <Field label="دستورالعمل اجرا">
                        <textarea
                          className={`${inputClass} min-h-16`}
                          value={editForm.instructions}
                          onChange={(e) => setEditForm({ ...editForm, instructions: e.target.value })}
                        />
                      </Field>
                    </div>
                    <div className="flex flex-wrap gap-4 sm:col-span-2 lg:col-span-3">
                      <label className="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-600">
                        <input
                          type="checkbox"
                          className="h-4 w-4 accent-teal-600"
                          checked={editForm.isVisibleToPatient}
                          onChange={(e) => setEditForm({ ...editForm, isVisibleToPatient: e.target.checked })}
                        />
                        نمایش به بیمار
                      </label>
                      <label className="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-600">
                        <input
                          type="checkbox"
                          className="h-4 w-4 accent-teal-600"
                          checked={editForm.isActive}
                          onChange={(e) => setEditForm({ ...editForm, isActive: e.target.checked })}
                        />
                        فعال
                      </label>
                    </div>
                    <div className="flex gap-2 sm:col-span-2 lg:col-span-3">
                      <button
                        type="button"
                        disabled={editForm.title.trim().length < 2 || saveEdit.isPending}
                        onClick={() => saveEdit.mutate()}
                        className="rounded-xl bg-teal-600 px-4 py-2 text-xs font-bold text-white disabled:opacity-40"
                      >
                        {saveEdit.isPending ? "در حال ذخیره..." : "ذخیره تغییرات"}
                      </button>
                      <button
                        type="button"
                        onClick={cancelEdit}
                        className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-600"
                      >
                        انصراف
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </Card>
  );
}
