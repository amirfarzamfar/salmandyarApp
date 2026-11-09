'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { toast } from 'react-hot-toast';
import { Copy, Loader2, Check, AlertTriangle } from 'lucide-react';
import mediaApi from '@/lib/media-api';
import MediaThumb from '@/components/media/MediaThumb';

type ApiError = { response?: { data?: { message?: string } }; message?: string };
const errMsg = (e: unknown, f: string) => (e as ApiError)?.response?.data?.message ?? (e as ApiError)?.message ?? f;

interface DupFile { id: string; originalFileName: string; sizeBytes: number; accessLevel: string; uploadedAt: string; displayUrl: string | null }
interface DupGroup { hash: string; count: number; totalSizeBytes: number; files: DupFile[] }

export default function MediaDuplicatesPage() {
  const [groups, setGroups] = useState<DupGroup[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(() => {
    return Promise.resolve()
      .then(() => { setLoading(true); return mediaApi.duplicates(); })
      .then((data) => { setGroups(Array.isArray(data) ? data : []); })
      .catch((e) => { toast.error(errMsg(e, 'خطا در دریافت تصاویر تکراری')); setGroups([]); })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => { void load(); }, [load]);

  const totalWasted = groups.reduce((sum, g) => {
    const sizes = g.files.map((f) => f.sizeBytes).sort((a, b) => b - a);
    // حجم اتلاف‌شده = مجموع minus بزرگ‌ترین نسخه
    const groupTotal = sizes.reduce((a, b) => a + b, 0);
    return sum + (groupTotal - (sizes[0] ?? 0));
  }, 0);

  return (
    <div className="space-y-5">
      <div>
        <div className="flex items-center gap-2">
          <Link href="/dashboard/admin/content/media" className="text-sm text-teal-600 hover:underline">مدیریت رسانه‌ها</Link>
          <span className="text-slate-300">/</span>
          <h1 className="text-xl font-black text-gray-900">تصاویر تکراری</h1>
        </div>
        <p className="mt-1 text-xs text-gray-500">شناسایی فایل‌های یکسان بر اساس هش SHA-256</p>
      </div>

      {groups.length > 0 && (
        <div className="flex items-center gap-2 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          <AlertTriangle className="h-4 w-4" />
          {groups.length} گروه تکراری · حجم قابل آزادسازی حدود {(totalWasted / 1024).toFixed(0)} KB
        </div>
      )}

      {loading ? (
        <div className="flex justify-center py-24 text-slate-400"><Loader2 className="h-7 w-7 animate-spin" /></div>
      ) : groups.length === 0 ? (
        <div className="flex flex-col items-center rounded-2xl border border-dashed border-slate-200 py-24 text-slate-400">
          <Check className="mb-2 h-10 w-10 text-emerald-500" />
          <p className="text-sm">هیچ فایل تکراری‌ای یافت نشد</p>
        </div>
      ) : (
        <div className="space-y-4">
          {groups.map((g) => (
            <section key={g.hash} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="mb-3 flex items-center justify-between">
                <div className="flex items-center gap-2 text-sm">
                  <Copy className="h-4 w-4 text-purple-500" />
                  <span className="font-medium text-slate-700">{g.count} نسخه یکسان</span>
                </div>
                <span className="text-xs text-slate-400" dir="ltr">{g.hash.slice(0, 16)}…</span>
              </div>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">
                {g.files.map((f) => (
                  <div key={f.id} className="overflow-hidden rounded-xl border border-slate-200">
                    <div className="aspect-square bg-slate-100">
                      <MediaThumb id={f.id} src={f.displayUrl} accessLevel={f.accessLevel} alt={f.originalFileName} />
                    </div>
                    <div className="p-2">
                      <p className="truncate text-[11px] text-slate-600">{f.originalFileName}</p>
                      <p className="text-[10px] text-slate-400">{(f.sizeBytes / 1024).toFixed(0)} KB</p>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
