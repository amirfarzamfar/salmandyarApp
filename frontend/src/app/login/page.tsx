'use client';

import { Suspense, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { authService } from '@/services/auth.service';
import Swal from 'sweetalert2';
import { useRouter, useSearchParams } from 'next/navigation';
import { Eye, EyeOff, KeyRound, Lock, LogIn, Mail, MessageSquare, User } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import Link from 'next/link';
import { useUser } from '@/components/auth/UserContext';
import type { AuthResponse } from '@/types/auth';
import { canRoleAccessPath, resolveRoleHomePath } from '@/utils/role-routing';
import { persistAuthSession } from '@/lib/auth-session';
import { GuestOnlyRoute } from '@/components/auth/GuestOnlyRoute';
import { AuthSplitShell } from '@/components/auth/AuthSplitShell';

const schema = z.object({
  identifier: z.string().min(1, 'لطفا شماره موبایل یا ایمیل خود را وارد کنید'),
  password: z.string().min(1, 'لطفا رمز عبور را وارد کنید'),
});

type FormData = z.infer<typeof schema>;

const fieldClass =
  'block w-full rounded-xl border border-slate-200 bg-slate-50/60 py-3 text-sm font-medium text-slate-900 shadow-sm outline-none transition-all duration-200 placeholder:font-normal placeholder:text-slate-400 hover:border-slate-300 focus:border-teal-500 focus:bg-white focus:ring-4 focus:ring-teal-500/10';
const labelClass = 'mb-2 block text-[13px] font-semibold text-slate-600';

function LoginPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { refreshUser } = useUser();
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [loginMode, setLoginMode] = useState<'password' | 'otp'>('password');
  const [isPasswordLoading, setIsPasswordLoading] = useState(false);
  const [otpIdentifier, setOtpIdentifier] = useState('');
  const [otpChannel, setOtpChannel] = useState<'sms' | 'email'>('sms');
  const [otpCode, setOtpCode] = useState('');
  const [isOtpRequesting, setIsOtpRequesting] = useState(false);
  const [isOtpVerifying, setIsOtpVerifying] = useState(false);
  const [otpRequested, setOtpRequested] = useState(false);

  const { register, handleSubmit, formState: { errors } } = useForm<FormData>({
    resolver: zodResolver(schema),
  });

  const redirectParam = searchParams.get('redirect');
  const registerHref =
    redirectParam && redirectParam.startsWith('/')
      ? `/register?redirect=${encodeURIComponent(redirectParam)}`
      : '/register';

  const completeLogin = async (response: AuthResponse) => {
    persistAuthSession(response, rememberMe);
    await refreshUser();

    const Toast = Swal.mixin({
      toast: true,
      position: 'top-end',
      showConfirmButton: false,
      timer: 3000,
      timerProgressBar: true,
      didOpen: (toast) => {
        toast.addEventListener('mouseenter', Swal.stopTimer);
        toast.addEventListener('mouseleave', Swal.resumeTimer);
      }
    });

    Toast.fire({
      icon: 'success',
      title: 'ورود موفقیت‌آمیز'
    });

    const redirectTarget = searchParams.get('redirect');
    // مقصد بازگشت فقط زمانی معتبر است که کاربر مجاز به ورود به آن مسیر باشد؛
    // در غیر این صورت (مثلاً کاربر سازمانی با redirect به پنل پلتفرم) به مسیر خانه نقش هدایت می‌شود
    // تا از چرخه ریدایرکت و صفحه خالی جلوگیری شود.
    const safeRedirectTarget =
      redirectTarget?.startsWith('/') && canRoleAccessPath(response.role, redirectTarget)
        ? redirectTarget
        : null;
    router.replace(safeRedirectTarget || resolveRoleHomePath(response.role));
  };

  const onSubmit = async (data: FormData) => {
    setIsPasswordLoading(true);
    try {
      const response = await authService.login(data);
      await completeLogin(response);
    } catch (error: any) { // eslint-disable-line @typescript-eslint/no-explicit-any
      Swal.fire({
        title: 'خطا',
        text: error.response?.data?.error || 'اطلاعات ورود نادرست است',
        icon: 'error',
        confirmButtonText: 'تلاش مجدد',
        confirmButtonColor: '#ef4444'
      });
    } finally {
      setIsPasswordLoading(false);
    }
  };

  const requestOtpLogin = async () => {
    if (!otpIdentifier.trim()) {
      Swal.fire('خطا', 'لطفا شماره موبایل یا ایمیل خود را وارد کنید', 'error');
      return;
    }

    setIsOtpRequesting(true);
    try {
      const response = await authService.requestOtpLogin({
        identifier: otpIdentifier.trim(),
        channel: otpChannel,
      });

      setOtpRequested(true);
      Swal.fire({
        title: 'کد ارسال شد',
        text: response.message,
        icon: 'success',
        confirmButtonText: 'متوجه شدم',
      });
    } catch (error: any) { // eslint-disable-line @typescript-eslint/no-explicit-any
      Swal.fire('خطا', error.response?.data?.error || 'ارسال کد با مشکل مواجه شد', 'error');
    } finally {
      setIsOtpRequesting(false);
    }
  };

  const verifyOtpLogin = async () => {
    if (!otpIdentifier.trim()) {
      Swal.fire('خطا', 'لطفا شماره موبایل یا ایمیل خود را وارد کنید', 'error');
      return;
    }

    if (!otpCode.trim()) {
      Swal.fire('خطا', 'لطفا کد ورود را وارد کنید', 'error');
      return;
    }

    setIsOtpVerifying(true);
    try {
      const response = await authService.verifyOtpLogin({
        identifier: otpIdentifier.trim(),
        channel: otpChannel,
        code: otpCode.trim(),
      });

      await completeLogin(response);
    } catch (error: any) { // eslint-disable-line @typescript-eslint/no-explicit-any
      Swal.fire('خطا', error.response?.data?.error || 'کد ورود نامعتبر است', 'error');
    } finally {
      setIsOtpVerifying(false);
    }
  };

  return (
    <GuestOnlyRoute>
      <AuthSplitShell mode="login">
        <div className="w-full">
          <header className="mb-6">
            <h2 className="text-2xl font-black tracking-tight text-slate-900">ورود به حساب کاربری</h2>
            <p className="mt-2 text-sm text-slate-500">
              حساب کاربری ندارید؟{' '}
              <Link href={registerHref} className="font-bold text-teal-600 transition-colors hover:text-teal-500">
                همین حالا ثبت‌نام کنید
              </Link>
            </p>
          </header>

          <div className="grid grid-cols-2 gap-1 rounded-2xl bg-slate-100 p-1 text-sm">
            <button
              type="button"
              onClick={() => setLoginMode('password')}
              className={`rounded-xl px-3 py-2 font-semibold transition-all ${loginMode === 'password' ? 'bg-white text-teal-700 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
            >
              ورود با رمز عبور
            </button>
            <button
              type="button"
              onClick={() => setLoginMode('otp')}
              className={`rounded-xl px-3 py-2 font-semibold transition-all ${loginMode === 'otp' ? 'bg-white text-teal-700 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
            >
              ورود با رمز یکبار مصرف
            </button>
          </div>

          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={loginMode}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2, ease: 'easeOut' }}
            >
              {loginMode === 'password' ? (
                <form className="mt-6 space-y-4 sm:space-y-5" onSubmit={handleSubmit(onSubmit)}>
                  <div>
                    <label htmlFor="identifier" className={labelClass}>شماره موبایل یا ایمیل</label>
                    <div className="relative">
                      <span className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-3">
                        <User className="h-5 w-5 text-slate-400" />
                      </span>
                      <input
                        id="identifier"
                        {...register('identifier')}
                        className={`${fieldClass} pl-4 pr-11`}
                        placeholder="0912... یا example@mail.com"
                        dir="ltr"
                      />
                    </div>
                    {errors.identifier && <p className="mt-1.5 text-xs text-red-500">{errors.identifier.message}</p>}
                  </div>

                  <div>
                    <label htmlFor="password" className={labelClass}>رمز عبور</label>
                    <div className="relative">
                      <span className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-3">
                        <Lock className="h-5 w-5 text-slate-400" />
                      </span>
                      <input
                        id="password"
                        type={showPassword ? 'text' : 'password'}
                        {...register('password')}
                        className={`${fieldClass} pl-11 pr-11`}
                        placeholder="••••••••"
                        dir="ltr"
                        autoComplete="current-password"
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
                    {errors.password && <p className="mt-1.5 text-xs text-red-500">{errors.password.message}</p>}
                  </div>

                  <div className="flex items-center justify-between">
                    <div className="flex items-center">
                      <input
                        id="remember-me"
                        name="remember-me"
                        type="checkbox"
                        checked={rememberMe}
                        onChange={(e) => setRememberMe(e.target.checked)}
                        className="h-4 w-4 cursor-pointer rounded border-slate-300 text-teal-600 focus:ring-teal-500"
                      />
                      <label htmlFor="remember-me" className="mr-2 cursor-pointer select-none text-sm text-slate-700">
                        مرا به خاطر بسپار
                      </label>
                    </div>

                    <Link href="/forgot-password" className="text-sm font-semibold text-teal-600 hover:text-teal-500">
                      رمز عبور را فراموش کرده‌اید؟
                    </Link>
                  </div>

                  <button
                    type="submit"
                    disabled={isPasswordLoading}
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-l from-teal-600 to-teal-500 py-3 text-sm font-bold text-white shadow-lg shadow-teal-600/20 transition-all hover:from-teal-700 hover:to-teal-600 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {isPasswordLoading ? (
                      <>
                        <svg className="h-5 w-5 animate-spin text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                        </svg>
                        در حال ورود...
                      </>
                    ) : (
                      <>
                        <LogIn className="h-5 w-5" />
                        ورود
                      </>
                    )}
                  </button>
                </form>
              ) : (
                <div className="mt-6 space-y-4 sm:space-y-5">
                  <div>
                    <label htmlFor="otp-identifier" className={labelClass}>شماره موبایل یا ایمیل</label>
                    <div className="relative">
                      <span className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-3">
                        <User className="h-5 w-5 text-slate-400" />
                      </span>
                      <input
                        id="otp-identifier"
                        value={otpIdentifier}
                        onChange={(event) => setOtpIdentifier(event.target.value)}
                        className={`${fieldClass} pl-4 pr-11`}
                        placeholder="0912... یا example@mail.com"
                        dir="ltr"
                      />
                    </div>
                  </div>

                  <div>
                    <div className="mb-2 text-sm font-medium text-slate-700">کانال دریافت کد</div>
                    <div className="grid grid-cols-2 gap-3">
                      <button
                        type="button"
                        onClick={() => setOtpChannel('sms')}
                        className={`flex items-center justify-center gap-2 rounded-xl border px-4 py-3 text-sm font-semibold transition-colors ${otpChannel === 'sms' ? 'border-teal-500 bg-teal-50 text-teal-700' : 'border-slate-200 text-slate-600 hover:border-teal-300'}`}
                      >
                        <MessageSquare className="h-4 w-4" />
                        پیامک
                      </button>
                      <button
                        type="button"
                        onClick={() => setOtpChannel('email')}
                        className={`flex items-center justify-center gap-2 rounded-xl border px-4 py-3 text-sm font-semibold transition-colors ${otpChannel === 'email' ? 'border-teal-500 bg-teal-50 text-teal-700' : 'border-slate-200 text-slate-600 hover:border-teal-300'}`}
                      >
                        <Mail className="h-4 w-4" />
                        ایمیل
                      </button>
                    </div>
                  </div>

                  {otpRequested && (
                    <div>
                      <label htmlFor="otp-code" className={labelClass}>کد ورود</label>
                      <div className="relative">
                        <span className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-3">
                          <KeyRound className="h-5 w-5 text-slate-400" />
                        </span>
                        <input
                          id="otp-code"
                          value={otpCode}
                          onChange={(event) => setOtpCode(event.target.value)}
                          className={`${fieldClass} pl-4 pr-11 tracking-[0.3em]`}
                          placeholder="123456"
                          dir="ltr"
                          inputMode="numeric"
                          maxLength={8}
                        />
                      </div>
                    </div>
                  )}

                  <div className="flex items-center justify-between">
                    <div className="flex items-center">
                      <input
                        id="remember-me-otp"
                        name="remember-me-otp"
                        type="checkbox"
                        checked={rememberMe}
                        onChange={(e) => setRememberMe(e.target.checked)}
                        className="h-4 w-4 cursor-pointer rounded border-slate-300 text-teal-600 focus:ring-teal-500"
                      />
                      <label htmlFor="remember-me-otp" className="mr-2 cursor-pointer select-none text-sm text-slate-700">
                        مرا به خاطر بسپار
                      </label>
                    </div>

                    {otpRequested && (
                      <button
                        type="button"
                        onClick={requestOtpLogin}
                        disabled={isOtpRequesting}
                        className="text-sm font-semibold text-teal-600 hover:text-teal-500 disabled:opacity-60"
                      >
                        ارسال دوباره کد
                      </button>
                    )}
                  </div>

                  {!otpRequested ? (
                    <button
                      type="button"
                      onClick={requestOtpLogin}
                      disabled={isOtpRequesting}
                      className="w-full rounded-xl bg-gradient-to-l from-teal-600 to-teal-500 py-3 text-sm font-bold text-white shadow-lg shadow-teal-600/20 transition-all hover:from-teal-700 hover:to-teal-600 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {isOtpRequesting ? 'در حال ارسال کد...' : 'ارسال کد ورود'}
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={verifyOtpLogin}
                      disabled={isOtpVerifying}
                      className="w-full rounded-xl bg-gradient-to-l from-teal-600 to-teal-500 py-3 text-sm font-bold text-white shadow-lg shadow-teal-600/20 transition-all hover:from-teal-700 hover:to-teal-600 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {isOtpVerifying ? 'در حال بررسی...' : 'ورود با کد'}
                    </button>
                  )}
                </div>
              )}
            </motion.div>
          </AnimatePresence>
        </div>
      </AuthSplitShell>
    </GuestOnlyRoute>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={null}>
      <LoginPageContent />
    </Suspense>
  );
}
