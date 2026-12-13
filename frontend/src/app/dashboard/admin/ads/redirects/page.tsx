'use client';

import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { ArrowLeftRight, Loader2, Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { seoAdminService } from '@/services/seo-admin.service';
import { SeoRedirectDto } from '@/types/seo';
import { formatFaNumber } from '@/lib/ads';

const INPUT_CLASS =
  'w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-teal-400 focus:outline-none';

const STATUS_OPTIONS = [
  { value: 301, label: '301 — انتقال دائمی' },
  { value: 302, label: '302 — انتقال موقت' },
  { value: 308, label: '308 — انتقال دائمی (حفظ متد)' },
];

interface FormState {
  fromPath: string;
  toPath: string;
  statusCode: number;
  isActive: boolean;
  notes: string;
}

const EMPTY_FORM: FormState = {
  fromPath: '',
  toPath: '',
  statusCode: 301,
  isActive: true,
  notes: '',
};

export default function AdRedirectsPage() {
  const [items, setItems] = useState<SeoRedirectDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<SeoRedirectDto | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<number | null>(null);

  const loadData = useCallback(async (term?: string) => {
    setLoading(true);
    try {
      const data = await seoAdminService.getRedirects({ search: term?.trim() || undefined });
      setItems(data);
    } catch (e) {
      console.error(e);
      toast.error('دریافت ریدایرکت‌ها انجام نشد');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const openCreate = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setModalOpen(true);
  };

  const openEdit = (item: SeoRedirectDto) => {
    setEditing(item);
    setForm({
      fromPath: item.fromPath,
      toPath: item.toPath,
      statusCode: item.statusCode,
      isActive: item.isActive,
      notes: item.notes ?? '',
    });
    setModalOpen(true);
  };

  const handleSubmit = async () => {
    if (!form.fromPath.trim() || !form.toPath.trim()) {
      toast.error('مسیر مبدأ و مقصد الزامی است');
      return;
    }
    const payload = {
      fromPath: form.fromPath.trim(),
      toPath: form.toPath.trim(),
      statusCode: form.statusCode,
      isActive: form.isActive,
      notes: form.notes.trim() || null,
    };
    setSaving(true);
    try {
      if (editing) {
        await seoAdminService.updateRedirect(editing.id, payload);
        toast.success('ریدایرکت ویرایش شد');
      } else {
        await seoAdminService.createRedirect(payload);
        toast.success('ریدایرکت ایجاد شد');
      }
      setModalOpen(false);
      await loadData(search);
    } catch (e) {
      console.error(e);
      toast.error('ذخیره ریدایرکت انجام نشد');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (item: SeoRedirectDto) => {
    if (!window.confirm(`حذف ریدایرکت «${item.fromPath}»؟`)) return;
    setBusyId(item.id);
    try {
      await seoAdminService.deleteRedirect(item.id);
      setItems((prev) => prev.filter((r) => r.id !== item.id));
      toast.success('ریدایرکت حذف شد');
    } catch (e) {
      console.error(e);
      toast.error('حذف ریدایرکت انجام نشد');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6" dir="rtl">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">ریدایرکت‌های داخلی</h1>
          <p className="mt-1 text-sm text-slate-500">
            مدیریت انتقال آدرس صفحات داخلی (۳۰۱/۳۰۲/۳۰۸) برای حفظ سئو هنگام تغییر نامک آگهی‌ها و دسته‌ها.
          </p>
        </div>
        <Button variant="primary" size="sm" onClick={openCreate}>
          <Plus className="h-4 w-4" />
          ریدایرکت جدید
        </Button>
      </div>

      <div className="flex gap-2">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') void loadData(search);
            }}
            placeholder="جست‌وجوی مسیر مبدأ یا مقصد..."
            className={`${INPUT_CLASS} pr-9`}
          />
        </div>
        <Button variant="outline" size="sm" onClick={() => void loadData(search)}>
          جست‌وجو
        </Button>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-24 text-slate-500">
          <Loader2 className="h-6 w-6 animate-spin" />
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white py-20 text-center">
          <ArrowLeftRight className="mx-auto h-8 w-8 text-slate-300" />
          <p className="mt-3 text-base font-bold text-slate-600">ریدایرکتی ثبت نشده است</p>
          <p className="mt-1 text-sm text-slate-400">برای انتقال آدرس قدیمی به آدرس جدید، یک قاعده بسازید.</p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
          <table className="w-full text-right text-sm">
            <thead className="bg-slate-50 text-xs text-slate-500">
              <tr>
                <th className="px-4 py-3 font-bold">از مسیر</th>
                <th className="px-4 py-3 font-bold">به مسیر</th>
                <th className="px-4 py-3 font-bold">کد</th>
                <th className="px-4 py-3 font-bold">وضعیت</th>
                <th className="px-4 py-3 font-bold">بازدید</th>
                <th className="px-4 py-3 font-bold">عملیات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {items.map((item) => (
                <tr key={item.id} className="hover:bg-slate-50/60">
                  <td className="px-4 py-3 font-mono text-xs text-slate-700" dir="ltr">
                    {item.fromPath}
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-slate-700" dir="ltr">
                    {item.toPath}
                  </td>
                  <td className="px-4 py-3">
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-bold text-slate-600">
                      {item.statusCode}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs font-bold ${
                        item.isActive ? 'bg-emerald-50 text-emerald-600' : 'bg-slate-100 text-slate-500'
                      }`}
                    >
                      {item.isActive ? 'فعال' : 'غیرفعال'}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-500">{formatFaNumber(item.hits)}</td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEdit(item)}
                        className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
                        title="ویرایش"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(item)}
                        disabled={busyId === item.id}
                        className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50 disabled:opacity-50"
                        title="حذف"
                      >
                        {busyId === item.id ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <Trash2 className="h-4 w-4" />
                        )}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="my-8 w-full max-w-lg rounded-2xl bg-white p-5 shadow-xl" dir="rtl">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900">
                {editing ? 'ویرایش ریدایرکت' : 'ریدایرکت جدید'}
              </h3>
              <button type="button" onClick={() => setModalOpen(false)} className="rounded-lg p-1.5 hover:bg-slate-100">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="mb-1 block text-sm text-slate-600">مسیر مبدأ</label>
                <input
                  value={form.fromPath}
                  onChange={(e) => setForm({ ...form, fromPath: e.target.value })}
                  className={INPUT_CLASS}
                  placeholder="/ads/old-slug"
                  dir="ltr"
                />
                <p className="mt-1 text-xs text-slate-400">با اسلش ابتدایی، بدون دامنه و بدون پارامتر.</p>
              </div>
              <div>
                <label className="mb-1 block text-sm text-slate-600">مسیر مقصد</label>
                <input
                  value={form.toPath}
                  onChange={(e) => setForm({ ...form, toPath: e.target.value })}
                  className={INPUT_CLASS}
                  placeholder="/ads/new-slug"
                  dir="ltr"
                />
              </div>
              <div>
                <label className="mb-1 block text-sm text-slate-600">کد وضعیت</label>
                <select
                  value={form.statusCode}
                  onChange={(e) => setForm({ ...form, statusCode: Number(e.target.value) })}
                  className={INPUT_CLASS}
                >
                  {STATUS_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-sm text-slate-600">یادداشت (اختیاری)</label>
                <textarea
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  rows={2}
                  className={INPUT_CLASS}
                />
              </div>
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

            <div className="mt-5 flex justify-end gap-2">
              <Button variant="outline" size="sm" onClick={() => setModalOpen(false)} disabled={saving}>
                انصراف
              </Button>
              <Button variant="primary" size="sm" onClick={handleSubmit} disabled={saving}>
                {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                ذخیره
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
