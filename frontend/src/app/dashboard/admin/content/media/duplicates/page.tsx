'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { toast } from 'react-hot-toast';
import { Copy, Loader2, Check, AlertTriangle, Combine, Star, ShieldAlert } from 'lucide-react';
import mediaApi, { type MediaDuplicateGroup, type MediaMergeResult } from '@/lib/media-api';
import MediaThumb from '@/components/media/MediaThumb';
import { Button } from '@/components/ui/Button';
import { useUser } from '@/components/auth/UserContext';
import { useMediaConfirm } from '@/components/media/MediaConfirm';

type ApiError = { response?: { data?: { message?: string } }; message?: string };
const errMsg = (e: unknown, f: string) => (e as ApiError)?.response?.data?.message ?? (e as ApiError)?.message ?? f;

export default function MediaDuplicatesPage() {
  const { user } = useUser();
  const confirm = useMediaConfirm();
  const isSuperAdmin = user?.role === 'SuperAdmin';

  const [groups, setGroups] = useState<MediaDuplicateGroup[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  // نگه‌داشتن انتخاب «نسخهٔ اصلی» برای هر گروه (کلید: هش).
  const [keepSelections, setKeepSelections] = useState<Record<string, string>>({});

  const load = useCallback(() => {
    return Promise.resolve()
      .then(() => { setLoading(true); return mediaApi.duplicates(); })
      .then((data) => {
        const list = Array.isArray(data) ? data : [];
        setGroups(list);
        setKeepSelections((prev) => {
          const next: Record<string, string> = {};
          for (const g of list) {
            next[g.hash] = prev[g.hash] && g.files.some((f) => f.id === prev[g.hash]) ? prev[g.hash] : g.suggestedKeepId;
          }
          return next;
        });
      })
      .catch((e) => {
        toast.error(errMsg(e, 'خطا در دریافت تصاویر تکراری'));
        setGroups([]);
      })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => { void load(); }, [load]);

  const stat = useMemo(() => {
    const groupCount = groups.length;
    let wasted = 0;
    for (const g of groups) {
      const sizes = g.files.map((f) => f.sizeBytes);
      const max = sizes.length ? Math.max(...sizes) : 0;
      wasted += sizes.reduce((a, b) => a + b, 0) - max;
    }
    return { groupCount, wasted };
  }, [groups]);

  const applyResult = (r: MediaMergeResult) => {
    toast.success(r.message);
    if (r.rewrittenReferences > 0) {
      toast.success(`${r.rewrittenReferences} ارجاع در محتوای سایت به نسخهٔ نگه‌داشته‌شده منتقل شد.`);
    }
  };

  const mergeGroup = async (group: MediaDuplicateGroup) => {
    if (!isSuperAdmin) return;
    const keepId = keepSelections[group.hash] ?? group.suggestedKeepId;
    const keep = group.files.find((f) => f.id === keepId);
    const ok = await confirm({
      title: `ادغام ${group.count} نسخهٔ تکراری؟`,
      description: (
        <>
          نسخهٔ «<span className="font-bold text-slate-700">{keep?.originalFileName ?? ''}</span>» نگه داشته می‌شود و بقیه حذف می‌شوند.
          همهٔ محل‌های استفاده در سایت به همین تصویر منتقل می‌شود. این عملیات بازگشت‌ناپذیر است.
        </>
      ),
      confirmText: 'ادغام گروه',
      tone: 'danger',
    });
    if (!ok) return;

    setBusy(true);
    try {
      const r = await mediaApi.mergeDuplicates({ hash: group.hash, keepId });
      applyResult(r);
      await load();
    } catch (e) {
      toast.error(errMsg(e, 'ادغام انجام نشد'));
    } finally {
      setBusy(false);
    }
  };

  const mergeAll = async () => {
    if (!isSuperAdmin) return;
    const ok = await confirm({
      title: `ادغام همهٔ ${stat.groupCount} گروه تکراری؟`,
      description: 'برای هر گروه یک نسخه نگه داشته می‌شود، بقیه حذف و ارجاع‌های سایت به نسخهٔ واحد منتقل می‌شود. این عملیات بازگشت‌ناپذیر است.',
      confirmText: 'ادغام همه',
      tone: 'danger',
    });
    if (!ok) return;

    setBusy(true);
    try {
      const r = await mediaApi.mergeAllDuplicates();
      applyResult(r);
      await load();
    } catch (e) {
      toast.error(errMsg(e, 'ادغام گروهی انجام نشد'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="overflow-hidden rounded-3xl border border-slate-200 bg-gradient-to-l from-purple-50 via-white to-white p-4 shadow-sm sm:p-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-purple-600 text-white shadow-md shadow-purple-600/20">
              <Copy className="h-6 w-6" />
            </span>
            <div>
              <div className="flex items-center gap-2">
                <Link href="/dashboard/admin/content/media" className="text-xs font-medium text-teal-600 hover:underline">مدیریت رسانه‌ها</Link>
                <span className="text-slate-300">/</span>
                <h1 className="text-lg font-black text-slate-900 sm:text-xl">تصاویر تکراری</h1>
              </div>
              <p className="mt-1 text-xs text-slate-500">شناسایی فایل‌های یکسان بر اساس هش SHA-256</p>
            </div>
          </div>
          {isSuperAdmin && groups.length > 0 && (
            <Button size="sm" variant="danger" onClick={mergeAll} disabled={busy}>
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Combine className="h-4 w-4" />}
              ادغام همهٔ تکراری‌ها
            </Button>
          )}
        </div>
      </div>

      {!isSuperAdmin && (
        <div className="flex items-center gap-2 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-600">
          <ShieldAlert className="h-4 w-4 text-slate-400" />
          ادغام و حذف تصاویر تکراری فقط در اختیار سوپرادمین است.
        </div>
      )}

      {groups.length > 0 && (
        <div className="flex items-center gap-2 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          <AlertTriangle className="h-4 w-4" />
          {stat.groupCount} گروه تکراری · حجم قابل آزادسازی حدود {(stat.wasted / 1024).toFixed(0)} KB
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
          {groups.map((g) => {
            const keepId = keepSelections[g.hash] ?? g.suggestedKeepId;
            return (
              <section key={g.hash} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition-shadow hover:shadow-md">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-sm">
                    <Copy className="h-4 w-4 text-purple-500" />
                    <span className="font-medium text-slate-700">{g.count} نسخه یکسان</span>
                    <span className="text-xs text-slate-400">· {(g.totalSizeBytes / 1024).toFixed(0)} KB</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-slate-400" dir="ltr">{g.hash.slice(0, 16)}…</span>
                    {isSuperAdmin && (
                      <Button size="sm" variant="danger" onClick={() => mergeGroup(g)} disabled={busy}>
                        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Combine className="h-4 w-4" />}
                        ادغام گروه
                      </Button>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">
                  {g.files.map((f) => {
                    const isKeep = f.id === keepId;
                    return (
                      <button
                        key={f.id}
                        type="button"
                        disabled={!isSuperAdmin}
                        onClick={() => setKeepSelections((prev) => ({ ...prev, [g.hash]: f.id }))}
                        className={`overflow-hidden rounded-xl border text-right transition-all ${
                          isKeep
                            ? 'border-teal-500 ring-2 ring-teal-200'
                            : isSuperAdmin
                              ? 'border-slate-200 hover:border-teal-300'
                              : 'border-slate-200'
                        } ${isSuperAdmin ? 'cursor-pointer' : 'cursor-default'}`}
                      >
                        <div className="relative aspect-square bg-slate-100">
                          <MediaThumb id={f.id} src={f.displayUrl} accessLevel={f.accessLevel} alt={f.originalFileName} />
                          {isKeep && (
                            <span className="absolute right-1 top-1 inline-flex items-center gap-1 rounded-full bg-teal-600 px-1.5 py-0.5 text-[10px] font-bold text-white">
                              <Star className="h-3 w-3" /> نگه‌داشتن
                            </span>
                          )}
                          {f.id === g.suggestedKeepId && !isKeep && (
                            <span className="absolute right-1 top-1 rounded-full bg-slate-900/60 px-1.5 py-0.5 text-[10px] text-white">
                              پیشنهادی
                            </span>
                          )}
                        </div>
                        <div className="p-2">
                          <p className="truncate text-[11px] text-slate-600">{f.originalFileName}</p>
                          <p className="text-[10px] text-slate-400">{(f.sizeBytes / 1024).toFixed(0)} KB · {f.usageCount} استفاده</p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
