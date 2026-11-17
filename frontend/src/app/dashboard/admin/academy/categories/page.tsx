"use client";

import { useEffect, useState } from "react";
import { academyService } from "@/services/academy.service";
import {
  CreateTrainingCategoryDto,
  TrainingCategory,
  UpdateTrainingCategoryDto,
} from "@/types/academy";
import { Edit, Plus, Save, Tag, Trash2, X } from "lucide-react";
import { toast } from "react-hot-toast";
import Swal from "sweetalert2";

export default function AdminAcademyCategoriesPage() {
  const [rows, setRows] = useState<TrainingCategory[]>([]);
  const [loading, setLoading] = useState(true);

  const [form, setForm] = useState<{
    id: number | null;
    name: string;
    slug: string;
    description: string;
    sortOrder: number;
    isActive: boolean;
  }>({
    id: null,
    name: "",
    slug: "",
    description: "",
    sortOrder: 0,
    isActive: true,
  });

  const load = async () => {
    setLoading(true);
    try {
      setRows(await academyService.getCategories(true));
    } catch (e: any) {
      console.error(e);
      toast.error(e?.response?.data?.message || "خطا در بارگذاری");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const editRow = (r: TrainingCategory) => {
    setForm({
      id: r.id,
      name: r.name,
      slug: r.slug,
      description: r.description ?? "",
      sortOrder: r.sortOrder,
      isActive: r.isActive,
    });
  };

  const resetForm = () => {
    setForm({
      id: null,
      name: "",
      slug: "",
      description: "",
      sortOrder: 0,
      isActive: true,
    });
  };

  const submit = async () => {
    if (!form.name.trim()) {
      toast.error("نام دسته‌بندی الزامی است");
      return;
    }
    try {
      if (form.id == null) {
        const dto: CreateTrainingCategoryDto = {
          name: form.name.trim(),
          slug: form.slug.trim() || undefined,
          description: form.description.trim() || null,
          sortOrder: form.sortOrder,
          isActive: form.isActive,
        };
        await academyService.createCategory(dto);
        toast.success("دسته‌بندی ساخته شد");
      } else {
        const dto: UpdateTrainingCategoryDto = {
          name: form.name.trim(),
          slug: form.slug.trim() || undefined,
          description: form.description.trim() || null,
          sortOrder: form.sortOrder,
          isActive: form.isActive,
        };
        await academyService.updateCategory(form.id, dto);
        toast.success("دسته‌بندی بروزرسانی شد");
      }
      resetForm();
      load();
    } catch (e: any) {
      toast.error(e?.response?.data?.message || "خطا در ثبت");
    }
  };

  const del = async (r: TrainingCategory) => {
    Swal.fire({
      title: "حذف دسته‌بندی؟",
      text: "دسته‌بندی‌های دارای آموزش نباید حذف شوند (خطا از سمت سرور برگردانده می‌شود).",
      icon: "warning",
      showCancelButton: true,
      confirmButtonColor: "#ef4444",
      cancelButtonColor: "#64748b",
      confirmButtonText: "حذف کن",
      cancelButtonText: "انصراف",
      background: "#0f172a",
      color: "#fff",
    }).then(async (res) => {
      if (!res.isConfirmed) return;
      try {
        await academyService.deleteCategory(r.id);
        toast.success("حذف شد");
        load();
      } catch (e: any) {
        toast.error(e?.response?.data?.message || "خطا در حذف");
      }
    });
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-4 md:p-6">
      <div>
        <h1 className="text-2xl font-bold text-white flex items-center gap-2">
          <Tag className="text-teal-400" />
          دسته‌بندی‌های آموزش‌ها
        </h1>
        <p className="text-slate-400 mt-1 text-sm">
          دسته‌بندی آموزش‌های آکادمی را ایجاد، ویرایش و مدیریت کنید.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_420px]">
        {/* List */}
        <div className="bg-slate-800/80 border border-slate-700/60 rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="table-grid min-w-full text-sm">
              <thead className="bg-slate-900/60 text-slate-400 text-xs uppercase tracking-wider">
                <tr>
                  <th className="px-4 py-3 text-right">نام</th>
                  <th className="px-4 py-3">Slug</th>
                  <th className="px-4 py-3">اولویت</th>
                  <th className="px-4 py-3">وضعیت</th>
                  <th className="px-4 py-3">آموزش‌ها</th>
                  <th className="px-4 py-3">عملیات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-700/60">
                {loading && (
                  <tr>
                    <td className="px-4 py-10 text-center text-slate-500" colSpan={6}>
                      در حال بارگذاری...
                    </td>
                  </tr>
                )}
                {!loading && rows.length === 0 && (
                  <tr>
                    <td className="px-4 py-10 text-center text-slate-500" colSpan={6}>
                      هنوز دسته‌بندی‌ای ساخته نشده است.
                    </td>
                  </tr>
                )}
                {rows.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-900/40 transition-colors">
                    <td className="px-4 py-3 text-white font-bold">{r.name}</td>
                    <td className="px-4 py-3 text-slate-400 font-mono text-xs">
                      {r.slug || "—"}
                    </td>
                    <td className="px-4 py-3 text-slate-300 text-center">{r.sortOrder}</td>
                    <td className="px-4 py-3 text-center">
                      <span
                        className={
                          r.isActive
                            ? "text-emerald-400 text-xs font-black px-2 py-0.5 rounded-full bg-emerald-500/10"
                            : "text-slate-400 text-xs font-black px-2 py-0.5 rounded-full bg-slate-600/30"
                        }
                      >
                        {r.isActive ? "فعال" : "غیرفعال"}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-slate-300 text-center font-bold">
                      {r.trainingCount ?? 0}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1 justify-center">
                        <button
                          onClick={() => editRow(r)}
                          className="p-2 rounded-lg bg-teal-500/10 hover:bg-teal-500/20 text-teal-400 transition-colors"
                        >
                          <Edit size={14} />
                        </button>
                        <button
                          onClick={() => del(r)}
                          className="p-2 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 transition-colors"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Form */}
        <div className="bg-slate-800/80 border border-slate-700/60 rounded-2xl p-5 h-max space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-white font-black flex items-center gap-2">
              {form.id != null ? (
                <>
                  <Edit size={18} className="text-teal-400" />
                  ویرایش دسته‌بندی
                </>
              ) : (
                <>
                  <Plus size={18} className="text-teal-400" />
                  دسته‌بندی جدید
                </>
              )}
            </h2>
            {form.id != null && (
              <button
                onClick={resetForm}
                className="p-1.5 rounded-lg bg-slate-700/60 hover:bg-slate-600 text-slate-300"
              >
                <X size={14} />
              </button>
            )}
          </div>

          <div className="space-y-3">
            <Field label="نام دسته‌بندی *">
              <input
                value={form.name}
                onChange={(e) => setForm((s) => ({ ...s, name: e.target.value }))}
                placeholder="مثلاً: اصول مراقبت از سالمند"
                className="field-input"
              />
            </Field>
            <Field label="Slug (اختیاری)">
              <input
                value={form.slug}
                onChange={(e) => setForm((s) => ({ ...s, slug: e.target.value }))}
                placeholder="example-slug"
                className="field-input font-mono text-xs"
                dir="ltr"
              />
            </Field>
            <Field label="توضیحات (اختیاری)">
              <textarea
                rows={3}
                value={form.description}
                onChange={(e) => setForm((s) => ({ ...s, description: e.target.value }))}
                placeholder="توضیح مختصر..."
                className="field-input resize-none"
              />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="اولویت مرتب‌سازی">
                <input
                  type="number"
                  value={form.sortOrder}
                  onChange={(e) =>
                    setForm((s) => ({ ...s, sortOrder: Number(e.target.value) || 0 }))
                  }
                  className="field-input"
                />
              </Field>
              <label className="flex items-end gap-2 h-max pb-1 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={form.isActive}
                  onChange={(e) => setForm((s) => ({ ...s, isActive: e.target.checked }))}
                  className="w-4 h-4 accent-teal-500"
                />
                <span className="text-sm text-slate-300">فعال</span>
              </label>
            </div>
          </div>

          <button
            onClick={submit}
            className="w-full h-11 rounded-xl bg-teal-500 hover:bg-teal-600 text-white font-black flex items-center justify-center gap-2 shadow-lg shadow-teal-500/20 transition-colors"
          >
            <Save size={16} />
            {form.id != null ? "ذخیره تغییرات" : "ایجاد دسته‌بندی"}
          </button>
        </div>
      </div>

      <style jsx>{`
        .field-input {
          width: 100%;
          height: 40px;
          padding: 0 12px;
          border-radius: 12px;
          background: rgba(15, 23, 42, 0.6);
          border: 1px solid rgb(51 65 85 / 0.6);
          color: white;
          font-size: 14px;
          outline: none;
          transition: border-color 0.15s;
        }
        textarea.field-input {
          height: auto;
          padding: 10px 12px;
          line-height: 1.7;
        }
        .field-input:focus {
          border-color: rgb(20 184 166);
        }
      `}</style>
    </div>
  );
}

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block space-y-1.5">
      <span className="text-xs font-bold text-slate-300">{label}</span>
      {children}
    </label>
  );
}
