'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { toast } from 'react-hot-toast';
import { Lock, Loader2, Save, ShieldCheck } from 'lucide-react';
import mediaApi, { type MediaAccessPolicyItem } from '@/lib/media-api';
import { Button } from '@/components/ui/Button';

type ApiError = { response?: { data?: { message?: string } }; message?: string };
const errMsg = (e: unknown, f: string) => (e as ApiError)?.response?.data?.message ?? (e as ApiError)?.message ?? f;

const permissions: { key: keyof MediaAccessPolicyItem; label: string }[] = [
  { key: 'canView', label: 'مشاهده' },
  { key: 'canUpload', label: 'آپلود' },
  { key: 'canEdit', label: 'ویرایش' },
  { key: 'canDelete', label: 'حذف' },
  { key: 'canApprove', label: 'تأیید' },
  { key: 'canManagePolicies', label: 'مدیریت قوانین' },
  { key: 'canManageCategories', label: 'مدیریت دسته‌ها' },
  { key: 'canViewLogs', label: 'مشاهده لاگ' },
  { key: 'canViewStorage', label: 'مشاهده فضا' },
];

const scopeLabels: Record<string, string> = {
  All: 'همه', Own: 'خود', AssignedCases: 'موارد واگذارشده', PublicOnly: 'فقط عمومی', ContentOnly: 'فقط محتوا',
};

export default function MediaAccessPage() {
  const [items, setItems] = useState<MediaAccessPolicyItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [dirty, setDirty] = useState<Record<string, MediaAccessPolicyItem>>({});

  const load = useCallback(() => {
    return Promise.resolve()
      .then(() => { setLoading(true); return mediaApi.accessPolicies(); })
      .then((data) => { setItems(Array.isArray(data) ? data : []); setDirty({}); })
      .catch((e) => { toast.error(errMsg(e, 'خطا در دریافت سیاست‌ها')); setItems([]); })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => { void load(); }, [load]);

  const current = (p: MediaAccessPolicyItem) => dirty[p.id] ?? p;

  const toggleField = (p: MediaAccessPolicyItem, key: keyof MediaAccessPolicyItem) => {
    const base = current(p);
    const next = { ...base, [key]: !base[key] } as MediaAccessPolicyItem;
    setDirty((d) => ({ ...d, [p.id]: next }));
  };

  const setScope = (p: MediaAccessPolicyItem, scope: string) => {
    const next = { ...current(p), scope } as MediaAccessPolicyItem;
    setDirty((d) => ({ ...d, [p.id]: next }));
  };

  const isDirty = (id: string) => Boolean(dirty[id]);

  const save = async (p: MediaAccessPolicyItem) => {
    const c = current(p);
    setSavingId(p.id);
    try {
      await mediaApi.updateAccessPolicy(p.id, {
        canView: c.canView, canUpload: c.canUpload, canEdit: c.canEdit, canDelete: c.canDelete,
        canApprove: c.canApprove, canManagePolicies: c.canManagePolicies,
        canManageCategories: c.canManageCategories, canViewLogs: c.canViewLogs,
        canViewStorage: c.canViewStorage, scope: c.scope, isActive: c.isActive,
      });
      toast.success(`دسترسی «${p.roleName}» ذخیره شد`);
      setDirty((d) => { const n = { ...d }; delete n[p.id]; return n; });
    } catch (e) {
      toast.error(errMsg(e, 'خطا در ذخیره'));
    } finally {
      setSavingId(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="overflow-hidden rounded-3xl border border-slate-200 bg-gradient-to-l from-teal-50 via-white to-white p-4 shadow-sm sm:p-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-teal-600 text-white shadow-md shadow-teal-600/20">
              <Lock className="h-6 w-6" />
            </span>
            <div>
              <div className="flex items-center gap-2">
                <Link href="/dashboard/admin/content/media" className="text-xs font-medium text-teal-600 hover:underline">مدیریت رسانه‌ها</Link>
                <span className="text-slate-300">/</span>
                <h1 className="text-lg font-black text-slate-900 sm:text-xl">کنترل دسترسی نقش‌محور</h1>
              </div>
              <p className="mt-1 text-xs text-slate-500">مجوزهای هر نقش بر اساس مجوزهای موجود سیستم</p>
            </div>
          </div>
          <div className="hidden items-center gap-2 self-start rounded-full bg-teal-50 px-3 py-1.5 text-xs font-bold text-teal-700 sm:flex">
            <ShieldCheck className="h-4 w-4" /> بازاستفاده از نقش‌های سیستم
          </div>
        </div>
      </div>

      {loading ? (
        <div className="flex justify-center py-24 text-slate-400"><Loader2 className="h-7 w-7 animate-spin" /></div>
      ) : items.length === 0 ? (
        <div className="flex flex-col items-center rounded-2xl border border-dashed border-slate-200 py-24 text-slate-400">
          <Lock className="mb-2 h-10 w-10" /><p className="text-sm">سیاست دسترسی‌ای ثبت نشده است</p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
          <table className="table-grid w-full min-w-[900px] text-right text-sm">
            <thead className="bg-slate-50 text-xs text-slate-500">
              <tr>
                <th className="px-3 py-3">نقش</th>
                {permissions.map((pm) => <th key={pm.key} className="px-2 py-3 text-center">{pm.label}</th>)}
                <th className="px-3 py-3 text-center">حوزه</th>
                <th className="px-3 py-3"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {items.map((p) => {
                const c = current(p);
                return (
                  <tr key={p.id} className={isDirty(p.id) ? 'bg-amber-50/50' : 'hover:bg-slate-50/60'}>
                    <td className="px-3 py-2">
                      <div className="font-medium text-slate-700">{p.roleName}</div>
                      {!p.isActive && <span className="text-[10px] text-slate-400">غیرفعال</span>}
                    </td>
                    {permissions.map((pm) => (
                      <td key={pm.key} className="px-2 py-2 text-center">
                        <input type="checkbox" checked={Boolean(c[pm.key])} onChange={() => toggleField(p, pm.key)}
                          className="h-4 w-4 accent-teal-600" />
                      </td>
                    ))}
                    <td className="px-3 py-2 text-center">
                      <select value={c.scope} onChange={(e) => setScope(p, e.target.value)}
                        className="rounded-lg border border-gray-200 px-2 py-1 text-xs outline-none focus:border-teal-500">
                        {Object.entries(scopeLabels).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                      </select>
                    </td>
                    <td className="px-3 py-2">
                      {isDirty(p.id) && (
                        <Button size="sm" onClick={() => save(p)} disabled={savingId === p.id}>
                          {savingId === p.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
                          ذخیره
                        </Button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
