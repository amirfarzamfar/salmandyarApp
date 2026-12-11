"use client";

import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { ArrowDown, ArrowUp, BookOpenCheck, Loader2, Pencil, Plus, Search, ShieldCheck, Sparkles, Trash2, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { careActionDefinitionService, carePlanTemplateService } from "@/services/care-planning.service";
import { carePlanService } from "@/services/care-plan.service";
import {
  CareActionDefinition,
  CarePlanTemplateItemInput,
  CarePlanTemplateSummary,
  CreateCarePlanTemplateDto,
  UpdateCarePlanTemplateDto,
} from "@/types/care-planning";
import { CareTaskOutputType, CareTaskPriority, CareTaskRecurrenceType } from "@/types/care-plan";
import { CareLevel } from "@/types/patient";
import { careTaskPriorityLabels, recurrenceTypeLabels } from "@/lib/care-plan-format";
import { careLevelLabel } from "@/components/care-planner/planning-insights";
import { Card, EmptyState, Field, inputClass } from "@/components/admin/care-plans/care-plan-shared";

const recurrenceOptions = [
  CareTaskRecurrenceType.Once,
  CareTaskRecurrenceType.Daily,
  CareTaskRecurrenceType.Weekly,
  CareTaskRecurrenceType.Monthly,
  CareTaskRecurrenceType.SelectedWeekDays,
];
const priorityOptions = [CareTaskPriority.Low, CareTaskPriority.Normal, CareTaskPriority.High, CareTaskPriority.Urgent];
const careLevelOptions = [CareLevel.Level1, CareLevel.Level2, CareLevel.Level3, CareLevel.Level4, CareLevel.Level5];

const normalizeTime = (t: string) => (t && t.length === 5 ? t : t || "");

interface FormState {
  title: string;
  description: string;
  conditionTags: string;
  targetAgeMin: string;
  targetAgeMax: string;
  targetCareLevel: string;
  isSystem: boolean;
  isActive: boolean;
  sortOrder: string;
  items: CarePlanTemplateItemInput[];
}

const emptyForm: FormState = {
  title: "",
  description: "",
  conditionTags: "",
  targetAgeMin: "",
  targetAgeMax: "",
  targetCareLevel: "",
  isSystem: false,
  isActive: true,
  sortOrder: "",
  items: [],
};

export function CareTemplateAdmin() {
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [showInactive, setShowInactive] = useState(false);
  const [form, setForm] = useState<FormState | null>(null);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerSearch, setPickerSearch] = useState("");

  const categories = useQuery({
    queryKey: ["care-action-categories", true],
    queryFn: () => carePlanService.getCategories(null, true),
  });
  const categoryTitle = useMemo(() => {
    const map = new Map<number, string>();
    for (const c of categories.data ?? []) map.set(c.id, c.title);
    return map;
  }, [categories.data]);
  const defaultCategoryId = categories.data?.[0]?.id ?? 0;

  const templates = useQuery({
    queryKey: ["care-plan-templates-admin", search, showInactive],
    queryFn: () => carePlanTemplateService.list({ search: search.trim() || undefined, includeInactive: showInactive }),
  });

  const actionDefs = useQuery({
    queryKey: ["care-action-bank-admin", pickerSearch],
    queryFn: () => careActionDefinitionService.list({ search: pickerSearch.trim() || undefined }),
    enabled: pickerOpen,
  });

  const list: CarePlanTemplateSummary[] = templates.data ?? [];

  const openCreate = () => {
    setEditingId(null);
    setForm({ ...emptyForm });
  };

  const startEdit = async (id: number) => {
    try {
      const detail = await carePlanTemplateService.getById(id);
      setEditingId(id);
      setForm({
        title: detail.title,
        description: detail.description ?? "",
        conditionTags: detail.conditionTags.join("، "),
        targetAgeMin: detail.targetAgeMin != null ? String(detail.targetAgeMin) : "",
        targetAgeMax: detail.targetAgeMax != null ? String(detail.targetAgeMax) : "",
        targetCareLevel: detail.targetCareLevel != null ? String(detail.targetCareLevel) : "",
        isSystem: detail.isSystem,
        isActive: detail.isActive,
        sortOrder: String(detail.sortOrder ?? ""),
        items: detail.items.map((item) => ({
          actionDefinitionId: item.actionDefinitionId ?? null,
          categoryId: item.categoryId,
          title: item.title,
          instructions: item.instructions ?? null,
          goal: item.goal ?? null,
          defaultScheduledTime: item.defaultScheduledTime ?? null,
          defaultFrequencyPerDay: item.defaultFrequencyPerDay ?? null,
          defaultRecurrenceType: item.defaultRecurrenceType,
          defaultPriority: item.defaultPriority,
          defaultAssignedRole: item.defaultAssignedRole ?? null,
          recordingCriteria: item.recordingCriteria ?? null,
          alertCondition: item.alertCondition ?? null,
          outputType: item.outputType,
          requiresEvidence: item.requiresEvidence,
          isVisibleToPatient: item.isVisibleToPatient,
          orderIndex: item.orderIndex,
        })),
      });
    } catch {
      toast.error("دریافت جزئیات تمپلیت انجام نشد");
    }
  };

  const save = useMutation({
    mutationFn: async () => {
      if (!form) throw new Error("no-form");
      const items = form.items.map((item, index) => ({ ...item, orderIndex: index }));
      const base: CreateCarePlanTemplateDto = {
        title: form.title.trim(),
        description: form.description.trim() || null,
        conditionTags: form.conditionTags
          .split(/[،,]/)
          .map((t) => t.trim())
          .filter(Boolean),
        targetAgeMin: form.targetAgeMin ? Number(form.targetAgeMin) : null,
        targetAgeMax: form.targetAgeMax ? Number(form.targetAgeMax) : null,
        targetCareLevel: form.targetCareLevel ? (Number(form.targetCareLevel) as CareLevel) : null,
        isSystem: form.isSystem,
        sortOrder: form.sortOrder ? Number(form.sortOrder) : null,
        items,
      };
      if (editingId) {
        const dto: UpdateCarePlanTemplateDto = { ...base, isActive: form.isActive };
        return carePlanTemplateService.update(editingId, dto);
      }
      return carePlanTemplateService.create(base);
    },
    onSuccess: () => {
      toast.success(editingId ? "تمپلیت ویرایش شد" : "تمپلیت ایجاد شد");
      setForm(null);
      setEditingId(null);
      qc.invalidateQueries({ queryKey: ["care-plan-templates-admin"] });
      qc.invalidateQueries({ queryKey: ["care-plan-templates"] });
    },
    onError: () => toast.error("ذخیره تمپلیت انجام نشد"),
  });

  const toggleActive = useMutation({
    mutationFn: async (t: CarePlanTemplateSummary) => {
      const detail = await carePlanTemplateService.getById(t.id);
      const dto: UpdateCarePlanTemplateDto = {
        title: detail.title,
        description: detail.description ?? null,
        conditionTags: detail.conditionTags,
        targetAgeMin: detail.targetAgeMin ?? null,
        targetAgeMax: detail.targetAgeMax ?? null,
        targetCareLevel: detail.targetCareLevel ?? null,
        isSystem: detail.isSystem,
        sortOrder: detail.sortOrder,
        isActive: !detail.isActive,
        items: detail.items.map((item, index) => ({
          actionDefinitionId: item.actionDefinitionId ?? null,
          categoryId: item.categoryId,
          title: item.title,
          instructions: item.instructions ?? null,
          goal: item.goal ?? null,
          defaultScheduledTime: item.defaultScheduledTime ?? null,
          defaultFrequencyPerDay: item.defaultFrequencyPerDay ?? null,
          defaultRecurrenceType: item.defaultRecurrenceType,
          defaultPriority: item.defaultPriority,
          defaultAssignedRole: item.defaultAssignedRole ?? null,
          recordingCriteria: item.recordingCriteria ?? null,
          alertCondition: item.alertCondition ?? null,
          outputType: item.outputType,
          requiresEvidence: item.requiresEvidence,
          isVisibleToPatient: item.isVisibleToPatient,
          orderIndex: index,
        })),
      };
      return carePlanTemplateService.update(t.id, dto);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["care-plan-templates-admin"] });
      qc.invalidateQueries({ queryKey: ["care-plan-templates"] });
    },
    onError: () => toast.error("تغییر وضعیت انجام نشد"),
  });

  const addFromDefinition = (def: CareActionDefinition) => {
    if (!form) return;
    const item: CarePlanTemplateItemInput = {
      actionDefinitionId: def.id,
      categoryId: def.categoryId,
      title: def.title,
      instructions: def.description ?? null,
      goal: def.goal ?? null,
      defaultScheduledTime: def.defaultScheduledTime ?? null,
      defaultFrequencyPerDay: def.defaultFrequencyPerDay ?? null,
      defaultRecurrenceType: def.defaultRecurrenceType,
      defaultPriority: def.defaultPriority,
      defaultAssignedRole: def.defaultAssignedRole ?? null,
      recordingCriteria: def.recordingCriteria ?? null,
      alertCondition: def.alertCondition ?? null,
      outputType: def.recommendedOutputType,
      requiresEvidence: def.requiresEvidence,
      isVisibleToPatient: def.isVisibleToPatient,
      orderIndex: form.items.length,
    };
    setForm({ ...form, items: [...form.items, item] });
    toast.success(`«${def.title}» افزوده شد`);
  };

  const addBlankItem = () => {
    if (!form) return;
    setForm({
      ...form,
      items: [
        ...form.items,
        {
          actionDefinitionId: null,
          categoryId: defaultCategoryId,
          title: "",
          instructions: null,
          goal: null,
          defaultScheduledTime: null,
          defaultFrequencyPerDay: null,
          defaultRecurrenceType: CareTaskRecurrenceType.Daily,
          defaultPriority: CareTaskPriority.Normal,
          defaultAssignedRole: null,
          recordingCriteria: null,
          alertCondition: null,
          outputType: CareTaskOutputType.None,
          requiresEvidence: false,
          isVisibleToPatient: true,
          orderIndex: form.items.length,
        },
      ],
    });
  };

  const updateItem = (index: number, patch: Partial<CarePlanTemplateItemInput>) => {
    if (!form) return;
    const items = form.items.map((item, i) => (i === index ? { ...item, ...patch } : item));
    setForm({ ...form, items });
  };

  const removeItem = (index: number) => {
    if (!form) return;
    setForm({ ...form, items: form.items.filter((_, i) => i !== index) });
  };

  const moveItem = (index: number, dir: -1 | 1) => {
    if (!form) return;
    const target = index + dir;
    if (target < 0 || target >= form.items.length) return;
    const items = [...form.items];
    [items[index], items[target]] = [items[target], items[index]];
    setForm({ ...form, items });
  };

  const canSave = form !== null && form.title.trim().length >= 2 && form.items.every((item) => item.title.trim().length > 0 && item.categoryId > 0);

  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-black text-slate-900">
            <BookOpenCheck className="h-5 w-5 text-teal-600" /> کتابخانه تمپلیت‌های مراقبتی
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            تمپلیت‌های استاندارد و سازمانی؛ پرستار آن‌ها را انتخاب و شخصی‌سازی می‌کند.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-3 py-2 text-xs font-bold text-white transition hover:bg-teal-700"
        >
          <Plus className="h-4 w-4" /> تمپلیت جدید
        </button>
      </header>

      <Card className="space-y-3">
        <div className="relative">
          <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="جست‌وجوی تمپلیت..." className={`${inputClass} pr-10`} />
        </div>
        <label className="inline-flex items-center gap-2 text-[11px] font-bold text-slate-500">
          <input type="checkbox" checked={showInactive} onChange={(e) => setShowInactive(e.target.checked)} />
          نمایش تمپلیت‌های غیرفعال
        </label>
      </Card>

      {templates.isPending ? (
        <div className="h-32 animate-pulse rounded-3xl bg-slate-50" />
      ) : list.length === 0 ? (
        <EmptyState title="تمپلیتی یافت نشد" description="تمپلیت جدید بسازید تا برای پرستاران نمایش داده شود." icon={<BookOpenCheck className="h-8 w-8" />} />
      ) : (
        <div className="grid gap-2 sm:grid-cols-2">
          {list.map((t) => (
            <div key={t.id} className="rounded-2xl border border-slate-100 bg-white p-3 shadow-sm">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-xs font-black text-slate-800">{t.title}</p>
                  <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[10px] font-bold text-slate-500">
                    <span className="rounded-full bg-slate-100 px-1.5 py-0.5">{t.itemsCount} اقدام</span>
                    {t.isSystem && (
                      <span className="inline-flex items-center gap-0.5 rounded-full bg-teal-100 px-1.5 py-0.5 text-teal-700">
                        <ShieldCheck className="h-2.5 w-2.5" /> سیستمی
                      </span>
                    )}
                    {!t.isActive && <span className="rounded-full bg-rose-100 px-1.5 py-0.5 text-rose-700">غیرفعال</span>}
                  </div>
                </div>
                <div className="flex shrink-0 gap-1">
                  <button
                    type="button"
                    onClick={() => void startEdit(t.id)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-[10px] font-bold text-slate-600 hover:border-teal-300 hover:text-teal-700"
                  >
                    <Pencil className="h-3 w-3" /> ویرایش
                  </button>
                  <button
                    type="button"
                    disabled={toggleActive.isPending}
                    onClick={() => toggleActive.mutate(t)}
                    className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-[10px] font-bold text-slate-600 hover:border-amber-300 hover:text-amber-700 disabled:opacity-50"
                  >
                    {t.isActive ? "غیرفعال" : "فعال"}
                  </button>
                </div>
              </div>
              {t.description && <p className="mt-1.5 line-clamp-2 text-[11px] leading-5 text-slate-500">{t.description}</p>}
              <div className="mt-1.5 flex flex-wrap gap-1">
                {t.conditionTags.slice(0, 5).map((tag) => (
                  <span key={tag} className="rounded-full bg-slate-50 px-1.5 py-0.5 text-[9px] font-bold text-slate-500">
                    {tag}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {form && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/40 p-0 sm:items-center sm:p-4">
          <div className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-t-3xl bg-white p-4 shadow-xl sm:rounded-3xl sm:p-6">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-black text-slate-900">{editingId ? "ویرایش تمپلیت" : "تمپلیت مراقبتی جدید"}</h2>
              <button type="button" onClick={() => setForm(null)} className="text-slate-400 hover:text-slate-600">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="عنوان تمپلیت *">
                <input className={inputClass} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
              </Field>
              <Field label="تگ‌های شرطی (با کاما جدا کنید)">
                <input
                  className={inputClass}
                  placeholder="diabetes، زخم فشاری"
                  value={form.conditionTags}
                  onChange={(e) => setForm({ ...form, conditionTags: e.target.value })}
                />
              </Field>
              <div className="sm:col-span-2">
                <Field label="توضیحات">
                  <textarea className={`${inputClass} min-h-16`} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
                </Field>
              </div>
              <Field label="حداقل سن">
                <input type="number" className={inputClass} value={form.targetAgeMin} onChange={(e) => setForm({ ...form, targetAgeMin: e.target.value })} />
              </Field>
              <Field label="حداکثر سن">
                <input type="number" className={inputClass} value={form.targetAgeMax} onChange={(e) => setForm({ ...form, targetAgeMax: e.target.value })} />
              </Field>
              <Field label="سطح مراقبت هدف">
                <select className={inputClass} value={form.targetCareLevel} onChange={(e) => setForm({ ...form, targetCareLevel: e.target.value })}>
                  <option value="">بدون محدودیت</option>
                  {careLevelOptions.map((level) => (
                    <option key={level} value={level}>
                      {careLevelLabel(level)}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="ترتیب نمایش">
                <input type="number" className={inputClass} value={form.sortOrder} onChange={(e) => setForm({ ...form, sortOrder: e.target.value })} />
              </Field>
            </div>

            <div className="mt-3 flex flex-wrap gap-4">
              <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-600">
                <input type="checkbox" checked={form.isSystem} onChange={(e) => setForm({ ...form, isSystem: e.target.checked })} />
                تمپلیت سیستمی (استاندارد سازمان)
              </label>
              {editingId && (
                <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-600">
                  <input type="checkbox" checked={form.isActive} onChange={(e) => setForm({ ...form, isActive: e.target.checked })} />
                  فعال
                </label>
              )}
            </div>

            {/* آیتم‌های تمپلیت */}
            <div className="mt-4 rounded-2xl border border-slate-100 bg-slate-50/60 p-3">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <p className="flex items-center gap-1.5 text-xs font-black text-slate-800">
                  <Sparkles className="h-4 w-4 text-teal-600" /> اقدامات تمپلیت ({form.items.length})
                </p>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={addBlankItem}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-bold text-slate-600"
                  >
                    <Plus className="h-3 w-3" /> آیتم دستی
                  </button>
                  <button
                    type="button"
                    onClick={() => setPickerOpen(true)}
                    className="inline-flex items-center gap-1 rounded-lg bg-teal-600 px-2.5 py-1 text-[11px] font-bold text-white"
                  >
                    <Search className="h-3 w-3" /> افزودن از بانک اقدامات
                  </button>
                </div>
              </div>

              {form.items.length === 0 ? (
                <p className="rounded-xl border border-dashed border-slate-200 bg-white px-3 py-4 text-center text-[11px] text-slate-500">
                  هنوز اقدامی به تمپلیت افزوده نشده است.
                </p>
              ) : (
                <ul className="space-y-2">
                  {form.items.map((item, index) => (
                    <li key={index} className="rounded-xl border border-slate-100 bg-white p-2.5">
                      <div className="flex items-start gap-2">
                        <div className="flex flex-col gap-0.5">
                          <button type="button" onClick={() => moveItem(index, -1)} className="text-slate-400 hover:text-slate-600" aria-label="بالا">
                            <ArrowUp className="h-3.5 w-3.5" />
                          </button>
                          <button type="button" onClick={() => moveItem(index, 1)} className="text-slate-400 hover:text-slate-600" aria-label="پایین">
                            <ArrowDown className="h-3.5 w-3.5" />
                          </button>
                        </div>
                        <div className="min-w-0 flex-1 space-y-2">
                          <div className="grid gap-2 sm:grid-cols-2">
                            <input
                              className={`${inputClass} min-h-9 py-1 text-[12px]`}
                              value={item.title}
                              placeholder="عنوان اقدام"
                              onChange={(e) => updateItem(index, { title: e.target.value })}
                            />
                            <select
                              className={`${inputClass} min-h-9 py-1 text-[12px]`}
                              value={item.categoryId}
                              onChange={(e) => updateItem(index, { categoryId: Number(e.target.value) })}
                            >
                              <option value={0}>انتخاب دسته...</option>
                              {(categories.data ?? []).map((c) => (
                                <option key={c.id} value={c.id}>
                                  {c.title}
                                </option>
                              ))}
                            </select>
                            <input
                              type="time"
                              className={`${inputClass} min-h-9 py-1 text-[12px]`}
                              value={item.defaultScheduledTime ? item.defaultScheduledTime.slice(0, 5) : ""}
                              onChange={(e) => updateItem(index, { defaultScheduledTime: e.target.value ? normalizeTime(e.target.value) : null })}
                            />
                            <select
                              className={`${inputClass} min-h-9 py-1 text-[12px]`}
                              value={item.defaultPriority}
                              onChange={(e) => updateItem(index, { defaultPriority: Number(e.target.value) as CareTaskPriority })}
                            >
                              {priorityOptions.map((p) => (
                                <option key={p} value={p}>
                                  {careTaskPriorityLabels[p]}
                                </option>
                              ))}
                            </select>
                            <select
                              className={`${inputClass} min-h-9 py-1 text-[12px]`}
                              value={item.defaultRecurrenceType}
                              onChange={(e) => updateItem(index, { defaultRecurrenceType: Number(e.target.value) as CareTaskRecurrenceType })}
                            >
                              {recurrenceOptions.map((r) => (
                                <option key={r} value={r}>
                                  {recurrenceTypeLabels[r]}
                                </option>
                              ))}
                            </select>
                            <label className="inline-flex items-center gap-2 text-[11px] font-bold text-slate-600">
                              <input
                                type="checkbox"
                                checked={item.isVisibleToPatient}
                                onChange={(e) => updateItem(index, { isVisibleToPatient: e.target.checked })}
                              />
                              نمایش به بیمار
                            </label>
                          </div>
                          <p className="text-[10px] text-slate-400">
                            دسته: {categoryTitle.get(item.categoryId) ?? "—"}
                            {item.actionDefinitionId ? " · متصل به بانک اقدامات" : " · آیتم دستی"}
                          </p>
                        </div>
                        <button type="button" onClick={() => removeItem(index)} className="shrink-0 text-rose-400 hover:text-rose-600" aria-label="حذف">
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="mt-4 flex justify-end gap-2">
              <button type="button" onClick={() => setForm(null)} className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-600">
                انصراف
              </button>
              <button
                type="button"
                disabled={!canSave || save.isPending}
                onClick={() => save.mutate()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-4 py-2 text-xs font-bold text-white disabled:opacity-40"
              >
                {save.isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                {editingId ? "ذخیره تغییرات" : "ایجاد تمپلیت"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* انتخابگر اقدام از بانک */}
      {pickerOpen && form && (
        <div className="fixed inset-0 z-[60] flex items-end justify-center bg-slate-900/40 p-0 sm:items-center sm:p-4">
          <div className="max-h-[88vh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-white p-4 shadow-xl sm:rounded-3xl">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-black text-slate-900">افزودن اقدام از بانک</h2>
              <button type="button" onClick={() => setPickerOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="relative mb-3">
              <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                value={pickerSearch}
                onChange={(e) => setPickerSearch(e.target.value)}
                placeholder="جست‌وجوی اقدام..."
                className={`${inputClass} pr-10`}
              />
            </div>
            {actionDefs.isPending ? (
              <div className="h-24 animate-pulse rounded-2xl bg-slate-50" />
            ) : (
              <ul className="max-h-[26rem] space-y-1.5 overflow-y-auto pr-1">
                {(actionDefs.data ?? []).map((def) => (
                  <li key={def.id}>
                    <button
                      type="button"
                      onClick={() => addFromDefinition(def)}
                      className={cn("flex w-full items-center justify-between gap-2 rounded-xl border border-slate-100 bg-white p-2.5 text-right hover:border-teal-300")}
                    >
                      <span className="min-w-0">
                        <span className="block text-[11px] font-bold text-slate-800">{def.title}</span>
                        <span className="mt-0.5 block text-[10px] text-slate-500">{def.categoryTitle}</span>
                      </span>
                      <Plus className="h-4 w-4 shrink-0 text-teal-600" />
                    </button>
                  </li>
                ))}
                {(actionDefs.data ?? []).length === 0 && (
                  <li className="rounded-xl border border-dashed border-slate-200 px-3 py-4 text-center text-[11px] text-slate-500">اقدامی یافت نشد.</li>
                )}
              </ul>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
