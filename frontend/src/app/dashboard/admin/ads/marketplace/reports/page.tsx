'use client';

import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Flag, Loader2, RefreshCw, X } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { adMarketplaceAdminService } from '@/services/ad-marketplace-admin.service';
import { formatFaDateTime, formatFaNumber, toFaDigits } from '@/lib/ads';
import { cn } from '@/lib/utils';
import {
  AdConversationReportStatus,
  AdConversationReportStatusLabels,
  type AdMarketplaceReportDto,
} from '@/types/ad-marketplace';
import type { PagedResponse } from '@/types/guest-request';

const PAGE_SIZE = 15;

const REPORT_STATUSES = Object.values(AdConversationReportStatus).filter(
  (v) => typeof v === 'number',
) as AdConversationReportStatus[];

const INPUT_CLASS =
  'w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-teal-400 focus:outline-none';

function reportStatusClass(status: AdConversationReportStatus): string {
  switch (status) {
    case AdConversationReportStatus.Open:
      return 'bg-amber-50 text-amber-700 border-amber-200';
    case AdConversationReportStatus.Reviewed:
      return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    case AdConversationReportStatus.Dismissed:
    default:
      return 'bg-slate-100 text-slate-600 border-slate-200';
  }
}

export default function AdMarketplaceReportsPage() {
  const [data, setData] = useState<PagedResponse<AdMarketplaceReportDto> | null>(null);
  const [loading, setLoading] = useState(true);
  const [pageNumber, setPageNumber] = useState(1);

  const [editing, setEditing] = useState<AdMarketplaceReportDto | null>(null);
  const [formStatus, setFormStatus] = useState<AdConversationReportStatus>(AdConversationReportStatus.Reviewed);
  const [formNote, setFormNote] = useState('');
  const [saving, setSaving] = useState(false);

  const loadList = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adMarketplaceAdminService.getReports({ pageNumber, pageSize: PAGE_SIZE, sortBy: 'createdAt', sortDescending: true });
      setData(res);
    } catch {
      toast.error('دریافت گزارش‌ها انجام نشد');
    } finally {
      setLoading(false);
    }
  }, [pageNumber]);

  useEffect(() => {
    void loadList();
  }, [loadList]);

  const openEdit = (report: AdMarketplaceReportDto) => {
    setEditing(report);
    setFormStatus(report.status === AdConversationReportStatus.Open ? AdConversationReportStatus.Reviewed : report.status);
    setFormNote('');
  };

  const handleSave = async () => {
    if (!editing) return;
    setSaving(true);
    try {
      await adMarketplaceAdminService.reviewReport(editing.id, formStatus, formNote.trim() || undefined);
      toast.success('گزارش بررسی شد');
      setEditing(null);
      await loadList();
    } catch (error) {
      const err = error as { response?: { data?: string } };
      toast.error(err?.response?.data || 'بررسی گزارش انجام نشد');
    } finally {
      setSaving(false);
    }
  };

  const totalPages = data?.totalPages ?? 0;

  return (
    <div className="space-y-4" dir="rtl">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          <Flag className="h-6 w-6 text-amber-600" />
          <div>
            <h1 className="text-2xl font-bold text-slate-900">گزارش‌های تخلف گفت‌وگو</h1>
            <p className="mt-1 text-sm text-slate-500">بررسی گزارش‌های ثبت‌شده توسط کاربران در گفت‌وگوی آگهی</p>
          </div>
        </div>
        <Button variant="outline" size="sm" onClick={loadList}>
          <RefreshCw className="h-4 w-4" />
          به‌روزرسانی
        </Button>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        {loading ? (
          <div className="flex items-center justify-center py-24 text-slate-400">
            <Loader2 className="h-6 w-6 animate-spin" />
          </div>
        ) : !data || data.items.length === 0 ? (
          <p className="py-16 text-center text-sm text-slate-400">گزارشی ثبت نشده است.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-right text-sm">
              <thead className="bg-slate-50 text-xs text-slate-500">
                <tr>
                  <th className="px-3 py-2 font-bold">کد درخواست</th>
                  <th className="px-3 py-2 font-bold">آگهی</th>
                  <th className="px-3 py-2 font-bold">گزارش‌دهنده</th>
                  <th className="px-3 py-2 font-bold">دلیل</th>
                  <th className="px-3 py-2 font-bold">وضعیت</th>
                  <th className="px-3 py-2 font-bold">تاریخ</th>
                  <th className="px-3 py-2 font-bold">عملیات</th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((row) => (
                  <tr key={row.id} className="border-t border-slate-100">
                    <td className="px-3 py-2 font-bold text-slate-700">{toFaDigits(row.requestCode)}</td>
                    <td className="px-3 py-2">
                      <span className="line-clamp-1 max-w-[200px] text-slate-700">{row.adTitle}</span>
                    </td>
                    <td className="px-3 py-2 text-slate-600">{row.reporterName}</td>
                    <td className="px-3 py-2">
                      <span className="line-clamp-1 max-w-[240px] text-slate-600">{row.reason}</span>
                    </td>
                    <td className="px-3 py-2">
                      <span className={cn('inline-flex rounded-full border px-2.5 py-0.5 text-xs font-bold', reportStatusClass(row.status))}>
                        {AdConversationReportStatusLabels[row.status]}
                      </span>
                    </td>
                    <td className="px-3 py-2 text-xs text-slate-400">{formatFaDateTime(row.createdAt)}</td>
                    <td className="px-3 py-2">
                      <Button size="sm" variant="outline" onClick={() => openEdit(row)}>
                        بررسی
                      </Button>
                    </td>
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

      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-5 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="font-bold text-slate-800">بررسی گزارش تخلف</h3>
              <button type="button" onClick={() => setEditing(null)} className="text-slate-400 hover:text-slate-600">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="mb-3 rounded-xl bg-slate-50 p-3 text-sm text-slate-600">
              <p className="font-bold text-slate-700">{editing.reason}</p>
              {editing.description && <p className="mt-1 leading-6">{editing.description}</p>}
            </div>
            <label className="mb-3 flex flex-col gap-1.5">
              <span className="text-xs font-bold text-slate-600">وضعیت بررسی</span>
              <select value={formStatus} onChange={(e) => setFormStatus(Number(e.target.value) as AdConversationReportStatus)} className={INPUT_CLASS}>
                {REPORT_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {AdConversationReportStatusLabels[s]}
                  </option>
                ))}
              </select>
            </label>
            <label className="mb-4 flex flex-col gap-1.5">
              <span className="text-xs font-bold text-slate-600">یادداشت (اختیاری)</span>
              <textarea rows={3} value={formNote} onChange={(e) => setFormNote(e.target.value)} className={INPUT_CLASS} />
            </label>
            <div className="flex justify-end gap-2">
              <Button variant="outline" size="sm" type="button" onClick={() => setEditing(null)}>
                انصراف
              </Button>
              <Button size="sm" type="button" onClick={handleSave} disabled={saving}>
                {saving ? 'در حال ذخیره...' : 'ذخیره'}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
