'use client';

import { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import toast from 'react-hot-toast';
import {
  CheckCircle2,
  Copy,
  Eye,
  Filter,
  Loader2,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Send,
  Trash2,
  XCircle,
  Ban,
  Clock,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { AdStatusBadge, AdBaleStatusBadge, AdTypeBadge } from '@/components/admin/ads/AdBadges';
import { BaleIcon } from '@/components/icons/SocialBrandIcons';
import { adAdminService } from '@/services/ad-admin.service';
import {
  AdBaleDeliveryStatus,
  AdBaleSettingsDto,
  AdBaleStatusLabels,
  AdBaleTemplateDto,
  AdCategoryDto,
  AdListingListItemDto,
  AdStatus,
  AdStatusLabels,
  AdType,
  AdTypeLabels,
} from '@/types/ad';
import { formatFaDate, formatFaNumber } from '@/lib/ads';
import type { PagedResponse } from '@/types/guest-request';

const PAGE_SIZE = 12;

function flattenCategories(nodes: AdCategoryDto[]): AdCategoryDto[] {
  const out: AdCategoryDto[] = [];
  const walk = (list: AdCategoryDto[]) => {
    list.forEach((n) => {
      out.push(n);
      if (n.children?.length) walk(n.children);
    });
  };
  walk(nodes);
  return out;
}

function AdsListingsInner() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [data, setData] = useState<PagedResponse<AdListingListItemDto> | null>(null);
  const [categories, setCategories] = useState<AdCategoryDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);

  const [pageNumber, setPageNumber] = useState(1);
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<AdType | 'all'>('all');
  const [statusFilter, setStatusFilter] = useState<AdStatus | 'all'>('all');
  const [baleFilter, setBaleFilter] = useState<AdBaleDeliveryStatus | 'all'>('all');
  const [categoryFilter, setCategoryFilter] = useState<number | 'all'>('all');

  // modal state
  const [rejectTarget, setRejectTarget] = useState<AdListingListItemDto | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [renewTarget, setRenewTarget] = useState<AdListingListItemDto | null>(null);
  const [renewDays, setRenewDays] = useState(30);

  // bale publish-now modal state
  const [baleTarget, setBaleTarget] = useState<AdListingListItemDto | null>(null);
  const [baleChannel, setBaleChannel] = useState(true);
  const [baleGroup, setBaleGroup] = useState(true);
  const [baleTemplateId, setBaleTemplateId] = useState<number | 'auto'>('auto');
  const [baleTemplates, setBaleTemplates] = useState<AdBaleTemplateDto[]>([]);
  const [baleSettings, setBaleSettings] = useState<AdBaleSettingsDto | null>(null);
  const [baleMessage, setBaleMessage] = useState('');
  const [baleLoadingPreview, setBaleLoadingPreview] = useState(false);
  const [balePublishing, setBalePublishing] = useState(false);

  useEffect(() => {
    const typeParam = searchParams.get('type');
    if (typeParam !== null && typeParam !== '') {
      const parsed = Number(typeParam);
      if (!Number.isNaN(parsed)) setTypeFilter(parsed as AdType);
    }
    const statusParam = searchParams.get('status');
    if (statusParam !== null && statusParam !== '') {
      const parsed = Number(statusParam);
      if (!Number.isNaN(parsed)) setStatusFilter(parsed as AdStatus);
    }
  }, [searchParams]);

  useEffect(() => {
    const h = setTimeout(() => setDebouncedSearch(search.trim()), 350);
    return () => clearTimeout(h);
  }, [search]);

  useEffect(() => {
    const load = async () => {
      try {
        const res = await adAdminService.getCategories({ includeInactive: true });
        setCategories(flattenCategories(res));
      } catch (e) {
        console.error(e);
      }
    };
    void load();
  }, []);

  const loadList = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adAdminService.getListings({
        pageNumber,
        pageSize: PAGE_SIZE,
        search: debouncedSearch || undefined,
        type: typeFilter === 'all' ? undefined : typeFilter,
        status: statusFilter === 'all' ? undefined : statusFilter,
        baleStatus: baleFilter === 'all' ? undefined : baleFilter,
        categoryId: categoryFilter === 'all' ? undefined : categoryFilter,
        sortBy: 'createdAt',
        sortDescending: true,
      });
      setData(res);
    } catch (e) {
      console.error(e);
      toast.error('دریافت آگهی‌ها انجام نشد');
    } finally {
      setLoading(false);
    }
  }, [pageNumber, debouncedSearch, typeFilter, statusFilter, baleFilter, categoryFilter]);

  useEffect(() => {
    void loadList();
  }, [loadList]);

  const topCategories = useMemo(() => categories.filter((c) => c.isPrimary), [categories]);

  const runAction = async (id: string, fn: () => Promise<unknown>, successMsg: string) => {
    setBusyId(id);
    try {
      await fn();
      toast.success(successMsg);
      await loadList();
    } catch (e) {
      console.error(e);
      const msg = (e as { response?: { data?: string } })?.response?.data;
      toast.error(typeof msg === 'string' ? msg : 'عملیات انجام نشد');
    } finally {
      setBusyId(null);
    }
  };

  const confirmReject = async () => {
    if (!rejectTarget) return;
    if (!rejectReason.trim()) {
      toast.error('علت رد الزامی است');
      return;
    }
    const target = rejectTarget;
    setRejectTarget(null);
    await runAction(target.id, () => adAdminService.rejectListing(target.id, rejectReason.trim()), 'آگهی رد شد');
    setRejectReason('');
  };

  const confirmRenew = async () => {
    if (!renewTarget) return;
    const target = renewTarget;
    setRenewTarget(null);
    await runAction(target.id, () => adAdminService.renewListing(target.id, { extendDays: renewDays }), 'آگهی تمدید شد');
  };

  const handleDelete = async (row: AdListingListItemDto) => {
    if (!window.confirm(`آگهی «${row.title}» حذف شود؟`)) return;
    await runAction(row.id, () => adAdminService.deleteListing(row.id), 'آگهی حذف شد');
  };

  /* ---------------------------- انتشار فوری در بله ---------------------------- */

  const loadBalePreview = useCallback(async (row: AdListingListItemDto, templateId: number | 'auto') => {
    setBaleLoadingPreview(true);
    try {
      const res = await adAdminService.previewPublication({
        adListingId: row.id,
        templateId: templateId === 'auto' ? null : templateId,
      });
      setBaleMessage(res.messageText);
    } catch (e) {
      console.error(e);
      toast.error('پیش‌نمایش پیام بله دریافت نشد');
    } finally {
      setBaleLoadingPreview(false);
    }
  }, []);

  const openBaleModal = async (row: AdListingListItemDto) => {
    setBaleTarget(row);
    setBaleMessage('');

    let cfg = baleSettings;
    if (!cfg) {
      try {
        cfg = await adAdminService.getBaleSettings();
        setBaleSettings(cfg);
      } catch (e) {
        console.error(e);
      }
    }

    const channelReady = Boolean(cfg?.channelEnabled && cfg?.channelId);
    const groupReady = Boolean(cfg?.groupEnabled && cfg?.groupId);
    setBaleChannel(channelReady);
    setBaleGroup(groupReady);

    setBaleTemplateId('auto');
    await loadBalePreview(row, 'auto');
    if (baleTemplates.length === 0) {
      try {
        const res = await adAdminService.getBaleTemplates();
        setBaleTemplates(res.filter((t) => t.isActive));
      } catch (e) {
        console.error(e);
      }
    }
  };

  const channelReady = Boolean(baleSettings?.channelEnabled && baleSettings?.channelId);
  const groupReady = Boolean(baleSettings?.groupEnabled && baleSettings?.groupId);

  const changeBaleTemplate = async (value: number | 'auto') => {
    setBaleTemplateId(value);
    if (baleTarget) await loadBalePreview(baleTarget, value);
  };

  const confirmBalePublish = async () => {
    if (!baleTarget) return;
    if (!baleChannel && !baleGroup) {
      toast.error('حداقل یک مقصد (کانال یا گروه) را انتخاب کنید');
      return;
    }
    const target = baleTarget;
    setBalePublishing(true);
    try {
      const results = await adAdminService.publishNow(target.id, {
        publishToChannel: baleChannel,
        publishToGroup: baleGroup,
        messageText: baleMessage.trim() ? baleMessage : null,
        templateId: baleTemplateId === 'auto' ? null : baleTemplateId,
      });
      const failed = results.find((r) => r.status === AdBaleDeliveryStatus.Failed);
      if (failed) {
        toast.error(failed.lastError || 'انتشار در بله ناموفق بود');
      } else {
        toast.success('انتشار فوری در بله انجام شد');
        setBaleTarget(null);
      }
      await loadList();
    } catch (e) {
      console.error(e);
      const msg = (e as { response?: { data?: string } })?.response?.data;
      toast.error(typeof msg === 'string' && msg.trim() ? msg : 'انتشار در بله انجام نشد');
    } finally {
      setBalePublishing(false);
    }
  };

  return (
    <div className="space-y-6" dir="rtl">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">لیست آگهی‌ها</h1>
          <p className="mt-1 text-sm text-slate-500">مدیریت و گردش‌کار آگهی‌های نیازمندی‌ها</p>
        </div>
        <Button asChild variant="primary" size="sm">
          <Link href="/dashboard/admin/ads/listings/create">
            <Plus className="h-4 w-4" />
            ثبت آگهی جدید
          </Link>
        </Button>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="mb-3 flex items-center gap-2 text-slate-500">
          <Filter className="h-4 w-4" />
          <span className="text-sm font-medium">فیلترها</span>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div className="relative lg:col-span-2">
            <Search className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPageNumber(1);
              }}
              placeholder="جستجو در عنوان، کد یا توضیحات..."
              className="w-full rounded-xl border border-slate-200 py-2 pr-9 pl-3 text-sm focus:border-teal-400 focus:outline-none focus:ring-2 focus:ring-teal-100"
            />
          </div>
          <select
            value={typeFilter}
            onChange={(e) => {
              setTypeFilter(e.target.value === 'all' ? 'all' : (Number(e.target.value) as AdType));
              setPageNumber(1);
            }}
            className="rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-teal-400 focus:outline-none"
          >
            <option value="all">همه انواع</option>
            {(Object.values(AdType).filter((v) => typeof v === 'number') as AdType[]).map((t) => (
              <option key={t} value={t}>
                {AdTypeLabels[t]}
              </option>
            ))}
          </select>
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value === 'all' ? 'all' : (Number(e.target.value) as AdStatus));
              setPageNumber(1);
            }}
            className="rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-teal-400 focus:outline-none"
          >
            <option value="all">همه وضعیت‌ها</option>
            {(Object.values(AdStatus).filter((v) => typeof v === 'number') as AdStatus[]).map((s) => (
              <option key={s} value={s}>
                {AdStatusLabels[s]}
              </option>
            ))}
          </select>
          <select
            value={categoryFilter}
            onChange={(e) => {
              setCategoryFilter(e.target.value === 'all' ? 'all' : Number(e.target.value));
              setPageNumber(1);
            }}
            className="rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-teal-400 focus:outline-none"
          >
            <option value="all">همه دسته‌ها</option>
            {topCategories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.title}
              </option>
            ))}
          </select>
          <select
            value={baleFilter}
            onChange={(e) => {
              setBaleFilter(e.target.value === 'all' ? 'all' : (Number(e.target.value) as AdBaleDeliveryStatus));
              setPageNumber(1);
            }}
            className="rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-teal-400 focus:outline-none"
          >
            <option value="all">وضعیت بله: همه</option>
            {(Object.values(AdBaleDeliveryStatus).filter((v) => typeof v === 'number') as AdBaleDeliveryStatus[]).map(
              (s) => (
                <option key={s} value={s}>
                  {AdBaleStatusLabels[s]}
                </option>
              ),
            )}
          </select>
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        {loading ? (
          <div className="flex items-center justify-center py-24 text-slate-500">
            <Loader2 className="h-6 w-6 animate-spin" />
          </div>
        ) : !data || data.items.length === 0 ? (
          <div className="py-24 text-center text-slate-500">آگهی‌ای یافت نشد.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="table-grid w-full min-w-[1000px] text-right text-sm">
              <thead className="bg-slate-50 text-xs text-slate-500">
                <tr>
                  <th className="px-4 py-3 font-medium">کد</th>
                  <th className="px-4 py-3 font-medium">عنوان</th>
                  <th className="px-4 py-3 font-medium">نوع</th>
                  <th className="px-4 py-3 font-medium">دسته</th>
                  <th className="px-4 py-3 font-medium">وضعیت</th>
                  <th className="px-4 py-3 font-medium">بله</th>
                  <th className="px-4 py-3 font-medium">بازدید</th>
                  <th className="px-4 py-3 font-medium">تماس</th>
                  <th className="px-4 py-3 font-medium">ایجاد</th>
                  <th className="px-4 py-3 font-medium">عملیات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.items.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50/60">
                    <td className="px-4 py-3 font-mono text-xs text-slate-500">{row.code}</td>
                    <td className="max-w-[240px] px-4 py-3">
                      <Link
                        href={`/dashboard/admin/ads/listings/${row.id}`}
                        className="line-clamp-1 font-medium text-slate-800 hover:text-teal-600"
                        title={row.title}
                      >
                        {row.title}
                      </Link>
                      <span className="text-xs text-slate-400">{row.cityName ?? row.province ?? '—'}</span>
                    </td>
                    <td className="px-4 py-3">
                      <AdTypeBadge type={row.type} />
                    </td>
                    <td className="px-4 py-3 text-slate-600">{row.categoryTitle}</td>
                    <td className="px-4 py-3">
                      <AdStatusBadge status={row.status} />
                    </td>
                    <td className="px-4 py-3">
                      <AdBaleStatusBadge status={row.baleStatus} />
                    </td>
                    <td className="px-4 py-3 text-slate-600">{formatFaNumber(row.viewCount)}</td>
                    <td className="px-4 py-3 text-slate-600">{formatFaNumber(row.contactRequestCount)}</td>
                    <td className="px-4 py-3 text-xs text-slate-500">{formatFaDate(row.createdAt)}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1">
                        <Link
                          href={`/dashboard/admin/ads/listings/${row.id}`}
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-teal-600"
                          title="مشاهده"
                        >
                          <Eye className="h-4 w-4" />
                        </Link>
                        <Link
                          href={`/dashboard/admin/ads/listings/${row.id}/edit`}
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-teal-600"
                          title="ویرایش"
                        >
                          <Pencil className="h-4 w-4" />
                        </Link>
                        {row.status === AdStatus.Draft || row.status === AdStatus.Rejected ? (
                          <button
                            disabled={busyId === row.id}
                            onClick={() =>
                              runAction(row.id, () => adAdminService.submitForApproval(row.id), 'ارسال برای تأیید انجام شد')
                            }
                            className="rounded-lg p-1.5 text-amber-600 hover:bg-amber-50"
                            title="ارسال برای تأیید"
                          >
                            <Clock className="h-4 w-4" />
                          </button>
                        ) : null}
                        {row.status === AdStatus.PendingApproval ? (
                          <button
                            disabled={busyId === row.id}
                            onClick={() => runAction(row.id, () => adAdminService.approveListing(row.id), 'آگهی تأیید شد')}
                            className="rounded-lg p-1.5 text-emerald-600 hover:bg-emerald-50"
                            title="تأیید"
                          >
                            <CheckCircle2 className="h-4 w-4" />
                          </button>
                        ) : null}
                        {row.status !== AdStatus.Published ? (
                          <button
                            disabled={busyId === row.id}
                            onClick={() => runAction(row.id, () => adAdminService.publishListing(row.id), 'آگهی منتشر شد')}
                            className="rounded-lg p-1.5 text-teal-600 hover:bg-teal-50"
                            title="انتشار"
                          >
                            <Send className="h-4 w-4" />
                          </button>
                        ) : (
                          <button
                            disabled={busyId === row.id}
                            onClick={() =>
                              runAction(row.id, () => adAdminService.unpublishListing(row.id), 'انتشار لغو شد')
                            }
                            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
                            title="لغو انتشار"
                          >
                            <Ban className="h-4 w-4" />
                          </button>
                        )}
                        <button
                          disabled={busyId === row.id || balePublishing}
                          onClick={() => void openBaleModal(row)}
                          className="rounded-lg p-1.5 text-emerald-600 hover:bg-emerald-50 disabled:opacity-50"
                          title="انتشار فوری در بله (کانال/گروه)"
                        >
                          <BaleIcon className="h-4 w-4" />
                        </button>
                        <button
                          disabled={busyId === row.id}
                          onClick={() => setRenewTarget(row)}
                          className="rounded-lg p-1.5 text-blue-600 hover:bg-blue-50"
                          title="تمدید"
                        >
                          <RefreshCw className="h-4 w-4" />
                        </button>
                        <button
                          disabled={busyId === row.id}
                          onClick={() =>
                            runAction(row.id, () => adAdminService.duplicateListing(row.id), 'آگهی کپی شد')
                          }
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
                          title="کپی"
                        >
                          <Copy className="h-4 w-4" />
                        </button>
                        <button
                          disabled={busyId === row.id}
                          onClick={() => {
                            setRejectTarget(row);
                            setRejectReason('');
                          }}
                          className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50"
                          title="رد"
                        >
                          <XCircle className="h-4 w-4" />
                        </button>
                        <button
                          disabled={busyId === row.id}
                          onClick={() => handleDelete(row)}
                          className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50"
                          title="حذف"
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
        )}

        {data && data.totalPages > 1 ? (
          <div className="flex items-center justify-between border-t border-slate-100 px-4 py-3 text-sm">
            <span className="text-slate-500">
              صفحه {formatFaNumber(data.pageNumber)} از {formatFaNumber(data.totalPages)} — مجموع{' '}
              {formatFaNumber(data.totalCount)} آگهی
            </span>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={!data.hasPreviousPage}
                onClick={() => setPageNumber((p) => Math.max(1, p - 1))}
              >
                قبلی
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={!data.hasNextPage}
                onClick={() => setPageNumber((p) => p + 1)}
              >
                بعدی
              </Button>
            </div>
          </div>
        ) : null}
      </div>

      {rejectTarget ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-5 shadow-xl" dir="rtl">
            <h3 className="mb-3 font-bold text-slate-800">رد آگهی</h3>
            <p className="mb-3 text-sm text-slate-500">{rejectTarget.title}</p>
            <textarea
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              rows={3}
              placeholder="علت رد..."
              className="w-full rounded-xl border border-slate-200 p-3 text-sm focus:border-teal-400 focus:outline-none"
            />
            <div className="mt-4 flex justify-end gap-2">
              <Button variant="ghost" size="sm" onClick={() => setRejectTarget(null)}>
                انصراف
              </Button>
              <Button variant="danger" size="sm" onClick={confirmReject}>
                رد آگهی
              </Button>
            </div>
          </div>
        </div>
      ) : null}

      {baleTarget ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-5 shadow-xl" dir="rtl">
            <div className="mb-3 flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
                <BaleIcon className="h-4 w-4" />
              </span>
              <h3 className="font-bold text-slate-800">انتشار فوری در بله</h3>
            </div>
            <p className="mb-3 text-sm text-slate-500">
              {baleTarget.title} <span className="font-mono text-xs text-slate-400">({baleTarget.code})</span>
            </p>

            <div className="flex flex-wrap gap-4">
              <label className="flex items-center gap-2 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={baleChannel}
                  disabled={!channelReady}
                  onChange={(e) => setBaleChannel(e.target.checked)}
                  className="h-4 w-4 accent-teal-600 disabled:opacity-50"
                />
                ارسال در کانال بله
                {!channelReady ? <span className="text-xs text-slate-400">(پیکربندی نشده)</span> : null}
              </label>
              <label className="flex items-center gap-2 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={baleGroup}
                  disabled={!groupReady}
                  onChange={(e) => setBaleGroup(e.target.checked)}
                  className="h-4 w-4 accent-teal-600 disabled:opacity-50"
                />
                ارسال در گروه بله
                {!groupReady ? <span className="text-xs text-slate-400">(پیکربندی نشده)</span> : null}
              </label>
            </div>

            {!channelReady && !groupReady ? (
              <p className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-700">
                هیچ مقصدی (کانال یا گروه) در تنظیمات بله پیکربندی نشده است. ابتدا از بخش «تنظیمات و قالب‌های بله»
                شناسه کانال/گروه را تنظیم کنید.
              </p>
            ) : null}

            {baleSettings?.dryRun ? (
              <p className="mt-3 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-500">
                حالت آزمایشی (DryRun) فعال است؛ پیام واقعاً در بله ارسال نمی‌شود.
              </p>
            ) : null}

            <label className="mb-1 mt-3 block text-sm text-slate-600">قالب پیام</label>
            <select
              value={baleTemplateId}
              onChange={(e) =>
                void changeBaleTemplate(e.target.value === 'auto' ? 'auto' : Number(e.target.value))
              }
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-teal-400 focus:outline-none"
            >
              <option value="auto">قالب پیش‌فرض (خودکار)</option>
              {baleTemplates.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.title}
                </option>
              ))}
            </select>

            <label className="mb-1 mt-3 block text-sm text-slate-600">
              متن پیام (قابل ویرایش — خالی بماند، از قالب استفاده می‌شود)
            </label>
            {baleLoadingPreview ? (
              <div className="flex items-center justify-center gap-2 rounded-xl border border-slate-200 py-10 text-slate-400">
                <Loader2 className="h-5 w-5 animate-spin" />
                <span className="text-sm">در حال ساخت پیام...</span>
              </div>
            ) : (
              <textarea
                value={baleMessage}
                onChange={(e) => setBaleMessage(e.target.value)}
                rows={14}
                className="w-full rounded-xl border border-slate-200 p-3 text-sm leading-relaxed focus:border-teal-400 focus:outline-none"
              />
            )}

            <div className="mt-4 flex justify-end gap-2">
              <Button variant="ghost" size="sm" onClick={() => setBaleTarget(null)} disabled={balePublishing}>
                انصراف
              </Button>
              <Button variant="primary" size="sm" onClick={confirmBalePublish} disabled={balePublishing || baleLoadingPreview}>
                {balePublishing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                ارسال فوری
              </Button>
            </div>
          </div>
        </div>
      ) : null}

      {renewTarget ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-5 shadow-xl" dir="rtl">
            <h3 className="mb-3 font-bold text-slate-800">تمدید آگهی</h3>
            <p className="mb-3 text-sm text-slate-500">{renewTarget.title}</p>
            <label className="mb-1 block text-sm text-slate-600">تعداد روز تمدید</label>
            <input
              type="number"
              min={1}
              value={renewDays}
              onChange={(e) => setRenewDays(Number(e.target.value))}
              className="w-full rounded-xl border border-slate-200 p-3 text-sm focus:border-teal-400 focus:outline-none"
            />
            <div className="mt-4 flex justify-end gap-2">
              <Button variant="ghost" size="sm" onClick={() => setRenewTarget(null)}>
                انصراف
              </Button>
              <Button variant="primary" size="sm" onClick={confirmRenew}>
                تمدید
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

export default function AdsListingsClient() {
  return (
    <Suspense fallback={null}>
      <AdsListingsInner />
    </Suspense>
  );
}
