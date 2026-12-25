'use client';

import { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  Briefcase,
  ChevronDown,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  LogIn,
  Mail,
  MessageSquare,
  Phone,
  ShieldCheck,
  User,
  UserPlus,
  X,
} from 'lucide-react';
import { authService } from '@/services/auth.service';
import { persistAuthSession } from '@/lib/auth-session';
import { useUser } from '@/components/auth/UserContext';
import type { AuthResponse } from '@/types/auth';

export type AuthModalMode = 'login' | 'register';

interface AuthModalProps {
  open: boolean;
  onClose: () => void;
  /** پس از احراز هویت موفق فراخوانی می‌شود؛ کاربر همان‌جا در صفحه می‌ماند. */
  onAuthenticated: (user: AuthResponse) => void;
  /** حالت اولیهٔ نمایش (ورود یا ثبت‌نام). */
  initialMode?: AuthModalMode;
  /** پیام کوتاه برای یادآوری هدف کاربر (مثلاً «برای ثبت درخواست وارد شوید»). */
  contextMessage?: string;
}

const roles = [
  { value: 'Nurse', label: 'پرستار' },
  { value: 'AssistantNurse', label: 'کمک پرستار' },
  { value: 'Physiotherapist', label: 'فیزیوتراپ' },
  { value: 'ElderlyCareAssistant', label: 'سالمندیار' },
  { value: 'Elderly', label: 'سالمند' },
  { value: 'Patient', label: 'بیمار' },
  { value: 'PatientFamily', label: 'خانواده بیمار' },
];

const phoneRegex = /^09[0-9]{9}$/;

const loginSchema = z.object({
  identifier: z.string().min(1, 'شماره موبایل یا ایمیل را وارد کنید'),
  password: z.string().min(1, 'رمز عبور را وارد کنید'),
});

const registerSchema = z
  .object({
    firstName: z.string().min(2, 'نام باید حداقل ۲ حرف باشد'),
    lastName: z.string().min(2, 'نام خانوادگی باید حداقل ۲ حرف باشد'),
    email: z.string().email('ایمیل معتبر نیست').optional().or(z.literal('')),
    phoneNumber: z.string().regex(phoneRegex, 'شماره موبایل معتبر نیست (مثال: 09123456789)'),
    role: z.string().min(1, 'یک نقش را انتخاب کنید'),
    password: z.string().min(6, 'رمز عبور باید حداقل ۶ کاراکتر باشد'),
    confirmPassword: z.string().min(6, 'تکرار رمز عبور الزامی است'),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'رمز عبور و تکرار آن مطابقت ندارند',
    path: ['confirmPassword'],
  });

type LoginForm = z.infer<typeof loginSchema>;
type RegisterForm = z.infer<typeof registerSchema>;

const fieldClass =
  'block w-full rounded-xl border border-slate-200 bg-slate-50/60 py-2.5 text-sm font-medium text-slate-900 shadow-sm outline-none transition-all duration-200 placeholder:font-normal placeholder:text-slate-400 hover:border-slate-300 focus:border-teal-500 focus:bg-white focus:ring-4 focus:ring-teal-500/10';
const labelClass = 'mb-1.5 block text-[13px] font-semibold text-slate-600';
const primaryButtonClass =
  'flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-l from-teal-600 to-teal-500 py-3 text-sm font-bold text-white shadow-lg shadow-teal-600/20 transition-all hover:from-teal-700 hover:to-teal-600 disabled:cursor-not-allowed disabled:opacity-60';

function extractError(error: unknown, fallback: string): string {
  const message = (error as { response?: { data?: { error?: string } } })?.response?.data?.error;
  return message || fallback;
}

/**
 * پاپ‌آپ احراز هویت (ورود / ثبت‌نام / رمز یکبار مصرف).
 *
 * تمام مراحل داخل همین Modal انجام می‌شود و کاربر هیچ‌گاه از صفحه فعلی (مثلاً صفحه آگهی)
 * خارج نمی‌شود. منطق احراز هویت همان سرویس و نشست فعلی پروژه است (authService + persistAuthSession)
 * و پس از موفقیت، `onAuthenticated` برای ادامهٔ عملیات کاربر فراخوانی می‌شود.
 */
export function AuthModal({
  open,
  onClose,
  onAuthenticated,
  initialMode = 'login',
  contextMessage,
}: AuthModalProps) {
  const { refreshUser } = useUser();

  const [mode, setMode] = useState<AuthModalMode>(initialMode);
  const [rememberMe, setRememberMe] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // ورود با رمز
  const [showPassword, setShowPassword] = useState(false);
  const [isLoginLoading, setIsLoginLoading] = useState(false);

  // ورود با رمز یکبار مصرف
  const [loginMethod, setLoginMethod] = useState<'password' | 'otp'>('password');
  const [otpIdentifier, setOtpIdentifier] = useState('');
  const [otpChannel, setOtpChannel] = useState<'sms' | 'email'>('sms');
  const [otpCode, setOtpCode] = useState('');
  const [otpRequested, setOtpRequested] = useState(false);
  const [isOtpRequesting, setIsOtpRequesting] = useState(false);
  const [isOtpVerifying, setIsOtpVerifying] = useState(false);

  // ثبت‌نام
  const [showRegisterPassword, setShowRegisterPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isRegisterLoading, setIsRegisterLoading] = useState(false);

  const loginForm = useForm<LoginForm>({ resolver: zodResolver(loginSchema) });
  const registerForm = useForm<RegisterForm>({ resolver: zodResolver(registerSchema) });

  const isBusy = isLoginLoading || isOtpRequesting || isOtpVerifying || isRegisterLoading;

  // بازگرداندن همهٔ وضعیت‌ها به حالت اولیه (هنگام بستن یا پس از ورود موفق).
  const resetAll = useCallback(() => {
    setMode(initialMode);
    setError(null);
    setLoginMethod('password');
    setOtpIdentifier('');
    setOtpCode('');
    setOtpRequested(false);
    setShowPassword(false);
    setShowRegisterPassword(false);
    setShowConfirmPassword(false);
    setRememberMe(true);
    loginForm.reset();
    registerForm.reset();
  }, [initialMode, loginForm, registerForm]);

  const handleClose = useCallback(() => {
    resetAll();
    onClose();
  }, [resetAll, onClose]);

  // بستن با کلید Escape.
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') handleClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, handleClose]);

  const completeAuth = async (response: AuthResponse) => {
    persistAuthSession(response, rememberMe);
    await refreshUser();
    resetAll();
    onAuthenticated(response);
  };

  const onLoginSubmit = async (data: LoginForm) => {
    setError(null);
    setIsLoginLoading(true);
    try {
      const response = await authService.login(data);
      await completeAuth(response);
    } catch (err) {
      setError(extractError(err, 'اطلاعات ورود نادرست است'));
    } finally {
      setIsLoginLoading(false);
    }
  };

  const requestOtp = async () => {
    if (!otpIdentifier.trim()) {
      setError('شماره موبایل یا ایمیل را وارد کنید');
      return;
    }
    setError(null);
    setIsOtpRequesting(true);
    try {
      await authService.requestOtpLogin({ identifier: otpIdentifier.trim(), channel: otpChannel });
      setOtpRequested(true);
    } catch (err) {
      setError(extractError(err, 'ارسال کد با مشکل مواجه شد'));
    } finally {
      setIsOtpRequesting(false);
    }
  };

  const verifyOtp = async () => {
    if (!otpCode.trim()) {
      setError('کد ورود را وارد کنید');
      return;
    }
    setError(null);
    setIsOtpVerifying(true);
    try {
      const response = await authService.verifyOtpLogin({
        identifier: otpIdentifier.trim(),
        channel: otpChannel,
        code: otpCode.trim(),
      });
      await completeAuth(response);
    } catch (err) {
      setError(extractError(err, 'کد ورود نامعتبر است'));
    } finally {
      setIsOtpVerifying(false);
    }
  };

  const onRegisterSubmit = async (data: RegisterForm) => {
    setError(null);
    setIsRegisterLoading(true);
    try {
      const response = await authService.register({
        firstName: data.firstName,
        lastName: data.lastName,
        email: data.email,
        phoneNumber: data.phoneNumber,
        password: data.password,
        role: data.role,
      });
      await completeAuth(response);
    } catch (err) {
      setError(extractError(err, 'ثبت‌نام با خطا مواجه شد'));
    } finally {
      setIsRegisterLoading(false);
    }
  };

  if (typeof document === 'undefined') return null;

  // رندر در ریشهٔ document: مودال از stacking context والدها (مثل نوار اقدام موبایل با z-40)
  // خارج می‌شود تا در موبایل تمام‌صفحه و بالای نوبار نمایش داده شود.
  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-[60] flex items-end justify-center bg-slate-900/50 p-0 backdrop-blur-sm sm:items-center sm:p-4"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          onClick={handleClose}
          role="presentation"
        >
          <motion.div
            dir="rtl"
            role="dialog"
            aria-modal="true"
            initial={{ opacity: 0, y: 48, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 32, scale: 0.98 }}
            transition={{ duration: 0.24, ease: 'easeOut' }}
            onClick={(event) => event.stopPropagation()}
            className="relative max-h-[92vh] w-full max-w-md overflow-y-auto rounded-t-3xl bg-white shadow-2xl sm:max-h-[90vh] sm:rounded-3xl"
          >
            {/* هدر */}
            <div className="sticky top-0 z-10 flex items-start justify-between gap-3 border-b border-slate-100 bg-white/95 px-5 py-4 backdrop-blur">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-teal-50 text-teal-600">
                  <ShieldCheck size={20} />
                </span>
                <div>
                  <h2 className="text-base font-black text-slate-900">
                    {mode === 'login' ? 'ورود به سالمندیار' : 'ساخت حساب کاربری'}
                  </h2>
                  {contextMessage && (
                    <p className="mt-0.5 text-[11px] leading-5 text-slate-500">{contextMessage}</p>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={handleClose}
                aria-label="بستن"
                className="rounded-full p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
              >
                <X size={20} />
              </button>
            </div>

            <div className="px-5 pb-6 pt-4">
              {/* سوییچ ورود / ثبت‌نام */}
              <div className="grid grid-cols-2 gap-1 rounded-2xl bg-slate-100 p-1 text-sm">
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setError(null);
                  }}
                  className={`rounded-xl px-3 py-2 font-semibold transition-all ${
                    mode === 'login' ? 'bg-white text-teal-700 shadow-sm' : 'text-slate-500 hover:text-slate-700'
                  }`}
                >
                  ورود
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('register');
                    setError(null);
                  }}
                  className={`rounded-xl px-3 py-2 font-semibold transition-all ${
                    mode === 'register' ? 'bg-white text-teal-700 shadow-sm' : 'text-slate-500 hover:text-slate-700'
                  }`}
                >
                  ثبت‌نام
                </button>
              </div>

              {error && (
                <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-600">
                  {error}
                </div>
              )}

              <AnimatePresence mode="wait" initial={false}>
                {mode === 'login' ? (
                  <motion.div
                    key={`login-${loginMethod}`}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    transition={{ duration: 0.18, ease: 'easeOut' }}
                  >
                    <div className="mt-4 grid grid-cols-2 gap-1 rounded-2xl bg-slate-100 p-1 text-xs">
                      <button
                        type="button"
                        onClick={() => {
                          setLoginMethod('password');
                          setError(null);
                        }}
                        className={`rounded-xl px-3 py-1.5 font-semibold transition-all ${
                          loginMethod === 'password' ? 'bg-white text-teal-700 shadow-sm' : 'text-slate-500 hover:text-slate-700'
                        }`}
                      >
                        رمز عبور
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setLoginMethod('otp');
                          setError(null);
                        }}
                        className={`rounded-xl px-3 py-1.5 font-semibold transition-all ${
                          loginMethod === 'otp' ? 'bg-white text-teal-700 shadow-sm' : 'text-slate-500 hover:text-slate-700'
                        }`}
                      >
                        رمز یکبار مصرف
                      </button>
                    </div>

                    {loginMethod === 'password' ? (
                      <form className="mt-4 space-y-4" onSubmit={loginForm.handleSubmit(onLoginSubmit)}>
                        <div>
                          <label htmlFor="auth-identifier" className={labelClass}>
                            شماره موبایل یا ایمیل
                          </label>
                          <div className="relative">
                            <span className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-3">
                              <User className="h-5 w-5 text-slate-400" />
                            </span>
                            <input
                              id="auth-identifier"
                              {...loginForm.register('identifier')}
                              className={`${fieldClass} pl-4 pr-11`}
                              placeholder="0912... یا example@mail.com"
                              dir="ltr"
                              autoComplete="username"
                            />
                          </div>
                          {loginForm.formState.errors.identifier && (
                            <p className="mt-1.5 text-xs text-red-500">
                              {loginForm.formState.errors.identifier.message}
                            </p>
                          )}
                        </div>

                        <div>
                          <label htmlFor="auth-password" className={labelClass}>
                            رمز عبور
                          </label>
                          <div className="relative">
                            <span className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-3">
                              <Lock className="h-5 w-5 text-slate-400" />
                            </span>
                            <input
                              id="auth-password"
                              type={showPassword ? 'text' : 'password'}
                              {...loginForm.register('password')}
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
                          {loginForm.formState.errors.password && (
                            <p className="mt-1.5 text-xs text-red-500">
                              {loginForm.formState.errors.password.message}
                            </p>
                          )}
                        </div>

                        <label className="flex cursor-pointer select-none items-center gap-2 text-sm text-slate-700">
                          <input
                            type="checkbox"
                            checked={rememberMe}
                            onChange={(event) => setRememberMe(event.target.checked)}
                            className="h-4 w-4 cursor-pointer rounded border-slate-300 text-teal-600 focus:ring-teal-500"
                          />
                          مرا به خاطر بسپار
                        </label>

                        <button type="submit" disabled={isBusy} className={primaryButtonClass}>
                          {isLoginLoading ? (
                            <>
                              <Loader2 className="h-5 w-5 animate-spin" />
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
                      <div className="mt-4 space-y-4">
                        <div>
                          <label htmlFor="auth-otp-identifier" className={labelClass}>
                            شماره موبایل یا ایمیل
                          </label>
                          <div className="relative">
                            <span className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-3">
                              <User className="h-5 w-5 text-slate-400" />
                            </span>
                            <input
                              id="auth-otp-identifier"
                              value={otpIdentifier}
                              onChange={(event) => setOtpIdentifier(event.target.value)}
                              className={`${fieldClass} pl-4 pr-11`}
                              placeholder="0912... یا example@mail.com"
                              dir="ltr"
                            />
                          </div>
                        </div>

                        <div>
                          <div className="mb-2 text-xs font-semibold text-slate-600">کانال دریافت کد</div>
                          <div className="grid grid-cols-2 gap-2">
                            <button
                              type="button"
                              onClick={() => setOtpChannel('sms')}
                              className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-sm font-semibold transition-colors ${
                                otpChannel === 'sms'
                                  ? 'border-teal-500 bg-teal-50 text-teal-700'
                                  : 'border-slate-200 text-slate-600 hover:border-teal-300'
                              }`}
                            >
                              <MessageSquare className="h-4 w-4" />
                              پیامک
                            </button>
                            <button
                              type="button"
                              onClick={() => setOtpChannel('email')}
                              className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-sm font-semibold transition-colors ${
                                otpChannel === 'email'
                                  ? 'border-teal-500 bg-teal-50 text-teal-700'
                                  : 'border-slate-200 text-slate-600 hover:border-teal-300'
                              }`}
                            >
                              <Mail className="h-4 w-4" />
                              ایمیل
                            </button>
                          </div>
                        </div>

                        {otpRequested && (
                          <div>
                            <label htmlFor="auth-otp-code" className={labelClass}>
                              کد ورود
                            </label>
                            <div className="relative">
                              <span className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-3">
                                <KeyRound className="h-5 w-5 text-slate-400" />
                              </span>
                              <input
                                id="auth-otp-code"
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

                        <label className="flex cursor-pointer select-none items-center gap-2 text-sm text-slate-700">
                          <input
                            type="checkbox"
                            checked={rememberMe}
                            onChange={(event) => setRememberMe(event.target.checked)}
                            className="h-4 w-4 cursor-pointer rounded border-slate-300 text-teal-600 focus:ring-teal-500"
                          />
                          مرا به خاطر بسپار
                        </label>

                        {!otpRequested ? (
                          <button
                            type="button"
                            onClick={requestOtp}
                            disabled={isBusy}
                            className={primaryButtonClass}
                          >
                            {isOtpRequesting ? (
                              <>
                                <Loader2 className="h-5 w-5 animate-spin" />
                                در حال ارسال کد...
                              </>
                            ) : (
                              'ارسال کد ورود'
                            )}
                          </button>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={verifyOtp}
                              disabled={isBusy}
                              className={primaryButtonClass}
                            >
                              {isOtpVerifying ? (
                                <>
                                  <Loader2 className="h-5 w-5 animate-spin" />
                                  در حال بررسی...
                                </>
                              ) : (
                                'ورود با کد'
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={requestOtp}
                              disabled={isBusy}
                              className="w-full text-center text-xs font-semibold text-teal-600 transition hover:text-teal-500 disabled:opacity-60"
                            >
                              ارسال دوباره کد
                            </button>
                          </>
                        )}
                      </div>
                    )}
                  </motion.div>
                ) : (
                  <motion.form
                    key="register"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    transition={{ duration: 0.18, ease: 'easeOut' }}
                    className="mt-4 space-y-4"
                    onSubmit={registerForm.handleSubmit(onRegisterSubmit)}
                  >
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div>
                        <label htmlFor="auth-firstName" className={labelClass}>
                          نام
                        </label>
                        <div className="relative">
                          <span className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-3">
                            <User className="h-5 w-5 text-slate-400" />
                          </span>
                          <input
                            id="auth-firstName"
                            {...registerForm.register('firstName')}
                            className={`${fieldClass} pl-4 pr-11`}
                            placeholder="نام شما"
                          />
                        </div>
                        {registerForm.formState.errors.firstName && (
                          <p className="mt-1.5 text-xs text-red-500">
                            {registerForm.formState.errors.firstName.message}
                          </p>
                        )}
                      </div>

                      <div>
                        <label htmlFor="auth-lastName" className={labelClass}>
                          نام خانوادگی
                        </label>
                        <div className="relative">
                          <span className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-3">
                            <User className="h-5 w-5 text-slate-400" />
                          </span>
                          <input
                            id="auth-lastName"
                            {...registerForm.register('lastName')}
                            className={`${fieldClass} pl-4 pr-11`}
                            placeholder="نام خانوادگی"
                          />
                        </div>
                        {registerForm.formState.errors.lastName && (
                          <p className="mt-1.5 text-xs text-red-500">
                            {registerForm.formState.errors.lastName.message}
                          </p>
                        )}
                      </div>

                      <div>
                        <label htmlFor="auth-phone" className={labelClass}>
                          شماره تلفن
                        </label>
                        <div className="relative">
                          <span className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-3">
                            <Phone className="h-5 w-5 text-slate-400" />
                          </span>
                          <input
                            id="auth-phone"
                            {...registerForm.register('phoneNumber')}
                            className={`${fieldClass} pl-4 pr-11`}
                            placeholder="09123456789"
                            dir="ltr"
                          />
                        </div>
                        {registerForm.formState.errors.phoneNumber && (
                          <p className="mt-1.5 text-xs text-red-500">
                            {registerForm.formState.errors.phoneNumber.message}
                          </p>
                        )}
                      </div>

                      <div>
                        <label htmlFor="auth-email" className={labelClass}>
                          ایمیل (اختیاری)
                        </label>
                        <div className="relative">
                          <span className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-3">
                            <Mail className="h-5 w-5 text-slate-400" />
                          </span>
                          <input
                            id="auth-email"
                            {...registerForm.register('email')}
                            className={`${fieldClass} pl-4 pr-11`}
                            placeholder="example@mail.com"
                            dir="ltr"
                          />
                        </div>
                        {registerForm.formState.errors.email && (
                          <p className="mt-1.5 text-xs text-red-500">
                            {registerForm.formState.errors.email.message}
                          </p>
                        )}
                      </div>
                    </div>

                    <div>
                      <label htmlFor="auth-role" className={labelClass}>
                        نقش کاربری
                      </label>
                      <div className="relative">
                        <span className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-3">
                          <Briefcase className="h-5 w-5 text-slate-400" />
                        </span>
                        <select
                          id="auth-role"
                          {...registerForm.register('role')}
                          className={`${fieldClass} appearance-none pl-11 pr-11`}
                        >
                          <option value="">انتخاب کنید...</option>
                          {roles.map((role) => (
                            <option key={role.value} value={role.value}>
                              {role.label}
                            </option>
                          ))}
                        </select>
                        <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3">
                          <ChevronDown className="h-5 w-5 text-slate-400" />
                        </span>
                      </div>
                      {registerForm.formState.errors.role && (
                        <p className="mt-1.5 text-xs text-red-500">{registerForm.formState.errors.role.message}</p>
                      )}
                    </div>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div>
                        <label htmlFor="auth-reg-password" className={labelClass}>
                          رمز عبور
                        </label>
                        <div className="relative">
                          <span className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-3">
                            <Lock className="h-5 w-5 text-slate-400" />
                          </span>
                          <input
                            id="auth-reg-password"
                            type={showRegisterPassword ? 'text' : 'password'}
                            {...registerForm.register('password')}
                            className={`${fieldClass} pl-11 pr-11`}
                            placeholder="••••••"
                            dir="ltr"
                          />
                          <button
                            type="button"
                            onClick={() => setShowRegisterPassword(!showRegisterPassword)}
                            aria-label={showRegisterPassword ? 'پنهان کردن رمز عبور' : 'نمایش رمز عبور'}
                            className="absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400 transition-colors hover:text-slate-600"
                          >
                            {showRegisterPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                          </button>
                        </div>
                        {registerForm.formState.errors.password && (
                          <p className="mt-1.5 text-xs text-red-500">
                            {registerForm.formState.errors.password.message}
                          </p>
                        )}
                      </div>

                      <div>
                        <label htmlFor="auth-confirm" className={labelClass}>
                          تکرار رمز عبور
                        </label>
                        <div className="relative">
                          <span className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-3">
                            <Lock className="h-5 w-5 text-slate-400" />
                          </span>
                          <input
                            id="auth-confirm"
                            type={showConfirmPassword ? 'text' : 'password'}
                            {...registerForm.register('confirmPassword')}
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
                        {registerForm.formState.errors.confirmPassword && (
                          <p className="mt-1.5 text-xs text-red-500">
                            {registerForm.formState.errors.confirmPassword.message}
                          </p>
                        )}
                      </div>
                    </div>

                    <button type="submit" disabled={isBusy} className={primaryButtonClass}>
                      {isRegisterLoading ? (
                        <>
                          <Loader2 className="h-5 w-5 animate-spin" />
                          در حال ثبت‌نام...
                        </>
                      ) : (
                        <>
                          <UserPlus className="h-5 w-5" />
                          ثبت‌نام
                        </>
                      )}
                    </button>
                  </motion.form>
                )}
              </AnimatePresence>

              <p className="mt-4 text-center text-[11px] leading-6 text-slate-400">
                با ورود یا ثبت‌نام، شما در همین صفحه می‌مانید و عملیات قبلی شما ادامه پیدا می‌کند.
              </p>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
