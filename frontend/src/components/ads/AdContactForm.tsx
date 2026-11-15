'use client';

import { useState, type FormEvent } from 'react';
import toast from 'react-hot-toast';
import { Button } from '@/components/ui/Button';
import { adPublicService } from '@/services/ad-public.service';

interface AdContactFormProps {
  adListingId: string;
  title?: string;
}

const inputClass =
  'h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-800 outline-none transition focus:border-teal-500 focus:ring-2 focus:ring-teal-500/20';

export function AdContactForm({ adListingId, title }: AdContactFormProps) {
  const [fullName, setFullName] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [message, setMessage] = useState('');
  const [honeypot, setHoneypot] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    // تله ضد اسپم: اگر پر شده باشد، ربات است و هیچ درخواستی ارسال نمی‌شود.
    if (honeypot.trim() !== '') return;

    const trimmedPhone = phoneNumber.trim();
    if (!/^09\d{9}$/.test(trimmedPhone)) {
      toast.error('شماره موبایل معتبر نیست (مثال: ۰۹۱۲۳۴۵۶۷۸۹).');
      return;
    }

    setSubmitting(true);
    try {
      const result = await adPublicService.submitContactRequest({
        adListingId,
        fullName: fullName.trim(),
        phoneNumber: trimmedPhone,
        message: message.trim() || null,
        honeypot,
      });
      toast.success(`درخواست شما ثبت شد. کد پیگیری: ${result.trackingCode}`);
      setFullName('');
      setPhoneNumber('');
      setMessage('');
      setHoneypot('');
    } catch (error) {
      const err = error as { response?: { data?: string } };
      toast.error(err?.response?.data || 'ثبت درخواست ناموفق بود. لطفاً دوباره تلاش کنید.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form id="contact-form" onSubmit={handleSubmit} className="space-y-3">
      {title && <p className="text-sm font-bold text-slate-800">{title}</p>}

      <label className="flex flex-col gap-1.5">
        <span className="text-xs font-bold text-slate-600">نام و نام خانوادگی</span>
        <input
          type="text"
          required
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          placeholder="نام شما"
          className={inputClass}
        />
      </label>

      <label className="flex flex-col gap-1.5">
        <span className="text-xs font-bold text-slate-600">شماره موبایل</span>
        <input
          type="tel"
          required
          dir="ltr"
          value={phoneNumber}
          onChange={(e) => setPhoneNumber(e.target.value)}
          placeholder="09xxxxxxxxx"
          className={`${inputClass} text-left`}
        />
      </label>

      <label className="flex flex-col gap-1.5">
        <span className="text-xs font-bold text-slate-600">توضیحات (اختیاری)</span>
        <textarea
          rows={3}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="اگر توضیح یا سوالی دارید بنویسید..."
          className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 outline-none transition focus:border-teal-500 focus:ring-2 focus:ring-teal-500/20"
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

      <Button type="submit" className="w-full" disabled={submitting}>
        {submitting ? 'در حال ارسال...' : 'ثبت درخواست'}
      </Button>
    </form>
  );
}
