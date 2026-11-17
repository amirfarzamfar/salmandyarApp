'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { toast } from 'react-hot-toast';
import { ShieldCheck, Plus, Pencil, Trash2, Loader2, X, AlertTriangle } from 'lucide-react';
import mediaApi, { type MediaUploadPolicyItem, type MediaCategoryItem } from '@/lib/media-api';
import { Button } from '@/components/ui/Button';
import { useMediaConfirm } from '@/components/media/MediaConfirm';

type ApiError = { response?: { data?: { message?: string } }; message?: string };
const errMsg = (e: unknown, f: string) => (e as ApiError)?.response?.data?.message ?? (e as ApiError)?.message ?? f;

const retentionOptions = [
  { value: 'None', label: 'بدون انقضا' },
  { value: 'Days30', label: '۳۰ روز' },
  { value: 'Days90', label: '۹۰ روز' },
  { value: 'Years1', label: '۱ سال' },
  { value: 'Permanent', label: 'دائمی' },
];

interface FormState {
  code: string; name: string; scope: string; allowedRoles: string;
  allowedExtensions: string; allowedMimeTypes: string; maxSizeKb: number;
  minWidth: string; maxWidth: string; minHeight: string; maxHeight: string;
  maxFilesPerRequest: number; allowMultiple: boolean; requireApproval: boolean;
  defaultCategoryId: string; defaultAccessLevel: string; storageTarget: string;
  retentionPolicy: string; isActive: boolean;
}
const emptyForm: FormState = {
  code: '', name: '', scope: 'cms', allowedRoles: 'Admin,SuperAdmin',
  allowedExtensions: '.jpg,.jpeg,.png,.webp', allowedMimeTypes: 'image/jpeg,image/png,image/webp',
  maxSizeKb: 800, minWidth: '', maxWidth: '', minHeight: '', maxHeight: '',
  maxFilesPerRequest: 1, allowMultiple: false, requireApproval: false,
  defaultCategoryId: '', defaultAccessLevel: 'Public', storageTarget: 'uploads',
  retentionPolicy: 'None', isActive: true,
};

export default function MediaPoliciesPage() {
  const confirm = useMediaConfirm();
  const [items, setItems] = useState<MediaUploadPolicyItem[]>([]);
  const [categories, setCategories] = useState<MediaCategoryItem[]>([]);
  const [hardCapKb, setHardCapKb] = useState(800);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [saving, setSaving] = useState(false);

  const load = useCallback(() => {
    return Promise.resolve()
      .then(() => { setLoading(true); return mediaApi.policies(); })
      .then((data) => {
        setItems(Array.isArray(data.items) ? data.items : []);
        if (data.hardCapKb) setHardCapKb(data.hardCapKb);
      })
      .catch((e) => { toast.error(errMsg(e, 'خطا در دریافت قوانین')); setItems([]); })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    void load();
    mediaApi.categories().then((c) => setCategories(Array.isArray(c) ? c : [])).catch(() => setCategories([]));
  }, [load]);

  const openCreate = () => { setEditingId(null); setForm({ ...emptyForm, maxSizeKb: hardCapKb }); setModalOpen(true); };

  const openEdit = (p: MediaUploadPolicyItem) => {
    setEditingId(p.id);
    setForm({
      code: p.code, name: p.name, scope: p.scope, allowedRoles: p.allowedRoles,
      allowedExtensions: p.allowedExtensions, allowedMimeTypes: p.allowedMimeTypes,
      maxSizeKb: p.maxSizeKb, minWidth: p.minWidth?.toString() ?? '', maxWidth: p.maxWidth?.toString() ?? '',
      minHeight: p.minHeight?.toString() ?? '', maxHeight: p.maxHeight?.toString() ?? '',
      maxFilesPerRequest: p.maxFilesPerRequest, allowMultiple: p.allowMultiple,
      requireApproval: p.requireApproval, defaultCategoryId: p.defaultCategoryId ?? '',
      defaultAccessLevel: p.defaultAccessLevel, storageTarget: p.storageTarget,
      retentionPolicy: p.retentionPolicy, isActive: p.isActive,
    });
    setModalOpen(true);
  };

  const num = (v: string) => (v.trim() === '' ? null : Number(v));

  const save = async () => {
    if (!editingId && !form.code.trim()) { toast.error('کد قانون الزامی است'); return; }
    if (!form.name.trim()) { toast.error('نام الزامی است'); return; }
    if (form.maxSizeKb > hardCapKb) { toast.error(`سقف حجم نمی‌تواند از ${hardCapKb} کیلوبایت بیشتر باشد`); return; }
    setSaving(true);
    try {
      const payload = {
        code: form.code.trim() || undefined,
        name: form.name.trim(), scope: form.scope, allowedRoles: form.allowedRoles,
        allowedExtensions: form.allowedExtensions, allowedMimeTypes: form.allowedMimeTypes,
        maxSizeBytes: Math.min(Number(form.maxSizeKb), hardCapKb) * 1024,
        minWidth: num(form.minWidth), maxWidth: num(form.maxWidth),
        minHeight: num(form.minHeight), maxHeight: num(form.maxHeight),
        maxFilesPerRequest: Number(form.maxFilesPerRequest) || 1,
        allowMultiple: form.allowMultiple, requireApproval: form.requireApproval,
        defaultCategoryId: form.defaultCategoryId || null,
        defaultAccessLevel: form.defaultAccessLevel, storageTarget: form.storageTarget,
        retentionPolicy: form.retentionPolicy, isActive: form.isActive,
      };
      if (editingId) await mediaApi.updatePolicy(editingId, payload);
      else await mediaApi.createPolicy(payload);
      toast.success(editingId ? 'به‌روزرسانی شد' : 'ایجاد شد');
      setModalOpen(false);
      await load();
    } catch (e) {
      toast.error(errMsg(e, 'خطا در ذخیره'));
    } finally {
      setSaving(false);
    }
  };

  const remove = async (p: MediaUploadPolicyItem) => {
    const ok = await confirm({
      title: 'حذف قانون آپلود؟',
      description: `قانون «${p.name}» حذف می‌شود.`,
      confirmText: 'حذف',
      tone: 'danger',
    });
    if (!ok) return;
    try {
      await mediaApi.deletePolicy(p.id);
      toast.success('حذف شد');
      await load();
    } catch (e) {
      toast.error(errMsg(e, 'خطا در حذف'));
    }
  };

  return (
    <div className="space-y-5">
      <div className="overflow-hidden rounded-3xl border border-slate-200 bg-gradient-to-l from-teal-50 via-white to-white p-4 shadow-sm sm:p-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-teal-600 text-white shadow-md shadow-teal-600/20">
              <ShieldCheck className="h-6 w-6" />
            </span>
            <div>
              <div className="flex items-center gap-2">
                <Link href="/dashboard/admin/content/media" className="text-xs font-medium text-teal-600 hover:underline">مدیریت رسانه‌ها</Link>
                <span className="text-slate-300">/</span>
                <h1 className="text-lg font-black text-slate-900 sm:text-xl">قوانین آپلود</h1>
              </div>
              <p className="mt-1 text-xs text-slate-500">{items.length.toLocaleString('fa-IR')} قانون</p>
            </div>
          </div>
          <Button size="sm" onClick={openCreate}><Plus className="h-4 w-4" /> قانون جدید</Button>
        </div>
      </div>

      <div className="flex items-center gap-2 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
        <AlertTriangle className="h-4 w-4" />
        سقف سخت حجم هر فایل در کل سیستم {hardCapKb} کیلوبایت است و هیچ قانونی نمی‌تواند از آن فراتر رود.
      </div>

      {loading ? (
        <div className="flex justify-center py-24 text-slate-400"><Loader2 className="h-7 w-7 animate-spin" /></div>
      ) : items.length === 0 ? (
        <div className="flex flex-col items-center rounded-2xl border border-dashed border-slate-200 py-24 text-slate-400">
          <ShieldCheck className="mb-2 h-10 w-10" /><p className="text-sm">قانونی ثبت نشده است</p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <table className="table-grid w-full text-right text-sm">
            <thead className="bg-slate-50 text-xs text-slate-500">
              <tr>
                <th className="px-3 py-3">نام / کد</th>
                <th className="px-3 py-3">حوزه</th>
                <th className="px-3 py-3">پسوندها</th>
                <th className="px-3 py-3">سقف حجم</th>
                <th className="px-3 py-3">تأیید</th>
                <th className="px-3 py-3">دسترسی پیش‌فرض</th>
                <th className="px-3 py-3">وضعیت</th>
                <th className="px-3 py-3">عملیات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {items.map((p) => (
                <tr key={p.id} className="hover:bg-slate-50/60">
                  <td className="px-3 py-2">
                    <div className="font-medium text-slate-700">{p.name}</div>
                    <div className="text-[11px] text-slate-400" dir="ltr">{p.code}</div>
                  </td>
                  <td className="px-3 py-2 text-slate-500">{p.scope}</td>
                  <td className="px-3 py-2 text-xs text-slate-500" dir="ltr">{p.allowedExtensions}</td>
                  <td className="px-3 py-2 text-slate-500">{p.maxSizeKb} KB</td>
                  <td className="px-3 py-2">
                    {p.requireApproval
                      ? <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[11px] text-amber-700">نیازمند</span>
                      : <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] text-emerald-700">خودکار</span>}
                  </td>
                  <td className="px-3 py-2 text-slate-500">{p.defaultAccessLevel === 'Private' ? 'خصوصی' : 'عمومی'}</td>
                  <td className="px-3 py-2">
                    <span className={`rounded-full px-2 py-0.5 text-[11px] ${p.isActive ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}>
                      {p.isActive ? 'فعال' : 'غیرفعال'}
                    </span>
                  </td>
                  <td className="px-3 py-2">
                    <div className="flex items-center gap-1">
                      <button title="ویرایش" onClick={() => openEdit(p)} className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100">
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button title="حذف" onClick={() => remove(p)} className="rounded-lg p-1.5 text-rose-500 hover:bg-rose-50">
                        <Trash2 className="h-3.5 w-3.5" />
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
        <div className="animate-in fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto bg-slate-900/60 p-4 backdrop-blur-sm" dir="rtl">
          <div className="my-8 w-full max-w-2xl rounded-3xl bg-white p-5 shadow-2xl">
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-teal-100 text-teal-600">
                  <ShieldCheck className="h-5 w-5" />
                </span>
                <h3 className="font-black text-slate-800">{editingId ? 'ویرایش قانون آپلود' : 'قانون آپلود جدید'}</h3>
              </div>
              <button onClick={() => setModalOpen(false)} className="rounded-lg p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"><X className="h-5 w-5" /></button>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="نام *"><input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className={inputCls} /></Field>
              <Field label="کد * (فقط ایجاد)">
                <input value={form.code} disabled={!!editingId} onChange={(e) => setForm({ ...form, code: e.target.value })}
                  className={`${inputCls} disabled:bg-slate-50`} dir="ltr" />
              </Field>
              <Field label="حوزه (Scope)"><input value={form.scope} onChange={(e) => setForm({ ...form, scope: e.target.value })} className={inputCls} dir="ltr" /></Field>
              <Field label="نقش‌های مجاز (با کاما)"><input value={form.allowedRoles} onChange={(e) => setForm({ ...form, allowedRoles: e.target.value })} className={inputCls} dir="ltr" /></Field>
              <Field label="پسوندهای مجاز"><input value={form.allowedExtensions} onChange={(e) => setForm({ ...form, allowedExtensions: e.target.value })} className={inputCls} dir="ltr" /></Field>
              <Field label="MIME مجاز"><input value={form.allowedMimeTypes} onChange={(e) => setForm({ ...form, allowedMimeTypes: e.target.value })} className={inputCls} dir="ltr" /></Field>
              <Field label={`حداکثر حجم (KB) — سقف ${hardCapKb}`}>
                <input type="number" min={1} max={hardCapKb} value={form.maxSizeKb}
                  onChange={(e) => setForm({ ...form, maxSizeKb: Number(e.target.value) })} className={inputCls} />
              </Field>
              <Field label="حداکثر تعداد فایل در هر درخواست">
                <input type="number" min={1} value={form.maxFilesPerRequest}
                  onChange={(e) => setForm({ ...form, maxFilesPerRequest: Number(e.target.value) })} className={inputCls} />
              </Field>
              <Field label="حداقل عرض"><input value={form.minWidth} onChange={(e) => setForm({ ...form, minWidth: e.target.value })} className={inputCls} /></Field>
              <Field label="حداکثر عرض"><input value={form.maxWidth} onChange={(e) => setForm({ ...form, maxWidth: e.target.value })} className={inputCls} /></Field>
              <Field label="حداقل ارتفاع"><input value={form.minHeight} onChange={(e) => setForm({ ...form, minHeight: e.target.value })} className={inputCls} /></Field>
              <Field label="حداکثر ارتفاع"><input value={form.maxHeight} onChange={(e) => setForm({ ...form, maxHeight: e.target.value })} className={inputCls} /></Field>
              <Field label="دسته پیش‌فرض">
                <select value={form.defaultCategoryId} onChange={(e) => setForm({ ...form, defaultCategoryId: e.target.value })} className={inputCls}>
                  <option value="">—</option>
                  {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </Field>
              <Field label="سطح دسترسی پیش‌فرض">
                <select value={form.defaultAccessLevel} onChange={(e) => setForm({ ...form, defaultAccessLevel: e.target.value })} className={inputCls}>
                  <option value="Public">عمومی</option>
                  <option value="Private">خصوصی</option>
                </select>
              </Field>
              <Field label="مقصد ذخیره‌سازی">
                <input value={form.storageTarget} onChange={(e) => setForm({ ...form, storageTarget: e.target.value })} className={inputCls} dir="ltr" />
              </Field>
              <Field label="سیاست نگهداری">
                <select value={form.retentionPolicy} onChange={(e) => setForm({ ...form, retentionPolicy: e.target.value })} className={inputCls}>
                  {retentionOptions.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
                </select>
              </Field>
            </div>
            <div className="mt-4 flex flex-wrap gap-4 text-sm text-slate-600">
              <label className="flex items-center gap-2"><input type="checkbox" checked={form.allowMultiple}
                onChange={(e) => setForm({ ...form, allowMultiple: e.target.checked })} /> چندتایی</label>
              <label className="flex items-center gap-2"><input type="checkbox" checked={form.requireApproval}
                onChange={(e) => setForm({ ...form, requireApproval: e.target.checked })} /> نیازمند تأیید</label>
              <label className="flex items-center gap-2"><input type="checkbox" checked={form.isActive}
                onChange={(e) => setForm({ ...form, isActive: e.target.checked })} /> فعال</label>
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

const inputCls = 'w-full rounded-xl border border-gray-200 px-3 py-2 text-sm outline-none transition focus:border-teal-500 focus:ring-2 focus:ring-teal-500/20';

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="mb-1 block text-xs font-medium text-slate-600">{label}</label>
      {children}
    </div>
  );
}
