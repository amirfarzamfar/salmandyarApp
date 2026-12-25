'use client';

import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Inbox, Loader2, RefreshCw, Search, X } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { useUser } from '@/components/auth/UserContext';
import { userService, type UserListDto } from '@/services/user.service';
import { adMarketplaceAdminService } from '@/services/ad-marketplace-admin.service';
import {
  AdMarketplaceRealtimeProvider,
  useAdMarketplaceRealtime,
} from '@/components/ads/marketplace/AdMarketplaceRealtime';
import { AdMarketplaceChatPanel } from '@/components/ads/marketplace/AdMarketplaceChatPanel';
import { formatFaDateTime, formatFaNumber, toFaDigits } from '@/lib/ads';
import { cn } from '@/lib/utils';
import {
  AdServiceRequestStatus,
  AdServiceRequestStatusLabels,
  AdServiceRequestTypeLabels,
  type AdMarketplaceRequestDetailsDto,
  type AdMarketplaceRequestListItemDto,
} from '@/types/ad-marketplace';
import type { PagedResponse } from '@/types/guest-request';

const PAGE_SIZE = 15;

const STATUSES = Object.values(AdServiceRequestStatus).filter((v) => typeof v === 'number') as AdServiceRequestStatus[];

const TERMINAL_STATUSES = new Set<AdServiceRequestStatus>([
  AdServiceRequestStatus.Rejected,
  AdServiceRequestStatus.Cancelled,
  AdServiceRequestStatus.Completed,
]);

const INPUT_CLASS =
  'w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-teal-400 focus:outline-none';

function statusBadgeClass(status: AdServiceRequestStatus): string {
  switch (status) {
    case AdServiceRequestStatus.Submitted:
      return 'bg-amber-50 text-amber-700 border-amber-200';
    case AdServiceRequestStatus.Viewed:
    case AdServiceRequestStatus.Negotiating:
      return 'bg-blue-50 text-blue-700 border-blue-200';
    case AdServiceRequestStatus.Accepted:
    case AdServiceRequestStatus.Completed:
      return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    default:
      return 'bg-slate-100 text-slate-600 border-slate-200';
  }
}

function AdMarketplaceInboxInner() {
  const { user } = useUser();
  const currentUserId = user?.id ?? '';
  const realtime = useAdMarketplaceRealtime();

  const [data, setData] = useState<PagedResponse<AdMarketplaceRequestListItemDto> | null>(null);
  const [users, setUsers] = useState<UserListDto[]>([]);
  const [loading, setLoading] = useState(true);

  const [pageNumber, setPageNumber] = useState(1);
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<AdServiceRequestStatus | 'all'>('all');
  const [onlyUnassigned, setOnlyUnassigned] = useState(false);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [details, setDetails] = useState<AdMarketplaceRequestDetailsDto | null>(null);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [detailTab, setDetailTab] = useState<'chat' | 'info'>('chat');

  const [assigneeId, setAssigneeId] = useState('');
  const [statusValue, setStatusValue] = useState<AdServiceRequestStatus>(AdServiceRequestStatus.Submitted);
  const [statusNote, setStatusNote] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const h = setTimeout(() => setDebouncedSearch(search.trim()), 350);
    return () => clearTimeout(h);
  }, [search]);

  useEffect(() => {
    (async () => {
      try {
        const res = await userService.getUsers({ pageNumber: 1, pageSize: 200 });
        setUsers(res.items ?? []);
      } catch {
        // بی‌صدا؛ فهرست کاربران فقط برای انتخاب مسئول است.
      }
    })();
  }, []);

  const loadList = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adMarketplaceAdminService.getInbox({
        pageNumber,
        pageSize: PAGE_SIZE,
        search: debouncedSearch || undefined,
        status: statusFilter === 'all' ? undefined : statusFilter,
        onlyUnassigned: onlyUnassigned || undefined,
        sortBy: 'createdAt',
        sortDescending: true,
      });
      setData(res);
    } catch {
      toast.error('دریافت صندوق درخواست‌ها انجام نشد');
    } finally {
      setLoading(false);
    }
  }, [pageNumber, debouncedSearch, statusFilter, onlyUnassigned]);

  useEffect(() => {
    void loadList();
  }, [loadList]);

  const loadDetails = useCallback(async (requestId: string, keepTab = true) => {
    setDetailsLoading(true);
    try {
      const res = await adMarketplaceAdminService.getRequestDetails(requestId);
      setDetails(res);
      setAssigneeId(res.assignedResponderUserId ?? '');
      setStatusValue(res.status);
      if (!keepTab) setDetailTab('chat');
    } catch {
      toast.error('دریافت جزئیات درخواست انجام نشد');
    } finally {
      setDetailsLoading(false);
    }
  }, []);

  const openRequest = (request: AdMarketplaceRequestListItemDto) => {
    setSelectedId(request.id);
    setStatusNote('');
    setNote('');
    setDetailTab('chat');
    void loadDetails(request.id, false);
  };

  useEffect(() => {
    const unsubscribeMessage = realtime.subscribeMessage(() => {
      void loadList();
      if (selectedId) void loadDetails(selectedId);
    });
    const unsubscribeUpdate = realtime.subscribeRequestUpdate(() => {
      void loadList();
      if (selectedId) void loadDetails(selectedId);
    });
    return () => {
      unsubscribeMessage();
      unsubscribeUpdate();
    };
  }, [realtime, loadList, loadDetails, selectedId]);

  const handleAssign = async () => {
    if (!selectedId || !assigneeId) {
      toast.error('یک کاربر را برای مسئول پاسخ‌گویی انتخاب کنید');
      return;
    }
    setBusy(true);
    try {
      await adMarketplaceAdminService.assignResponder(selectedId, { responderUserId: assigneeId });
      toast.success('مسئول پاسخ‌گویی تعیین شد');
      await Promise.all([loadList(), loadDetails(selectedId)]);
    } catch (error) {
      const err = error as { response?: { data?: string } };
      toast.error(err?.response?.data || 'تعیین مسئول انجام نشد');
    } finally {
      setBusy(false);
    }
  };

  const handleStatus = async () => {
    if (!selectedId) return;
    setBusy(true);
    try {
      await adMarketplaceAdminService.updateStatus(selectedId, { status: statusValue, note: statusNote.trim() || null });
      toast.success('وضعیت درخواست به‌روزرسانی شد');
      setStatusNote('');
      await Promise.all([loadList(), loadDetails(selectedId)]);
    } catch (error) {
      const err = error as { response?: { data?: string } };
      toast.error(err?.response?.data || 'تغییر وضعیت انجام نشد');
    } finally {
      setBusy(false);
    }
  };

  const handleNote = async () => {
    if (!selectedId || !note.trim()) {
      toast.error('متن یادداشت را وارد کنید');
      return;
    }
    setBusy(true);
    try {
      await adMarketplaceAdminService.addNote(selectedId, note.trim());
      toast.success('یادداشت ثبت شد');
      setNote('');
      await loadDetails(selectedId);
    } catch (error) {
      const err = error as { response?: { data?: string } };
      toast.error(err?.response?.data || 'ثبت یادداشت انجام نشد');
    } finally {
      setBusy(false);
    }
  };

  const totalPages = data?.totalPages ?? 0;

  return (
    <div className="space-y-4" dir="rtl">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          <Inbox className="h-6 w-6 text-teal-600" />
          <div>
            <h1 className="text-2xl font-bold text-slate-900">صندوق درخواست‌ها و گفت‌وگوی آگهی</h1>
            <p className="mt-1 text-sm text-slate-500">مدیریت درخواست‌ها، تعیین مسئول پاسخ‌گویی و گفت‌وگوی داخلی</p>
          </div>
        </div>
        <Button variant="outline" size="sm" onClick={loadList}>
          <RefreshCw className="h-4 w-4" />
          به‌روزرسانی
        </Button>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-[220px] flex-1">
          <Search className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="جست‌وجو در کد، عنوان آگهی یا نام..."
            className={`${INPUT_CLASS} pr-9`}
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value === 'all' ? 'all' : (Number(e.target.value) as AdServiceRequestStatus))}
          className={`${INPUT_CLASS} w-auto`}
        >
          <option value="all">همهٔ وضعیت‌ها</option>
          {STATUSES.map((s) => (
            <option key={s} value={s}>
              {AdServiceRequestStatusLabels[s]}
            </option>
          ))}
        </select>
        <label className="flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-600">
          <input type="checkbox" checked={onlyUnassigned} onChange={(e) => setOnlyUnassigned(e.target.checked)} />
          فقط صندوق مدیریتی (بدون مسئول)
        </label>
      </div>

      <div className="grid gap-4 xl:grid-cols-[1fr_420px]">
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
          {loading ? (
            <div className="flex items-center justify-center py-24 text-slate-400">
              <Loader2 className="h-6 w-6 animate-spin" />
            </div>
          ) : !data || data.items.length === 0 ? (
            <p className="py-16 text-center text-sm text-slate-400">درخواستی مطابق فیلترها یافت نشد.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-right text-sm">
                <thead className="bg-slate-50 text-xs text-slate-500">
                  <tr>
                    <th className="px-3 py-2 font-bold">کد</th>
                    <th className="px-3 py-2 font-bold">آگهی</th>
                    <th className="px-3 py-2 font-bold">فرستنده</th>
                    <th className="px-3 py-2 font-bold">نوع</th>
                    <th className="px-3 py-2 font-bold">وضعیت</th>
                    <th className="px-3 py-2 font-bold">مسئول</th>
                    <th className="px-3 py-2 font-bold">تاریخ</th>
                  </tr>
                </thead>
                <tbody>
                  {data.items.map((row) => (
                    <tr
                      key={row.id}
                      onClick={() => openRequest(row)}
                      className={cn(
                        'cursor-pointer border-t border-slate-100 transition hover:bg-teal-50/40',
                        selectedId === row.id && 'bg-teal-50',
                      )}
                    >
                      <td className="px-3 py-2 font-bold text-slate-700">{toFaDigits(row.code)}</td>
                      <td className="px-3 py-2">
                        <span className="line-clamp-1 max-w-[220px] text-slate-700">{row.adTitle}</span>
                      </td>
                      <td className="px-3 py-2 text-slate-600">{row.senderName}</td>
                      <td className="px-3 py-2 text-xs text-slate-500">{AdServiceRequestTypeLabels[row.requestType]}</td>
                      <td className="px-3 py-2">
                        <span className={cn('inline-flex rounded-full border px-2.5 py-0.5 text-xs font-bold', statusBadgeClass(row.status))}>
                          {AdServiceRequestStatusLabels[row.status]}
                        </span>
                      </td>
                      <td className="px-3 py-2 text-xs">
                        {row.isUnassigned ? (
                          <span className="rounded-full bg-rose-50 px-2 py-0.5 font-bold text-rose-600">صندوق مدیریتی</span>
                        ) : (
                          <span className="text-slate-600">{row.assignedResponderName ?? '—'}</span>
                        )}
                      </td>
                      <td className="px-3 py-2 text-xs text-slate-400">{formatFaDateTime(row.createdAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {totalPages > 1 && (
            <div className="flex items-center justify-between border-t border-slate-100 px-3 py-2 text-xs text-slate-500">
              <span>
                صفحه {formatFaNumber(pageNumber)} از {formatFaNumber(totalPages)}
              </span>
              <div className="flex gap-2">
                <Button size="sm" variant="outline" disabled={pageNumber <= 1} onClick={() => setPageNumber((p) => p - 1)}>
                  قبلی
                </Button>
                <Button size="sm" variant="outline" disabled={pageNumber >= totalPages} onClick={() => setPageNumber((p) => p + 1)}>
                  بعدی
                </Button>
              </div>
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          {!selectedId ? (
            <p className="py-16 text-center text-sm text-slate-400">برای مشاهدهٔ جزئیات و گفت‌وگو، یک درخواست را انتخاب کنید.</p>
          ) : detailsLoading && !details ? (
            <div className="flex items-center justify-center py-16 text-slate-400">
              <Loader2 className="h-6 w-6 animate-spin" />
            </div>
          ) : details ? (
            <div className="space-y-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-bold text-slate-800">{details.adTitle}</p>
                  <p className="mt-1 text-xs text-slate-400">
                    کد: {toFaDigits(details.code)} • {formatFaDateTime(details.createdAt)}
                  </p>
                </div>
                <button type="button" onClick={() => setSelectedId(null)} className="text-slate-400 hover:text-slate-600">
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="flex gap-1 rounded-xl border border-slate-200 p-1">
                {(['chat', 'info'] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setDetailTab(t)}
                    className={cn(
                      'flex-1 rounded-lg px-3 py-1.5 text-xs font-bold transition',
                      detailTab === t ? 'bg-teal-600 text-white' : 'text-slate-600 hover:bg-slate-50',
                    )}
                  >
                    {t === 'chat' ? 'گفت‌وگو' : 'جزئیات و یادداشت'}
                  </button>
                ))}
              </div>

              {detailTab === 'chat' ? (
                details.conversationId ? (
                  <AdMarketplaceChatPanel
                    conversationId={details.conversationId}
                    currentUserId={currentUserId}
                    disabled={TERMINAL_STATUSES.has(details.status)}
                    onRead={() => void loadList()}
                    className="h-[520px]"
                  />
                ) : (
                  <p className="rounded-xl bg-slate-50 p-6 text-center text-sm text-slate-400">برای این درخواست گفت‌وگویی ایجاد نشده است.</p>
                )
              ) : (
                <div className="space-y-4">
                  <div className="rounded-xl bg-slate-50 p-3 text-sm text-slate-700">
                    <p className="whitespace-pre-wrap leading-6">{details.message}</p>
                    {details.contactPhone && (
                      <p className="mt-2 text-xs text-slate-500">
                        شماره تماس: <span dir="ltr">{toFaDigits(details.contactPhone)}</span>
                      </p>
                    )}
                  </div>

                  <div className="space-y-2">
                    <span className="text-xs font-bold text-slate-600">مسئول پاسخ‌گویی</span>
                    <div className="flex items-center gap-2">
                      <select value={assigneeId} onChange={(e) => setAssigneeId(e.target.value)} className={INPUT_CLASS}>
                        <option value="">انتخاب کاربر...</option>
                        {users.map((u) => (
                          <option key={u.id} value={u.id}>
                            {`${u.firstName} ${u.lastName}`.trim() || u.email || u.phoneNumber}
                          </option>
                        ))}
                      </select>
                      <Button size="sm" onClick={handleAssign} disabled={busy}>
                        تعیین
                      </Button>
                    </div>
                    <p className="text-[11px] text-slate-400">
                      {details.isUnassigned ? 'این درخواست در صندوق مدیریتی است.' : `مسئول فعلی: ${details.assignedResponderName ?? '—'}`}
                    </p>
                  </div>

                  <div className="space-y-2">
                    <span className="text-xs font-bold text-slate-600">تغییر وضعیت</span>
                    <div className="flex items-center gap-2">
                      <select
                        value={statusValue}
                        onChange={(e) => setStatusValue(Number(e.target.value) as AdServiceRequestStatus)}
                        className={INPUT_CLASS}
                      >
                        {STATUSES.map((s) => (
                          <option key={s} value={s}>
                            {AdServiceRequestStatusLabels[s]}
                          </option>
                        ))}
                      </select>
                      <Button size="sm" onClick={handleStatus} disabled={busy}>
                        ثبت
                      </Button>
                    </div>
                    <input
                      value={statusNote}
                      onChange={(e) => setStatusNote(e.target.value)}
                      placeholder="یادداشت تغییر وضعیت (اختیاری)"
                      className={INPUT_CLASS}
                    />
                  </div>

                  <div className="space-y-2">
                    <span className="text-xs font-bold text-slate-600">یادداشت مدیریتی</span>
                    <textarea
                      rows={2}
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                      className={INPUT_CLASS}
                      placeholder="یادداشت داخلی..."
                    />
                    <Button size="sm" variant="outline" onClick={handleNote} disabled={busy}>
                      ثبت یادداشت
                    </Button>
                  </div>

                  {details.adminNotes.length > 0 && (
                    <div className="space-y-2">
                      <span className="text-xs font-bold text-slate-600">یادداشت‌های ثبت‌شده</span>
                      <ul className="space-y-2">
                        {details.adminNotes.map((n) => (
                          <li key={n.id} className="rounded-lg bg-slate-50 p-2 text-xs text-slate-600">
                            <span className="font-bold text-slate-700">{n.authorName}</span>
                            <span className="mx-1 text-slate-400">•</span>
                            <span>{formatFaDateTime(n.createdAt)}</span>
                            <p className="mt-1 leading-5">{n.note}</p>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {details.timeline.length > 0 && (
                    <div className="space-y-2">
                      <span className="text-xs font-bold text-slate-600">تاریخچهٔ رویدادها</span>
                      <ul className="space-y-2">
                        {details.timeline.map((event) => (
                          <li key={event.id} className="border-r-2 border-teal-200 pr-3 text-xs text-slate-600">
                            <p className="font-bold text-slate-700">{event.title}</p>
                            {event.description && <p className="mt-0.5 leading-5">{event.description}</p>}
                            <p className="mt-0.5 text-[11px] text-slate-400">
                              {event.actorName ? `${event.actorName} • ` : ''}
                              {formatFaDateTime(event.occurredAt)}
                            </p>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}
            </div>
          ) : (
            <p className="py-16 text-center text-sm text-slate-400">جزئیاتی یافت نشد.</p>
          )}
        </div>
      </div>
    </div>
  );
}

export default function AdminAdMarketplacePage() {
  return (
    <AdMarketplaceRealtimeProvider>
      <AdMarketplaceInboxInner />
    </AdMarketplaceRealtimeProvider>
  );
}
