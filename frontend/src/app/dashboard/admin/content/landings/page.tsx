'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { toast } from 'react-hot-toast';
import {
  LayoutTemplate,
  MapPin,
  Star,
  ShieldCheck,
  Eye,
  Search,
  Filter,
  Pencil,
  RotateCcw,
  Award,
  Stethoscope,
  Activity,
  Target,
  MessageSquareQuote,
  Loader2,
  AlertCircle,
  BookOpen,
} from 'lucide-react';
import adminContentApi, {
  type ServiceLandingOverrideListItem,
} from '@/lib/content-admin-api';
import { sitePageProfiles } from '@/lib/data/content-data';
import AdCategoryLandingsPanel from '@/components/admin/content/AdCategoryLandingsPanel';
import { resolveApiUrl } from '@/lib/network';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';

const CATEGORY_LABELS: Record<string, string> = {
  Nursing: 'پرستاری در منزل',
  Medical: 'پزشکی',
  Rehabilitation: 'توانبخشی',
  PersonalCare: 'مراقبت شخصی سالمند',
  Emergency: 'اورژانسی',
  SitePage: 'صفحات سایت',
  Other: 'سایر',
};

/** نامک صفحات ثابت سایت (مثل «درباره ما») که مسیر پیش‌نمایش آن‌ها متفاوت است. */
const SITE_PAGE_SLUGS = new Set(sitePageProfiles.map((p) => p.slug));

type LandingRow = {
  slug: string;
  title: string;
  code: string;
  category: string;
  categoryLabel: string;
  isFeatured: boolean;
  showInHomePage: boolean;
  isActive: boolean;
  heroImageUrl: string | null;
  benefitsCount: number;
  coverageAreasCount: number;
  targetPatientsCount: number;
  testimonialsCount: number;
  approvedTestimonialsCount: number;
  ratingSum: number;
  seoSectionsCount: number;
  faqsCount: number;
  hasOverride: boolean;
  updatedAt: string | null;
  previewUrl: string;
};

function buildRows(overrides: ServiceLandingOverrideListItem[]): LandingRow[] {
  const bySlug = new Map(overrides.map((o) => [o.slug, o]));

  return sitePageProfiles
    .map((base) => {
      const ov = bySlug.get(base.slug);
      const benefits = ov?.benefitsCount != null ? ov.benefitsCount : base.benefits?.length ?? 0;
      const coverage = ov?.coverageAreasCount != null ? ov.coverageAreasCount : base.coverageAreas?.length ?? 0;
      const targets = ov?.targetPatientsCount != null ? ov.targetPatientsCount : base.targetPatients?.length ?? 0;
      const testimonials = base.testimonials ?? [];
      const isSitePage = SITE_PAGE_SLUGS.has(base.slug);
      const category = isSitePage ? 'SitePage' : base.serviceDefinition?.category ?? 'Other';

      return {
        slug: base.slug,
        title: base.serviceDefinition?.title || base.metaTitle || base.slug,
        code: base.serviceDefinition?.code ?? '—',
        category,
        categoryLabel: CATEGORY_LABELS[category] ?? 'سایر',
        isFeatured: ov?.isFeatured ?? base.isFeatured,
        showInHomePage: ov?.showInHomePage ?? base.showInHomePage,
        isActive: ov?.isActive ?? true,
        heroImageUrl: ov?.heroImageUrl ?? base.heroImageUrl ?? null,
        benefitsCount: benefits,
        coverageAreasCount: coverage,
        targetPatientsCount: targets,
        testimonialsCount: testimonials.length,
        approvedTestimonialsCount: testimonials.filter((t) => t.isApproved).length,
        ratingSum: testimonials.reduce((sum, t) => sum + (t.rating ?? 0), 0),
        seoSectionsCount: ov?.seoSectionsCount != null ? ov.seoSectionsCount : base.seoSections?.length ?? 0,
        faqsCount: ov?.faqsCount != null ? ov.faqsCount : base.faqs?.length ?? 0,
        hasOverride: !!ov,
        updatedAt: ov?.updatedAt ?? null,
        previewUrl: isSitePage ? `/${base.slug}` : `/services/${base.slug}`,
      };
    })
    .sort((a, b) => a.title.localeCompare(b.title, 'fa'));
}

function avgRating(row: LandingRow): string {
  if (!row.testimonialsCount) return '—';
  return (row.ratingSum / row.testimonialsCount).toFixed(1);
}

export default function LandingsAdminPage() {
  const [rows, setRows] = useState<LandingRow[]>(() => buildRows([]));
  const [tab, setTab] = useState<'services' | 'ads'>('services');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [resettingSlug, setResettingSlug] = useState<string | null>(null);
  const [resetTarget, setResetTarget] = useState<LandingRow | null>(null);

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const loadOverrides = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    setLoadError(null);
    try {
      const items = await adminContentApi.listServiceLandingOverrides();
      setRows(buildRows(Array.isArray(items) ? items : []));
    } catch (err: unknown) {
      const e = err as { response?: { data?: { message?: string } }; message?: string };
      const msg = e?.response?.data?.message ?? e?.message ?? 'خطا در بارگذاری بازنویسی‌های لندینگ';
      setLoadError(msg);
      if (!silent) toast.error(msg);
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOverrides();
  }, [loadOverrides]);

  const metrics = useMemo(() => {
    const total = rows.length;
    const active = rows.filter((r) => r.isActive).length;
    const totalBenefits = rows.reduce((sum, r) => sum + (r.benefitsCount ?? 0), 0);
    const totalCoverage = rows.reduce((sum, r) => sum + (r.coverageAreasCount ?? 0), 0);
    return { total, active, totalBenefits, totalCoverage };
  }, [rows]);

  const categoryOptions = useMemo(() => {
    const map = new Map<string, string>();
    rows.forEach((r) => map.set(r.category, r.categoryLabel));
    return Array.from(map.entries()).sort((a, b) => a[1].localeCompare(b[1], 'fa'));
  }, [rows]);

  const filteredRows = useMemo(() => {
    return rows.filter((r) => {
      if (search) {
        const q = search.toLowerCase();
        const hay = `${r.title} ${r.code} ${r.slug}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (categoryFilter && r.category !== categoryFilter) return false;
      if (statusFilter === 'active' && !r.isActive) return false;
      if (statusFilter === 'inactive' && r.isActive) return false;
      if (statusFilter === 'featured' && !r.isFeatured) return false;
      if (statusFilter === 'home' && !r.showInHomePage) return false;
      if (statusFilter === 'modified' && !r.hasOverride) return false;
      return true;
    });
  }, [rows, search, categoryFilter, statusFilter]);

  const handleResetRequest = (row: LandingRow) => {
    if (!row.hasOverride) {
      toast('برای این لندینگ تغییری ثبت نشده است', { icon: 'ℹ️' });
      return;
    }
    setResetTarget(row);
  };

  const confirmReset = async () => {
    const row = resetTarget;
    if (!row) return;
    setResetTarget(null);
    setResettingSlug(row.slug);
    try {
      await adminContentApi.resetServiceLandingOverride(row.slug);
      await loadOverrides(true);
      toast.success('لندینگ به محتوای پیش‌فرض بازگشت');
    } catch (err: unknown) {
      const e = err as { response?: { data?: { message?: string } }; message?: string };
      toast.error(e?.response?.data?.message ?? e?.message ?? 'خطا در بازنشانی لندینگ');
    } finally {
      setResettingSlug(null);
    }
  };

  return (
    <div className="space-y-6 p-4 sm:p-6 lg:p-8" dir="rtl">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <LayoutTemplate className="h-7 w-7 text-teal-600" />
            مدیریت لندینگ‌ها
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            ویرایش محتوا و سئوی {metrics.total.toLocaleString('fa-IR')} صفحهٔ سایت — از جمله «درباره ما» و صفحهٔ ۴۰۴
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => loadOverrides()}
            disabled={loading}
            className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 inline-flex items-center gap-2 disabled:opacity-50"
          >
            <RotateCcw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            بازخوانی
          </button>
          <Link
            href="/"
            target="_blank"
            className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 inline-flex items-center gap-2"
          >
            <Eye className="h-4 w-4" />
            مشاهدهٔ سایت
          </Link>
        </div>
      </div>

      <div className="inline-flex flex-wrap gap-1 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-sm">
        <button
          type="button"
          onClick={() => setTab('services')}
          className={`rounded-xl px-4 py-2 text-sm font-bold transition ${
            tab === 'services' ? 'bg-teal-600 text-white' : 'text-slate-600 hover:bg-slate-50'
          }`}
        >
          لندینگ خدمات و صفحات سایت
        </button>
        <button
          type="button"
          onClick={() => setTab('ads')}
          className={`rounded-xl px-4 py-2 text-sm font-bold transition ${
            tab === 'ads' ? 'bg-teal-600 text-white' : 'text-slate-600 hover:bg-slate-50'
          }`}
        >
          لندینگ دسته‌های آگهی
        </button>
      </div>

      {tab === 'ads' ? (
        <AdCategoryLandingsPanel />
      ) : (
        <>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard
          title="کل لندینگ‌ها"
          value={metrics.total}
          icon={<LayoutTemplate className="h-5 w-5" />}
          iconClass="bg-teal-500/10 text-teal-600"
        />
        <MetricCard
          title="لندینگ‌های فعال"
          value={metrics.active}
          icon={<ShieldCheck className="h-5 w-5" />}
          iconClass="bg-emerald-500/10 text-emerald-600"
        />
        <MetricCard
          title="مزایا Benefits"
          value={metrics.totalBenefits.toLocaleString('fa-IR')}
          icon={<Award className="h-5 w-5" />}
          iconClass="bg-amber-500/10 text-amber-600"
        />
        <MetricCard
          title="مناطق تحت پوشش"
          value={metrics.totalCoverage.toLocaleString('fa-IR')}
          icon={<MapPin className="h-5 w-5" />}
          iconClass="bg-blue-500/10 text-blue-600"
        />
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-4">
          <div className="lg:col-span-2">
            <label className="mb-1 block text-sm font-medium text-slate-700">جستجو</label>
            <div className="relative">
              <Search className="absolute right-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="عنوان، کد یا نامک..."
                className="w-full rounded-xl border border-slate-200 py-2.5 pl-4 pr-10 text-sm focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-100"
              />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700 flex items-center gap-1">
              <Filter className="h-3.5 w-3.5" />
              دسته‌بندی
            </label>
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-100"
            >
              <option value="">همه دسته‌ها</option>
              {categoryOptions.map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">وضعیت</label>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-100"
            >
              <option value="">همه</option>
              <option value="active">فعال</option>
              <option value="inactive">غیرفعال</option>
              <option value="featured">ویژه (Featured)</option>
              <option value="home">نمایش در صفحه اصلی</option>
              <option value="modified">دارای تغییر ذخیره‌شده</option>
            </select>
          </div>
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        {loading ? (
          <div className="flex flex-col items-center justify-center gap-3 px-5 py-20 text-slate-500">
            <Loader2 className="h-8 w-8 text-teal-600 animate-spin" />
            <div className="text-sm font-bold">در حال بارگذاری لندینگ‌ها...</div>
          </div>
        ) : loadError ? (
          <div className="flex flex-col items-center justify-center gap-3 px-5 py-20">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-50">
              <AlertCircle className="h-7 w-7 text-rose-500" />
            </div>
            <div className="font-bold text-rose-700">خطا در بارگذاری لندینگ‌ها</div>
            <div className="text-xs text-rose-500">{loadError}</div>
            <button
              type="button"
              onClick={() => loadOverrides()}
              className="rounded-xl bg-teal-600 px-4 py-2 text-xs font-bold text-white hover:bg-teal-700 inline-flex items-center gap-1.5"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              تلاش مجدد
            </button>
          </div>
        ) : (
          <>
            <div className="hidden overflow-x-auto lg:block">
              <table className="table-grid w-full text-right text-sm">
                <thead className="border-b border-slate-200 bg-gradient-to-l from-slate-50 to-teal-50/40 text-slate-600">
                  <tr>
                    <th className="px-5 py-4 font-semibold">ردیف</th>
                    <th className="px-5 py-4 font-semibold">لندینگ</th>
                    <th className="px-5 py-4 font-semibold">دسته‌بندی</th>
                    <th className="px-5 py-4 font-semibold">مزایا</th>
                    <th className="px-5 py-4 font-semibold">مناطق تحت پوشش</th>
                    <th className="px-5 py-4 font-semibold">نظرات</th>
                    <th className="px-5 py-4 font-semibold">بیماران هدف</th>
                    <th className="px-5 py-4 font-semibold">وضعیت</th>
                    <th className="px-5 py-4 font-semibold">عملیات</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredRows.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="px-5 py-16 text-center">
                        <div className="flex flex-col items-center gap-3 text-slate-500">
                          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100">
                            <LayoutTemplate className="h-7 w-7 text-slate-400" />
                          </div>
                          <div className="font-medium">لندینگی یافت نشد</div>
                          <div className="text-xs">عبارت دیگری را جستجو کنید یا فیلترها را تغییر دهید.</div>
                        </div>
                      </td>
                    </tr>
                  ) : (
                    filteredRows.map((row, idx) => (
                      <tr key={row.slug} className="transition hover:bg-slate-50/80">
                        <td className="px-5 py-4 text-slate-500">{(idx + 1).toLocaleString('fa-IR')}</td>
                        <td className="px-5 py-4">
                          <div className="flex items-center gap-3">
                            {row.heroImageUrl ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={resolveApiUrl(row.heroImageUrl)}
                                alt={row.title}
                                className="h-10 w-10 rounded-xl object-cover border border-slate-200"
                                onError={(e) => {
                                  (e.target as HTMLImageElement).style.visibility = 'hidden';
                                }}
                              />
                            ) : (
                              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-teal-100 to-blue-100 text-teal-700">
                                <Stethoscope className="h-5 w-5" />
                              </div>
                            )}
                            <div>
                              <div className="flex items-center gap-2">
                                <span className="font-semibold text-slate-900">{row.title}</span>
                                {row.isFeatured && (
                                  <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-700 inline-flex items-center gap-0.5">
                                    <Star className="h-3 w-3 -mt-0.5" />
                                    ویژه
                                  </span>
                                )}
                                {row.hasOverride && (
                                  <span className="rounded-full bg-teal-100 px-2 py-0.5 text-[10px] font-bold text-teal-700">
                                    ویرایش‌شده
                                  </span>
                                )}
                              </div>
                              <div className="mt-0.5 flex items-center gap-2 text-xs text-slate-500">
                                <span className="font-mono bg-slate-100 rounded px-1.5 py-0.5" dir="ltr">
                                  {row.code}
                                </span>
                                <span className="font-mono" dir="ltr">{row.previewUrl}</span>
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="px-5 py-4">
                          <span className="inline-flex items-center gap-1 rounded-full bg-violet-100 px-2.5 py-1 text-xs font-bold text-violet-700">
                            <Activity className="h-3 w-3" />
                            {row.categoryLabel}
                          </span>
                        </td>
                        <td className="px-5 py-4">
                          <CountCell
                            icon={<Award className="h-4 w-4" />}
                            iconClass="bg-amber-100 text-amber-700"
                            value={row.benefitsCount}
                          />
                        </td>
                        <td className="px-5 py-4">
                          <CountCell
                            icon={<MapPin className="h-4 w-4" />}
                            iconClass="bg-blue-100 text-blue-700"
                            value={row.coverageAreasCount}
                          />
                        </td>
                        <td className="px-5 py-4">
                          <div className="flex flex-col gap-1">
                            <div className="flex items-center gap-1.5">
                              <MessageSquareQuote className="h-4 w-4 text-emerald-600" />
                              <span className="text-xs font-bold text-slate-800">
                                {row.approvedTestimonialsCount.toLocaleString('fa-IR')} تایید شده /{' '}
                                {row.testimonialsCount.toLocaleString('fa-IR')}
                              </span>
                            </div>
                            {row.testimonialsCount > 0 && (
                              <div className="flex items-center gap-1 text-xs text-amber-600 font-bold">
                                <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                                میانگین: {Number(avgRating(row)).toLocaleString('fa-IR')}
                              </div>
                            )}
                          </div>
                        </td>
                        <td className="px-5 py-4">
                          <CountCell
                            icon={<Target className="h-4 w-4" />}
                            iconClass="bg-rose-100 text-rose-700"
                            value={row.targetPatientsCount}
                          />
                        </td>
                        <td className="px-5 py-4">
                          <div className="flex flex-col gap-1 items-start">
                            {row.isActive ? (
                              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-bold text-emerald-700">
                                <ShieldCheck className="h-3 w-3" />
                                فعال
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-bold text-slate-600">
                                غیرفعال
                              </span>
                            )}
                            {row.showInHomePage && (
                              <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-[10px] font-bold text-indigo-700">
                                صفحه اصلی
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-5 py-4">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <Link
                              href={row.previewUrl}
                              target="_blank"
                              className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50 inline-flex items-center gap-1"
                            >
                              <Eye className="h-3.5 w-3.5" />
                              پیش‌نمایش
                            </Link>
                            <Link
                              href={`/dashboard/admin/content/services/create?edit=${encodeURIComponent(row.slug)}&from=landings`}
                              className="rounded-lg border border-teal-200 bg-teal-50 px-2.5 py-1.5 text-xs font-medium text-teal-700 transition hover:bg-teal-100 inline-flex items-center gap-1"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                              ویرایش
                            </Link>
                            <button
                              type="button"
                              onClick={() => handleResetRequest(row)}
                              disabled={resettingSlug === row.slug || !row.hasOverride}
                              className="rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-medium text-rose-700 transition hover:bg-rose-100 inline-flex items-center gap-1 disabled:opacity-40"
                            >
                              {resettingSlug === row.slug ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <RotateCcw className="h-3.5 w-3.5" />
                              )}
                              بازنشانی
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            <div className="divide-y divide-slate-200 lg:hidden">
              {filteredRows.length === 0 ? (
                <div className="px-4 py-16 text-center text-slate-500">لندینگی یافت نشد.</div>
              ) : (
                filteredRows.map((row) => (
                  <div key={row.slug} className="space-y-4 p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3">
                        {row.heroImageUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={resolveApiUrl(row.heroImageUrl)}
                            alt={row.title}
                            className="h-10 w-10 shrink-0 rounded-xl object-cover border border-slate-200"
                            onError={(e) => {
                              (e.target as HTMLImageElement).style.visibility = 'hidden';
                            }}
                          />
                        ) : (
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-teal-100 to-blue-100 text-teal-700">
                            <Stethoscope className="h-5 w-5" />
                          </div>
                        )}
                        <div>
                          <div className="font-semibold text-slate-900">{row.title}</div>
                          <div className="text-xs text-slate-500 font-mono" dir="ltr">
                            {row.code} / {row.previewUrl}
                          </div>
                        </div>
                      </div>
                      <div className="flex flex-col gap-1">
                        {row.isActive ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-1 text-[10px] font-bold text-emerald-700">
                            فعال
                          </span>
                        ) : (
                          <span className="rounded-full bg-slate-100 px-2 py-1 text-[10px] font-bold text-slate-600">غیرفعال</span>
                        )}
                        {row.isFeatured && (
                          <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-700 inline-flex items-center gap-0.5">
                            <Star className="h-2.5 w-2.5" /> ویژه
                          </span>
                        )}
                        {row.hasOverride && (
                          <span className="rounded-full bg-teal-100 px-2 py-0.5 text-[10px] font-bold text-teal-700">
                            ویرایش‌شده
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="inline-flex items-center gap-1 rounded-full bg-violet-100 px-2.5 py-1 text-xs font-bold text-violet-700">
                      <Activity className="h-3 w-3" />
                      {row.categoryLabel}
                    </div>
                    <div className="grid grid-cols-2 gap-3 text-sm">
                      <div className="rounded-xl bg-slate-50 p-3">
                        <div className="text-xs text-slate-500">مزایا</div>
                        <div className="mt-1 font-bold text-slate-700">
                          {row.benefitsCount.toLocaleString('fa-IR')}
                        </div>
                      </div>
                      <div className="rounded-xl bg-slate-50 p-3">
                        <div className="text-xs text-slate-500">مناطق</div>
                        <div className="mt-1 font-bold text-slate-700">
                          {row.coverageAreasCount.toLocaleString('fa-IR')}
                        </div>
                      </div>
                      <div className="rounded-xl bg-slate-50 p-3">
                        <div className="text-xs text-slate-500">بخش‌های آموزشی</div>
                        <div className="mt-1 font-bold text-slate-700">
                          {row.seoSectionsCount.toLocaleString('fa-IR')}
                        </div>
                      </div>
                      <div className="rounded-xl bg-slate-50 p-3">
                        <div className="text-xs text-slate-500">بیماران هدف</div>
                        <div className="mt-1 font-bold text-slate-700">
                          {row.targetPatientsCount.toLocaleString('fa-IR')}
                        </div>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Link
                        href={row.previewUrl}
                        target="_blank"
                        className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 inline-flex items-center gap-1"
                      >
                        <Eye className="h-3.5 w-3.5" /> پیش‌نمایش
                      </Link>
                      <Link
                        href={`/dashboard/admin/content/services/create?edit=${encodeURIComponent(row.slug)}&from=landings`}
                        className="rounded-lg border border-teal-200 bg-teal-50 px-3 py-1.5 text-xs font-medium text-teal-700 inline-flex items-center gap-1"
                      >
                        <Pencil className="h-3.5 w-3.5" /> ویرایش
                      </Link>
                      <button
                        type="button"
                        onClick={() => handleResetRequest(row)}
                        disabled={resettingSlug === row.slug || !row.hasOverride}
                        className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-medium text-rose-700 inline-flex items-center gap-1 disabled:opacity-40"
                      >
                        {resettingSlug === row.slug ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <RotateCcw className="h-3.5 w-3.5" />
                        )}{' '}
                        بازنشانی
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="border-t border-slate-200 px-5 py-4 text-xs text-slate-500 flex items-center justify-between">
              <span>
                نمایش {filteredRows.length.toLocaleString('fa-IR')} لندینگ از{' '}
                {rows.length.toLocaleString('fa-IR')}
              </span>
              <div className="inline-flex items-center gap-1">
                <BookOpen className="h-3.5 w-3.5 text-teal-600" /> مدیریت لندینگ‌ها و صفحات سایت
              </div>
            </div>
          </>
        )}
      </div>
        </>
      )}

      <Dialog open={!!resetTarget} onOpenChange={(open) => !open && setResetTarget(null)}>
        <DialogContent className="max-w-md" dir="rtl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-right">
              <RotateCcw className="h-5 w-5 text-rose-600" />
              بازنشانی لندینگ به محتوای پیش‌فرض
            </DialogTitle>
            <DialogDescription className="pt-2 text-right leading-relaxed">
              آیا از بازنشانی «{resetTarget?.title}» به محتوای پیش‌فرض مطمئن هستید؟
              تمام تغییرات ذخیره‌شدهٔ این لندینگ حذف خواهد شد و قابل بازگردانی نیست.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:justify-start">
            <button
              type="button"
              onClick={confirmReset}
              className="rounded-xl bg-rose-600 px-4 py-2 text-sm font-bold text-white transition hover:bg-rose-700"
            >
              بله، بازنشانی کن
            </button>
            <button
              type="button"
              onClick={() => setResetTarget(null)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
            >
              انصراف
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function MetricCard({
  title,
  value,
  icon,
  iconClass,
}: {
  title: string;
  value: number | string;
  icon: React.ReactNode;
  iconClass: string;
}) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-center gap-4">
        <div className={`flex h-10 w-10 items-center justify-center rounded-xl ${iconClass}`}>{icon}</div>
        <div>
          <div className="text-xs font-medium text-slate-500">{title}</div>
          <div className="mt-1 text-2xl font-bold text-slate-900">{value}</div>
        </div>
      </div>
    </div>
  );
}

function CountCell({
  icon,
  iconClass,
  value,
}: {
  icon: React.ReactNode;
  iconClass: string;
  value: number;
}) {
  return (
    <div className="flex items-center gap-1.5">
      <div className={`flex h-8 w-8 items-center justify-center rounded-lg ${iconClass}`}>{icon}</div>
      <span className="text-sm font-bold text-slate-800">{(value ?? 0).toLocaleString('fa-IR')}</span>
    </div>
  );
}
