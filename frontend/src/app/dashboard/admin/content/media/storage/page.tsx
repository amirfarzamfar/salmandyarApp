'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { toast } from 'react-hot-toast';
import { HardDrive, Loader2, Gauge, FileText, RefreshCw, ShieldCheck, AlertTriangle } from 'lucide-react';
import mediaApi, { type MediaMigrationReport } from '@/lib/media-api';

type ApiError = { response?: { data?: { message?: string } }; message?: string };
const errMsg = (e: unknown, f: string) => (e as ApiError)?.response?.data?.message ?? (e as ApiError)?.message ?? f;

interface StorageData {
  provider: string;
  basePath: string | null;
  maxTotalBytes: number | null;
  usedBytes: number;
  usedKb: number;
  usedMb: number;
  usagePercent: number | null;
  largest: { id: string; originalFileName: string; sizeBytes: number; sizeKb: number; extension: string }[];
  byExtension: { extension: string; count: number; sizeBytes: number }[];
}

export default function MediaStoragePage() {
  const [data, setData] = useState<StorageData | null>(null);
  const [loading, setLoading] = useState(true);
  const [report, setReport] = useState<MediaMigrationReport | null>(null);
  const [migrating, setMigrating] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        setData(await mediaApi.storage());
      } catch (e) {
        toast.error(errMsg(e, 'خطا در دریافت اطلاعات فضا'));
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const runMigration = async (dryRun: boolean) => {
    setMigrating(true);
    try {
      const res = await mediaApi.runMigration(dryRun);
      setReport(res);
      toast.success(res.message);
    } catch (e) {
      toast.error(errMsg(e, 'خطا در اجرای مهاجرت'));
    } finally {
      setMigrating(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="overflow-hidden rounded-3xl border border-slate-200 bg-gradient-to-l from-indigo-50 via-white to-white p-4 shadow-sm sm:p-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-indigo-600 text-white shadow-md shadow-indigo-600/20">
              <HardDrive className="h-6 w-6" />
            </span>
            <div>
              <div className="flex items-center gap-2">
                <Link href="/dashboard/admin/content/media" className="text-xs font-medium text-teal-600 hover:underline">مدیریت رسانه‌ها</Link>
                <span className="text-slate-300">/</span>
                <h1 className="text-lg font-black text-gray-900 sm:text-xl">فضای ذخیره‌سازی</h1>
              </div>
              <p className="mt-1 text-xs text-gray-500">پایش مصرف فضا و بزرگ‌ترین فایل‌ها</p>
            </div>
          </div>
          {!loading && (
            <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-indigo-100 px-3 py-1.5 text-xs font-bold text-indigo-700">
              <Gauge className="h-3.5 w-3.5" />
              {data?.usedMb ?? 0} MB مصرف‌شده
            </span>
          )}
        </div>
      </div>

      {loading ? (
        <div className="flex justify-center py-24 text-slate-400"><Loader2 className="h-7 w-7 animate-spin" /></div>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            <Card icon={HardDrive} label="حجم مصرف‌شده" value={`${data?.usedMb ?? 0} MB`} color="text-indigo-600 bg-indigo-50" />
            <Card icon={FileText} label="ارائه‌دهنده" value={data?.provider ?? '—'} color="text-teal-600 bg-teal-50" />
            <Card icon={Gauge} label="سقف کل" value={data?.maxTotalBytes ? `${(data.maxTotalBytes / 1024 / 1024).toFixed(0)} MB` : 'تعیین‌نشده'} color="text-amber-600 bg-amber-50" />
          </div>

          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-bold text-slate-800">مصرف فضای ذخیره‌سازی</h2>
              <span className="text-sm font-bold text-slate-600">{data?.usedMb ?? 0} MB</span>
            </div>
            <div className="h-3 w-full overflow-hidden rounded-full bg-slate-100">
              <div className="h-full rounded-full bg-gradient-to-l from-teal-500 to-emerald-400"
                style={{ width: `${Math.min(data?.usagePercent ?? 0, 100)}%` }} />
            </div>
            <p className="mt-2 text-xs text-slate-400">
              {data?.usagePercent != null
                ? `مصرف ${data.usagePercent}% از سقف تعیین‌شده`
                : 'سقف کل برای فضای ذخیره‌سازی تعیین نشده است.'}
              {data?.basePath ? ` · مسیر: ${data.basePath}` : ''}
            </p>
          </section>

          <div className="grid gap-5 lg:grid-cols-2">
            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="mb-4 font-bold text-slate-800">بزرگ‌ترین فایل‌ها</h2>
              {data?.largest?.length ? (
                <ul className="space-y-2">
                  {data.largest.map((f) => (
                    <li key={f.id} className="flex items-center justify-between rounded-xl border border-slate-100 px-3 py-2 text-sm">
                      <span className="truncate text-slate-600">{f.originalFileName}</span>
                      <span className="flex-shrink-0 text-xs text-slate-400">{f.sizeKb} KB</span>
                    </li>
                  ))}
                </ul>
              ) : <p className="text-sm text-slate-400">داده‌ای موجود نیست</p>}
            </section>

            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="mb-4 font-bold text-slate-800">مصرف بر اساس پسوند</h2>
              {data?.byExtension?.length ? (
                <ul className="space-y-2">
                  {data.byExtension.map((x) => (
                    <li key={x.extension} className="flex items-center justify-between text-sm">
                      <span className="text-slate-600" dir="ltr">{x.extension}</span>
                      <span className="text-xs text-slate-400">
                        {x.count} فایل · {(x.sizeBytes / 1024).toFixed(0)} KB
                      </span>
                    </li>
                  ))}
                </ul>
              ) : <p className="text-sm text-slate-400">داده‌ای موجود نیست</p>}
            </section>
          </div>

          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="mb-2 flex items-center justify-between">
              <h2 className="font-bold text-slate-800">مهاجرت فایل‌های موجود به کتابخانه</h2>
              <div className="flex gap-2">
                <button
                  onClick={() => runMigration(true)}
                  disabled={migrating}
                  className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold text-slate-600 hover:bg-slate-50 disabled:opacity-50"
                >
                  پیش‌بررسی (بدون ثبت)
                </button>
                <button
                  onClick={() => runMigration(false)}
                  disabled={migrating}
                  className="inline-flex items-center gap-2 rounded-xl bg-teal-600 px-4 py-2 text-xs font-bold text-white hover:bg-teal-700 disabled:opacity-50"
                >
                  {migrating ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
                  اجرای مهاجرت
                </button>
              </div>
            </div>
            <p className="mb-4 text-xs text-gray-500">
              فایل‌های موجود (تصاویر محتوا، کاور آکادمی، مدارک بیماران و پرسنل) فقط «ثبت متادیتا» می‌شوند؛
              هیچ فایلی حذف یا جابه‌جا نمی‌شود و اجرای مکرر بی‌اثر است.
            </p>

            {report && (
              <div className="space-y-4">
                <div className="grid gap-3 sm:grid-cols-4">
                  <Stat label="اسکن‌شده" value={report.scanned} tone="text-slate-700 bg-slate-50" />
                  <Stat label="ثبت‌شده" value={report.imported} tone="text-emerald-700 bg-emerald-50" />
                  <Stat label="رد‌شده (قبلاً موجود)" value={report.skipped} tone="text-amber-700 bg-amber-50" />
                  <Stat label="خطا" value={report.failed} tone="text-rose-700 bg-rose-50" />
                </div>

                {report.groups.some((g) => g.found > 0) && (
                  <div className="overflow-x-auto rounded-xl border border-slate-100">
                    <table className="table-grid w-full min-w-[560px] text-right text-xs">
                      <thead className="bg-slate-50 text-slate-500">
                        <tr>
                          <th className="px-3 py-2 font-bold">گروه</th>
                          <th className="px-3 py-2 font-bold">دسترسی</th>
                          <th className="px-3 py-2 font-bold">یافت‌شده</th>
                          <th className="px-3 py-2 font-bold">ثبت‌شده</th>
                          <th className="px-3 py-2 font-bold">رد‌شده</th>
                          <th className="px-3 py-2 font-bold">خطا</th>
                        </tr>
                      </thead>
                      <tbody>
                        {report.groups.filter((g) => g.found > 0).map((g, i) => (
                          <tr key={i} className="border-t border-slate-100 text-slate-600">
                            <td className="px-3 py-2">{g.label}</td>
                            <td className="px-3 py-2">{g.accessLevel === 'Private' ? 'خصوصی' : 'عمومی'}</td>
                            <td className="px-3 py-2">{g.found}</td>
                            <td className="px-3 py-2 font-bold text-emerald-600">{g.imported}</td>
                            <td className="px-3 py-2">{g.skipped}</td>
                            <td className="px-3 py-2 text-rose-600">{g.failed}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                {report.failed > 0 && report.errors.length > 0 && (
                  <div className="rounded-xl border border-rose-100 bg-rose-50 p-3">
                    <p className="mb-1 flex items-center gap-1 text-xs font-bold text-rose-700">
                      <AlertTriangle className="h-4 w-4" /> خطاهای ثبت‌شده
                    </p>
                    <ul className="list-inside list-disc space-y-1 text-[11px] text-rose-600">
                      {report.errors.map((e, i) => <li key={i}>{e}</li>)}
                    </ul>
                  </div>
                )}

                {report.imported === 0 && report.failed === 0 && (
                  <p className="flex items-center gap-1 text-xs text-emerald-600">
                    <ShieldCheck className="h-4 w-4" /> همه فایل‌های موجود قبلاً به کتابخانه اضافه شده‌اند.
                  </p>
                )}
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}

function Stat({ label, value, tone }: { label: string; value: number; tone: string }) {
  return (
    <div className={`rounded-xl px-3 py-2 ${tone}`}>
      <p className="text-lg font-black">{value}</p>
      <p className="text-[11px] opacity-80">{label}</p>
    </div>
  );
}

function Card({ icon: Icon, label, value, color }: {
  icon: React.ComponentType<{ className?: string }>; label: string; value: string; color: string;
}) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className={`mb-3 inline-flex rounded-xl p-2 ${color}`}><Icon className="h-5 w-5" /></div>
      <p className="text-xl font-black text-gray-900">{value}</p>
      <p className="mt-1 text-xs text-gray-500">{label}</p>
    </div>
  );
}
