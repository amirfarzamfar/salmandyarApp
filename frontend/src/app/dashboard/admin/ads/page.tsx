'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import toast from 'react-hot-toast';
import {
  BarChart2,
  Eye,
  HandHeart,
  Loader2,
  MessageSquareMore,
  Send,
  TrendingUp,
  XCircle,
  CheckCircle2,
  Clock,
  FileText,
  CalendarClock,
  Plus,
  Search,
  Globe,
  EyeOff,
  FileWarning,
  Tags,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { adAdminService } from '@/services/ad-admin.service';
import { AdDashboardStatsDto, AdType, AdTypeLabels } from '@/types/ad';
import { formatFaNumber } from '@/lib/ads';

const SEO_CARD_CONFIG: Array<{
  key: keyof AdDashboardStatsDto;
  title: string;
  icon: React.ElementType;
  tone: string;
}> = [
  { key: 'totalCategories', title: 'کل دسته‌بندی‌ها', icon: Tags, tone: 'text-slate-600 bg-slate-100' },
  { key: 'publishedCategoryPages', title: 'صفحه فرود منتشرشده', icon: FileText, tone: 'text-emerald-600 bg-emerald-50' },
  { key: 'indexableCategoryPages', title: 'قابل ایندکس', icon: Search, tone: 'text-teal-600 bg-teal-50' },
  { key: 'noindexCategoryPages', title: 'Noindex', icon: EyeOff, tone: 'text-rose-600 bg-rose-50' },
  { key: 'categoriesWithoutListings', title: 'دسته بدون آگهی', icon: FileWarning, tone: 'text-amber-600 bg-amber-50' },
  { key: 'categoriesWithoutMetaDescription', title: 'بدون توضیح متا', icon: Globe, tone: 'text-orange-600 bg-orange-50' },
];

const CARD_CONFIG: Array<{
  key: keyof AdDashboardStatsDto;
  title: string;
  icon: React.ElementType;
  tone: string;
}> = [
  { key: 'totalListings', title: 'کل آگهی‌ها', icon: FileText, tone: 'text-teal-600 bg-teal-50' },
  { key: 'publishedCount', title: 'منتشرشده', icon: CheckCircle2, tone: 'text-emerald-600 bg-emerald-50' },
  { key: 'pendingApprovalCount', title: 'در انتظار تأیید', icon: Clock, tone: 'text-amber-600 bg-amber-50' },
  { key: 'draftCount', title: 'پیش‌نویس', icon: BarChart2, tone: 'text-slate-600 bg-slate-100' },
  { key: 'scheduledForBaleCount', title: 'زمان‌بندی بله', icon: CalendarClock, tone: 'text-blue-600 bg-blue-50' },
  { key: 'baleSentCount', title: 'ارسال‌شده در بله', icon: Send, tone: 'text-teal-600 bg-teal-50' },
  { key: 'baleFailedCount', title: 'ارسال ناموفق بله', icon: XCircle, tone: 'text-rose-600 bg-rose-50' },
  { key: 'totalViews', title: 'کل بازدیدها', icon: Eye, tone: 'text-violet-600 bg-violet-50' },
  { key: 'totalContactRequests', title: 'کل درخواست‌های ارتباط', icon: MessageSquareMore, tone: 'text-indigo-600 bg-indigo-50' },
  { key: 'newContactRequests', title: 'درخواست ارتباط جدید', icon: HandHeart, tone: 'text-pink-600 bg-pink-50' },
  { key: 'publishedTodayCount', title: 'منتشرشده امروز', icon: TrendingUp, tone: 'text-emerald-600 bg-emerald-50' },
  { key: 'createdThisWeekCount', title: 'ایجادشده این هفته', icon: Plus, tone: 'text-blue-600 bg-blue-50' },
];

export default function AdsDashboardPage() {
  const [stats, setStats] = useState<AdDashboardStatsDto | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        setStats(await adAdminService.getDashboard());
      } catch (e) {
        console.error(e);
        toast.error('دریافت آمار انجام نشد');
      } finally {
        setLoading(false);
      }
    };
    void load();
  }, []);

  const maxTrend = useMemo(() => {
    if (!stats?.trend?.length) return 1;
    return Math.max(1, ...stats.trend.map((t) => Math.max(t.createdCount, t.publishedCount)));
  }, [stats]);

  return (
    <div className="space-y-6" dir="rtl">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">داشبورد نیازمندی‌ها</h1>
          <p className="mt-1 text-sm text-slate-500">آمار و گزارش ماژول آگهی‌های پزشکی، پرستاری و مراقبتی</p>
        </div>
        <div className="flex gap-2">
          <Button asChild variant="primary" size="sm">
            <Link href="/dashboard/admin/ads/listings/create">
              <Plus className="h-4 w-4" />
              ثبت آگهی جدید
            </Link>
          </Button>
          <Button asChild variant="outline" size="sm">
            <Link href="/dashboard/admin/ads/listings">لیست آگهی‌ها</Link>
          </Button>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-24 text-slate-500">
          <Loader2 className="h-6 w-6 animate-spin" />
        </div>
      ) : !stats ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-slate-500">
          آماری برای نمایش وجود ندارد.
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {CARD_CONFIG.map((c) => {
              const value = stats[c.key] as number;
              return (
                <div key={c.key} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                  <div className="flex items-center justify-between">
                    <span className={`flex h-10 w-10 items-center justify-center rounded-xl ${c.tone}`}>
                      <c.icon className="h-5 w-5" />
                    </span>
                    <span className="text-2xl font-bold text-slate-900">{formatFaNumber(value)}</span>
                  </div>
                  <p className="mt-3 text-sm text-slate-500">{c.title}</p>
                </div>
              );
            })}
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="mb-4 font-bold text-slate-800">توزیع بر اساس دسته‌بندی</h2>
              {stats.byCategory.length === 0 ? (
                <p className="text-sm text-slate-500">داده‌ای موجود نیست.</p>
              ) : (
                <ul className="space-y-3">
                  {stats.byCategory.map((row) => {
                    const max = Math.max(1, ...stats.byCategory.map((r) => r.count));
                    return (
                      <li key={row.categoryId} className="space-y-1">
                        <div className="flex items-center justify-between text-sm">
                          <span className="text-slate-700">{row.categoryTitle}</span>
                          <span className="font-bold text-slate-900">{formatFaNumber(row.count)}</span>
                        </div>
                        <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                          <div
                            className="h-full rounded-full bg-teal-500"
                            style={{ width: `${Math.round((row.count / max) * 100)}%` }}
                          />
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="mb-4 font-bold text-slate-800">روند ایجاد و انتشار</h2>
              {stats.trend.length === 0 ? (
                <p className="text-sm text-slate-500">داده‌ای موجود نیست.</p>
              ) : (
                <>
                  <div className="flex items-end gap-1 overflow-x-auto pb-2" style={{ height: 180 }}>
                    {stats.trend.map((t) => (
                      <div key={t.date} className="flex min-w-[28px] flex-1 flex-col items-center gap-1">
                        <div className="flex h-[140px] w-full items-end justify-center gap-0.5">
                          <div
                            className="w-2 rounded-t bg-teal-500"
                            style={{ height: `${(t.createdCount / maxTrend) * 100}%` }}
                            title={`ایجاد: ${t.createdCount}`}
                          />
                          <div
                            className="w-2 rounded-t bg-blue-500"
                            style={{ height: `${(t.publishedCount / maxTrend) * 100}%` }}
                            title={`انتشار: ${t.publishedCount}`}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className="mt-3 flex items-center gap-4 text-xs text-slate-500">
                    <span className="flex items-center gap-1">
                      <span className="h-2 w-2 rounded bg-teal-500" /> ایجاد
                    </span>
                    <span className="flex items-center gap-1">
                      <span className="h-2 w-2 rounded bg-blue-500" /> انتشار
                    </span>
                  </div>
                </>
              )}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-bold text-slate-800">وضعیت سئو و صفحات دسته‌بندی</h2>
              <Link
                href="/dashboard/admin/ads/categories"
                className="text-xs font-bold text-teal-600 hover:text-teal-700"
              >
                مدیریت دسته‌بندی‌ها
              </Link>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
              {SEO_CARD_CONFIG.map((c) => (
                <div key={c.key} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                  <div className="flex items-center justify-between">
                    <span className={`flex h-9 w-9 items-center justify-center rounded-xl ${c.tone}`}>
                      <c.icon className="h-4 w-4" />
                    </span>
                    <span className="text-xl font-bold text-slate-900">
                      {formatFaNumber(stats[c.key] as number)}
                    </span>
                  </div>
                  <p className="mt-3 text-xs text-slate-500">{c.title}</p>
                </div>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
