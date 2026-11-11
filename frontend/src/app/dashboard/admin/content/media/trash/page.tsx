'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { toast } from 'react-hot-toast';
import {
  Search, Loader2, RotateCcw, Trash2, ShieldAlert, Check,
  ChevronRight, ChevronLeft, AlertTriangle,
} from 'lucide-react';
import mediaApi, { type MediaTrashItem } from '@/lib/media-api';
import MediaThumb from '@/components/media/MediaThumb';
import { Button } from '@/components/ui/Button';
import { useUser } from '@/components/auth/UserContext';

type ApiError = { response?: { data?: { message?: string } }; message?: string };
const errMsg = (e: unknown, f: string) => (e as ApiError)?.response?.data?.message ?? (e as ApiError)?.message ?? f;

/** تبدیل زمان ISO به رشتهٔ خوانا برای نمایش فارسی. */
const fmtDate = (v: string | null) => (v ? new Date(v).toLocaleString('fa-IR') : '—');

export default function MediaTrashPage() {
  const { user } = useUser();
  const isSuperAdmin = user?.role === 'SuperAdmin';

  const [items, setItems] = useState<MediaTrashItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [totalSizeKb, setTotalSizeKb] = useState(0);

  const load = useCallback(async (p = 1, q = search) => {
    if (!isSuperAdmin) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await mediaApi.trash({ search: q || undefined, page: p, pageSize: 24 });
      setItems(res.items ?? []);
      setPage(res.page);
      setTotalPages(res.totalPages || 1);
      setTotal(res.total ?? 0);
      setTotalSizeKb(res.totalSizeKb ?? 0);
    } catch (e) {
      toast.error(errMsg(e, 'خطا در دریافت سبد بازیافت'));
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, [isSuperAdmin, search]);

  useEffect(() => {
    if (!isSuperAdmin) return;
    const t = setTimeout(() => void load(1, search), 350);
    return () => clearTimeout(t);
  }, [isSuperAdmin, search, load]);

  const purge = async (item: MediaTrashItem) => {
    if (!isSuperAdmin) return;
    if (!confirm(
      `حذف کامل و بازگشت‌ناپذیر «${item.originalFileName}»؟\n\n` +
      'این عملیات فایل فیزیکی را نیز حذف می‌کند و قابل بازگشت نیست.'
    )) return;

    setBusy(true);
    try {
      const r = await mediaApi.purge(item.id);
      toast.success(r?.message || 'رسانه به‌طور کامل حذف شد');
      await load(page, search);
    } catch (e) {
      toast.error(errMsg(e, 'امکان حذف کامل وجود ندارد'));
    } finally {
      setBusy(false);
    }
  };

  const restore = async (item: MediaTrashItem) => {
    if (!isSuperAdmin) return;
    if (!confirm(`بازیابی «${item.originalFileName}» به کتابخانه رسانه؟`)) return;

    setBusy(true);
    try {
      const r = await mediaApi.restoreDeleted(item.id);
      toast.success(r?.message || 'رسانه بازیابی شد');
      await load(page, search);
    } catch (e) {
      toast.error(errMsg(e, 'خطا در بازیابی'));
    } finally {
      setBusy(false);
    }
  };

  // غیرسوپرادمین: دسترسی به سطل بازیافت مسدود است.
  if (!isSuperAdmin) {
    return (
      <div className="space-y-5">
        <div className="flex items-center gap-2">
          <Link href="/dashboard/admin/content/media" className="text-sm text-teal-600 hover:underline">مدیریت رسانه‌ها</Link>
          <span className="text-slate-300">/</span>
          <h1 className="text-xl font-black text-gray-900">سبد بازیافت</h1>
        </div>
        <div className="flex flex-col items-center rounded-2xl border border-dashed border-slate-200 py-24 text-slate-400">
          <ShieldAlert className="mb-2 h-10 w-10 text-slate-300" />
          <p className="text-sm">دسترسی به سبد بازیافت فقط برای سوپرادمین مجاز است.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <Link href="/dashboard/admin/content/media" className="text-sm text-teal-600 hover:underline">مدیریت رسانه‌ها</Link>
            <span className="text-slate-300">/</span>
            <h1 className="text-xl font-black text-gray-900">سبد بازیافت</h1>
          </div>
          <p className="mt-1 text-xs text-gray-500">رسانه‌های حذف‌شدهٔ نرم — فقط سوپرادمین</p>
        </div>
        <div className="flex items-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-2 text-xs text-slate-500">
          {total} فایل · {(totalSizeKb / 1024).toFixed(1)} MB
        </div>
      </div>

      <div className="flex items-center gap-2 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
        <AlertTriangle className="h-4 w-4" />
        موارد این بخش از سایت پنهان شده‌اند؛ حذف کامل، فایل را برای همیشه پاک می‌کند و بازگشتی ندارد.
      </div>

      <div className="relative">
        <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="جستجو بر اساس نام فایل، عنوان یا آپلودکننده..."
          className="w-full rounded-xl border border-gray-200 bg-white py-2.5 pr-9 pl-3 text-sm outline-none focus:border-teal-500"
        />
      </div>

      {loading ? (
        <div className="flex justify-center py-24 text-slate-400"><Loader2 className="h-7 w-7 animate-spin" /></div>
      ) : items.length === 0 ? (
        <div className="flex flex-col items-center rounded-2xl border border-dashed border-slate-200 py-24 text-slate-400">
          <Check className="mb-2 h-10 w-10 text-emerald-500" />
          <p className="text-sm">{search ? 'موردی با این جستجو یافت نشد' : 'سبد بازیافت خالی است'}</p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <table className="w-full text-right text-sm">
            <thead className="bg-slate-50 text-xs text-slate-500">
              <tr>
                <th className="px-3 py-3">نام</th>
                <th className="px-3 py-3">حجم</th>
                <th className="px-3 py-3">آپلودکننده</th>
                <th className="px-3 py-3">زمان حذف</th>
                <th className="px-3 py-3">عملیات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {items.map((item) => (
                <tr key={item.id} className="hover:bg-slate-50/60">
                  <td className="px-3 py-2">
                    <div className="flex items-center gap-2">
                      <span className="h-10 w-10 shrink-0 overflow-hidden rounded-lg bg-slate-100">
                        <MediaThumb id={item.id} src={item.displayUrl} accessLevel={item.accessLevel} alt={item.originalFileName} />
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-slate-700">{item.title || item.originalFileName}</p>
                        <p className="truncate text-[11px] text-slate-400" dir="ltr">{item.mimeType}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-3 py-2 text-slate-500">{item.sizeKb} KB</td>
                  <td className="px-3 py-2 text-slate-500">{item.uploadedByName ?? '—'}</td>
                  <td className="px-3 py-2 text-slate-500">{fmtDate(item.deletedAt)}</td>
                  <td className="px-3 py-2">
                    <div className="flex items-center gap-2">
                      <Button size="sm" variant="outline" onClick={() => restore(item)} disabled={busy}>
                        <RotateCcw className="h-3.5 w-3.5" /> بازیابی
                      </Button>
                      <Button size="sm" variant="danger" onClick={() => purge(item)} disabled={busy}>
                        <Trash2 className="h-3.5 w-3.5" /> حذف کامل
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-2 text-sm">
          <button disabled={page <= 1} onClick={() => load(page - 1, search)}
            className="rounded-lg border border-slate-200 px-3 py-1.5 disabled:opacity-40">
            <ChevronRight className="h-4 w-4" />
          </button>
          <span className="text-slate-500">صفحه {page} از {totalPages}</span>
          <button disabled={page >= totalPages} onClick={() => load(page + 1, search)}
            className="rounded-lg border border-slate-200 px-3 py-1.5 disabled:opacity-40">
            <ChevronLeft className="h-4 w-4" />
          </button>
        </div>
      )}
    </div>
  );
}
