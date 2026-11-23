"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { Layers, Plus } from "lucide-react";
import { carePlanService } from "@/services/care-plan.service";
import { CreateCareActionCategoryDto } from "@/types/care-plan";
import { Card, EmptyState, Field, SectionTitle, inputClass } from "./care-plan-shared";

const empty: CreateCareActionCategoryDto = { title: "", description: "", iconKey: "", sortOrder: 0 };

export function CareCategoriesPanel({ planId }: { planId?: number }) {
  const qc = useQueryClient();
  const [form, setForm] = useState<CreateCareActionCategoryDto>(empty);

  const list = useQuery({
    queryKey: ["care-categories", planId ?? "all"],
    queryFn: () => carePlanService.getCategories(planId ?? null),
  });

  const invalidate = () => qc.invalidateQueries({ queryKey: ["care-categories", planId ?? "all"] });

  const create = useMutation({
    mutationFn: () => carePlanService.createCategory({ ...form, carePlanId: planId ?? null }),
    onSuccess: () => {
      toast.success("دسته‌بندی افزوده شد");
      setForm(empty);
      invalidate();
    },
    onError: () => toast.error("افزودن دسته‌بندی انجام نشد"),
  });

  const toggle = useMutation({
    mutationFn: ({ id, title, description, iconKey, sortOrder, isActive }: { id: number; title: string; description?: string | null; iconKey?: string | null; sortOrder: number; isActive: boolean }) =>
      carePlanService.updateCategory(id, { title, description, iconKey, sortOrder, isActive: !isActive }),
    onSuccess: invalidate,
    onError: () => toast.error("تغییر وضعیت دسته‌بندی انجام نشد"),
  });

  const categories = list.data ?? [];

  return (
    <Card>
      <SectionTitle title="دسته‌بندی اقدامات" icon={<Layers className="h-4 w-4 text-teal-600" />} />

      <div className="mb-4 grid gap-3 rounded-2xl border border-teal-100 bg-teal-50/40 p-3 sm:grid-cols-3">
        <Field label="عنوان دسته">
          <input className={inputClass} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
        </Field>
        <Field label="توضیحات">
          <input className={inputClass} value={form.description ?? ""} onChange={(e) => setForm({ ...form, description: e.target.value })} />
        </Field>
        <div className="flex items-end">
          <button
            type="button"
            onClick={() => create.mutate()}
            disabled={create.isPending || form.title.trim().length < 2}
            className="inline-flex items-center gap-2 rounded-xl bg-teal-600 px-4 py-2 text-xs font-bold text-white disabled:opacity-40"
          >
            <Plus className="h-4 w-4" /> افزودن دسته
          </button>
        </div>
      </div>

      {list.isPending ? (
        <div className="h-16 animate-pulse rounded-2xl bg-slate-50" />
      ) : categories.length === 0 ? (
        <EmptyState title="دسته‌بندی‌ای یافت نشد" />
      ) : (
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {categories.map((c) => (
            <div key={c.id} className="flex items-center justify-between gap-2 rounded-2xl border border-slate-100 bg-white p-3">
              <div className="min-w-0">
                <p className="truncate text-sm font-bold text-slate-800">{c.title}</p>
                <p className="text-[10px] text-slate-400">
                  {c.isSystem ? "سیستمی" : "سفارشی"} · {c.isActive ? "فعال" : "غیرفعال"}
                </p>
              </div>
              {!c.isSystem && (
                <button
                  type="button"
                  onClick={() =>
                    toggle.mutate({ id: c.id, title: c.title, description: c.description, iconKey: c.iconKey, sortOrder: c.sortOrder, isActive: c.isActive })
                  }
                  className="rounded-xl border border-slate-200 px-2.5 py-1 text-[11px] font-bold text-slate-600"
                >
                  {c.isActive ? "غیرفعال" : "فعال"}
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}
