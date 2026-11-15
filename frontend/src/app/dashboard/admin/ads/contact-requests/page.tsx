'use client';

import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Loader2, Pencil, Search, Trash2, X } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { adAdminService } from '@/services/ad-admin.service';
import { userService, type UserListDto } from '@/services/user.service';
import {
  AdContactRequestDto,
  AdContactRequestStatus,
  AdContactRequestStatusLabels,
} from '@/types/ad';
import { cn } from '@/lib/utils';
import { formatFaDateTime, formatFaNumber } from '@/lib/ads';
import type { PagedResponse } from '@/types/guest-request';

const PAGE_SIZE = 12;

const STATUSES = Object.values(AdContactRequestStatus).filter((v) => typeof v === 'number') as AdContactRequestStatus[];

const INPUT_CLASS =
  'w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-teal-400 focus:outline-none';

function contactStatusBadgeClass(status: AdContactRequestStatus): string {
  switch (status) {
    case AdContactRequestStatus.New:
      return 'bg-amber-50 text-amber-700 border-amber-200';
    case AdContactRequestStatus.InProgress:
      return 'bg-blue-50 text-blue-700 border-blue-200';
    case AdContactRequestStatus.Called:
      return 'bg-teal-50 text-teal-700 border-teal-200';
    case AdContactRequestStatus.Completed:
      return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    case AdContactRequestStatus.Cancelled:
    default:
      return 'bg-slate-100 text-slate-600 border-slate-200';
  }
}

function ContactStatusBadge({ status }: { status: AdContactRequestStatus }) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-bold',
        contactStatusBadgeClass(status),
      )}
    >
      {AdContactRequestStatusLabels[status]}
    </span>
  );
}

export default function AdContactRequestsPage() {
  const [data, setData] = useState<PagedResponse<AdContactRequestDto> | null>(null);
  const [users, setUsers] = useState<UserListDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);

  const [pageNumber, setPageNumber] = useState(1);
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<AdContactRequestStatus | 'all'>('all');

  const [editing, setEditing] = useState<AdContactRequestDto | null>(null);
  const [formStatus, setFormStatus] = useState<AdContactRequestStatus>(AdContactRequestStatus.New);
  const [formNote, setFormNote] = useState('');
  const [formAssignee, setFormAssignee] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const h = setTimeout(() => setDebouncedSearch(search.trim()), 350);
    return () => clearTimeout(h);
  }, [search]);

  useEffect(() => {
    const load = async () => {
      try {
        const res = await userService.getUsers({ pageNumber: 1, pageSize: 100 });
        setUsers(res.items ?? []);
      } catch (e) {
        console.error(e);
      }
    };
    void load();
  }, []);

  const loadList = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adAdminService.getContactRequests({
        pageNumber,
        pageSize: PAGE_SIZE,
        search: debouncedSearch || undefined,
        status: statusFilter === 'all' ? undefined : statusFilter,
        sortBy: 'createdAt',
        sortDescending: true,
      });
      setData(res);
    } catch (e) {
      console.error(e);
      toast.error('دریافت درخواست‌ها انجام نشد');
    } finally {
      setLoading(false);
    }
  }, [pageNumber, debouncedSearch, statusFilter]);

  useEffect(() => {
    void loadList();
  }, [loadList]);

  const openEdit = (row: AdContactRequestDto) => {
    setEditing(row);
    setFormStatus(row.status);
    setFormNote(row.internalNote ?? '');
    setFormAssignee(row.assignedToUserId ?? '');
  };

  const handleSave = async () => {
    if (!editing) return;
    setSaving(true);
    try {
      await adAdminService.updateContactRequest(editing.id, {
        status: formStatus,
        internalNote: formNote.trim() || null,
        assignedToUserId: formAssignee || null,
      });
      toast.success('درخواست ذخیره شد');
      setEditing(null);
      await loadList();
    } catch (e) {
      console.error(e);
      const msg = (e as { response?: { data?: string } })?.response?.data;
      toast.error(typeof msg === 'string' ? msg : 'عملیات انجام نشد');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (row: AdContactRequestDto) => {
    if (!window.confirm(`درخواست ارتباط «${row.fullName}» حذف شود؟`)) return;
    setBusyId(row.id);
    try {
      await adAdminService.deleteContactRequest(row.id);
      toast.success('درخواست حذف شد');
      await loadList();
    } catch (e) {
      console.error(e);
      const msg = (e as { response?: { data?: string } })?.response?.data;
      toast.error(typeof msg === 'string' ? msg : 'عملیات انجام نشد');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6" dir="rtl">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">درخواست‌های ارتباط</h1>
          <p className="mt-1 text-sm text-slate-500">مدیریت و پیگیری درخواست‌های ثبت‌شده روی آگهی‌ها</p>
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="relative lg:col-span-2">
            <Search className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPageNumber(1);
              }}
              placeholder="جستجو در نام، تلفن یا عنوان آگهی..."
              className="w-full rounded-xl border border-slate-200 py-2 pr-9 pl-3 text-sm focus:border-teal-400 focus:outline-none focus:ring-2 focus:ring-teal-100"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value === 'all' ? 'all' : (Number(e.target.value) as AdContactRequestStatus));
              setPageNumber(1);
            }}
            className="rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-teal-400 focus:outline-none"
          >
            <option value="all">همه وضعیت‌ها</option>
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {AdContactRequestStatusLabels[s]}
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
        ) : !data || data.items.length === 0 ? (
          <div className="py-24 text-center text-slate-500">درخواستی یافت نشد.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] text-right text-sm">
              <thead className="bg-slate-50 text-xs text-slate-500">
                <tr>
                  <th className="px-4 py-3 font-medium">کد آگهی</th>
                  <th className="px-4 py-3 font-medium">عنوان آگهی</th>
                  <th className="px-4 py-3 font-medium">نام</th>
                  <th className="px-4 py-3 font-medium">تلفن</th>
                  <th className="px-4 py-3 font-medium">وضعیت</th>
                  <th className="px-4 py-3 font-medium">تاریخ</th>
                  <th className="px-4 py-3 font-medium">عملیات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.items.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50/60">
                    <td className="px-4 py-3 font-mono text-xs text-slate-500">{row.adCode}</td>
                    <td className="max-w-[240px] px-4 py-3">
                      <span className="line-clamp-1 text-slate-800" title={row.adTitle}>
                        {row.adTitle}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-slate-700">{row.fullName}</td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-600" dir="ltr">
                      {row.phoneNumber}
                    </td>
                    <td className="px-4 py-3">
                      <ContactStatusBadge status={row.status} />
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500">{formatFaDateTime(row.createdAt)}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1">
                        <button
                          disabled={busyId === row.id}
                          onClick={() => openEdit(row)}
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-teal-600"
                          title="مشاهده/ویرایش"
                        >
                          <Pencil className="h-4 w-4" />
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
              {formatFaNumber(data.totalCount)} درخواست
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

      {editing ? (
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-900/50 p-4">
          <div className="my-8 w-full max-w-lg rounded-2xl bg-white p-5 shadow-xl" dir="rtl">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="font-bold text-slate-800">مشاهده/ویرایش درخواست ارتباط</h3>
              <button
                onClick={() => setEditing(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
                title="بستن"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-3 text-sm">
              <div className="flex items-center justify-between">
                <span className="text-slate-500">کد آگهی</span>
                <span className="font-mono text-xs text-slate-700">{editing.adCode}</span>
              </div>
              <div className="flex items-center justify-between gap-4">
                <span className="text-slate-500">عنوان آگهی</span>
                <span className="text-left text-slate-700">{editing.adTitle}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">نام</span>
                <span className="text-slate-700">{editing.fullName}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">تلفن</span>
                <span className="font-mono text-xs text-slate-700" dir="ltr">
                  {editing.phoneNumber}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">تاریخ ثبت</span>
                <span className="text-xs text-slate-600">{formatFaDateTime(editing.createdAt)}</span>
              </div>
              {editing.message ? (
                <div>
                  <span className="mb-1 block text-slate-500">پیام</span>
                  <p className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-slate-700">
                    {editing.message}
                  </p>
                </div>
              ) : null}
            </div>

            <div className="mt-4 space-y-4">
              <div>
                <label className="mb-1 block text-sm text-slate-600">وضعیت</label>
                <select
                  value={formStatus}
                  onChange={(e) => setFormStatus(Number(e.target.value) as AdContactRequestStatus)}
                  className={INPUT_CLASS}
                >
                  {STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {AdContactRequestStatusLabels[s]}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-sm text-slate-600">یادداشت داخلی</label>
                <textarea
                  value={formNote}
                  onChange={(e) => setFormNote(e.target.value)}
                  rows={3}
                  className={INPUT_CLASS}
                  placeholder="یادداشت پیگیری..."
                />
              </div>
              <div>
                <label className="mb-1 block text-sm text-slate-600">ارجاع به کاربر</label>
                <select
                  value={formAssignee}
                  onChange={(e) => setFormAssignee(e.target.value)}
                  className={INPUT_CLASS}
                >
                  <option value="">بدون ارجاع</option>
                  {users.map((u) => (
                    <option key={u.id} value={u.id}>
                      {`${u.firstName} ${u.lastName}`.trim() || u.email}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <Button variant="ghost" size="sm" onClick={() => setEditing(null)}>
                انصراف
              </Button>
              <Button variant="primary" size="sm" disabled={saving} onClick={handleSave}>
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                ذخیره
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
