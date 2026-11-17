'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { toast } from 'react-hot-toast';
import { ScrollText, Loader2, ChevronLeft, ChevronRight } from 'lucide-react';
import mediaApi, { type MediaLogItem } from '@/lib/media-api';

type ApiError = { response?: { data?: { message?: string } }; message?: string };
const errMsg = (e: unknown, f: string) => (e as ApiError)?.response?.data?.message ?? (e as ApiError)?.message ?? f;

const actionLabels: Record<string, string> = {
  Upload: 'آپلود', Update: 'ویرایش', Delete: 'حذف', Approve: 'تأیید', Reject: 'رد',
  Replace: 'جایگزینی', Download: 'دانلود', Access: 'دسترسی', CategoryChange: 'تغییر دسته',
  Archive: 'آرشیو', Restore: 'بازیابی', PolicyCreate: 'ایجاد قانون', PolicyUpdate: 'ویرایش قانون',
  PolicyDelete: 'حذف قانون', CategoryCreate: 'ایجاد دسته', CategoryUpdate: 'ویرایش دسته',
  CategoryDelete: 'حذف دسته', UsageLink: 'ثبت استفاده', UsageUnlink: 'حذف استفاده', TagChange: 'تغییر برچسب',
};

const actionColors: Record<string, string> = {
  Upload: 'bg-teal-50 text-teal-700',
  Delete: 'bg-rose-50 text-rose-700',
  Approve: 'bg-emerald-50 text-emerald-700',
  Reject: 'bg-rose-50 text-rose-700',
  Restore: 'bg-blue-50 text-blue-700',
  Archive: 'bg-slate-100 text-slate-600',
};

export default function MediaLogsPage() {
  const [items, setItems] = useState<MediaLogItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [action, setAction] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  const load = useCallback((p = 1) => {
    return Promise.resolve()
      .then(() => { setLoading(true); return mediaApi.logs({ action: action || undefined, page: p, pageSize: 30 }); })
      .then((res) => {
        setItems(res.items ?? []);
        setPage(res.page);
        setTotalPages(res.totalPages || 1);
      })
      .catch((e) => { toast.error(errMsg(e, 'خطا در دریافت لاگ‌ها')); setItems([]); })
      .finally(() => setLoading(false));
  }, [action]);

  useEffect(() => { void load(1); }, [load]);

  return (
    <div className="space-y-5">
      <div className="overflow-hidden rounded-3xl border border-slate-200 bg-gradient-to-l from-slate-100 via-white to-white p-4 shadow-sm sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-slate-700 text-white shadow-md shadow-slate-700/20">
              <ScrollText className="h-6 w-6" />
            </span>
            <div>
              <div className="flex items-center gap-2">
                <Link href="/dashboard/admin/content/media" className="text-xs font-medium text-teal-600 hover:underline">مدیریت رسانه‌ها</Link>
                <span className="text-slate-300">/</span>
                <h1 className="text-lg font-black text-gray-900 sm:text-xl">لاگ فعالیت</h1>
              </div>
              <p className="mt-1 text-xs text-gray-500">ثبت تمام عملیات روی رسانه‌ها</p>
            </div>
          </div>
          <select value={action} onChange={(e) => setAction(e.target.value)}
            className="w-full rounded-xl border border-gray-200 py-2.5 px-3 text-sm outline-none transition focus:border-teal-500 focus:ring-2 focus:ring-teal-500/20 sm:w-auto">
            <option value="">همه عملیات</option>
            {Object.entries(actionLabels).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </div>
      </div>

      {loading ? (
        <div className="flex justify-center py-24 text-slate-400"><Loader2 className="h-7 w-7 animate-spin" /></div>
      ) : items.length === 0 ? (
        <div className="flex flex-col items-center rounded-2xl border border-dashed border-slate-200 py-24 text-slate-400">
          <ScrollText className="mb-2 h-10 w-10" /><p className="text-sm">لاگی ثبت نشده است</p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
          <table className="table-grid w-full min-w-[640px] text-right text-sm">
            <thead className="bg-slate-50 text-xs text-slate-500">
              <tr>
                <th className="px-3 py-3">عملیات</th>
                <th className="px-3 py-3">کاربر</th>
                <th className="px-3 py-3">نتیجه</th>
                <th className="px-3 py-3">زمان</th>
                <th className="px-3 py-3">توضیح</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {items.map((l) => (
                <tr key={l.id} className="hover:bg-slate-50/60">
                  <td className="px-3 py-2">
                    <span className={`rounded-full px-2 py-0.5 text-[11px] ${actionColors[l.action] ?? 'bg-slate-100 text-slate-600'}`}>
                      {actionLabels[l.action] ?? l.action}
                    </span>
                  </td>
                  <td className="px-3 py-2 text-slate-600">{l.userName ?? 'سیستم'}</td>
                  <td className="px-3 py-2">
                    <span className={`text-[11px] ${l.result === 'Success' ? 'text-emerald-600' : 'text-rose-600'}`}>
                      {l.result === 'Success' ? 'موفق' : 'ناموفق'}
                    </span>
                  </td>
                  <td className="px-3 py-2 text-xs text-slate-400" dir="ltr">
                    {new Date(l.occurredAt).toLocaleString('fa-IR')}
                  </td>
                  <td className="px-3 py-2 text-xs text-slate-500">{l.reason ?? '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-2 text-sm">
          <button disabled={page <= 1} onClick={() => load(page - 1)} className="rounded-lg border border-slate-200 px-3 py-1.5 disabled:opacity-40">
            <ChevronRight className="h-4 w-4" />
          </button>
          <span className="text-slate-500">صفحه {page} از {totalPages}</span>
          <button disabled={page >= totalPages} onClick={() => load(page + 1)} className="rounded-lg border border-slate-200 px-3 py-1.5 disabled:opacity-40">
            <ChevronLeft className="h-4 w-4" />
          </button>
        </div>
      )}
    </div>
  );
}
