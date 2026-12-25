'use client';

import { useState } from 'react';
import { createPortal } from 'react-dom';
import toast from 'react-hot-toast';
import { Loader2, MessagesSquare, X } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { useUser } from '@/components/auth/UserContext';
import { AuthModal } from '@/components/auth/AuthModal';
import { AdChatModal } from '@/components/ads/ad-detail/AdChatModal';
import { adMarketplaceService } from '@/services/ad-marketplace.service';
import {
  AdServiceRequestType,
  AdServiceRequestTypeLabels,
} from '@/types/ad-marketplace';

interface AdMarketplaceRequestButtonProps {
  adListingId: string;
  adTitle?: string;
  /** در صورت نیاز به دکمهٔ سفارشی (مثل نوار پایین موبایل). */
  triggerClassName?: string;
  triggerLabel?: string;
}

const DEFAULT_TRIGGER_CLASS =
  'flex w-full items-center justify-center gap-2 rounded-full bg-gradient-to-l from-teal-600 to-cyan-600 px-4 py-3 text-sm font-black text-white shadow-md shadow-teal-500/25 transition hover:-translate-y-0.5 hover:shadow-lg';

const REQUEST_TYPES = Object.values(AdServiceRequestType).filter((v) => typeof v === 'number') as AdServiceRequestType[];

const INPUT_CLASS =
  'w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 outline-none transition focus:border-teal-500 focus:ring-2 focus:ring-teal-500/20';

/**
 * ورودی سیستم «درخواست و گفت‌وگوی داخلی» روی صفحهٔ آگهی.
 * کاملاً مستقل از فرم تماس مهمان (AdContactForm) است.
 *
 * کاربر مهمان بدون ترک صفحهٔ آگهی، ابتدا در یک Modal احراز هویت می‌کند و بلافاصله
 * فرم ثبت درخواست همین آگهی باز می‌شود. پس از ثبت موفق نیز کاربر در همان صفحه می‌ماند
 * و گفت‌وگوی همان آگهی (شامل متن درخواست ارسالی) در یک پاپ‌آپ نمایش داده می‌شود.
 */
export function AdMarketplaceRequestButton({
  adListingId,
  adTitle,
  triggerClassName,
  triggerLabel,
}: AdMarketplaceRequestButtonProps) {
  const { isAuthenticated } = useUser();
  const [authOpen, setAuthOpen] = useState(false);
  const [open, setOpen] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [requestType, setRequestType] = useState<AdServiceRequestType>(AdServiceRequestType.General);
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [honeypot, setHoneypot] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleOpen = () => {
    if (!isAuthenticated) {
      // بدون ریدایرکت: احراز هویت داخل پاپ‌آپ انجام می‌شود و کاربر در همین صفحه می‌ماند.
      setAuthOpen(true);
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
      toast.success('درخواست شما ثبت شد و گفت‌وگو ایجاد گردید.');
      setOpen(false);
      setSubject('');
      setMessage('');
      setContactPhone('');
      setHoneypot('');
      // بدون ترک صفحه: گفت‌وگوی همان آگهی (همراه متن درخواست) در پاپ‌آپ باز می‌شود.
      setChatOpen(true);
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
        className={triggerClassName ?? DEFAULT_TRIGGER_CLASS}
      >
        <MessagesSquare size={17} />
        {triggerLabel ?? 'ثبت درخواست و گفت‌وگوی داخلی'}
      </button>

      <AuthModal
        open={authOpen}
        initialMode="login"
        contextMessage="برای ثبت درخواست و شروع گفت‌وگو، ابتدا وارد شوید یا ثبت‌نام کنید."
        onClose={() => setAuthOpen(false)}
        onAuthenticated={() => {
          setAuthOpen(false);
          setOpen(true);
        }}
      />

      {/* رندر در ریشهٔ document: مودال از stacking context والدها (مثل نوار اقدام موبایل با z-40)
          خارج می‌شود تا در موبایل تمام‌صفحه و بالای نوبار نمایش داده شود. */}
      {open &&
        typeof document !== 'undefined' &&
        createPortal(
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 backdrop-blur-sm sm:items-center sm:p-4"
          dir="rtl"
          onClick={() => setOpen(false)}
          role="presentation"
        >
          <div
            onClick={(event) => event.stopPropagation()}
            className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-white p-5 shadow-2xl sm:max-h-[88vh] sm:rounded-3xl"
          >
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
        </div>,
        document.body,
      )}

      <AdChatModal
        open={chatOpen}
        onClose={() => setChatOpen(false)}
        adListingId={adListingId}
      />
    </>
  );
}
