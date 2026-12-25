'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import { Loader2, MessagesSquare, X } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { useUser } from '@/components/auth/UserContext';
import { adMarketplaceService } from '@/services/ad-marketplace.service';
import {
  AdServiceRequestType,
  AdServiceRequestTypeLabels,
} from '@/types/ad-marketplace';

interface AdMarketplaceRequestButtonProps {
  adListingId: string;
  adTitle?: string;
}

const REQUEST_TYPES = Object.values(AdServiceRequestType).filter((v) => typeof v === 'number') as AdServiceRequestType[];

const INPUT_CLASS =
  'w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 outline-none transition focus:border-teal-500 focus:ring-2 focus:ring-teal-500/20';

/**
 * ورودی سیستم «درخواست و گفت‌وگوی داخلی» روی صفحهٔ آگهی.
 * کاملاً مستقل از فرم تماس مهمان (AdContactForm) است.
 */
export function AdMarketplaceRequestButton({ adListingId, adTitle }: AdMarketplaceRequestButtonProps) {
  const { isAuthenticated } = useUser();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [requestType, setRequestType] = useState<AdServiceRequestType>(AdServiceRequestType.General);
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [honeypot, setHoneypot] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleOpen = () => {
    if (!isAuthenticated) {
      router.push(`/login?redirect=${encodeURIComponent(window.location.pathname)}`);
      return;
    }
    setOpen(true);
  };

  const handleSubmit = async () => {
    if (honeypot.trim() !== '') return;

    const trimmedMessage = message.trim();
    if (trimmedMessage.length < 5) {
      toast.error('متن پیام باید حداقل ۵ کاراکتر باشد.');
      return;
    }

    const trimmedPhone = contactPhone.trim();
    if (trimmedPhone && !/^09\d{9}$/.test(trimmedPhone)) {
      toast.error('شماره موبایل معتبر نیست (مثال: ۰۹۱۲۳۴۵۶۷۸۹).');
      return;
    }

    setSubmitting(true);
    try {
      await adMarketplaceService.createRequest({
        adListingId,
        requestType,
        subject: subject.trim() || null,
        message: trimmedMessage,
        contactPhone: trimmedPhone || null,
        honeypot,
      });
      toast.success('درخواست شما ثبت شد و گفت‌وگوی داخلی ایجاد گردید.');
      setOpen(false);
      setSubject('');
      setMessage('');
      setContactPhone('');
      setHoneypot('');
      router.push('/portal/ad-marketplace');
    } catch (error) {
      const err = error as { response?: { data?: string } };
      toast.error(err?.response?.data || 'ثبت درخواست ناموفق بود');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={handleOpen}
        className="flex w-full items-center justify-center gap-2 rounded-full bg-gradient-to-l from-teal-600 to-cyan-600 px-4 py-3 text-sm font-black text-white shadow-md shadow-teal-500/25 transition hover:-translate-y-0.5 hover:shadow-lg"
      >
        <MessagesSquare size={17} />
        ثبت درخواست و گفت‌وگوی داخلی
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" dir="rtl">
          <div className="w-full max-w-lg rounded-2xl bg-white p-5 shadow-xl">
            <div className="mb-4 flex items-start justify-between gap-3">
              <div>
                <h3 className="font-bold text-slate-800">ثبت درخواست و شروع گفت‌وگو</h3>
                {adTitle && <p className="mt-1 text-xs text-slate-500">آگهی: {adTitle}</p>}
              </div>
              <button type="button" onClick={() => setOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-3">
              <label className="flex flex-col gap-1.5">
                <span className="text-xs font-bold text-slate-600">نوع درخواست</span>
                <select
                  value={requestType}
                  onChange={(e) => setRequestType(Number(e.target.value) as AdServiceRequestType)}
                  className={INPUT_CLASS}
                >
                  {REQUEST_TYPES.map((type) => (
                    <option key={type} value={type}>
                      {AdServiceRequestTypeLabels[type]}
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="text-xs font-bold text-slate-600">موضوع (اختیاری)</span>
                <input value={subject} onChange={(e) => setSubject(e.target.value)} className={INPUT_CLASS} placeholder="موضوع درخواست" />
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="text-xs font-bold text-slate-600">متن درخواست</span>
                <textarea
                  rows={4}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  className={INPUT_CLASS}
                  placeholder="توضیح دهید چه نیاز یا سوالی دارید..."
                />
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="text-xs font-bold text-slate-600">شماره تماس (اختیاری)</span>
                <input
                  dir="ltr"
                  value={contactPhone}
                  onChange={(e) => setContactPhone(e.target.value)}
                  className={`${INPUT_CLASS} text-left`}
                  placeholder="09xxxxxxxxx"
                />
              </label>

              <div className="sr-only" aria-hidden="true">
                <label>
                  این فیلد را خالی بگذارید
                  <input
                    type="text"
                    name="honeypot"
                    tabIndex={-1}
                    autoComplete="off"
                    value={honeypot}
                    onChange={(e) => setHoneypot(e.target.value)}
                  />
                </label>
              </div>
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <Button variant="outline" size="sm" type="button" onClick={() => setOpen(false)}>
                انصراف
              </Button>
              <Button size="sm" type="button" onClick={handleSubmit} disabled={submitting}>
                {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : 'ثبت درخواست'}
              </Button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
