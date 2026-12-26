'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { toast } from 'react-hot-toast';
import {
  Plus,
  Eye,
  Search,
  Pencil,
  Trash2,
  MapPin,
  CheckCircle2,
  Users,
  EyeOff,
  AlertCircle,
  Layers,
  ArrowUpDown,
  RefreshCw,
  PowerOff,
  ShoppingBag,
  UserCheck,
  ClipboardList,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/badge';
import adminContentApi, { type CityListItem } from '@/lib/content-admin-api';

const toFaDigits = (num: number | string) =>
  String(num).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[Number(d)]);

const formatNumber = (num: number) => toFaDigits(num.toLocaleString('en-US'));

export const MARKET_STATUS_LABELS: Record<string, string> = {
  Planning: 'در حال برنامه‌ریزی',
  Recruiting: 'در حال جذب نیرو',
  ReadyForRequests: 'آماده دریافت درخواست',
  LimitedOperation: 'فعالیت محدود',
  FullyOperational: 'فعالیت کامل',
  TemporarilyInactive: 'موقتاً غیرفعال',
};

export const PUBLISH_STATUS_LABELS: Record<string, string> = {
  Draft: 'پیش‌نویس',
  NeedsCompletion: 'نیازمند تکمیل',
  ReadyToPublish: 'آماده انتشار',
  Published: 'منتشرشده',
  PublishedNoIndex: 'منتشرشده (Noindex)',
  Inactive: 'غیرفعال',
};

const READINESS_LABELS: Record<string, string> = {
  Excellent: 'عالی',
  Good: 'خوب',
  Fair: 'متوسط',
  Weak: 'ضعیف',
};

const marketStatusColor = (status: string): string => {
  switch (status) {
    case 'FullyOperational':
      return 'bg-emerald-100 text-emerald-700 border-emerald-200';
    case 'LimitedOperation':
      return 'bg-amber-100 text-amber-700 border-amber-200';
    case 'ReadyForRequests':
      return 'bg-blue-100 text-blue-700 border-blue-200';
    case 'Recruiting':
      return 'bg-indigo-100 text-indigo-700 border-indigo-200';
    case 'TemporarilyInactive':
      return 'bg-rose-100 text-rose-700 border-rose-200';
    default:
      return 'bg-slate-100 text-slate-600 border-slate-200';
  }
};

const publishStatusColor = (status: string): string => {
  switch (status) {
    case 'Published':
      return 'bg-emerald-100 text-emerald-700 border-emerald-200';
    case 'PublishedNoIndex':
      return 'bg-teal-100 text-teal-700 border-teal-200';
    case 'ReadyToPublish':
      return 'bg-blue-100 text-blue-700 border-blue-200';
    case 'NeedsCompletion':
      return 'bg-amber-100 text-amber-700 border-amber-200';
    case 'Inactive':
      return 'bg-rose-100 text-rose-700 border-rose-200';
    default:
      return 'bg-slate-100 text-slate-600 border-slate-200';
  }
};

const readinessColor = (score: number): string => {
  if (score >= 85) return 'text-emerald-600';
  if (score >= 60) return 'text-blue-600';
  if (score >= 35) return 'text-amber-600';
  return 'text-rose-600';
};

type SortKey = 'name' | 'createdat' | 'updatedat' | 'publishedat' | 'servicecount' | 'areascount';

export default function CitiesAdminPage() {
  const [cities, setCities] = useState<CityListItem[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [provinces, setProvinces] = useState<string[]>([]);
  const [selected, setSelected] = useState<Set<number>>(new Set());

  const [search, setSearch] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [province, setProvince] = useState('');
  const [publishStatus, setPublishStatus] = useState('');
  const [marketStatus, setMarketStatus] = useState('');
  const [indexStatus, setIndexStatus] = useState('');
  const [activeFilter, setActiveFilter] = useState<'all' | 'active' | 'inactive'>('all');

  const [sortBy, setSortBy] = useState<SortKey>('updatedat');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [page, setPage] = useState(1);
  const [pageSize] = useState(20);

  const loadCities = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminContentApi.listCities({
        page,
        pageSize,
        search: appliedSearch.trim() || undefined,
        province: province || undefined,
        publishStatus: publishStatus || undefined,
        marketStatus: marketStatus || undefined,
        indexStatus: indexStatus || undefined,
        isActive: activeFilter === 'all' ? undefined : activeFilter === 'active',
        sortBy,
        sortDir,
      });
      setCities(res?.items ?? []);
      setTotal(res?.total ?? 0);
      setSelected(new Set());
    } catch (err: any) {
      const msg = err?.response?.data?.message ?? err?.message ?? 'خطا در دریافت فهرست شهرها';
      toast.error(msg);
      setCities([]);
      setTotal(0);
    } finally {
      setLoading(false);
    }
  }, [page, pageSize, appliedSearch, province, publishStatus, marketStatus, indexStatus, activeFilter, sortBy, sortDir]);

  useEffect(() => {
    loadCities();
  }, [loadCities]);

  useEffect(() => {
    adminContentApi
      .listCityProvinces()
      .then((list) => setProvinces(Array.isArray(list) ? list : []))
      .catch(() => setProvinces([]));
  }, []);

  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  const handleSort = (key: SortKey) => {
    if (sortBy === key) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(key);
      setSortDir('desc');
    }
    setPage(1);
  };

  const applySearch = () => {
    setAppliedSearch(search);
    setPage(1);
  };

  const resetFilters = () => {
    setSearch('');
    setAppliedSearch('');
    setProvince('');
    setPublishStatus('');
    setMarketStatus('');
    setIndexStatus('');
    setActiveFilter('all');
    setPage(1);
  };

  const allOnPageSelected = cities.length > 0 && cities.every((c) => selected.has(c.id));

  const toggleAllOnPage = () => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (allOnPageSelected) {
        cities.forEach((c) => next.delete(c.id));
      } else {
        cities.forEach((c) => next.add(c.id));
      }
      return next;
    });
  };

  const toggleOne = (id: number) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleDelete = async (id: number) => {
    if (!confirm('آیا از حذف این شهر اطمینان دارید؟ با حذف شهر، خدمات و مناطق مرتبط آن نیز حذف می‌شوند.')) return;
    try {
      await adminContentApi.deleteCity(id);
      toast.success('شهر با موفقیت حذف شد');
      loadCities();
    } catch (err: any) {
      const msg = err?.response?.data?.message ?? err?.message ?? 'خطا در حذف شهر';
      toast.error(msg);
    }
  };

  const handleToggleActive = async (city: CityListItem) => {
    const next = !city.isActive;
    try {
      await adminContentApi.updateCity(city.id, { isActive: next });
      setCities((prev) => prev.map((c) => (c.id === city.id ? { ...c, isActive: next } : c)));
      toast.success(next ? 'شهر فعال شد' : 'شهر غیرفعال شد');
    } catch (err: any) {
      const msg = err?.response?.data?.message ?? err?.message ?? 'خطا در تغییر وضعیت شهر';
      toast.error(msg);
    }
  };

  const bulkAction = async (action: 'activate' | 'deactivate' | 'delete') => {
    const ids = Array.from(selected);
    if (ids.length === 0) {
      toast.error('هیچ شهری انتخاب نشده است');
      return;
    }
    const label = action === 'delete' ? 'حذف' : action === 'activate' ? 'فعال‌سازی' : 'غیرفعال‌سازی';
    if (!confirm(`آیا از ${label} ${toFaDigits(ids.length)} شهر انتخاب‌شده اطمینان دارید؟`)) return;
    try {
      await adminContentApi.bulkCityAction(ids, action);
      toast.success(`عملیات ${label} با موفقیت انجام شد`);
      loadCities();
    } catch (err: any) {
      const msg = err?.response?.data?.message ?? err?.message ?? 'خطا در عملیات گروهی';
      toast.error(msg);
    }
  };

  const activeCount = useMemo(() => cities.filter((c) => c.isActive).length, [cities]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <h1 className="text-2xl font-black text-gray-900">مدیریت بازار محلی شهرها</h1>
          <p className="mt-2 text-sm text-gray-500">
            مدیریت لندینگ اختصاصی، خدمات، مناطق، آگهی‌ها، ارائه‌دهندگان، سئو و وضعیت بازار هر شهر.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link href="/cities" target="_blank">
            <Button variant="ghost" size="sm">
              <Eye className="ml-2 h-4 w-4" />
              پیش‌نمایش عمومی /cities
            </Button>
          </Link>
          <Link href="/dashboard/admin/content/cities/create">
            <Button size="sm">
              <Plus className="ml-2 h-4 w-4" />
              شهر جدید
            </Button>
          </Link>
        </div>
      </div>

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard
          title="کل شهرهای فیلترشده"
          value={formatNumber(total)}
          icon={<MapPin className="h-5 w-5 text-teal-600" />}
          colorClass="bg-teal-50"
        />
        <MetricCard
          title="فعال در این صفحه"
          value={formatNumber(activeCount)}
          icon={<CheckCircle2 className="h-5 w-5 text-emerald-600" />}
          colorClass="bg-emerald-50"
        />
        <MetricCard
          title="انتخاب‌شده"
          value={formatNumber(selected.size)}
          icon={<Layers className="h-5 w-5 text-indigo-600" />}
          colorClass="bg-indigo-50"
        />
        <MetricCard
          title="تعداد استان‌ها"
          value={formatNumber(provinces.length)}
          icon={<Users className="h-5 w-5 text-blue-600" />}
          colorClass="bg-blue-50"
        />
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="relative sm:col-span-2">
            <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && applySearch()}
              placeholder="جستجو: نام شهر، نامک، استان، شماره تماس..."
              className="w-full rounded-2xl border border-gray-200 bg-white py-2.5 pr-9 pl-3 text-sm outline-none focus:border-teal-500"
            />
          </div>

          <select
            value={province}
            onChange={(e) => {
              setProvince(e.target.value);
              setPage(1);
            }}
            className="rounded-2xl border border-gray-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-teal-500"
          >
            <option value="">همه استان‌ها</option>
            {provinces.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>

          <select
            value={activeFilter}
            onChange={(e) => {
              setActiveFilter(e.target.value as 'all' | 'active' | 'inactive');
              setPage(1);
            }}
            className="rounded-2xl border border-gray-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-teal-500"
          >
            <option value="all">همه (فعال/غیرفعال)</option>
            <option value="active">فعال</option>
            <option value="inactive">غیرفعال</option>
          </select>

          <select
            value={publishStatus}
            onChange={(e) => {
              setPublishStatus(e.target.value);
              setPage(1);
            }}
            className="rounded-2xl border border-gray-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-teal-500"
          >
            <option value="">همه وضعیت‌های انتشار</option>
            {Object.entries(PUBLISH_STATUS_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>

          <select
            value={marketStatus}
            onChange={(e) => {
              setMarketStatus(e.target.value);
              setPage(1);
            }}
            className="rounded-2xl border border-gray-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-teal-500"
          >
            <option value="">همه وضعیت‌های بازار</option>
            {Object.entries(MARKET_STATUS_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>

          <select
            value={indexStatus}
            onChange={(e) => {
              setIndexStatus(e.target.value);
              setPage(1);
            }}
            className="rounded-2xl border border-gray-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-teal-500"
          >
            <option value="">همه وضعیت‌های ایندکس</option>
            <option value="index">Index</option>
            <option value="noindex">Noindex</option>
          </select>

          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={applySearch} disabled={loading} className="flex-1">
              <Search className="ml-2 h-4 w-4" />
              جستجو
            </Button>
            <Button variant="ghost" size="sm" onClick={resetFilters} disabled={loading}>
              <RefreshCw className="ml-2 h-4 w-4" />
              حذف فیلترها
            </Button>
          </div>
        </div>

        {selected.size > 0 && (
          <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-indigo-100 bg-indigo-50/60 p-3">
            <span className="text-xs font-bold text-indigo-700">
              {toFaDigits(selected.size)} شهر انتخاب شده است:
            </span>
            <Button variant="outline" size="sm" onClick={() => bulkAction('activate')}>
              <CheckCircle2 className="ml-1.5 h-4 w-4" />
              فعال‌سازی
            </Button>
            <Button variant="outline" size="sm" onClick={() => bulkAction('deactivate')}>
              <PowerOff className="ml-1.5 h-4 w-4" />
              غیرفعال‌سازی
            </Button>
            <Button variant="danger" size="sm" onClick={() => bulkAction('delete')}>
              <Trash2 className="ml-1.5 h-4 w-4" />
              حذف
            </Button>
            <button
              type="button"
              onClick={() => setSelected(new Set())}
              className="mr-auto text-xs font-bold text-indigo-600 hover:text-indigo-800"
            >
              لغو انتخاب
            </button>
          </div>
        )}
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        {loading ? (
          <div className="py-20 flex flex-col items-center justify-center text-center px-4">
            <div className="text-sm font-bold text-slate-500">در حال بارگذاری شهرها...</div>
          </div>
        ) : cities.length === 0 ? (
          <div className="py-20 flex flex-col items-center justify-center text-center px-4">
            <div className="w-16 h-16 rounded-full bg-slate-100 flex items-center justify-center mb-4">
              <AlertCircle className="h-8 w-8 text-slate-400" />
            </div>
            <h3 className="text-lg font-black text-gray-900 mb-1">شهری یافت نشد</h3>
            <p className="text-sm text-gray-500 max-w-sm">
              با تغییر فیلترها جستجوی دیگری انجام دهید یا با دکمه «شهر جدید» اولین شهر را اضافه کنید.
            </p>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="table-grid w-full text-right text-sm">
                <thead className="bg-slate-50 border-b border-slate-200">
                  <tr>
                    <th className="px-4 py-3.5">
                      <input
                        type="checkbox"
                        checked={allOnPageSelected}
                        onChange={toggleAllOnPage}
                        className="h-4 w-4 accent-teal-600"
                        aria-label="انتخاب همه"
                      />
                    </th>
                    <th
                      className="px-4 py-3.5 font-bold text-slate-600 text-xs whitespace-nowrap cursor-pointer select-none"
                      onClick={() => handleSort('name')}
                    >
                      <span className="inline-flex items-center gap-1">
                        نام شهر <ArrowUpDown className="h-3 w-3" />
                      </span>
                    </th>
                    <th className="px-4 py-3.5 font-bold text-slate-600 text-xs whitespace-nowrap">وضعیت بازار</th>
                    <th className="px-4 py-3.5 font-bold text-slate-600 text-xs whitespace-nowrap">انتشار / ایندکس</th>
                    <th
                      className="px-4 py-3.5 font-bold text-slate-600 text-xs whitespace-nowrap cursor-pointer select-none"
                      onClick={() => handleSort('servicecount')}
                    >
                      <span className="inline-flex items-center gap-1">
                        خدمات <ArrowUpDown className="h-3 w-3" />
                      </span>
                    </th>
                    <th className="px-4 py-3.5 font-bold text-slate-600 text-xs whitespace-nowrap">آمار واقعی</th>
                    <th
                      className="px-4 py-3.5 font-bold text-slate-600 text-xs whitespace-nowrap cursor-pointer select-none"
                      onClick={() => handleSort('areascount')}
                    >
                      <span className="inline-flex items-center gap-1">
                        مناطق <ArrowUpDown className="h-3 w-3" />
                      </span>
                    </th>
                    <th className="px-4 py-3.5 font-bold text-slate-600 text-xs whitespace-nowrap">امتیاز آمادگی</th>
                    <th
                      className="px-4 py-3.5 font-bold text-slate-600 text-xs whitespace-nowrap cursor-pointer select-none"
                      onClick={() => handleSort('updatedat')}
                    >
                      <span className="inline-flex items-center gap-1">
                        آخرین ویرایش <ArrowUpDown className="h-3 w-3" />
                      </span>
                    </th>
                    <th className="px-4 py-3.5 font-bold text-slate-600 text-xs whitespace-nowrap">عملیات</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {cities.map((city) => (
                    <tr key={city.id} className="hover:bg-slate-50/60 transition-colors">
                      <td className="px-4 py-3.5">
                        <input
                          type="checkbox"
                          checked={selected.has(city.id)}
                          onChange={() => toggleOne(city.id)}
                          className="h-4 w-4 accent-teal-600"
                          aria-label={`انتخاب ${city.name}`}
                        />
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-3 min-w-[210px]">
                          {city.coverImageUrl ? (
                            <img
                              src={city.coverImageUrl}
                              alt={city.name}
                              className="w-10 h-10 rounded-lg object-cover flex-shrink-0 border border-slate-200"
                              onError={(e) => {
                                (e.target as HTMLImageElement).style.display = 'none';
                              }}
                            />
                          ) : (
                            <div className="w-10 h-10 rounded-lg bg-teal-50 flex items-center justify-center flex-shrink-0">
                              <MapPin className="h-5 w-5 text-teal-600" />
                            </div>
                          )}
                          <div className="min-w-0">
                            <div className="font-bold text-gray-900 truncate max-w-[200px]">{city.name}</div>
                            <div className="text-xs text-slate-400 mt-0.5">
                              {city.province ? `استان ${city.province}` : 'بدون استان'}
                            </div>
                            <div className="text-[11px] text-slate-400 font-mono mt-0.5" dir="ltr">
                              /cities/{city.slug}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <Badge className={marketStatusColor(city.marketStatus)}>
                          {MARKET_STATUS_LABELS[city.marketStatus] ?? city.marketStatus}
                        </Badge>
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap space-y-1">
                        <Badge className={publishStatusColor(city.publishStatus)}>
                          {PUBLISH_STATUS_LABELS[city.publishStatus] ?? city.publishStatus}
                        </Badge>
                        <div className="text-[11px] font-bold">
                          {city.isNoIndex ? (
                            <span className="text-rose-600">Noindex</span>
                          ) : (
                            <span className="text-emerald-600">Index</span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <span className="inline-flex items-center rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-bold text-emerald-700">
                          {toFaDigits(city.serviceCount)} خدمت
                        </span>
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <div className="flex flex-col gap-1 text-[11px] text-slate-600">
                          <span className="inline-flex items-center gap-1">
                            <ShoppingBag className="h-3 w-3 text-amber-500" />
                            {toFaDigits(city.activeAdCount)} آگهی
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <UserCheck className="h-3 w-3 text-blue-500" />
                            {toFaDigits(city.verifiedProviderCount)} ارائه‌دهنده
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <ClipboardList className="h-3 w-3 text-indigo-500" />
                            {toFaDigits(city.serviceRequestCount)} درخواست
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <span className="inline-flex items-center rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-bold text-blue-700">
                          {toFaDigits(city.areasCount)} منطقه
                        </span>
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <div className={`text-lg font-black ${readinessColor(city.readinessScore)}`}>
                          {toFaDigits(city.readinessScore)}
                        </div>
                        <div className="text-[11px] text-slate-400">
                          {READINESS_LABELS[city.readinessLevel] ?? city.readinessLevel}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap text-xs text-slate-500">
                        {city.updatedAt ? toFaDigits(city.updatedAt.slice(0, 10)) : '—'}
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <div className="flex items-center gap-1">
                          <Link
                            href={`/cities/${city.slug}`}
                            target="_blank"
                            title="پیش‌نمایش"
                            className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500 hover:text-teal-600 transition-colors"
                          >
                            <Eye className="h-4 w-4" />
                          </Link>
                          <Link
                            href={`/dashboard/admin/content/cities/create?edit=${city.id}`}
                            title="ویرایش"
                            className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500 hover:text-blue-600 transition-colors"
                          >
                            <Pencil className="h-4 w-4" />
                          </Link>
                          <button
                            type="button"
                            title={city.isActive ? 'غیرفعال کردن' : 'فعال کردن'}
                            onClick={() => handleToggleActive(city)}
                            className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500 hover:text-emerald-600 transition-colors"
                          >
                            {city.isActive ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                          </button>
                          <button
                            type="button"
                            title="حذف"
                            onClick={() => handleDelete(city.id)}
                            className="p-1.5 rounded-lg hover:bg-rose-50 text-slate-500 hover:text-rose-600 transition-colors"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {totalPages > 1 && (
              <div className="border-t border-slate-200 px-4 py-4 flex flex-col sm:flex-row items-center justify-between gap-3">
                <div className="text-xs text-slate-500">
                  نمایش {toFaDigits((page - 1) * pageSize + 1)} تا{' '}
                  {toFaDigits(Math.min(page * pageSize, total))} از {toFaDigits(total)} شهر
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    disabled={page === 1}
                    className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 disabled:opacity-40 hover:bg-slate-50 disabled:hover:bg-transparent transition-colors"
                  >
                    قبلی
                  </button>
                  <span className="px-2 text-xs font-bold text-slate-600">
                    صفحه {toFaDigits(page)} از {toFaDigits(totalPages)}
                  </span>
                  <button
                    type="button"
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    disabled={page === totalPages}
                    className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 disabled:opacity-40 hover:bg-slate-50 disabled:hover:bg-transparent transition-colors"
                  >
                    بعدی
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-2xl bg-indigo-50 flex items-center justify-center flex-shrink-0">
            <Layers className="h-5 w-5 text-indigo-600" />
          </div>
          <div className="text-sm text-slate-600 leading-relaxed">
            هر شهر دارای Hero اختصاصی، وضعیت بازار مستقل از انتشار، خدمات و قیمت‌های محلی، مناطق تحت پوشش،
            آگهی‌ها و ارائه‌دهندگان متصل، سئوی پیشرفته و امتیاز آمادگی انتشار است. برای ویرایش کامل روی آیکون
            ویرایش هر ردیف کلیک کنید.
          </div>
        </div>
      </section>
    </div>
  );
}

function MetricCard({
  title,
  value,
  icon,
  colorClass = 'bg-gray-50',
}: {
  title: string;
  value: number | string;
  icon: React.ReactNode;
  colorClass?: string;
}) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-center justify-between">
        <div>
          <div className="text-sm font-bold text-gray-500">{title}</div>
          <div className="mt-2 text-3xl font-black text-gray-900">{value}</div>
        </div>
        <div className={`rounded-2xl ${colorClass} p-3`}>{icon}</div>
      </div>
    </div>
  );
}
