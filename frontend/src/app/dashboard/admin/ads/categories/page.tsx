'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { FolderTree, ListTree, Loader2, Pencil, Plus, Trash2, X } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { adAdminService } from '@/services/ad-admin.service';
import {
  AdCategoryDto,
  AdCategoryOptionDto,
  AdType,
  AdTypeLabels,
  CreateAdCategoryPayload,
} from '@/types/ad';
import { formatFaNumber } from '@/lib/ads';

const AD_TYPES = Object.values(AdType).filter((v) => typeof v === 'number') as AdType[];

interface FormState {
  title: string;
  slug: string;
  description: string;
  iconName: string;
  parentId: string;
  adType: string;
  isPrimary: boolean;
  isActive: boolean;
  displayOrder: number;
  metaTitle: string;
  metaDescription: string;
}

const EMPTY_FORM: FormState = {
  title: '',
  slug: '',
  description: '',
  iconName: '',
  parentId: '',
  adType: '',
  isPrimary: false,
  isActive: true,
  displayOrder: 0,
  metaTitle: '',
  metaDescription: '',
};

const INPUT_CLASS =
  'w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-teal-400 focus:outline-none';

export default function AdCategoriesPage() {
  const [categories, setCategories] = useState<AdCategoryDto[]>([]);
  const [options, setOptions] = useState<AdCategoryOptionDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [onlyActive, setOnlyActive] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<AdCategoryDto | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<number | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [cats, opts] = await Promise.all([
        adAdminService.getCategories({ includeInactive: true }),
        adAdminService.getCategoryOptions(),
      ]);
      setCategories(cats);
      setOptions(opts);
    } catch (e) {
      console.error(e);
      toast.error('دریافت دسته‌بندی‌ها انجام نشد');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const primaries = useMemo(
    () => categories.filter((c) => c.isPrimary && (!onlyActive || c.isActive)),
    [categories, onlyActive],
  );

  const parentOptions = useMemo(() => options.filter((o) => o.parentId == null), [options]);

  const openCreate = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setModalOpen(true);
  };

  const openEdit = (cat: AdCategoryDto) => {
    setEditing(cat);
    setForm({
      title: cat.title,
      slug: cat.slug,
      description: cat.description ?? '',
      iconName: cat.iconName ?? '',
      parentId: cat.parentId != null ? String(cat.parentId) : '',
      adType: cat.adType != null ? String(cat.adType) : '',
      isPrimary: cat.isPrimary,
      isActive: cat.isActive,
      displayOrder: cat.displayOrder,
      metaTitle: cat.metaTitle ?? '',
      metaDescription: cat.metaDescription ?? '',
    });
    setModalOpen(true);
  };

  const handleSubmit = async () => {
    if (!form.title.trim()) {
      toast.error('عنوان الزامی است');
      return;
    }
    if (!form.slug.trim()) {
      toast.error('نامک (slug) الزامی است');
      return;
    }
    const payload: CreateAdCategoryPayload = {
      title: form.title.trim(),
      slug: form.slug.trim(),
      description: form.description.trim() || null,
      iconName: form.iconName.trim() || null,
      parentId: form.parentId === '' ? null : Number(form.parentId),
      adType: form.adType === '' ? null : (Number(form.adType) as AdType),
      isPrimary: form.isPrimary,
      isActive: form.isActive,
      displayOrder: Number(form.displayOrder) || 0,
      metaTitle: form.metaTitle.trim() || null,
      metaDescription: form.metaDescription.trim() || null,
    };
    setSaving(true);
    try {
      if (editing) {
        await adAdminService.updateCategory(editing.id, payload);
        toast.success('دسته‌بندی ویرایش شد');
      } else {
        await adAdminService.createCategory(payload);
        toast.success('دسته‌بندی ایجاد شد');
      }
      setModalOpen(false);
      await loadData();
    } catch (e) {
      console.error(e);
      const msg = (e as { response?: { data?: string } })?.response?.data;
      toast.error(typeof msg === 'string' ? msg : 'عملیات انجام نشد');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (cat: AdCategoryDto) => {
    if (!window.confirm(`دسته‌بندی «${cat.title}» حذف شود؟`)) return;
    setBusyId(cat.id);
    try {
      await adAdminService.deleteCategory(cat.id);
      toast.success('دسته‌بندی حذف شد');
      await loadData();
    } catch (e) {
      console.error(e);
      const msg = (e as { response?: { data?: string } })?.response?.data;
      toast.error(typeof msg === 'string' ? msg : 'عملیات انجام نشد');
    } finally {
      setBusyId(null);
    }
  };

  const renderActions = (cat: AdCategoryDto) => (
    <div className="flex items-center gap-1">
      <button
        disabled={busyId === cat.id}
        onClick={() => openEdit(cat)}
        className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-teal-600"
        title="ویرایش"
      >
        <Pencil className="h-4 w-4" />
      </button>
      <button
        disabled={busyId === cat.id}
        onClick={() => handleDelete(cat)}
        className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50"
        title="حذف"
      >
        <Trash2 className="h-4 w-4" />
      </button>
    </div>
  );

  return (
    <div className="space-y-6" dir="rtl">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">دسته‌بندی‌های نیازمندی‌ها</h1>
          <p className="mt-1 text-sm text-slate-500">مدیریت درخت دو سطحی دسته‌بندی‌های آگهی</p>
        </div>
        <div className="flex items-center gap-3">
          <label className="flex items-center gap-2 text-sm text-slate-600">
            <input
              type="checkbox"
              checked={onlyActive}
              onChange={(e) => setOnlyActive(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-teal-600 focus:ring-teal-500"
            />
            فقط فعال‌ها
          </label>
          <Button variant="primary" size="sm" onClick={openCreate}>
            <Plus className="h-4 w-4" />
            دسته جدید
          </Button>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-24 text-slate-500">
          <Loader2 className="h-6 w-6 animate-spin" />
        </div>
      ) : primaries.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-slate-500">
          دسته‌بندی‌ای یافت نشد.
        </div>
      ) : (
        <div className="space-y-4">
          {primaries.map((primary) => {
            const children = (primary.children ?? []).filter((c) => !onlyActive || c.isActive);
            return (
              <div key={primary.id} className="rounded-2xl border border-slate-200 bg-white shadow-sm">
                <div className="flex flex-col gap-3 border-b border-slate-100 p-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex flex-wrap items-center gap-2">
                    <FolderTree className="h-5 w-5 text-teal-600" />
                    <span className="font-bold text-slate-800">{primary.title}</span>
                    <span className="font-mono text-xs text-slate-400">{primary.slug}</span>
                    {primary.adType != null ? (
                      <span className="inline-flex items-center rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-xs text-slate-600">
                        {AdTypeLabels[primary.adType]}
                      </span>
                    ) : null}
                    {!primary.isActive ? (
                      <span className="inline-flex items-center rounded-full border border-rose-200 bg-rose-50 px-2 py-0.5 text-xs text-rose-600">
                        غیرفعال
                      </span>
                    ) : null}
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="inline-flex items-center rounded-full border border-teal-200 bg-teal-50 px-2.5 py-0.5 text-xs font-bold text-teal-700">
                      {formatFaNumber(primary.activeListingCount)} آگهی
                    </span>
                    {renderActions(primary)}
                  </div>
                </div>
                <div className="divide-y divide-slate-100">
                  {children.length === 0 ? (
                    <p className="px-4 py-3 text-sm text-slate-400">زیردسته‌ای وجود ندارد.</p>
                  ) : (
                    children.map((child) => (
                      <div
                        key={child.id}
                        className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div className="flex flex-wrap items-center gap-2">
                          <ListTree className="h-4 w-4 text-slate-400" />
                          <span className="text-sm text-slate-700">{child.title}</span>
                          <span className="font-mono text-xs text-slate-400">{child.slug}</span>
                          {!child.isActive ? (
                            <span className="inline-flex items-center rounded-full border border-rose-200 bg-rose-50 px-2 py-0.5 text-xs text-rose-600">
                              غیرفعال
                            </span>
                          ) : null}
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="text-xs text-slate-500">
                            {formatFaNumber(child.activeListingCount)} آگهی
                          </span>
                          {renderActions(child)}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {modalOpen ? (
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-900/50 p-4">
          <div className="my-8 w-full max-w-2xl rounded-2xl bg-white p-5 shadow-xl" dir="rtl">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="font-bold text-slate-800">{editing ? 'ویرایش دسته‌بندی' : 'دسته‌بندی جدید'}</h3>
              <button
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
                title="بستن"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-sm text-slate-600">عنوان *</label>
                <input
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  className={INPUT_CLASS}
                  placeholder="عنوان دسته‌بندی"
                />
              </div>
              <div>
                <label className="mb-1 block text-sm text-slate-600">نامک (Slug) *</label>
                <input
                  value={form.slug}
                  onChange={(e) => setForm({ ...form, slug: e.target.value })}
                  className={INPUT_CLASS}
                  placeholder="category-slug"
                  dir="ltr"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-sm text-slate-600">توضیحات</label>
                <textarea
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  rows={2}
                  className={INPUT_CLASS}
                  placeholder="توضیح اختیاری..."
                />
              </div>
              <div>
                <label className="mb-1 block text-sm text-slate-600">نام آیکن</label>
                <input
                  value={form.iconName}
                  onChange={(e) => setForm({ ...form, iconName: e.target.value })}
                  className={INPUT_CLASS}
                  placeholder="مثلاً heart"
                  dir="ltr"
                />
              </div>
              <div>
                <label className="mb-1 block text-sm text-slate-600">دسته والد</label>
                <select
                  value={form.parentId}
                  onChange={(e) => setForm({ ...form, parentId: e.target.value })}
                  className={INPUT_CLASS}
                >
                  <option value="">بدون والد</option>
                  {parentOptions.map((o) => (
                    <option key={o.id} value={o.id} disabled={editing?.id === o.id}>
                      {o.title}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-sm text-slate-600">نوع آگهی</label>
                <select
                  value={form.adType}
                  onChange={(e) => setForm({ ...form, adType: e.target.value })}
                  className={INPUT_CLASS}
                >
                  <option value="">بدون نوع</option>
                  {AD_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {AdTypeLabels[t]}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-sm text-slate-600">ترتیب نمایش</label>
                <input
                  type="number"
                  value={form.displayOrder}
                  onChange={(e) => setForm({ ...form, displayOrder: Number(e.target.value) })}
                  className={INPUT_CLASS}
                  dir="ltr"
                />
              </div>
              <div>
                <label className="mb-1 block text-sm text-slate-600">عنوان متا (SEO)</label>
                <input
                  value={form.metaTitle}
                  onChange={(e) => setForm({ ...form, metaTitle: e.target.value })}
                  className={INPUT_CLASS}
                  placeholder="عنوان متا..."
                />
              </div>
              <div>
                <label className="mb-1 block text-sm text-slate-600">توضیحات متا (SEO)</label>
                <input
                  value={form.metaDescription}
                  onChange={(e) => setForm({ ...form, metaDescription: e.target.value })}
                  className={INPUT_CLASS}
                  placeholder="توضیح متا..."
                />
              </div>
              <div className="flex items-center gap-6 sm:col-span-2">
                <label className="flex items-center gap-2 text-sm text-slate-600">
                  <input
                    type="checkbox"
                    checked={form.isPrimary}
                    onChange={(e) => setForm({ ...form, isPrimary: e.target.checked })}
                    className="h-4 w-4 rounded border-slate-300 text-teal-600 focus:ring-teal-500"
                  />
                  دسته اصلی
                </label>
                <label className="flex items-center gap-2 text-sm text-slate-600">
                  <input
                    type="checkbox"
                    checked={form.isActive}
                    onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
                    className="h-4 w-4 rounded border-slate-300 text-teal-600 focus:ring-teal-500"
                  />
                  فعال
                </label>
              </div>
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <Button variant="ghost" size="sm" onClick={() => setModalOpen(false)}>
                انصراف
              </Button>
              <Button variant="primary" size="sm" disabled={saving} onClick={handleSubmit}>
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                ذخیره
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
