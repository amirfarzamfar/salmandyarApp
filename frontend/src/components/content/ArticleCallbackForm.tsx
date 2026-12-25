'use client';

import { useState } from 'react';
import { usePathname } from 'next/navigation';
import { toast } from 'react-hot-toast';
import { CheckCircle2, Loader2, PhoneCall, ShieldCheck } from 'lucide-react';
import { publicFormsService } from '@/services/public-forms.service';
import { guestRequestsService } from '@/services/guest-requests.service';
import type { AssessmentAnswerDto, Question } from '@/types/assessment';

/** فرم کوتاه «درخواست تماس» برای درج داخل مقاله؛ ثبت واقعی از طریق سرویس درخواست مهمان. */
export default function ArticleCallbackForm() {
  const pathname = usePathname();
  const [name, setName] = useState('');
  const [mobile, setMobile] = useState('');
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [trackingCode, setTrackingCode] = useState<string | null>(null);

  const normalizedMobile = mobile.replace(/\D/g, '');
  const isMobileValid = /^09\d{9}$/.test(normalizedMobile);
  const isNameValid = name.trim().length >= 2;
  const canSubmit = isNameValid && isMobileValid && !submitting;

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canSubmit) {
      if (!isNameValid) toast.error('نام خود را وارد کنید');
      else if (!isMobileValid) toast.error('شماره موبایل معتبر وارد کنید (مثال: ۰۹۱۲۰۰۰۰۰۰۰)');
      return;
    }

    setSubmitting(true);
    const toastId = toast.loading('در حال ثبت درخواست...');
    try {
      const form = await publicFormsService.getGuestServiceRequestForm();
      const questions: Question[] = form.questions ?? [];
      const findByTag = (...tags: string[]) =>
        questions.find((question) => (question.tags ?? []).some((tag) => tags.includes(tag)));
      const mobileQuestion = findByTag('contact_mobile', 'mobile');
      if (!mobileQuestion) {
        throw new Error('امکان ثبت درخواست تماس در حال حاضر فراهم نیست');
      }

      const answers: AssessmentAnswerDto[] = [
        { questionId: mobileQuestion.questionId, textResponse: normalizedMobile },
      ];
      const nameQuestion = findByTag('contact_name') ?? findByTag('contact_first_name');
      if (nameQuestion) {
        answers.push({ questionId: nameQuestion.questionId, textResponse: name.trim() });
      }
      const noteQuestion = findByTag('short_description');
      if (noteQuestion && note.trim()) {
        answers.push({ questionId: noteQuestion.questionId, textResponse: note.trim() });
      }

      const result = await guestRequestsService.submit({
        formId: form.id,
        answers,
        landingPage: pathname || undefined,
      });

      setTrackingCode(result?.trackingCode ?? null);
      toast.success('درخواست تماس شما ثبت شد', { id: toastId });
    } catch (error: unknown) {
      const message =
        (error as { response?: { data?: { message?: string } }; message?: string })?.response?.data?.message ??
        (error as { message?: string })?.message ??
        'ثبت درخواست با خطا مواجه شد';
      toast.error(message, { id: toastId });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="rt-form-embed rt-callback" aria-label="فرم درخواست تماس">
      <div className="rt-callback__head">
        <span className="rt-callback__head-icon" aria-hidden="true">
          <PhoneCall className="rt-callback__head-icon-svg" />
        </span>
        <div className="rt-callback__headings">
          <h3 className="rt-callback__title">درخواست تماس رایگان</h3>
          <p className="rt-callback__subtitle">شماره خود را بگذارید؛ کارشناسان ما در سریع‌ترین زمان با شما تماس می‌گیرند.</p>
        </div>
      </div>

      {trackingCode ? (
        <div className="rt-callback__success" role="status">
          <CheckCircle2 className="rt-callback__success-icon" aria-hidden="true" />
          <div>
            <p className="rt-callback__success-title">درخواست شما ثبت شد</p>
            <p className="rt-callback__success-text">
              کد پیگیری: <span className="font-black tracking-wider">{trackingCode}</span>
            </p>
          </div>
        </div>
      ) : (
        <form className="rt-callback__form" onSubmit={handleSubmit} noValidate>
          <div className="rt-callback__field">
            <label className="rt-callback__label" htmlFor="article-callback-name">
              نام و نام خانوادگی
            </label>
            <input
              id="article-callback-name"
              type="text"
              className="rt-callback__input"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="مثال: مریم احمدی"
              autoComplete="name"
            />
          </div>
          <div className="rt-callback__field">
            <label className="rt-callback__label" htmlFor="article-callback-mobile">
              شماره موبایل
            </label>
            <input
              id="article-callback-mobile"
              type="tel"
              dir="ltr"
              className="rt-callback__input"
              value={mobile}
              onChange={(event) => setMobile(event.target.value)}
              placeholder="09120000000"
              inputMode="tel"
              autoComplete="tel"
            />
          </div>
          <div className="rt-callback__field">
            <label className="rt-callback__label" htmlFor="article-callback-note">
              توضیح کوتاه (اختیاری)
            </label>
            <textarea
              id="article-callback-note"
              className="rt-callback__input rt-callback__textarea"
              value={note}
              onChange={(event) => setNote(event.target.value)}
              rows={2}
              placeholder="اگر نکته‌ای هست، کوتاه بنویسید..."
            />
          </div>
          <button type="submit" className="rt-callback__submit" disabled={submitting}>
            {submitting ? <Loader2 className="rt-callback__submit-icon animate-spin" /> : <PhoneCall className="rt-callback__submit-icon" />}
            ثبت درخواست تماس
          </button>
          <p className="rt-callback__privacy">
            <ShieldCheck className="rt-callback__privacy-icon" aria-hidden="true" />
            اطلاعات شما محرمانه است و فقط برای تماس استفاده می‌شود.
          </p>
        </form>
      )}
    </section>
  );
}
