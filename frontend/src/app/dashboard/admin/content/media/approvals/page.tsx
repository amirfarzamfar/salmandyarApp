'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { toast } from 'react-hot-toast';
import { Clock, Check, X, Loader2, CheckCircle2, XCircle } from 'lucide-react';
import mediaApi, { type MediaApprovalItem } from '@/lib/media-api';
import MediaThumb from '@/components/media/MediaThumb';
import { Button } from '@/components/ui/Button';

type ApiError = { response?: { data?: { message?: string } }; message?: string };
const errMsg = (e: unknown, f: string) => (e as ApiError)?.response?.data?.message ?? (e as ApiError)?.message ?? f;

const tabs = [
  { value: 'Pending', label: 'در انتظار تأیید' },
  { value: 'Approved', label: 'تأییدشده' },
  { value: 'Rejected', label: 'ردشده' },
  { value: '', label: 'همه' },
];

export default function MediaApprovalsPage() {
  const [status, setStatus] = useState('Pending');
  const [items, setItems] = useState<MediaApprovalItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [actingId, setActingId] = useState<string | null>(null);
  const [rejecting, setRejecting] = useState<MediaApprovalItem | null>(null);
  const [reason, setReason] = useState('');

  const load = useCallback(() => {
    return Promise.resolve()
      .then(() => { setLoading(true); return mediaApi.approvals({ status: status || undefined, page: 1, pageSize: 50 }); })
      .then((res) => { setItems(res.items ?? []); })
      .catch((e) => { toast.error(errMsg(e, 'خطا در دریافت درخواست‌ها')); setItems([]); })
      .finally(() => setLoading(false));
  }, [status]);

  useEffect(() => { void load(); }, [load]);

  const approve = async (item: MediaApprovalItem) => {
    setActingId(item.id);
    try {
      const r = await mediaApi.approve(item.id);
      toast.success(r?.message || 'تأیید شد');
      await load();
    } catch (e) {
      toast.error(errMsg(e, 'خطا در تأیید'));
    } finally {
      setActingId(null);
    }
  };

  const doReject = async () => {
    if (!rejecting) return;
    setActingId(rejecting.id);
    try {
      const r = await mediaApi.reject(rejecting.id, reason);
      toast.success(r?.message || 'رد شد');
      setRejecting(null);
      setReason('');
      await load();
    } catch (e) {
      toast.error(errMsg(e, 'خطا در رد'));
    } finally {
      setActingId(null);
    }
  };

  const pendingCount = items.filter((i) => i.status === 'Pending').length;

  return (
    <div className="space-y-5">
      <div className="overflow-hidden rounded-3xl border border-slate-200 bg-gradient-to-l from-amber-50 via-white to-white p-4 shadow-sm sm:p-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-amber-500 text-white shadow-md shadow-amber-500/20">
              <Clock className="h-6 w-6" />
            </span>
            <div>
              <div className="flex items-center gap-2">
                <Link href="/dashboard/admin/content/media" className="text-xs font-medium text-teal-600 hover:underline">مدیریت رسانه‌ها</Link>
                <span className="text-slate-300">/</span>
                <h1 className="text-lg font-black text-gray-900 sm:text-xl">گردش کار تأیید</h1>
              </div>
              <p className="mt-1 text-xs text-gray-500">بررسی و تأیید رسانه‌های نیازمند مجوز</p>
            </div>
          </div>
          {!loading && (
            <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-amber-100 px-3 py-1.5 text-xs font-bold text-amber-700">
              <Clock className="h-3.5 w-3.5" />
              {pendingCount} در انتظار تأیید
            </span>
          )}
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {tabs.map((t) => (
          <button
            key={t.value}
            onClick={() => setStatus(t.value)}
            className={`rounded-full px-4 py-2 text-sm font-medium transition-all ${
              status === t.value
                ? 'bg-teal-600 text-white shadow-md shadow-teal-600/20'
                : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-100'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="flex justify-center py-24 text-slate-400"><Loader2 className="h-7 w-7 animate-spin" /></div>
      ) : items.length === 0 ? (
        <div className="flex flex-col items-center rounded-3xl border border-dashed border-slate-200 py-24 text-slate-400">
          <Clock className="mb-2 h-10 w-10" /><p className="text-sm">درخواستی یافت نشد</p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((item) => (
            <div key={item.id} className="group overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-lg hover:ring-1 hover:ring-teal-500/20">
              <div className="relative h-40 overflow-hidden bg-slate-100">
                <MediaThumb id={item.mediaFileId} src={item.displayUrl} accessLevel={item.accessLevel}
                  variant={null} className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105" alt={item.fileName} />
                <span className={`absolute right-2 top-2 rounded-full px-2.5 py-0.5 text-[10px] font-bold text-white shadow-sm ${
                  item.status === 'Approved' ? 'bg-emerald-500' : item.status === 'Rejected' ? 'bg-rose-500' : 'bg-amber-500'
                }`}>
                  {item.status === 'Approved' ? 'تأییدشده' : item.status === 'Rejected' ? 'ردشده' : 'در انتظار'}
                </span>
              </div>
              <div className="p-3.5">
                <p className="truncate text-sm font-bold text-slate-700">{item.fileName}</p>
                <div className="mt-1.5 flex items-center justify-between text-[11px] text-slate-400">
                  <span>{item.sizeKb} KB</span>
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-slate-500">{item.accessLevel === 'Private' ? 'خصوصی' : 'عمومی'}</span>
                </div>
                <div className="mt-1 text-[11px] text-slate-400">
                  درخواست: {item.requestedByName ?? '—'}
                </div>

                {item.status === 'Pending' ? (
                  <div className="mt-3 flex items-center gap-2">
                    <Button size="sm" onClick={() => approve(item)} disabled={actingId === item.id}>
                      {actingId === item.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />} تأیید
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => { setRejecting(item); setReason(''); }}>
                      <X className="h-3.5 w-3.5" /> رد
                    </Button>
                  </div>
                ) : item.status === 'Rejected' && item.rejectReason ? (
                  <div className="mt-2 flex items-start gap-1.5 rounded-lg bg-rose-50 px-2 py-1.5 text-[11px] text-rose-700">
                    <XCircle className="mt-0.5 h-3 w-3 flex-shrink-0" /> {item.rejectReason}
                  </div>
                ) : item.status === 'Approved' ? (
                  <div className="mt-2 flex items-center gap-1.5 rounded-lg bg-emerald-50 px-2 py-1.5 text-[11px] text-emerald-700">
                    <CheckCircle2 className="h-3 w-3" /> تأیید شد توسط {item.reviewedByName ?? '—'}
                  </div>
                ) : null}
              </div>
            </div>
          ))}
        </div>
      )}

      {rejecting && (
        <div className="animate-in fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm" dir="rtl">
          <div className="w-full max-w-md rounded-3xl bg-white p-5 shadow-2xl">
            <div className="mb-4 flex items-center gap-3">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-rose-100 text-rose-600">
                <XCircle className="h-5 w-5" />
              </span>
              <div>
                <h3 className="font-black text-slate-800">رد رسانه</h3>
                <p className="text-xs text-slate-500">دلیل رد برای ثبت در گردش کار وارد کنید</p>
              </div>
            </div>
            <label className="mb-1.5 block text-xs font-bold text-slate-500">دلیل رد</label>
            <textarea value={reason} onChange={(e) => setReason(e.target.value)} rows={3}
              placeholder="دلیل رد را وارد کنید..."
              className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm outline-none transition focus:border-teal-500 focus:ring-2 focus:ring-teal-500/20" />
            <div className="mt-4 flex justify-end gap-2">
              <Button variant="ghost" size="sm" onClick={() => setRejecting(null)}>انصراف</Button>
              <Button variant="danger" size="sm" onClick={doReject} disabled={actingId === rejecting.id}>
                {actingId === rejecting.id && <Loader2 className="h-4 w-4 animate-spin" />} رد کردن
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
