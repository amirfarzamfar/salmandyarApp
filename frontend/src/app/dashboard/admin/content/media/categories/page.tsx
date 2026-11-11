'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { toast } from 'react-hot-toast';
import {
  FolderTree, Plus, Pencil, Trash2, ChevronRight, ChevronDown, Loader2, X,
  Globe, Lock, Layers,
} from 'lucide-react';
import mediaApi, { type MediaCategoryItem } from '@/lib/media-api';
import { Button } from '@/components/ui/Button';
import { useMediaConfirm } from '@/components/media/MediaConfirm';

type ApiError = { response?: { data?: { message?: string } }; message?: string };
const errMsg = (e: unknown, f: string) => (e as ApiError)?.response?.data?.message ?? (e as ApiError)?.message ?? f;

interface FormState {
  name: string; slug: string; parentId: string; sortOrder: number;
  description: string; icon: string; defaultAccessLevel: string; isActive: boolean;
}
const emptyForm: FormState = {
  name: '', slug: '', parentId: '', sortOrder: 0,
  description: '', icon: '', defaultAccessLevel: 'Public', isActive: true,
};

export default function MediaCategoriesPage() {
  const confirm = useMediaConfirm();
  const [items, setItems] = useState<MediaCategoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [saving, setSaving] = useState(false);

  const load = useCallback(() => {
    return Promise.resolve()
      .then(() => { setLoading(true); return mediaApi.categories(); })
      .then((data) => { setItems(Array.isArray(data) ? data : []); })
      .catch((e) => { toast.error(errMsg(e, 'خطا در دریافت دسته‌بندی‌ها')); setItems([]); })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => { void load(); }, [load]);

  const roots = useMemo(() => items.filter((c) => !c.parentId), [items]);
  const childrenOf = (id: string) => items.filter((c) => c.parentId === id);

  const openCreate = (parentId?: string) => {
    setEditingId(null);
    setForm({ ...emptyForm, parentId: parentId ?? '' });
    setModalOpen(true);
  };

  const openEdit = (c: MediaCategoryItem) => {
    setEditingId(c.id);
    setForm({
      name: c.name, slug: c.slug, parentId: c.parentId ?? '', sortOrder: c.sortOrder,
      description: c.description ?? '', icon: c.icon ?? '',
      defaultAccessLevel: c.defaultAccessLevel, isActive: c.isActive,
    });
    setModalOpen(true);
  };

  const save = async () => {
    if (!form.name.trim()) { toast.error('نام الزامی است'); return; }
    setSaving(true);
    try {
      const payload = {
        name: form.name.trim(), slug: form.slug.trim() || undefined,
        parentId: form.parentId || null, sortOrder: Number(form.sortOrder) || 0,
        description: form.description || null, icon: form.icon || null,
        defaultAccessLevel: form.defaultAccessLevel, isActive: form.isActive,
      };
      if (editingId) await mediaApi.updateCategory(editingId, payload);
      else await mediaApi.createCategory(payload);
      toast.success(editingId ? 'به‌روزرسانی شد' : 'ایجاد شد');
      setModalOpen(false);
      await load();
    } catch (e) {
      toast.error(errMsg(e, 'خطا در ذخیره'));
    } finally {
      setSaving(false);
    }
  };

  const remove = async (c: MediaCategoryItem) => {
    const ok = await confirm({
      title: 'حذف دسته‌بندی؟',
      description: `دستهٔ «${c.name}» حذف می‌شود. در صورت دارا بودن فایل یا زیردسته، حذف انجام نمی‌شود.`,
      confirmText: 'حذف',
      tone: 'danger',
    });
    if (!ok) return;
    try {
      await mediaApi.deleteCategory(c.id);
      toast.success('حذف شد');
      await load();
    } catch (e) {
      toast.error(errMsg(e, 'امکان حذف وجود ندارد'));
    }
  };

  const toggle = (id: string) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };

  return (
    <div className="space-y-5">
      <div className="overflow-hidden rounded-3xl border border-slate-200 bg-gradient-to-l from-teal-50 via-white to-white p-4 shadow-sm sm:p-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-teal-600 text-white shadow-md shadow-teal-600/20">
              <FolderTree className="h-6 w-6" />
            </span>
            <div>
              <div className="flex items-center gap-2">
                <Link href="/dashboard/admin/content/media" className="text-xs font-medium text-teal-600 hover:underline">مدیریت رسانه‌ها</Link>
                <span className="text-slate-300">/</span>
                <h1 className="text-lg font-black text-slate-900 sm:text-xl">دسته‌بندی‌ها</h1>
              </div>
              <p className="mt-1 text-xs text-slate-500">{items.length.toLocaleString('fa-IR')} دسته‌بندی</p>
            </div>
          </div>
          <Button size="sm" onClick={() => openCreate()}><Plus className="h-4 w-4" /> دسته جدید</Button>
        </div>
      </div>

      {loading ? (
        <div className="flex justify-center py-24 text-slate-400"><Loader2 className="h-7 w-7 animate-spin" /></div>
      ) : items.length === 0 ? (
        <div className="flex flex-col items-center rounded-2xl border border-dashed border-slate-200 py-24 text-slate-400">
          <FolderTree className="mb-2 h-10 w-10" /><p className="text-sm">دسته‌بندی‌ای وجود ندارد</p>
        </div>
      ) : (
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <ul className="space-y-1">
            {roots.map((root) => (
              <li key={root.id}>
                <CategoryRow
                  category={root}
                  depth={0}
                  hasChildren={childrenOf(root.id).length > 0}
                  expanded={expanded.has(root.id)}
                  onToggle={() => toggle(root.id)}
                  onEdit={() => openEdit(root)}
                  onDelete={() => remove(root)}
                  onAddChild={() => openCreate(root.id)}
                />
                {expanded.has(root.id) && childrenOf(root.id).map((child) => (
                  <CategoryRow
                    key={child.id}
                    category={child}
                    depth={1}
                    hasChildren={false}
                    expanded={false}
                    onToggle={() => { }}
                    onEdit={() => openEdit(child)}
                    onDelete={() => remove(child)}
                    onAddChild={() => { }}
                  />
                ))}
              </li>
            ))}
          </ul>
        </div>
      )}

      {modalOpen && (
        <div className="animate-in fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm" dir="rtl">
          <div className="w-full max-w-md rounded-3xl bg-white p-5 shadow-2xl">
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-teal-100 text-teal-600">
                  <FolderTree className="h-5 w-5" />
                </span>
                <h3 className="font-black text-slate-800">{editingId ? 'ویرایش دسته‌بندی' : 'دسته‌بندی جدید'}</h3>
              </div>
              <button onClick={() => setModalOpen(false)} className="rounded-lg p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"><X className="h-5 w-5" /></button>
            </div>
            <div className="space-y-3">
              <Field label="نام *">
                <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className={inputCls} />
              </Field>
              <Field label="نامک (Slug)">
                <input value={form.slug} onChange={(e) => setForm({ ...form, slug: e.target.value })} className={inputCls} dir="ltr" />
              </Field>
              <Field label="دسته والد">
                <select value={form.parentId} onChange={(e) => setForm({ ...form, parentId: e.target.value })} className={inputCls}>
                  <option value="">— بدون والد (ریشه) —</option>
                  {items.filter((c) => c.id !== editingId && !c.parentId).map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              </Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label="ترتیب نمایش">
                  <input type="number" value={form.sortOrder}
                    onChange={(e) => setForm({ ...form, sortOrder: Number(e.target.value) })} className={inputCls} />
                </Field>
                <Field label="سطح دسترسی پیش‌فرض">
                  <select value={form.defaultAccessLevel}
                    onChange={(e) => setForm({ ...form, defaultAccessLevel: e.target.value })} className={inputCls}>
                    <option value="Public">عمومی</option>
                    <option value="Private">خصوصی</option>
                  </select>
                </Field>
              </div>
              <Field label="توضیحات">
                <textarea value={form.description} rows={2}
                  onChange={(e) => setForm({ ...form, description: e.target.value })} className={inputCls} />
              </Field>
              <label className="flex items-center gap-2 text-sm text-slate-600">
                <input type="checkbox" checked={form.isActive}
                  onChange={(e) => setForm({ ...form, isActive: e.target.checked })} /> فعال
              </label>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <Button variant="ghost" size="sm" onClick={() => setModalOpen(false)}>انصراف</Button>
              <Button size="sm" onClick={save} disabled={saving}>
                {saving && <Loader2 className="h-4 w-4 animate-spin" />} ذخیره
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function CategoryRow({ category, depth, hasChildren, expanded, onToggle, onEdit, onDelete, onAddChild }: {
  category: MediaCategoryItem; depth: number; hasChildren: boolean; expanded: boolean;
  onToggle: () => void; onEdit: () => void; onDelete: () => void; onAddChild: () => void;
}) {
  return (
    <div
      className="flex items-center justify-between rounded-xl px-3 py-2 hover:bg-slate-50"
      style={{ paddingRight: 12 + depth * 24 }}
    >
      <div className="flex items-center gap-2">
        {hasChildren ? (
          <button onClick={onToggle} className="rounded p-0.5 text-slate-400 hover:bg-slate-100">
            {expanded ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
          </button>
        ) : (
          <span className="inline-block h-4 w-4" />
        )}
        <Layers className="h-4 w-4 text-teal-500" />
        <span className="text-sm font-medium text-slate-700">{category.name}</span>
        {category.isSystem && (
          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] text-slate-500">سیستمی</span>
        )}
        <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] ${
          category.defaultAccessLevel === 'Private' ? 'bg-amber-50 text-amber-700' : 'bg-emerald-50 text-emerald-700'
        }`}>
          {category.defaultAccessLevel === 'Private' ? <Lock className="h-3 w-3" /> : <Globe className="h-3 w-3" />}
          {category.defaultAccessLevel === 'Private' ? 'خصوصی' : 'عمومی'}
        </span>
      </div>
      <div className="flex items-center gap-3">
        <span className="text-xs text-slate-400">{category.fileCount} فایل</span>
        <div className="flex items-center gap-1">
          <button title="افزودن زیردسته" onClick={onAddChild} className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100">
            <Plus className="h-3.5 w-3.5" />
          </button>
          <button title="ویرایش" onClick={onEdit} className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100">
            <Pencil className="h-3.5 w-3.5" />
          </button>
          {!category.isSystem && (
            <button title="حذف" onClick={onDelete} className="rounded-lg p-1.5 text-rose-500 hover:bg-rose-50">
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

const inputCls = 'w-full rounded-xl border border-gray-200 px-3 py-2 text-sm outline-none transition focus:border-teal-500 focus:ring-2 focus:ring-teal-500/20';

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="mb-1 block text-xs font-medium text-slate-600">{label}</label>
      {children}
    </div>
  );
}
