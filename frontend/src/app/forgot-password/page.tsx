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
import { AuthBrandLink } from '@/components/auth/AuthBrandLink';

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

  const submitButtonClass = `group relative w-full flex justify-center py-3 px-4 border border-transparent text-sm font-medium rounded-lg text-white ${
    isLoading ? 'bg-teal-400 cursor-not-allowed' : 'bg-teal-600 hover:bg-teal-700'
  } focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-teal-500 shadow-lg transition-all duration-200`;

  const spinner = (
    <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
    </svg>
  );

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-gray-900 py-12 px-4 sm:px-6 lg:px-8 font-[family-name:var(--font-vazirmatn)]" dir="rtl">
      <div className="max-w-md w-full space-y-8 bg-white dark:bg-gray-800 p-10 rounded-2xl shadow-xl dark:shadow-none dark:border dark:border-gray-700">
        <div className="text-center">
          <div className="mb-6 flex justify-center">
            <AuthBrandLink />
          </div>
          <div className="mx-auto h-16 w-16 bg-teal-100 dark:bg-teal-900/30 rounded-full flex items-center justify-center mb-4">
            <KeyRound className="h-8 w-8 text-teal-600 dark:text-teal-400" />
          </div>
          <h2 className="mt-2 text-3xl font-bold tracking-tight text-gray-900 dark:text-white">
            بازیابی رمز عبور
          </h2>
          <p className="mt-2 text-sm text-gray-600 dark:text-gray-400">
            <Link href="/login" className="font-medium text-teal-600 dark:text-teal-400 hover:text-teal-500 dark:hover:text-teal-300 transition-colors flex items-center justify-center gap-1">
              <ArrowRight className="h-4 w-4" />
              بازگشت به صفحه ورود
            </Link>
          </p>
        </div>

        <div className="flex items-center justify-center gap-2">
          {[1, 2, 3].map((item) => (
            <div
              key={item}
              className={`h-2 rounded-full transition-all ${
                step >= item ? 'w-10 bg-teal-600' : 'w-6 bg-gray-200 dark:bg-gray-700'
              }`}
            />
          ))}
        </div>

        {step === 1 && (
          <form className="mt-8 space-y-6" onSubmit={form1.handleSubmit(onSubmitStep1)}>
            <div className="space-y-6">
              <div>
                <label htmlFor="identifier" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  شماره موبایل یا ایمیل
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none">
                    <User className="h-5 w-5 text-gray-400" />
                  </div>
                  <input
                    id="identifier"
                    {...form1.register('identifier')}
                    className="block w-full pr-10 rounded-lg border-gray-300 dark:border-gray-600 shadow-sm focus:ring-teal-500 focus:border-teal-500 dark:bg-gray-700 dark:text-white sm:text-sm py-2 border"
                    placeholder="0912... یا example@mail.com"
                    dir="ltr"
                  />
                </div>
                <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                  کد تأیید به شماره موبایل یا ایمیلی که با آن ثبت‌نام کرده‌اید ارسال می‌شود.
                </p>
                {form1.formState.errors.identifier && (
                  <p className="mt-1 text-xs text-red-500">{form1.formState.errors.identifier.message}</p>
                )}
              </div>
            </div>

            <div>
              <button type="submit" disabled={isLoading} className={submitButtonClass}>
                {isLoading ? spinner : (
                  <span className="absolute left-0 inset-y-0 flex items-center pl-3">
                    <KeyRound className="h-5 w-5 text-teal-500 group-hover:text-teal-400" aria-hidden="true" />
                  </span>
                )}
                {isLoading ? 'در حال ارسال...' : 'ارسال کد تأیید'}
              </button>
            </div>
          </form>
        )}

        {step === 2 && (
          <form className="mt-8 space-y-6" onSubmit={form2.handleSubmit(onSubmitStep2)}>
            <div className="space-y-6">
              <div>
                <label htmlFor="code" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  کد تأیید
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none">
                    <ShieldCheck className="h-5 w-5 text-gray-400" />
                  </div>
                  <input
                    id="code"
                    {...form2.register('code')}
                    className="block w-full pr-10 rounded-lg border-gray-300 dark:border-gray-600 shadow-sm focus:ring-teal-500 focus:border-teal-500 dark:bg-gray-700 dark:text-white sm:text-sm py-2 border tracking-[0.3em] text-center"
                    placeholder="------"
                    dir="ltr"
                    inputMode="numeric"
                    maxLength={8}
                  />
                </div>
                <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                  کد تأیید به {identifier} ارسال شد و تا ۵ دقیقه معتبر است.
                </p>
                {form2.formState.errors.code && (
                  <p className="mt-1 text-xs text-red-500">{form2.formState.errors.code.message}</p>
                )}
              </div>

              <div className="flex items-center justify-between text-sm">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="font-medium text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200 flex items-center gap-1"
                >
                  <ArrowRight className="h-4 w-4" />
                  تغییر شماره یا ایمیل
                </button>
                <button
                  type="button"
                  onClick={onResend}
                  disabled={isLoading || resendCooldown > 0}
                  className="font-medium text-teal-600 hover:text-teal-500 disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  {resendCooldown > 0 ? `ارسال مجدد تا ${resendCooldown} ثانیه` : 'ارسال مجدد کد'}
                </button>
              </div>
            </div>

            <div>
              <button type="submit" disabled={isLoading} className={submitButtonClass}>
                {isLoading ? spinner : (
                  <span className="absolute left-0 inset-y-0 flex items-center pl-3">
                    <ShieldCheck className="h-5 w-5 text-teal-500 group-hover:text-teal-400" aria-hidden="true" />
                  </span>
                )}
                {isLoading ? 'در حال بررسی...' : 'تأیید کد'}
              </button>
            </div>
          </form>
        )}

        {step === 3 && (
          <form className="mt-8 space-y-6" onSubmit={form3.handleSubmit(onSubmitStep3)}>
            <div className="space-y-6">
              <div>
                <label htmlFor="newPassword" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  رمز عبور جدید
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none">
                    <Lock className="h-5 w-5 text-gray-400" />
                  </div>
                  <input
                    id="newPassword"
                    type={showPassword ? 'text' : 'password'}
                    {...form3.register('newPassword')}
                    className="block w-full pr-10 pl-10 rounded-lg border-gray-300 dark:border-gray-600 shadow-sm focus:ring-teal-500 focus:border-teal-500 dark:bg-gray-700 dark:text-white sm:text-sm py-2 border"
                    placeholder="••••••"
                    dir="ltr"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute inset-y-0 left-0 pl-3 flex items-center text-gray-400 hover:text-gray-600 cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                  </button>
                </div>
                {form3.formState.errors.newPassword && (
                  <p className="mt-1 text-xs text-red-500">{form3.formState.errors.newPassword.message}</p>
                )}
              </div>

              <div>
                <label htmlFor="confirmPassword" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  تکرار رمز عبور جدید
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none">
                    <Lock className="h-5 w-5 text-gray-400" />
                  </div>
                  <input
                    id="confirmPassword"
                    type={showConfirmPassword ? 'text' : 'password'}
                    {...form3.register('confirmPassword')}
                    className="block w-full pr-10 pl-10 rounded-lg border-gray-300 dark:border-gray-600 shadow-sm focus:ring-teal-500 focus:border-teal-500 dark:bg-gray-700 dark:text-white sm:text-sm py-2 border"
                    placeholder="••••••"
                    dir="ltr"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                    className="absolute inset-y-0 left-0 pl-3 flex items-center text-gray-400 hover:text-gray-600 cursor-pointer"
                  >
                    {showConfirmPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                  </button>
                </div>
                {form3.formState.errors.confirmPassword && (
                  <p className="mt-1 text-xs text-red-500">{form3.formState.errors.confirmPassword.message}</p>
                )}
              </div>
            </div>

            <div>
              <button type="submit" disabled={isLoading} className={submitButtonClass}>
                {isLoading ? spinner : (
                  <span className="absolute left-0 inset-y-0 flex items-center pl-3">
                    <Lock className="h-5 w-5 text-teal-500 group-hover:text-teal-400" aria-hidden="true" />
                  </span>
                )}
                {isLoading ? 'در حال ذخیره...' : 'ذخیره رمز عبور جدید'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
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
