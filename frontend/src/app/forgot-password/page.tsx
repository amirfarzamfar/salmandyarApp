'use client';

import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { authService } from '@/services/auth.service';
import Swal from 'sweetalert2';
import { useRouter } from 'next/navigation';
import { Eye, EyeOff, User, Lock, KeyRound, ArrowRight, ShieldCheck } from 'lucide-react';
import Link from 'next/link';
import { AuthSplitShell } from '@/components/auth/AuthSplitShell';

const identifierSchema = z.object({
  identifier: z
    .string()
    .min(1, 'لطفا شماره موبایل یا ایمیل خود را وارد کنید')
    .refine(
      (value) => {
        const trimmed = value.trim();
        return trimmed.includes('@') || /^0?9\d{9}$/.test(trimmed.replace(/\s/g, ''));
      },
      { message: 'شماره موبایل یا ایمیل معتبر وارد کنید' }
    ),
});

const codeSchema = z.object({
  code: z.string().min(4, 'کد تأیید را وارد کنید').max(8, 'کد تأیید نامعتبر است'),
});

const passwordSchema = z
  .object({
    newPassword: z.string().min(6, 'رمز عبور باید حداقل ۶ کاراکتر باشد'),
    confirmPassword: z.string().min(6, 'تکرار رمز عبور الزامی است'),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: 'رمز عبور و تکرار آن مطابقت ندارند',
    path: ['confirmPassword'],
  });

type IdentifierFormData = z.infer<typeof identifierSchema>;
type CodeFormData = z.infer<typeof codeSchema>;
type PasswordFormData = z.infer<typeof passwordSchema>;

const resolveChannel = (identifier: string): 'sms' | 'email' =>
  identifier.includes('@') ? 'email' : 'sms';

const fieldClass =
  'block w-full rounded-xl border border-slate-200 bg-slate-50/60 py-3 text-sm font-medium text-slate-900 shadow-sm outline-none transition-all duration-200 placeholder:font-normal placeholder:text-slate-400 hover:border-slate-300 focus:border-teal-500 focus:bg-white focus:ring-4 focus:ring-teal-500/10';
const labelClass = 'mb-2 block text-[13px] font-semibold text-slate-600';

export default function ForgotPasswordPage() {
  const router = useRouter();
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [identifier, setIdentifier] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);

  const form1 = useForm<IdentifierFormData>({ resolver: zodResolver(identifierSchema) });
  const form2 = useForm<CodeFormData>({ resolver: zodResolver(codeSchema) });
  const form3 = useForm<PasswordFormData>({ resolver: zodResolver(passwordSchema) });

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setTimeout(() => setResendCooldown((prev) => prev - 1), 1000);
    return () => clearTimeout(timer);
  }, [resendCooldown]);

  const showError = (message: string) => {
    Swal.fire({
      title: 'خطا',
      text: message,
      icon: 'error',
      confirmButtonText: 'تلاش مجدد',
      confirmButtonColor: '#ef4444',
    });
  };

  const sendCode = async (targetIdentifier: string, silent: boolean) => {
    try {
      const response = await authService.forgotPassword({
        identifier: targetIdentifier.trim(),
        channel: resolveChannel(targetIdentifier.trim()),
      });

      setIdentifier(targetIdentifier.trim());
      setResendCooldown(60);

      if (!silent) {
        await Swal.fire({
          title: 'ارسال کد',
          text: response.message || 'در صورت وجود حساب کاربری، کد بازیابی ارسال شد.',
          icon: 'success',
          confirmButtonText: 'تایید',
          confirmButtonColor: '#0d9488',
        });
      }
    } catch (error: unknown) {
      const message = getErrorMessage(error, 'خطا در ارسال درخواست');
      throw new Error(message);
    }
  };

  const onSubmitStep1 = async (data: IdentifierFormData) => {
    setIsLoading(true);
    try {
      await sendCode(data.identifier, false);
      setStep(2);
    } catch (error) {
      showError(error instanceof Error ? error.message : 'خطا در ارسال درخواست');
    } finally {
      setIsLoading(false);
    }
  };

  const onResend = async () => {
    if (resendCooldown > 0) return;
    setIsLoading(true);
    try {
      await sendCode(identifier, true);
      Swal.fire({
        title: 'ارسال شد',
        text: 'کد تأیید دوباره ارسال شد.',
        icon: 'success',
        timer: 1500,
        showConfirmButton: false,
      });
    } catch (error) {
      showError(error instanceof Error ? error.message : 'خطا در ارسال مجدد کد');
    } finally {
      setIsLoading(false);
    }
  };

  const onSubmitStep2 = async (data: CodeFormData) => {
    setIsLoading(true);
    try {
      const response = await authService.verifyPasswordResetCode({
        identifier: identifier.trim(),
        channel: resolveChannel(identifier.trim()),
        code: data.code.trim(),
      });

      setResetToken(response.resetToken);
      setStep(3);
    } catch (error: unknown) {
      showError(getErrorMessage(error, 'کد بازیابی نامعتبر یا منقضی است'));
    } finally {
      setIsLoading(false);
    }
  };

  const onSubmitStep3 = async (data: PasswordFormData) => {
    setIsLoading(true);
    try {
      await authService.resetPassword({
        resetToken,
        newPassword: data.newPassword,
      });

      await Swal.fire({
        title: 'موفقیت‌آمیز',
        text: 'رمز عبور شما با موفقیت بازیابی شد',
        icon: 'success',
        confirmButtonText: 'ورود به حساب',
        confirmButtonColor: '#0d9488',
      });
      router.push('/login');
    } catch (error: unknown) {
      showError(getErrorMessage(error, 'خطا در بازیابی رمز عبور'));
    } finally {
      setIsLoading(false);
    }
  };

  const submitButtonClass = `flex w-full items-center justify-center gap-2 rounded-xl py-3 text-sm font-bold text-white shadow-lg shadow-teal-600/20 transition-all ${
    isLoading ? 'bg-teal-400 cursor-not-allowed' : 'bg-gradient-to-l from-teal-600 to-teal-500 hover:from-teal-700 hover:to-teal-600'
  }`;

  const spinner = (
    <svg className="h-5 w-5 animate-spin text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
    </svg>
  );

  return (
    <AuthSplitShell mode="forgot">
      <div className="w-full">
        <header className="mb-6">
          <h2 className="text-2xl font-black tracking-tight text-slate-900">بازیابی رمز عبور</h2>
          <p className="mt-2 text-sm text-slate-500">
            <Link href="/login" className="inline-flex items-center gap-1 font-bold text-teal-600 transition-colors hover:text-teal-500">
              <ArrowRight className="h-4 w-4" />
              بازگشت به صفحه ورود
            </Link>
          </p>
        </header>

        <div className="flex items-center justify-center gap-2">
          {[1, 2, 3].map((item) => (
            <div
              key={item}
              className={`h-2 rounded-full transition-all ${
                step >= item ? 'w-10 bg-teal-600' : 'w-6 bg-slate-200'
              }`}
            />
          ))}
        </div>

        {step === 1 && (
          <form className="mt-8 space-y-4 sm:space-y-5" onSubmit={form1.handleSubmit(onSubmitStep1)}>
            <div>
              <label htmlFor="identifier" className={labelClass}>
                شماره موبایل یا ایمیل
              </label>
              <div className="relative">
                <span className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-3">
                  <User className="h-5 w-5 text-slate-400" />
                </span>
                <input
                  id="identifier"
                  {...form1.register('identifier')}
                  className={`${fieldClass} pl-4 pr-11`}
                  placeholder="0912... یا example@mail.com"
                  dir="ltr"
                />
              </div>
              <p className="mt-1.5 text-xs text-slate-500">
                کد تأیید به شماره موبایل یا ایمیلی که با آن ثبت‌نام کرده‌اید ارسال می‌شود.
              </p>
              {form1.formState.errors.identifier && (
                <p className="mt-1.5 text-xs text-red-500">{form1.formState.errors.identifier.message}</p>
              )}
            </div>

            <button type="submit" disabled={isLoading} className={submitButtonClass}>
              {isLoading ? (
                <>
                  {spinner}
                  در حال ارسال...
                </>
              ) : (
                <>
                  <KeyRound className="h-5 w-5" />
                  ارسال کد تأیید
                </>
              )}
            </button>
          </form>
        )}

        {step === 2 && (
          <form className="mt-8 space-y-4 sm:space-y-5" onSubmit={form2.handleSubmit(onSubmitStep2)}>
            <div>
              <label htmlFor="code" className={labelClass}>
                کد تأیید
              </label>
              <div className="relative">
                <span className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-3">
                  <ShieldCheck className="h-5 w-5 text-slate-400" />
                </span>
                <input
                  id="code"
                  {...form2.register('code')}
                  className={`${fieldClass} pl-4 pr-11 text-center tracking-[0.3em]`}
                  placeholder="------"
                  dir="ltr"
                  inputMode="numeric"
                  maxLength={8}
                />
              </div>
              <p className="mt-1.5 text-xs text-slate-500">
                کد تأیید به {identifier} ارسال شد و تا ۵ دقیقه معتبر است.
              </p>
              {form2.formState.errors.code && (
                <p className="mt-1.5 text-xs text-red-500">{form2.formState.errors.code.message}</p>
              )}
            </div>

            <div className="flex items-center justify-between text-sm">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="flex items-center gap-1 font-medium text-slate-500 hover:text-slate-700"
              >
                <ArrowRight className="h-4 w-4" />
                تغییر شماره یا ایمیل
              </button>
              <button
                type="button"
                onClick={onResend}
                disabled={isLoading || resendCooldown > 0}
                className="font-semibold text-teal-600 hover:text-teal-500 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {resendCooldown > 0 ? `ارسال مجدد تا ${resendCooldown} ثانیه` : 'ارسال مجدد کد'}
              </button>
            </div>

            <button type="submit" disabled={isLoading} className={submitButtonClass}>
              {isLoading ? (
                <>
                  {spinner}
                  در حال بررسی...
                </>
              ) : (
                <>
                  <ShieldCheck className="h-5 w-5" />
                  تأیید کد
                </>
              )}
            </button>
          </form>
        )}

        {step === 3 && (
          <form className="mt-8 space-y-4 sm:space-y-5" onSubmit={form3.handleSubmit(onSubmitStep3)}>
            <div className="space-y-4 sm:space-y-5">
              <div>
                <label htmlFor="newPassword" className={labelClass}>
                  رمز عبور جدید
                </label>
                <div className="relative">
                  <span className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-3">
                    <Lock className="h-5 w-5 text-slate-400" />
                  </span>
                  <input
                    id="newPassword"
                    type={showPassword ? 'text' : 'password'}
                    {...form3.register('newPassword')}
                    className={`${fieldClass} pl-11 pr-11`}
                    placeholder="••••••"
                    dir="ltr"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    aria-label={showPassword ? 'پنهان کردن رمز عبور' : 'نمایش رمز عبور'}
                    className="absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400 transition-colors hover:text-slate-600"
                  >
                    {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                  </button>
                </div>
                {form3.formState.errors.newPassword && (
                  <p className="mt-1.5 text-xs text-red-500">{form3.formState.errors.newPassword.message}</p>
                )}
              </div>

              <div>
                <label htmlFor="confirmPassword" className={labelClass}>
                  تکرار رمز عبور جدید
                </label>
                <div className="relative">
                  <span className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-3">
                    <Lock className="h-5 w-5 text-slate-400" />
                  </span>
                  <input
                    id="confirmPassword"
                    type={showConfirmPassword ? 'text' : 'password'}
                    {...form3.register('confirmPassword')}
                    className={`${fieldClass} pl-11 pr-11`}
                    placeholder="••••••"
                    dir="ltr"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                    aria-label={showConfirmPassword ? 'پنهان کردن رمز عبور' : 'نمایش رمز عبور'}
                    className="absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400 transition-colors hover:text-slate-600"
                  >
                    {showConfirmPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                  </button>
                </div>
                {form3.formState.errors.confirmPassword && (
                  <p className="mt-1.5 text-xs text-red-500">{form3.formState.errors.confirmPassword.message}</p>
                )}
              </div>
            </div>

            <button type="submit" disabled={isLoading} className={submitButtonClass}>
              {isLoading ? (
                <>
                  {spinner}
                  در حال ذخیره...
                </>
              ) : (
                <>
                  <Lock className="h-5 w-5" />
                  ذخیره رمز عبور جدید
                </>
              )}
            </button>
          </form>
        )}
      </div>
    </AuthSplitShell>
  );
}

function getErrorMessage(error: unknown, fallback: string): string {
  if (
    typeof error === 'object' &&
    error !== null &&
    'response' in error &&
    typeof (error as { response?: { data?: { error?: string } } }).response?.data?.error === 'string'
  ) {
    return (error as { response: { data: { error: string } } }).response.data.error;
  }
  return fallback;
}
