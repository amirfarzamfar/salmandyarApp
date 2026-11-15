'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import {
  Ban,
  CalendarPlus,
  Eye,
  Filter,
  Loader2,
  Pencil,
  RefreshCw,
  Search,
  Send,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { AdBaleStatusBadge } from '@/components/admin/ads/AdBadges';
import { adAdminService } from '@/services/ad-admin.service';
import {
  AdBaleDeliveryStatus,
  AdBaleStatusLabels,
  AdListingListItemDto,
  AdPublicationDestination,
  AdPublicationDestinationLabels,
  AdPublicationDto,
} from '@/types/ad';
import { formatFaDateTime, formatFaNumber } from '@/lib/ads';
import type { PagedResponse } from '@/types/guest-request';

const PAGE_SIZE = 12;

const DESTINATIONS = Object.values(AdPublicationDestination).filter(
  (v) => typeof v === 'number',
) as AdPublicationDestination[];

const STATUSES = Object.values(AdBaleDeliveryStatus).filter(
  (v) => typeof v === 'number',
) as AdBaleDeliveryStatus[];

/** تبدیل تاریخ ISO به قالب مورد نیاز input از نوع datetime-local. */
function toLocalInput(value?: string | null): string {
  if (!value) return '';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export default function AdsPublicationsPage() {
  const [data, setData] = useState<PagedResponse<AdPublicationDto> | null>(null);
  const [listings, setListings] = useState<AdListingListItemDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);

  const [pageNumber, setPageNumber] = useState(1);
  const [statusFilter, setStatusFilter] = useState<AdBaleDeliveryStatus | 'all'>('all');
  const [destinationFilter, setDestinationFilter] = useState<AdPublicationDestination | 'all'>('all');
  const [search, setSearch] = useState('');

  // ویرایش زمان
  const [editTarget, setEditTarget] = useState<AdPublicationDto | null>(null);
  const [editScheduledAt, setEditScheduledAt] = useState('');
  const [editMessage, setEditMessage] = useState('');

  // لغو
  const [cancelTarget, setCancelTarget] = useState<AdPublicationDto | null>(null);
  const [cancelReason, setCancelReason] = useState('');

  // زمان‌بندی جدید
  const [scheduleOpen, setScheduleOpen] = useState(false);
  const [scheduleListingId, setScheduleListingId] = useState('');
  const [pubChannel, setPubChannel] = useState(true);
  const [pubGroup, setPubGroup] = useState(false);
  const [scheduleAt, setScheduleAt] = useState('');
  const [scheduleMessage, setScheduleMessage] = useState('');
  const [previewText, setPreviewText] = useState('');
  const [previewBusy, setPreviewBusy] = useState(false);
  const [scheduleBusy, setScheduleBusy] = useState(false);

  const showError = (e: unknown) => {
    const msg = (e as { response?: { data?: string } })?.response?.data;
    toast.error(typeof msg === 'string' && msg.trim() ? msg : 'عملیات انجام نشد');
  };

  const loadList = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adAdminService.getPublications({
        pageNumber,
        pageSize: PAGE_SIZE,
        status: statusFilter === 'all' ? undefined : statusFilter,
        destination: destinationFilter === 'all' ? undefined : destinationFilter,
        sortDescending: true,
      });
      setData(res);
    } catch (e) {
      console.error(e);
      toast.error('دریافت انتشارها انجام نشد');
    } finally {
      setLoading(false);
    }
  }, [pageNumber, statusFilter, destinationFilter]);

  useEffect(() => {
    void loadList();
  }, [loadList]);

  useEffect(() => {
    const load = async () => {
      try {
        const res = await adAdminService.getListings({
          pageSize: 100,
          sortBy: 'createdAt',
          sortDescending: true,
        });
        setListings(res.items);
      } catch (e) {
        console.error(e);
      }
    };
    void load();
  }, []);

  const visibleItems = useMemo(() => {
    if (!data) return [];
    const term = search.trim().toLowerCase();
    if (!term) return data.items;
    return data.items.filter(
      (r) => r.adCode.toLowerCase().includes(term) || r.adTitle.toLowerCase().includes(term),
    );
  }, [data, search]);

  const runAction = async (id: string, fn: () => Promise<unknown>, successMsg: string) => {
    setBusyId(id);
    try {
      await fn();
      toast.success(successMsg);
      await loadList();
    } catch (e) {
      console.error(e);
      showError(e);
    } finally {
      setBusyId(null);
    }
  };

  const openEditSchedule = (row: AdPublicationDto) => {
    setEditTarget(row);
    setEditScheduledAt(toLocalInput(row.scheduledAtUtc));
    setEditMessage(row.messageText ?? '');
  };

  const submitEditSchedule = async () => {
    if (!editTarget) return;
    if (!editScheduledAt) {
      toast.error('زمان انتشار الزامی است');
      return;
    }
    const target = editTarget;
    setEditTarget(null);
    await runAction(
      target.id,
      () =>
        adAdminService.updatePublicationSchedule(target.id, {
          scheduledAtLocal: editScheduledAt,
          messageText: editMessage.trim() || null,
        }),
      'زمان انتشار به‌روزرسانی شد',
    );
  };

  const submitCancel = async () => {
    if (!cancelTarget) return;
    const target = cancelTarget;
    setCancelTarget(null);
    await runAction(
      target.id,
      () => adAdminService.cancelPublication(target.id, cancelReason.trim() || undefined),
      'انتشار لغو شد',
    );
    setCancelReason('');
  };

  const openSchedule = () => {
    setScheduleOpen(true);
    setScheduleListingId('');
    setPubChannel(true);
    setPubGroup(false);
    setScheduleAt('');
    setScheduleMessage('');
    setPreviewText('');
  };

  const handlePreview = async () => {
    if (!scheduleListingId) {
      toast.error('انتخاب آگهی الزامی است');
      return;
    }
    setPreviewBusy(true);
    try {
      const res = await adAdminService.previewPublication({
        adListingId: scheduleListingId,
        messageTextOverride: scheduleMessage.trim() || null,
      });
      setPreviewText(res.messageText);
    } catch (e) {
      console.error(e);
      showError(e);
    } finally {
      setPreviewBusy(false);
    }
  };

  const submitSchedule = async () => {
    if (!scheduleListingId) {
      toast.error('انتخاب آگهی الزامی است');
      return;
    }
    if (!pubChannel && !pubGroup) {
      toast.error('حداقل یک مقصد را انتخاب کنید');
      return;
    }
    if (!scheduleAt) {
      toast.error('زمان انتشار الزامی است');
      return;
    }
    setScheduleBusy(true);
    try {
      await adAdminService.schedulePublication(scheduleListingId, {
        publishToChannel: pubChannel,
        publishToGroup: pubGroup,
        scheduledAtLocal: scheduleAt,
        messageText: scheduleMessage.trim() || null,
      });
      toast.success('زمان‌بندی انتشار ثبت شد');
      setScheduleOpen(false);
      await loadList();
    } catch (e) {
      console.error(e);
      showError(e);
    } finally {
      setScheduleBusy(false);
    }
  };

  return (
    <div className="space-y-6" dir="rtl">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">انتشار در بله — زمان‌بندی و گزارش</h1>
          <p className="mt-1 text-sm text-slate-500">مدیریت انتشارهای زمان‌بندی‌شده و ارسال‌شده در پیام‌رسان بله</p>
        </div>
        <Button variant="primary" size="sm" onClick={openSchedule}>
          <CalendarPlus className="h-4 w-4" />
          زمان‌بندی انتشار جدید
        </Button>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="mb-3 flex items-center gap-2 text-slate-500">
          <Filter className="h-4 w-4" />
          <span className="text-sm font-medium">فیلترها</span>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <div className="relative">
            <Search className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="جستجو بر اساس کد یا عنوان آگهی..."
              className="w-full rounded-xl border border-slate-200 py-2 pr-9 pl-3 text-sm focus:border-teal-400 focus:outline-none focus:ring-2 focus:ring-teal-100"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value === 'all' ? 'all' : (Number(e.target.value) as AdBaleDeliveryStatus));
              setPageNumber(1);
            }}
            className="rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-teal-400 focus:outline-none"
          >
            <option value="all">همه وضعیت‌ها</option>
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {AdBaleStatusLabels[s]}
              </option>
            ))}
          </select>
          <select
            value={destinationFilter}
            onChange={(e) => {
              setDestinationFilter(
                e.target.value === 'all' ? 'all' : (Number(e.target.value) as AdPublicationDestination),
              );
              setPageNumber(1);
            }}
            className="rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-teal-400 focus:outline-none"
          >
            <option value="all">همه مقصدها</option>
            {DESTINATIONS.map((d) => (
              <option key={d} value={d}>
                {AdPublicationDestinationLabels[d]}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        {loading ? (
          <div className="flex items-center justify-center py-24 text-slate-500">
            <Loader2 className="h-6 w-6 animate-spin" />
          </div>
        ) : visibleItems.length === 0 ? (
          <div className="py-24 text-center text-slate-500">انتشاری یافت نشد.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1100px] text-right text-sm">
              <thead className="bg-slate-50 text-xs text-slate-500">
                <tr>
                  <th className="px-4 py-3 font-medium">کد آگهی</th>
                  <th className="px-4 py-3 font-medium">عنوان</th>
                  <th className="px-4 py-3 font-medium">مقصد</th>
                  <th className="px-4 py-3 font-medium">وضعیت</th>
                  <th className="px-4 py-3 font-medium">زمان‌بندی</th>
                  <th className="px-4 py-3 font-medium">تلاش</th>
                  <th className="px-4 py-3 font-medium">ارسال‌شده</th>
                  <th className="px-4 py-3 font-medium">آخرین خطا</th>
                  <th className="px-4 py-3 font-medium">عملیات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {visibleItems.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50/60">
                    <td className="px-4 py-3 font-mono text-xs text-slate-500">{row.adCode}</td>
                    <td className="max-w-[220px] px-4 py-3" title={row.adTitle}>
                      <span className="line-clamp-1 font-medium text-slate-800">{row.adTitle}</span>
                    </td>
                    <td className="px-4 py-3 text-slate-600">{AdPublicationDestinationLabels[row.destination]}</td>
                    <td className="px-4 py-3">
                      <AdBaleStatusBadge status={row.status} />
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500">{formatFaDateTime(row.scheduledAtUtc)}</td>
                    <td className="px-4 py-3 text-slate-600">
                      {formatFaNumber(row.attemptCount)}/{formatFaNumber(row.maxAttempts)}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500">{formatFaDateTime(row.sentAtUtc)}</td>
                    <td className="max-w-[200px] px-4 py-3">
                      <span className="line-clamp-1 text-xs text-rose-600" title={row.lastError ?? ''}>
                        {row.lastError ?? '—'}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1">
                        <button
                          disabled={busyId === row.id}
                          onClick={() =>
                            runAction(row.id, () => adAdminService.sendPublicationNow(row.id), 'ارسال فوری انجام شد')
                          }
                          className="rounded-lg p-1.5 text-teal-600 hover:bg-teal-50 disabled:opacity-50"
                          title="ارسال فوری"
                        >
                          <Send className="h-4 w-4" />
                        </button>
                        {row.status === AdBaleDeliveryStatus.Failed ? (
                          <button
                            disabled={busyId === row.id}
                            onClick={() =>
                              runAction(row.id, () => adAdminService.retryPublication(row.id), 'تلاش مجدد انجام شد')
                            }
                            className="rounded-lg p-1.5 text-blue-600 hover:bg-blue-50 disabled:opacity-50"
                            title="تلاش مجدد"
                          >
                            <RefreshCw className="h-4 w-4" />
                          </button>
                        ) : null}
                        <button
                          disabled={busyId === row.id}
                          onClick={() => openEditSchedule(row)}
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-teal-600 disabled:opacity-50"
                          title="ویرایش زمان"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          disabled={busyId === row.id}
                          onClick={() => {
                            setCancelTarget(row);
                            setCancelReason('');
                          }}
                          className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50 disabled:opacity-50"
                          title="لغو"
                        >
                          <Ban className="h-4 w-4" />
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
              {formatFaNumber(data.totalCount)} انتشار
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

      {editTarget ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-5 shadow-xl" dir="rtl">
            <h3 className="mb-3 font-bold text-slate-800">ویرایش زمان انتشار</h3>
            <p className="mb-3 text-sm text-slate-500">{editTarget.adTitle}</p>
            <label className="mb-1 block text-sm text-slate-600">زمان انتشار</label>
            <input
              type="datetime-local"
              value={editScheduledAt}
              onChange={(e) => setEditScheduledAt(e.target.value)}
              className="w-full rounded-xl border border-slate-200 p-3 text-sm focus:border-teal-400 focus:outline-none"
            />
            <label className="mb-1 mt-3 block text-sm text-slate-600">متن پیام</label>
            <textarea
              value={editMessage}
              onChange={(e) => setEditMessage(e.target.value)}
              rows={4}
              placeholder="متن پیام (اختیاری)..."
              className="w-full rounded-xl border border-slate-200 p-3 text-sm focus:border-teal-400 focus:outline-none"
            />
            <div className="mt-4 flex justify-end gap-2">
              <Button variant="ghost" size="sm" onClick={() => setEditTarget(null)}>
                انصراف
              </Button>
              <Button variant="primary" size="sm" onClick={submitEditSchedule}>
                ذخیره
              </Button>
            </div>
          </div>
        </div>
      ) : null}

      {cancelTarget ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-5 shadow-xl" dir="rtl">
            <h3 className="mb-3 font-bold text-slate-800">لغو انتشار</h3>
            <p className="mb-3 text-sm text-slate-500">{cancelTarget.adTitle}</p>
            <textarea
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
              rows={3}
              placeholder="علت لغو (اختیاری)..."
              className="w-full rounded-xl border border-slate-200 p-3 text-sm focus:border-teal-400 focus:outline-none"
            />
            <div className="mt-4 flex justify-end gap-2">
              <Button variant="ghost" size="sm" onClick={() => setCancelTarget(null)}>
                انصراف
              </Button>
              <Button variant="danger" size="sm" onClick={submitCancel}>
                لغو انتشار
              </Button>
            </div>
          </div>
        </div>
      ) : null}

      {scheduleOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-5 shadow-xl" dir="rtl">
            <h3 className="mb-3 font-bold text-slate-800">زمان‌بندی انتشار جدید</h3>

            <label className="mb-1 block text-sm text-slate-600">آگهی</label>
            <select
              value={scheduleListingId}
              onChange={(e) => setScheduleListingId(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-teal-400 focus:outline-none"
            >
              <option value="">انتخاب آگهی...</option>
              {listings.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.code} — {l.title}
                </option>
              ))}
            </select>

            <div className="mt-3 flex flex-wrap gap-4">
              <label className="flex items-center gap-2 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={pubChannel}
                  onChange={(e) => setPubChannel(e.target.checked)}
                  className="h-4 w-4 accent-teal-600"
                />
                انتشار در کانال
              </label>
              <label className="flex items-center gap-2 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={pubGroup}
                  onChange={(e) => setPubGroup(e.target.checked)}
                  className="h-4 w-4 accent-teal-600"
                />
                انتشار در گروه
              </label>
            </div>

            <label className="mb-1 mt-3 block text-sm text-slate-600">زمان انتشار</label>
            <input
              type="datetime-local"
              value={scheduleAt}
              onChange={(e) => setScheduleAt(e.target.value)}
              className="w-full rounded-xl border border-slate-200 p-3 text-sm focus:border-teal-400 focus:outline-none"
            />

            <label className="mb-1 mt-3 block text-sm text-slate-600">متن پیام</label>
            <textarea
              value={scheduleMessage}
              onChange={(e) => setScheduleMessage(e.target.value)}
              rows={4}
              placeholder="متن پیام (اختیاری؛ در صورت خالی بودن از قالب پیش‌فرض استفاده می‌شود)..."
              className="w-full rounded-xl border border-slate-200 p-3 text-sm focus:border-teal-400 focus:outline-none"
            />

            <div className="mt-3">
              <Button variant="outline" size="sm" onClick={handlePreview} disabled={previewBusy}>
                {previewBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Eye className="h-4 w-4" />}
                پیش‌نمایش
              </Button>
            </div>

            {previewText ? (
              <div className="mt-3">
                <label className="mb-1 block text-sm text-slate-600">پیش‌نمایش پیام</label>
                <pre className="max-h-48 overflow-auto whitespace-pre-wrap rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700">
                  {previewText}
                </pre>
              </div>
            ) : null}

            <div className="mt-4 flex justify-end gap-2">
              <Button variant="ghost" size="sm" onClick={() => setScheduleOpen(false)} disabled={scheduleBusy}>
                انصراف
              </Button>
              <Button variant="primary" size="sm" onClick={submitSchedule} disabled={scheduleBusy}>
                {scheduleBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                زمان‌بندی
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
