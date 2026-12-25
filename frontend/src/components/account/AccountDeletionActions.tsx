'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { AlertTriangle, CheckCircle2, Loader2, LogIn, Phone, Mail, Settings, ShieldAlert, UserRound } from 'lucide-react';
import { useUser } from '@/components/auth/UserContext';
import { authService } from '@/services/auth.service';
import { clearAuthSession } from '@/lib/auth-session';
import { Button } from '@/components/ui/Button';

const SUPPORT_PHONE_DISPLAY = '۰۹۱۲۸۷۱۸۲۳۷';
const SUPPORT_PHONE_TEL = '09128718237';
const SUPPORT_EMAIL = 'support@salmandyar.com';

export default function AccountDeletionActions() {
  const { user, loading } = useUser();
  const router = useRouter();

  // 0 = دیالوگ بسته، 1 = تأیید اول، 2 = تأیید نهایی (دو سطحی)
  const [confirmStep, setConfirmStep] = useState<0 | 1 | 2>(0);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const handleDelete = async () => {
    setSubmitting(true);
    setError(null);

    try {
      await authService.deleteAccount();
      clearAuthSession('account-deleted');
      setSuccess(true);
      setConfirmStep(0);
      // پیام موفقیت به‌صورت inline نمایش داده می‌شود و سپس به صفحهٔ اصلی هدایت می‌شویم.
      setTimeout(() => router.push('/'), 1500);
    } catch (err) {
      const status = (err as { response?: { status?: number } } | undefined)?.response?.status;
      const message = (err as { response?: { data?: { message?: string } } } | undefined)?.response?.data?.message;

      if (status === 401) {
        setError('نشست شما منقضی شده است. لطفاً دوباره وارد حساب خود شوید و درخواست حذف را تکرار کنید.');
      } else {
        setError(message || 'حذف حساب انجام نشد. لطفاً دوباره تلاش کنید یا با پشتیبانی تماس بگیرید.');
      }
      setConfirmStep(0);
    } finally {
      setSubmitting(false);
    }
  };

  if (success) {
    return (
      <div className="flex items-start gap-3 rounded-3xl border border-emerald-100 bg-emerald-50/70 p-6">
        <CheckCircle2 size={22} className="mt-0.5 flex-shrink-0 text-emerald-600" />
        <p className="text-sm leading-loose text-slate-700">
          حساب کاربری شما با موفقیت حذف شد. در حال انتقال به صفحهٔ اصلی هستید…
        </p>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="flex items-center gap-3 rounded-3xl border border-gray-100 bg-white p-6">
        <Loader2 size={20} className="animate-spin text-teal-600" />
        <span className="text-sm text-slate-500">در حال بررسی وضعیت ورود…</span>
      </div>
    );
  }

  if (user) {
    return (
      <div className="rounded-3xl border border-rose-100 bg-rose-50/60 p-6">
        <div className="flex items-start gap-3">
          <ShieldAlert size={22} className="mt-0.5 flex-shrink-0 text-rose-600" />
          <div>
            <h2 className="text-lg font-black text-slate-800">حذف حساب کاربری من</h2>
            <p className="mt-2 text-sm leading-loose text-slate-600">
              با تأیید حذف، حساب کاربری شما و اطلاعات شخصی مرتبط حذف یا ناشناس‌سازی می‌شود. این عمل
              قابل بازگشت نیست. داده‌هایی که نگهداری آن‌ها بر اساس الزام قانونی یا حسابداری لازم است،
              برای مدت معین حفظ خواهند شد.
            </p>
          </div>
        </div>

        {error && (
          <p className="mt-4 rounded-2xl border border-rose-200 bg-white p-3 text-sm text-rose-700">{error}</p>
        )}

        <div className="mt-5">
          <Button
            variant="danger"
            size="md"
            onClick={() => {
              setError(null);
              setConfirmStep(1);
            }}
          >
            <AlertTriangle size={16} />
            حذف حساب کاربری من
          </Button>
        </div>

        {confirmStep > 0 && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
            <div className="w-full max-w-md rounded-3xl border border-gray-100 bg-white p-6 shadow-xl">
              {confirmStep === 1 ? (
                <>
                  <h3 className="text-lg font-black text-slate-800">تأیید حذف حساب</h3>
                  <p className="mt-2 text-sm leading-loose text-slate-600">
                    آیا مطمئن هستید که می‌خواهید حساب کاربری خود را حذف کنید؟ برای ادامه، مرحلهٔ بعد را
                    تأیید نمایید.
                  </p>
                  <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                    <Button variant="ghost" size="sm" onClick={() => setConfirmStep(0)} disabled={submitting}>
                      انصراف
                    </Button>
                    <Button variant="danger" size="sm" onClick={() => setConfirmStep(2)} disabled={submitting}>
                      ادامه
                    </Button>
                  </div>
                </>
              ) : (
                <>
                  <h3 className="text-lg font-black text-rose-700">تأیید نهایی</h3>
                  <p className="mt-2 text-sm leading-loose text-slate-600">
                    این آخرین مرحله است. با کلیک روی «حذف نهایی»، حساب شما بلافاصله حذف می‌شود و امکان
                    بازیابی آن وجود ندارد.
                  </p>
                  {error && (
                    <p className="mt-3 rounded-2xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
                      {error}
                    </p>
                  )}
                  <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                    <Button variant="ghost" size="sm" onClick={() => setConfirmStep(0)} disabled={submitting}>
                      انصراف
                    </Button>
                    <Button variant="danger" size="sm" onClick={handleDelete} disabled={submitting}>
                      {submitting ? (
                        <>
                          <Loader2 size={16} className="animate-spin" />
                          در حال حذف…
                        </>
                      ) : (
                        'حذف نهایی'
                      )}
                    </Button>
                  </div>
                </>
              )}
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="rounded-3xl border border-teal-100 bg-teal-50/60 p-6">
      <h2 className="text-lg font-black text-slate-800">درخواست حذف حساب</h2>
      <p className="mt-2 text-sm leading-loose text-slate-600">
        برای حذف حساب کاربری، ابتدا وارد حساب خود شوید. پس از ورود، از طریق تنظیمات حساب در پنل
        کاربری می‌توانید درخواست حذف را ثبت کنید.
      </p>

      <ol className="mt-5 space-y-3">
        <li className="flex items-start gap-3">
          <span className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-xl bg-white text-teal-600">
            <LogIn size={16} />
          </span>
          <span className="text-sm leading-loose text-slate-700">ورود به حساب کاربری</span>
        </li>
        <li className="flex items-start gap-3">
          <span className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-xl bg-white text-teal-600">
            <Settings size={16} />
          </span>
          <span className="text-sm leading-loose text-slate-700">رفتن به بخش تنظیمات حساب</span>
        </li>
        <li className="flex items-start gap-3">
          <span className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-xl bg-white text-rose-600">
            <UserRound size={16} />
          </span>
          <span className="text-sm leading-loose text-slate-700">انتخاب گزینهٔ «حذف حساب کاربری» و تأیید</span>
        </li>
      </ol>

      <div className="mt-6 border-t border-teal-100 pt-5">
        <p className="text-sm font-bold text-slate-700">
          در صورت ناتوانی در ورود، می‌توانید درخواست حذف را از طریق پشتیبانی ارسال کنید:
        </p>
        <div className="mt-3 flex flex-wrap gap-3">
          <a
            href={`tel:${SUPPORT_PHONE_TEL}`}
            className="inline-flex items-center gap-2 rounded-full border border-teal-200 bg-white px-4 py-2 text-sm font-bold text-teal-700 hover:bg-teal-50"
          >
            <Phone size={16} />
            <span dir="ltr">{SUPPORT_PHONE_DISPLAY}</span>
          </a>
          <a
            href={`mailto:${SUPPORT_EMAIL}`}
            className="inline-flex items-center gap-2 rounded-full border border-teal-200 bg-white px-4 py-2 text-sm font-bold text-teal-700 hover:bg-teal-50"
          >
            <Mail size={16} />
            <span dir="ltr">{SUPPORT_EMAIL}</span>
          </a>
        </div>
      </div>
    </div>
  );
}
