'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { toast } from 'react-hot-toast';
import {
  Plus,
  Eye,
  Search,
  Filter,
  Pencil,
  Trash2,
  Download,
  Stethoscope,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  BarChart,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import adminContentApi, { type DiseaseItem } from '@/lib/content-admin-api';

const faDate = (d?: string | null) =>
  d
    ? new Intl.DateTimeFormat('fa-IR-u-ca-persian', {
        dateStyle: 'medium',
      }).format(new Date(d))
    : '—';

const toFaDigits = (num: number | string) =>
  String(num).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[Number(d)]);

const getSeverityInfo = (level: number) => {
  if (level >= 80)
    return {
      label: 'بحرانی',
      en: 'Critical',
      className: 'bg-red-50 text-red-700 border border-red-200',
    };
  if (level >= 60)
    return {
      label: 'شدید',
      en: 'Severe',
      className: 'bg-orange-50 text-orange-700 border border-orange-200',
    };
  if (level >= 35)
    return {
      label: 'متوسط',
      en: 'Moderate',
      className: 'bg-blue-50 text-blue-700 border border-blue-200',
    };
  return {
    label: 'خفیف',
    en: 'Mild',
    className: 'bg-emerald-50 text-emerald-700 border border-emerald-200',
  };
};

export default function DiseasesAdminPage() {
  const [diseases, setDiseases] = useState<DiseaseItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive' | 'immediate'>('all');
  const [togglingId, setTogglingId] = useState<number | null>(null);
  const [page, setPage] = useState(1);
  const pageSize = 10;

  const loadDiseases = async () => {
    setLoading(true);
    try {
      const res = await adminContentApi.listDiseases({ page: 1, pageSize: 200 });
      setDiseases(res?.items ?? []);
    } catch (err: any) {
      const msg = err?.response?.data?.message ?? err?.message ?? 'خطا در دریافت فهرست بیماری‌ها';
      toast.error(msg);
      setDiseases([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDiseases();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const filtered = useMemo(() => {
    return diseases.filter((item) => {
      const q = search.trim().toLowerCase();
      const matchesSearch =
        !q ||
        item.name.toLowerCase().includes(q) ||
        item.slug.toLowerCase().includes(q) ||
        (item.icd10Code || '').toLowerCase().includes(q);
      let matchesStatus = true;
      if (statusFilter === 'active') matchesStatus = item.isActive !== false;
      if (statusFilter === 'inactive') matchesStatus = item.isActive === false;
      if (statusFilter === 'immediate') matchesStatus = item.requiresImmediateMedicalAttention === true;
      return matchesSearch && matchesStatus;
    });
  }, [diseases, search, statusFilter]);

  const metrics = useMemo(() => {
    const total = diseases.length;
    const active = diseases.filter((d) => d.isActive !== false).length;
    const immediate = diseases.filter((d) => d.requiresImmediateMedicalAttention).length;
    const relatedArticles = diseases.reduce((sum, d) => sum + (d.articleCount || 0), 0);
    return { total, active, immediate, relatedArticles };
  }, [diseases]);

  const paginated = useMemo(() => {
    const start = (page - 1) * pageSize;
    return filtered.slice(start, start + pageSize);
  }, [filtered, page]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));

  const handleDelete = async (item: DiseaseItem) => {
    if (!confirm(`آیا از حذف بیماری «${item.name}» اطمینان دارید؟`)) return;
    try {
      await adminContentApi.deleteDisease(item.id);
      setDiseases((prev) => prev.filter((d) => d.id !== item.id));
      toast.success('بیماری با موفقیت حذف شد');
    } catch (err: any) {
      const msg = err?.response?.data?.message ?? err?.message ?? 'خطا در حذف بیماری';
      toast.error(msg);
    }
  };

  const handleToggleActive = async (item: DiseaseItem) => {
    const nextActive = !item.isActive;
    setTogglingId(item.id);
    try {
      await adminContentApi.updateDisease(item.id, { isActive: nextActive });
      setDiseases((prev) =>
        prev.map((d) => (d.id === item.id ? { ...d, isActive: nextActive } : d))
      );
      toast.success(nextActive ? 'بیماری فعال شد' : 'بیماری غیرفعال شد');
    } catch (err: any) {
      const msg = err?.response?.data?.message ?? err?.message ?? 'خطا در تغییر وضعیت بیماری';
      toast.error(msg);
    } finally {
      setTogglingId(null);
    }
  };

  return (
    <div className="space-y-6 p-4 sm:p-6 lg:p-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-2xl font-black text-gray-900">مدیریت بیماری‌ها</h1>
          <p className="mt-2 text-sm text-slate-500">
            محتوای پزشکی بیماری‌ها را مدیریت کنید؛ نام، شدت، بررسی پزشکی و مقالات مرتبط.
          </p>
        </div>
        <div className="flex flex-row-reverse flex-wrap items-center gap-2">
          <Link
            href="/diseases"
            target="_blank"
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-bold text-slate-700 shadow-sm transition hover:bg-slate-50"
          >
            <Eye className="h-4 w-4" />
            پیش‌نمایش عمومی
          </Link>
          <Link
            href="/dashboard/admin/content/diseases/create"
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-teal-600 px-4 py-2 text-sm font-bold text-white shadow-sm transition hover:bg-teal-700"
          >
            <Plus className="h-4 w-4" />
            بیماری جدید
          </Link>
        </div>
      </div>

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard
          title="کل بیماری‌ها"
          value={metrics.total}
          icon={<Stethoscope className="h-5 w-5 text-teal-600" />}
          tint="bg-teal-50"
        />
        <MetricCard
          title="بیماری‌های فعال"
          value={metrics.active}
          icon={<CheckCircle2 className="h-5 w-5 text-emerald-600" />}
          tint="bg-emerald-50"
        />
        <MetricCard
          title="نیاز به مراقبت فوری"
          value={metrics.immediate}
          icon={<AlertTriangle className="h-5 w-5 text-red-600" />}
          tint="bg-red-50"
        />
        <MetricCard
          title="مجموع مقالات مرتبط"
          value={metrics.relatedArticles}
          icon={<BarChart className="h-5 w-5 text-blue-600" />}
          tint="bg-blue-50"
        />
      </section>

      <section className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="relative">
              <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="جستجو: نام بیماری، slug، کد ICD..."
                className="w-full rounded-2xl border border-slate-200 bg-white py-2 pr-9 pl-3 text-sm outline-none focus:border-teal-500"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value as 'all' | 'active' | 'inactive' | 'immediate');
                setPage(1);
              }}
              className="rounded-2xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-teal-500"
            >
              <option value="all">همه وضعیت‌ها</option>
              <option value="active">فعال</option>
              <option value="inactive">غیرفعال</option>
              <option value="immediate">نیاز به مراقبت فوری</option>
            </select>
          </div>
          <div className="flex flex-row-reverse items-center gap-2">
            <Button variant="outline" size="sm" className="flex-row-reverse" onClick={loadDiseases}>
              <Filter className="h-4 w-4" />
              بازخوانی
            </Button>
            <Button variant="secondary" size="sm" className="flex-row-reverse" disabled>
              <Download className="h-4 w-4" />
              خروجی اکسل
            </Button>
          </div>
        </div>

        <div className="mt-5 overflow-x-auto">
          {loading ? (
            <div className="flex flex-col items-center justify-center gap-3 py-16">
              <div className="h-8 w-8 animate-spin rounded-full border-4 border-teal-100 border-t-teal-600" />
              <div className="text-sm font-bold text-slate-500">در حال بارگذاری بیماری‌ها...</div>
            </div>
          ) : filtered.length === 0 ? (
            <EmptyState
              title="هنوز بیماری ثبت نشده است"
              description="با دکمه «بیماری جدید» اولین بیماری را اضافه کنید."
              icon={<Stethoscope className="h-12 w-12 text-slate-300" />}
            />
          ) : (
            <table className="table-grid w-full border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-100 text-slate-500">
                  <th className="px-3 py-3 text-right font-bold">ردیف</th>
                  <th className="px-3 py-3 text-right font-bold">نام بیماری</th>
                  <th className="px-3 py-3 text-right font-bold">شدت</th>
                  <th className="px-3 py-3 text-right font-bold">شیوع</th>
                  <th className="px-3 py-3 text-right font-bold">بررسی پزشکی</th>
                  <th className="px-3 py-3 text-right font-bold">مقالات مرتبط</th>
                  <th className="px-3 py-3 text-right font-bold">وضعیت فعال</th>
                  <th className="px-3 py-3 text-right font-bold">تاریخ بروزرسانی</th>
                  <th className="px-3 py-3 text-left font-bold">عملیات</th>
                </tr>
              </thead>
              <tbody>
                {paginated.map((d, idx) => {
                  const sev = getSeverityInfo(d.severityLevel || 0);
                  const hasReviewer = !!d.medicalReviewer;
                  const isActive = d.isActive !== false;
                  const prevRank = d.prevalenceRank;
                  const reviewerName = d.medicalReviewer
                    ? `${d.medicalReviewer.firstName} ${d.medicalReviewer.lastName}`.trim()
                    : '';
                  return (
                    <tr
                      key={d.id}
                      className="border-b border-slate-50 align-middle transition hover:bg-slate-50/60"
                    >
                      <td className="px-3 py-4 text-slate-600">
                        {toFaDigits((page - 1) * pageSize + idx + 1)}
                      </td>
                      <td className="px-3 py-4">
                        <div className="font-black text-gray-900">{d.name}</div>
                        <div className="mt-0.5 text-xs text-slate-500" dir="ltr">
                          /{d.slug}
                        </div>
                      </td>
                      <td className="px-3 py-4">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-bold ${sev.className}`}
                        >
                          {sev.label}
                        </span>
                      </td>
                      <td className="px-3 py-4 text-slate-600">
                        {prevRank ? toFaDigits(prevRank) : '—'}
                      </td>
                      <td className="px-3 py-4">
                        {hasReviewer ? (
                          <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-bold text-emerald-700">
                            <CheckCircle2 className="h-3 w-3" />
                            {reviewerName || 'تایید شده'}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-xs font-bold text-slate-500">
                            <XCircle className="h-3 w-3" />
                            بدون بررسی
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-4 text-slate-700">
                        <span className="rounded-xl bg-slate-100 px-2.5 py-1 text-xs font-bold">
                          {toFaDigits(d.articleCount || 0)} مقاله
                        </span>
                      </td>
                      <td className="px-3 py-4">
                        <button
                          type="button"
                          disabled={togglingId === d.id}
                          onClick={() => handleToggleActive(d)}
                          title={isActive ? 'غیرفعال کردن' : 'فعال کردن'}
                          className={`inline-flex h-5 w-9 items-center rounded-full transition disabled:opacity-50 ${
                            isActive ? 'bg-teal-600' : 'bg-slate-200'
                          }`}
                        >
                          <span
                            className={`h-4 w-4 rounded-full bg-white shadow transition ${
                              isActive ? 'mr-4' : 'mr-0.5'
                            }`}
                          />
                        </button>
                      </td>
                      <td className="px-3 py-4 text-xs text-slate-500">
                        {faDate(d.updatedAt || d.createdAt)}
                      </td>
                      <td className="px-3 py-4">
                        <div className="flex flex-row-reverse items-center justify-start gap-1">
                          <Link
                            href={`/diseases/${d.slug}`}
                            target="_blank"
                            className="inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white p-2 text-slate-600 transition hover:bg-slate-50"
                            title="پیش‌نمایش"
                          >
                            <Eye className="h-4 w-4" />
                          </Link>
                          <Link
                            href={`/dashboard/admin/content/diseases/create?edit=${d.id}`}
                            className="inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white p-2 text-slate-600 transition hover:bg-slate-50"
                            title="ویرایش"
                          >
                            <Pencil className="h-4 w-4" />
                          </Link>
                          <button
                            type="button"
                            onClick={() => handleDelete(d)}
                            className="inline-flex items-center justify-center rounded-xl border border-red-100 bg-white p-2 text-red-600 transition hover:bg-red-50"
                            title="حذف"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>

        {!loading && filtered.length > 0 && (
          <Pagination page={page} totalPages={totalPages} onChange={setPage} />
        )}
      </section>
    </div>
  );
}

function MetricCard({
  title,
  value,
  icon,
  tint = 'bg-slate-50',
}: {
  title: string;
  value: number;
  icon: React.ReactNode;
  tint?: string;
}) {
  return (
    <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
      <div className="flex flex-row-reverse items-center justify-between">
        <div className="text-left">
          <div className="text-sm font-bold text-slate-500">{title}</div>
          <div className="mt-2 text-3xl font-black text-gray-900">
            {toFaDigits(value)}
          </div>
        </div>
        <div className={`rounded-2xl p-3 ${tint}`}>{icon}</div>
      </div>
    </div>
  );
}

function Pagination({
  page,
  totalPages,
  onChange,
}: {
  page: number;
  totalPages: number;
  onChange: (p: number) => void;
}) {
  const pages = Array.from({ length: totalPages }, (_, i) => i + 1);
  return (
    <div className="mt-5 flex flex-row-reverse items-center justify-between gap-3 border-t border-slate-100 pt-4">
      <div className="text-xs text-slate-500">
        صفحه {toFaDigits(page)} از {toFaDigits(totalPages)}
      </div>
      <div className="flex flex-row-reverse items-center gap-1">
        <button
          type="button"
          onClick={() => onChange(Math.max(1, page - 1))}
          disabled={page === 1}
          className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-600 transition hover:bg-slate-50 disabled:opacity-50"
        >
          قبلی
        </button>
        {pages.map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => onChange(p)}
            className={`rounded-xl px-3 py-1.5 text-xs font-bold transition ${
              p === page
                ? 'bg-teal-600 text-white shadow-sm'
                : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
            }`}
          >
            {toFaDigits(p)}
          </button>
        ))}
        <button
          type="button"
          onClick={() => onChange(Math.min(totalPages, page + 1))}
          disabled={page === totalPages}
          className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-600 transition hover:bg-slate-50 disabled:opacity-50"
        >
          بعدی
        </button>
      </div>
    </div>
  );
}

function EmptyState({
  title,
  description,
  icon,
}: {
  title: string;
  description: string;
  icon: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-16 text-center">
      {icon}
      <div className="font-black text-gray-900">{title}</div>
      <div className="text-sm text-slate-500">{description}</div>
    </div>
  );
}
