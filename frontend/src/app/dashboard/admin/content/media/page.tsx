'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { toast } from 'react-hot-toast';
import {
  Image as ImageIcon, HardDrive, Lock, Globe, Clock, AlertTriangle, Copy,
  Trash2, FolderTree, Tag, ShieldCheck, ScrollText, Layers, FileWarning, Gauge,
} from 'lucide-react';
import mediaApi, { type MediaStatsResponse } from '@/lib/media-api';
import { useUser } from '@/components/auth/UserContext';

type ApiError = { response?: { data?: { message?: string } }; message?: string };
const errMsg = (e: unknown, f: string) => (e as ApiError)?.response?.data?.message ?? (e as ApiError)?.message ?? f;

const quickLinks = [
  { name: 'کتابخانه مرکزی', href: '/dashboard/admin/content/media/library', icon: Layers },
  { name: 'دسته‌بندی‌ها', href: '/dashboard/admin/content/media/categories', icon: FolderTree },
  { name: 'برچسب‌ها', href: '/dashboard/admin/content/media/tags', icon: Tag },
  { name: 'قوانین آپلود', href: '/dashboard/admin/content/media/policies', icon: ShieldCheck },
  { name: 'کنترل دسترسی', href: '/dashboard/admin/content/media/access', icon: Lock },
  { name: 'تأیید رسانه', href: '/dashboard/admin/content/media/approvals', icon: Clock },
  { name: 'فضای ذخیره‌سازی', href: '/dashboard/admin/content/media/storage', icon: HardDrive },
  { name: 'لاگ فعالیت', href: '/dashboard/admin/content/media/logs', icon: ScrollText },
  { name: 'تصاویر تکراری', href: '/dashboard/admin/content/media/duplicates', icon: Copy },
];

// لینک‌های ویژهٔ سوپرادمین (سبد بازیافت).
const superAdminLinks = [
  { name: 'سبد بازیافت', href: '/dashboard/admin/content/media/trash', icon: Trash2 },
];

export default function MediaDashboardPage() {
  const { user } = useUser();
  const isSuperAdmin = user?.role === 'SuperAdmin';
  const [stats, setStats] = useState<MediaStatsResponse | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        setStats(await mediaApi.stats());
      } catch (err) {
        toast.error(errMsg(err, 'خطا در دریافت آمار'));
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const cards = [
    { label: 'کل فایل‌ها', value: stats?.totalFiles ?? 0, icon: ImageIcon, color: 'text-teal-600 bg-teal-50' },
    { label: 'حجم کل', value: `${stats?.totalSizeMb ?? 0} MB`, icon: HardDrive, color: 'text-indigo-600 bg-indigo-50' },
    { label: 'عمومی', value: stats?.publicCount ?? 0, icon: Globe, color: 'text-emerald-600 bg-emerald-50' },
    { label: 'خصوصی', value: stats?.privateCount ?? 0, icon: Lock, color: 'text-amber-600 bg-amber-50' },
    { label: 'در انتظار تأیید', value: stats?.pending ?? 0, icon: Clock, color: 'text-orange-600 bg-orange-50' },
    { label: 'بدون استفاده', value: stats?.unused ?? 0, icon: FileWarning, color: 'text-rose-600 bg-rose-50' },
    { label: 'تصاویر تکراری', value: stats?.duplicates?.fileCount ?? 0, icon: Copy, color: 'text-purple-600 bg-purple-50' },
    { label: 'حذف‌شده', value: stats?.deletedCount ?? 0, icon: Trash2, color: 'text-slate-600 bg-slate-100' },
  ];

  return (
    <div className="space-y-6">
      {/* Hero */}
      <div className="overflow-hidden rounded-3xl border border-slate-200 bg-gradient-to-l from-teal-50 via-white to-white p-5 shadow-sm">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-3">
            <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-teal-600 text-white shadow-lg shadow-teal-600/25">
              <Layers className="h-7 w-7" />
            </span>
            <div>
              <h1 className="text-xl font-black text-gray-900 sm:text-2xl">مدیریت رسانه‌ها</h1>
              <p className="mt-1 text-xs text-gray-500 sm:text-sm">
                کتابخانه مرکزی، دسته‌بندی، قوانین آپلود و پایش فضای ذخیره‌سازی
              </p>
            </div>
          </div>
          <Link
            href="/dashboard/admin/content/media/library"
            className="inline-flex w-fit items-center gap-2 rounded-full bg-teal-600 px-5 py-2.5 text-sm font-bold text-white shadow-md shadow-teal-600/20 transition hover:-translate-y-0.5 hover:bg-teal-700 hover:shadow-lg"
          >
            <Layers className="h-4 w-4" />
            ورود به کتابخانه
          </Link>
        </div>
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {cards.map((c) => (
          <div key={c.label} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-lg hover:ring-1 hover:ring-teal-500/20">
            <div className={`mb-3 inline-flex rounded-xl p-2 ${c.color}`}>
              <c.icon className="h-5 w-5" />
            </div>
            <p className="text-2xl font-black text-gray-900">{loading ? '—' : c.value}</p>
            <p className="mt-1 text-xs text-gray-500">{c.label}</p>
          </div>
        ))}
      </div>

      {/* Storage usage */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Gauge className="h-5 w-5 text-teal-600" />
            <h2 className="font-bold text-slate-800">مصرف فضای ذخیره‌سازی</h2>
          </div>
          <span className="text-sm font-bold text-slate-600">{stats?.totalSizeMb ?? 0} MB</span>
        </div>
        <div className="h-3 w-full overflow-hidden rounded-full bg-slate-100">
          <div
            className="h-full rounded-full bg-gradient-to-l from-teal-500 to-emerald-400 transition-all duration-500"
            style={{ width: `${Math.min(stats?.storage?.usagePercent ?? 0, 100)}%` }}
          />
        </div>
        <p className="mt-2 text-xs text-slate-400">
          سقف سخت حجم هر فایل: {stats?.hardCapKb ?? 800} کیلوبایت
          {stats?.storage?.maxTotalBytes ? ` · مصرف از سقف کل: ${stats.storage.usagePercent}%` : ''}
        </p>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Quick links */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="mb-4 font-bold text-slate-800">دسترسی سریع</h2>
          <div className="grid grid-cols-2 gap-3">
            {[...quickLinks, ...(isSuperAdmin ? superAdminLinks : [])].map((l) => (
              <Link
                key={l.href}
                href={l.href}
                className="flex items-center gap-2 rounded-xl border border-slate-100 bg-slate-50/60 px-3 py-2.5 text-sm font-medium text-slate-700 transition-all hover:-translate-y-0.5 hover:border-teal-200 hover:bg-teal-50/60 hover:text-teal-700 hover:shadow-sm"
              >
                <l.icon className="h-4 w-4 text-teal-600" />
                {l.name}
              </Link>
            ))}
          </div>
        </section>

        {/* Categories usage */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="mb-4 font-bold text-slate-800">مصرف بر اساس دسته‌بندی</h2>
          {stats?.byCategory?.length ? (
            <div className="space-y-2">
              {stats.byCategory.map((c) => (
                <div key={c.id} className="flex items-center justify-between rounded-xl bg-slate-50/60 px-3 py-2 text-sm">
                  <span className="text-slate-600">{c.name}</span>
                  <span className="text-slate-500">
                    {c.fileCount} فایل · {(c.sizeBytes / 1024).toFixed(0)} KB
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-slate-400">داده‌ای موجود نیست</p>
          )}
        </section>
      </div>

      {stats?.duplicates && stats.duplicates.groupCount > 0 && (
        <div className="flex items-center gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
          <AlertTriangle className="h-5 w-5 flex-shrink-0" />
          <span className="flex-1">
            {stats.duplicates.fileCount} فایل تکراری در {stats.duplicates.groupCount} گروه شناسایی شد.
          </span>
          <Link href="/dashboard/admin/content/media/duplicates" className="font-bold underline">
            مشاهده
          </Link>
        </div>
      )}
    </div>
  );
}
