"use client";

import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { Layers, Loader2, Pencil, Plus, Search, ShieldCheck, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { careActionDefinitionService } from "@/services/care-planning.service";
import { carePlanService } from "@/services/care-plan.service";
import {
  CareActionDefinition,
  CreateCareActionDefinitionDto,
  UpdateCareActionDefinitionDto,
} from "@/types/care-planning";
import { CareTaskOutputType, CareTaskPriority, CareTaskRecurrenceType } from "@/types/care-plan";
import { careTaskPriorityLabels, outputTypeLabels, recurrenceTypeLabels } from "@/lib/care-plan-format";
import { Card, EmptyState, Field, inputClass } from "@/components/admin/care-plans/care-plan-shared";

const recurrenceOptions = [
  CareTaskRecurrenceType.Once,
  CareTaskRecurrenceType.Daily,
  CareTaskRecurrenceType.Weekly,
  CareTaskRecurrenceType.Monthly,
  CareTaskRecurrenceType.SelectedWeekDays,
];
const priorityOptions = [
  CareTaskPriority.Low,
  CareTaskPriority.Normal,
  CareTaskPriority.High,
  CareTaskPriority.Urgent,
];
const outputOptions = [
  CareTaskOutputType.None,
  CareTaskOutputType.Number,
  CareTaskOutputType.Text,
  CareTaskOutputType.Image,
  CareTaskOutputType.File,
  CareTaskOutputType.Multiple,
];

const normalizeTime = (t: string) => (t && t.length === 5 ? t : t || "");

interface FormState {
  categoryId: string;
  title: string;
  description: string;
  goal: string;
  defaultScheduledTime: string;
  defaultFrequencyPerDay: string;
  defaultRecurrenceType: CareTaskRecurrenceType;
  defaultPriority: CareTaskPriority;
  defaultAssignedRole: string;
  recordingCriteria: string;
  alertCondition: string;
  recommendedOutputType: CareTaskOutputType;
  requiresEvidence: boolean;
  isVisibleToPatient: boolean;
  sortOrder: string;
  isActive: boolean;
}

const emptyForm: FormState = {
  categoryId: "",
  title: "",
  description: "",
  goal: "",
  defaultScheduledTime: "",
  defaultFrequencyPerDay: "",
  defaultRecurrenceType: CareTaskRecurrenceType.Daily,
  defaultPriority: CareTaskPriority.Normal,
  defaultAssignedRole: "",
  recordingCriteria: "",
  alertCondition: "",
  recommendedOutputType: CareTaskOutputType.None,
  requiresEvidence: false,
  isVisibleToPatient: true,
  sortOrder: "",
  isActive: true,
};

function toForm(def: CareActionDefinition): FormState {
  return {
    categoryId: String(def.categoryId),
    title: def.title,
    description: def.description ?? "",
    goal: def.goal ?? "",
    defaultScheduledTime: def.defaultScheduledTime ? def.defaultScheduledTime.slice(0, 5) : "",
    defaultFrequencyPerDay: def.defaultFrequencyPerDay != null ? String(def.defaultFrequencyPerDay) : "",
    defaultRecurrenceType: def.defaultRecurrenceType,
    defaultPriority: def.defaultPriority,
    defaultAssignedRole: def.defaultAssignedRole ?? "",
    recordingCriteria: def.recordingCriteria ?? "",
    alertCondition: def.alertCondition ?? "",
    recommendedOutputType: def.recommendedOutputType,
    requiresEvidence: def.requiresEvidence,
    isVisibleToPatient: def.isVisibleToPatient,
    sortOrder: String(def.sortOrder ?? ""),
    isActive: def.isActive,
  };
}

/**
 * پنل مدیریت بانک اقدامات مراقبتی (ادمین/سازمان): فهرست، جست‌وجو، فیلتر دسته،
 * ایجاد و ویرایش اقدامات ساختاریافته. اقدامات سیستمی فقط توسط ادمین قابل ویرایش‌اند.
 */
export function CareActionBankAdmin() {
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [categoryId, setCategoryId] = useState<number | null>(null);
  const [showInactive, setShowInactive] = useState(false);
  const [form, setForm] = useState<FormState | null>(null);
  const [editingId, setEditingId] = useState<number | null>(null);

  const categories = useQuery({
    queryKey: ["care-action-categories", true],
    queryFn: () => carePlanService.getCategories(null, true),
  });

  const definitions = useQuery({
    queryKey: ["care-action-bank-admin", search, categoryId, showInactive],
    queryFn: () =>
      careActionDefinitionService.list({
        search: search.trim() || undefined,
        categoryId: categoryId ?? undefined,
        includeInactive: showInactive,
      }),
  });

  const list = definitions.data ?? [];

  const categoryTitle = useMemo(() => {
    const map = new Map<number, string>();
    for (const c of categories.data ?? []) map.set(c.id, c.title);
    return map;
  }, [categories.data]);

  const save = useMutation({
    mutationFn: async () => {
      if (!form) throw new Error("no-form");
      const payload: CreateCareActionDefinitionDto = {
        categoryId: Number(form.categoryId),
        title: form.title.trim(),
        description: form.description.trim() || null,
        goal: form.goal.trim() || null,
        defaultScheduledTime: form.defaultScheduledTime ? normalizeTime(form.defaultScheduledTime) : null,
        defaultFrequencyPerDay: form.defaultFrequencyPerDay ? Number(form.defaultFrequencyPerDay) : null,
        defaultRecurrenceType: form.defaultRecurrenceType,
        defaultPriority: form.defaultPriority,
        defaultAssignedRole: form.defaultAssignedRole.trim() || null,
        recordingCriteria: form.recordingCriteria.trim() || null,
        alertCondition: form.alertCondition.trim() || null,
        recommendedOutputType: form.recommendedOutputType,
        requiresEvidence: form.requiresEvidence,
        isVisibleToPatient: form.isVisibleToPatient,
        sortOrder: form.sortOrder ? Number(form.sortOrder) : null,
      };
      if (editingId) {
        const dto: UpdateCareActionDefinitionDto = { ...payload, isActive: form.isActive };
        return careActionDefinitionService.update(editingId, dto);
      }
      return careActionDefinitionService.create(payload);
    },
    onSuccess: () => {
      toast.success(editingId ? "اقدام ویرایش شد" : "اقدام به بانک افزوده شد");
      setForm(null);
      setEditingId(null);
      qc.invalidateQueries({ queryKey: ["care-action-bank-admin"] });
      qc.invalidateQueries({ queryKey: ["care-action-bank"] });
    },
    onError: () => toast.error("ذخیره اقدام انجام نشد"),
  });

  const toggleActive = useMutation({
    mutationFn: (def: CareActionDefinition) => {
      const dto: UpdateCareActionDefinitionDto = {
        categoryId: def.categoryId,
        title: def.title,
        description: def.description ?? null,
        goal: def.goal ?? null,
        defaultScheduledTime: def.defaultScheduledTime ?? null,
        defaultFrequencyPerDay: def.defaultFrequencyPerDay ?? null,
        defaultRecurrenceType: def.defaultRecurrenceType,
        defaultPriority: def.defaultPriority,
        defaultAssignedRole: def.defaultAssignedRole ?? null,
        recordingCriteria: def.recordingCriteria ?? null,
        alertCondition: def.alertCondition ?? null,
        recommendedOutputType: def.recommendedOutputType,
        requiresEvidence: def.requiresEvidence,
        isVisibleToPatient: def.isVisibleToPatient,
        sortOrder: def.sortOrder,
        isActive: !def.isActive,
      };
      return careActionDefinitionService.update(def.id, dto);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["care-action-bank-admin"] });
      qc.invalidateQueries({ queryKey: ["care-action-bank"] });
    },
    onError: () => toast.error("تغییر وضعیت انجام نشد"),
  });

  const canSave = form !== null && form.categoryId !== "" && form.title.trim().length >= 2;

  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-black text-slate-900">
            <Layers className="h-5 w-5 text-teal-600" /> بانک اقدامات مراقبتی
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            کتابخانه ساختاریافته اقدامات؛ پایهٔ پیشنهادهای هوشمند و تمپلیت‌ها. قابل جست‌وجو و توسعه.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setEditingId(null);
            setForm({ ...emptyForm });
          }}
          className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-3 py-2 text-xs font-bold text-white transition hover:bg-teal-700"
        >
          <Plus className="h-4 w-4" /> اقدام جدید
        </button>
      </header>

      <Card className="space-y-3">
        <div className="relative">
          <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="جست‌وجوی اقدام..."
            className={`${inputClass} pr-10`}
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
        <label className="inline-flex items-center gap-2 text-[11px] font-bold text-slate-500">
          <input type="checkbox" checked={showInactive} onChange={(e) => setShowInactive(e.target.checked)} />
          نمایش اقدامات غیرفعال
        </label>
      </Card>

      {definitions.isPending ? (
        <div className="h-32 animate-pulse rounded-3xl bg-slate-50" />
      ) : list.length === 0 ? (
        <EmptyState title="اقدامی یافت نشد" description="با فیلترهای دیگر جست‌وجو کنید یا اقدام جدید بسازید." icon={<Layers className="h-8 w-8" />} />
      ) : (
        <div className="grid gap-2 sm:grid-cols-2">
          {list.map((def) => (
            <div key={def.id} className="rounded-2xl border border-slate-100 bg-white p-3 shadow-sm">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-xs font-black text-slate-800">{def.title}</p>
                  <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[10px] font-bold text-slate-500">
                    <span className="rounded-full bg-slate-100 px-1.5 py-0.5">{categoryTitle.get(def.categoryId) ?? def.categoryTitle}</span>
                    {def.isSystem && (
                      <span className="inline-flex items-center gap-0.5 rounded-full bg-teal-100 px-1.5 py-0.5 text-teal-700">
                        <ShieldCheck className="h-2.5 w-2.5" /> سیستمی
                      </span>
                    )}
                    {!def.isActive && <span className="rounded-full bg-rose-100 px-1.5 py-0.5 text-rose-700">غیرفعال</span>}
                  </div>
                </div>
                <div className="flex shrink-0 gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingId(def.id);
                      setForm(toForm(def));
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-[10px] font-bold text-slate-600 hover:border-teal-300 hover:text-teal-700"
                  >
                    <Pencil className="h-3 w-3" /> ویرایش
                  </button>
                  <button
                    type="button"
                    disabled={toggleActive.isPending}
                    onClick={() => toggleActive.mutate(def)}
                    className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-[10px] font-bold text-slate-600 hover:border-amber-300 hover:text-amber-700 disabled:opacity-50"
                  >
                    {def.isActive ? "غیرفعال" : "فعال"}
                  </button>
                </div>
              </div>
              {def.description && <p className="mt-1.5 line-clamp-2 text-[11px] leading-5 text-slate-500">{def.description}</p>}
              <div className="mt-1.5 flex flex-wrap gap-1.5 text-[10px] font-bold text-slate-500">
                <span className="rounded-md bg-slate-50 px-1.5 py-0.5">{recurrenceTypeLabels[def.defaultRecurrenceType]}</span>
                <span className="rounded-md bg-slate-50 px-1.5 py-0.5">{careTaskPriorityLabels[def.defaultPriority]}</span>
                {def.defaultScheduledTime && <span className="rounded-md bg-slate-50 px-1.5 py-0.5">ساعت {def.defaultScheduledTime.slice(0, 5)}</span>}
                <span className="rounded-md bg-slate-50 px-1.5 py-0.5">{outputTypeLabels[def.recommendedOutputType]}</span>
              </div>
            </div>
          ))}
        </div>
      )}

      {form && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/40 p-0 sm:items-center sm:p-4">
          <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-t-3xl bg-white p-4 shadow-xl sm:rounded-3xl sm:p-6">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-black text-slate-900">{editingId ? "ویرایش اقدام" : "اقدام مراقبتی جدید"}</h2>
              <button type="button" onClick={() => setForm(null)} className="text-slate-400 hover:text-slate-600">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="دسته‌بندی *">
                <select className={inputClass} value={form.categoryId} onChange={(e) => setForm({ ...form, categoryId: e.target.value })}>
                  <option value="">انتخاب دسته...</option>
                  {(categories.data ?? []).map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.title}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="عنوان اقدام *">
                <input className={inputClass} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
              </Field>
              <div className="sm:col-span-2">
                <Field label="شرح">
                  <textarea className={`${inputClass} min-h-20`} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
                </Field>
              </div>
              <Field label="هدف">
                <input className={inputClass} value={form.goal} onChange={(e) => setForm({ ...form, goal: e.target.value })} />
              </Field>
              <Field label="مسئول اجرای پیش‌فرض">
                <input
                  className={inputClass}
                  placeholder="مثال: Nurse"
                  value={form.defaultAssignedRole}
                  onChange={(e) => setForm({ ...form, defaultAssignedRole: e.target.value })}
                />
              </Field>
              <Field label="ساعت پیش‌فرض">
                <input
                  type="time"
                  className={inputClass}
                  value={form.defaultScheduledTime}
                  onChange={(e) => setForm({ ...form, defaultScheduledTime: e.target.value })}
                />
              </Field>
              <Field label="تعداد اجرا در روز">
                <input
                  type="number"
                  min={0}
                  className={inputClass}
                  value={form.defaultFrequencyPerDay}
                  onChange={(e) => setForm({ ...form, defaultFrequencyPerDay: e.target.value })}
                />
              </Field>
              <Field label="تناوب">
                <select
                  className={inputClass}
                  value={form.defaultRecurrenceType}
                  onChange={(e) => setForm({ ...form, defaultRecurrenceType: Number(e.target.value) as CareTaskRecurrenceType })}
                >
                  {recurrenceOptions.map((r) => (
                    <option key={r} value={r}>
                      {recurrenceTypeLabels[r]}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="اولویت">
                <select
                  className={inputClass}
                  value={form.defaultPriority}
                  onChange={(e) => setForm({ ...form, defaultPriority: Number(e.target.value) as CareTaskPriority })}
                >
                  {priorityOptions.map((p) => (
                    <option key={p} value={p}>
                      {careTaskPriorityLabels[p]}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="نوع خروجی ثبت">
                <select
                  className={inputClass}
                  value={form.recommendedOutputType}
                  onChange={(e) => setForm({ ...form, recommendedOutputType: Number(e.target.value) as CareTaskOutputType })}
                >
                  {outputOptions.map((o) => (
                    <option key={o} value={o}>
                      {outputTypeLabels[o]}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="ترتیب نمایش">
                <input
                  type="number"
                  className={inputClass}
                  value={form.sortOrder}
                  onChange={(e) => setForm({ ...form, sortOrder: e.target.value })}
                />
              </Field>
              <div className="sm:col-span-2">
                <Field label="معیار ثبت اجرا">
                  <textarea className={`${inputClass} min-h-16`} value={form.recordingCriteria} onChange={(e) => setForm({ ...form, recordingCriteria: e.target.value })} />
                </Field>
              </div>
              <div className="sm:col-span-2">
                <Field label="شرط هشدار">
                  <textarea className={`${inputClass} min-h-16`} value={form.alertCondition} onChange={(e) => setForm({ ...form, alertCondition: e.target.value })} />
                </Field>
              </div>
            </div>

            <div className="mt-3 flex flex-wrap gap-4">
              <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-600">
                <input type="checkbox" checked={form.requiresEvidence} onChange={(e) => setForm({ ...form, requiresEvidence: e.target.checked })} />
                نیازمند شاهد/مدرک
              </label>
              <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-600">
                <input type="checkbox" checked={form.isVisibleToPatient} onChange={(e) => setForm({ ...form, isVisibleToPatient: e.target.checked })} />
                قابل مشاهده برای بیمار
              </label>
              {editingId && (
                <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-600">
                  <input type="checkbox" checked={form.isActive} onChange={(e) => setForm({ ...form, isActive: e.target.checked })} />
                  فعال
                </label>
              )}
            </div>

            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setForm(null)}
                className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-600"
              >
                انصراف
              </button>
              <button
                type="button"
                disabled={!canSave || save.isPending}
                onClick={() => save.mutate()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-4 py-2 text-xs font-bold text-white disabled:opacity-40"
              >
                {save.isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                {editingId ? "ذخیره تغییرات" : "افزودن به بانک"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
