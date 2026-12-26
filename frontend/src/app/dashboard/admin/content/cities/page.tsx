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
  MapPin,
  Map,
  CheckCircle2,
  Users,
  Phone,
  EyeOff,
  AlertCircle,
  Layers,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/badge';
import adminContentApi, { type CityListItem } from '@/lib/content-admin-api';

const toFaDigits = (num: number | string) =>
  String(num).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[Number(d)]);

const formatNumber = (num: number) => toFaDigits(num.toLocaleString('en-US'));

export default function CitiesAdminPage() {
  const [cities, setCities] = useState<CityListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 10;

  const loadCities = async () => {
    setLoading(true);
    try {
      const params: { page?: number; pageSize?: number; search?: string; isActive?: boolean } = {
        page: 1,
        pageSize: 200,
      };
      if (search.trim()) params.search = search.trim();
      if (statusFilter === 'active') params.isActive = true;
      if (statusFilter === 'inactive') params.isActive = false;
      const res = await adminContentApi.listCities(params);
      const items = res?.items ?? [];
      setCities(items);
    } catch (err: any) {
      const msg = err?.response?.data?.message ?? err?.message ?? 'خطا در دریافت فهرست شهرها';
      toast.error(msg);
      setCities([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCities();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statusFilter]);

  const metrics = useMemo(() => {
    const total = cities.length;
    const active = cities.filter((c) => c.isActive).length;
    const inactive = total - active;
    const population = cities.reduce((sum, c) => sum + (c.population || 0), 0);
    const services = cities.reduce((sum, c) => sum + (c.serviceCount || 0), 0);
    return { total, active, inactive, population, services };
  }, [cities]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return cities;
    return cities.filter((c) =>
      c.name.toLowerCase().includes(q) ||
      c.slug.toLowerCase().includes(q) ||
      (c.province || '').toLowerCase().includes(q) ||
      (c.phoneNumber || '').includes(q)
    );
  }, [cities, search]);

  const paginated = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filtered.slice(start, start + pageSize);
  }, [filtered, currentPage]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));

  const handleDelete = async (id: number) => {
    if (!confirm('آیا از حذف این شهر اطمینان دارید؟ با حذف شهر، خدمات مرتبط آن نیز حذف می‌شوند.')) return;
    try {
      await adminContentApi.deleteCity(id);
      setCities((prev) => prev.filter((c) => c.id !== id));
      toast.success('شهر با موفقیت حذف شد');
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

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <h1 className="text-2xl font-black text-gray-900">مدیریت شهرها</h1>
          <p className="mt-2 text-sm text-gray-500">
            شهرهای تحت پوشش، مناطق سرویس‌دهی، اطلاعات تماس محلی، سئو و وضعیت فعال.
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
          title="کل شهرها"
          value={metrics.total}
          icon={<MapPin className="h-5 w-5 text-teal-600" />}
          colorClass="bg-teal-50"
        />
        <MetricCard
          title="شهرهای فعال"
          value={metrics.active}
          icon={<CheckCircle2 className="h-5 w-5 text-emerald-600" />}
          colorClass="bg-emerald-50"
        />
        <MetricCard
          title="جمعیت کل"
          value={metrics.population.toLocaleString('fa-IR')}
          icon={<Users className="h-5 w-5 text-blue-600" />}
          colorClass="bg-blue-50"
        />
        <MetricCard
          title="خدمات فعال در شهرها"
          value={metrics.services}
          icon={<Map className="h-5 w-5 text-amber-600" />}
          colorClass="bg-amber-50"
        />
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
          <div className="grid gap-3 flex-1 sm:grid-cols-2 lg:grid-cols-4">
            <div className="relative sm:col-span-2">
              <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
              <input
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setCurrentPage(1);
                }}
                placeholder="جستجو: نام شهر، استان، شماره تماس..."
                className="w-full rounded-2xl border border-gray-200 bg-white py-2.5 pr-9 pl-3 text-sm outline-none focus:border-teal-500"
              />
            </div>

            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value as 'all' | 'active' | 'inactive');
                setCurrentPage(1);
              }}
              className="rounded-2xl border border-gray-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-teal-500"
            >
              <option value="all">همه وضعیت‌ها</option>
              <option value="active">فعال</option>
              <option value="inactive">غیرفعال</option>
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" size="sm" onClick={loadCities} disabled={loading}>
              <Filter className="ml-2 h-4 w-4" />
              بازخوانی
            </Button>
            <Button variant="secondary" size="sm">
              <Download className="ml-2 h-4 w-4" />
              خروجی اکسل
            </Button>
          </div>
        </div>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        {loading ? (
          <div className="py-20 flex flex-col items-center justify-center text-center px-4">
            <div className="text-sm font-bold text-slate-500">در حال بارگذاری شهرها...</div>
          </div>
        ) : filtered.length === 0 ? (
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
                    <th className="px-4 py-3.5 font-bold text-slate-600 text-xs whitespace-nowrap">ردیف</th>
                    <th className="px-4 py-3.5 font-bold text-slate-600 text-xs whitespace-nowrap">نام شهر</th>
                    <th className="px-4 py-3.5 font-bold text-slate-600 text-xs whitespace-nowrap">نامک</th>
                    <th className="px-4 py-3.5 font-bold text-slate-600 text-xs whitespace-nowrap">جمعیت</th>
                    <th className="px-4 py-3.5 font-bold text-slate-600 text-xs whitespace-nowrap">مناطق</th>
                    <th className="px-4 py-3.5 font-bold text-slate-600 text-xs whitespace-nowrap">خدمات</th>
                    <th className="px-4 py-3.5 font-bold text-slate-600 text-xs whitespace-nowrap">شماره تماس</th>
                    <th className="px-4 py-3.5 font-bold text-slate-600 text-xs whitespace-nowrap">وضعیت</th>
                    <th className="px-4 py-3.5 font-bold text-slate-600 text-xs whitespace-nowrap">عملیات</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {paginated.map((city, index) => {
                    const globalIndex = (currentPage - 1) * pageSize + index + 1;
                    return (
                      <tr key={city.id} className="hover:bg-slate-50/60 transition-colors">
                        <td className="px-4 py-3.5 text-slate-500 font-bold text-xs whitespace-nowrap">
                          #{toFaDigits(globalIndex)}
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="flex items-center gap-3 min-w-[220px]">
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
                              <div className="font-bold text-gray-900 truncate max-w-[220px]">{city.name}</div>
                              {city.province && (
                                <div className="text-xs text-slate-400 mt-0.5">استان {city.province}</div>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3.5 text-xs text-slate-500 font-mono whitespace-nowrap" dir="ltr">
                          /cities/{city.slug}
                        </td>
                        <td className="px-4 py-3.5 whitespace-nowrap font-bold text-slate-700">
                          {city.population ? formatNumber(city.population) : '—'}
                        </td>
                        <td className="px-4 py-3.5 whitespace-nowrap">
                          <span className="inline-flex items-center rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-bold text-blue-700">
                            {toFaDigits(city.coveredAreasCount)} منطقه
                          </span>
                        </td>
                        <td className="px-4 py-3.5 whitespace-nowrap">
                          <span className="inline-flex items-center rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-bold text-emerald-700">
                            {toFaDigits(city.serviceCount)} خدمت
                          </span>
                        </td>
                        <td className="px-4 py-3.5 whitespace-nowrap">
                          {city.phoneNumber ? (
                            <a
                              href={`tel:${city.phoneNumber}`}
                              className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-bold text-slate-700"
                              dir="ltr"
                            >
                              <Phone className="h-3 w-3" />
                              {toFaDigits(city.phoneNumber)}
                            </a>
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                        </td>
                        <td className="px-4 py-3.5 whitespace-nowrap">
                          <Badge
                            className={
                              city.isActive
                                ? 'bg-emerald-100 text-emerald-700 border-emerald-200'
                                : 'bg-slate-100 text-slate-600 border-slate-200'
                            }
                          >
                            {city.isActive ? 'فعال' : 'غیرفعال'}
                          </Badge>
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
                    );
                  })}
                </tbody>
              </table>
            </div>

            {totalPages > 1 && (
              <div className="border-t border-slate-200 px-4 py-4 flex flex-col sm:flex-row items-center justify-between gap-3">
                <div className="text-xs text-slate-500">
                  نمایش {toFaDigits((currentPage - 1) * pageSize + 1)} تا{' '}
                  {toFaDigits(Math.min(currentPage * pageSize, filtered.length))} از{' '}
                  {toFaDigits(filtered.length)} شهر
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    disabled={currentPage === 1}
                    className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 disabled:opacity-40 hover:bg-slate-50 disabled:hover:bg-transparent transition-colors"
                  >
                    قبلی
                  </button>
                  {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => (
                    <button
                      key={page}
                      type="button"
                      onClick={() => setCurrentPage(page)}
                      className={`min-w-[34px] h-[34px] px-2 rounded-xl text-xs font-bold transition-colors ${
                        page === currentPage
                          ? 'bg-teal-600 text-white shadow-sm'
                          : 'text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      {toFaDigits(page)}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                    disabled={currentPage === totalPages}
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
            هر شهر دارای اطلاعات سئو، مناطق تحت پوشش، سوالات متداول محلی، تصویر شاخص و خدمات مرتبط است.
            برای ویرایش کامل این موارد روی آیکون ویرایش هر ردیف کلیک کنید.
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
