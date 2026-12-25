'use client';

import { Suspense, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { authService } from '@/services/auth.service';
import Swal from 'sweetalert2';
import { useRouter, useSearchParams } from 'next/navigation';
import { Eye, EyeOff, UserPlus, Phone, User, Mail, Lock, Briefcase, ChevronDown } from 'lucide-react';
import Link from 'next/link';
import { canRoleAccessPath, resolveRoleHomePath } from '@/utils/role-routing';
import { persistAuthSession } from '@/lib/auth-session';
import { GuestOnlyRoute } from '@/components/auth/GuestOnlyRoute';
import { useUser } from '@/components/auth/UserContext';
import { AuthSplitShell } from '@/components/auth/AuthSplitShell';

const roles = [
  // { value: 'Manager', label: 'مدیر' },
  { value: 'Nurse', label: 'پرستار' },
  { value: 'AssistantNurse', label: 'کمک پرستار' },
  { value: 'Physiotherapist', label: 'فیزیوتراپ' },
  { value: 'ElderlyCareAssistant', label: 'سالمندیار' },
  { value: 'Elderly', label: 'سالمند' },
  { value: 'Patient', label: 'بیمار' },
  { value: 'PatientFamily', label: 'خانواده بیمار' },
];

const phoneRegex = /^09[0-9]{9}$/;

const schema = z.object({
  firstName: z.string().min(2, 'نام باید حداقل ۲ حرف باشد'),
  lastName: z.string().min(2, 'نام خانوادگی باید حداقل ۲ حرف باشد'),
  email: z.string().email('ایمیل معتبر نیست').optional().or(z.literal('')),
  phoneNumber: z.string().regex(phoneRegex, 'شماره موبایل معتبر نیست (مثال: 09123456789)'),
  role: z.string().min(1, 'لطفا یک نقش را انتخاب کنید'),
  password: z.string().min(6, 'رمز عبور باید حداقل ۶ کاراکتر باشد'),
  confirmPassword: z.string().min(6, 'تکرار رمز عبور الزامی است'),
}).refine((data) => data.password === data.confirmPassword, {
  message: "رمز عبور و تکرار آن مطابقت ندارند",
  path: ["confirmPassword"],
});

type FormData = z.infer<typeof schema>;

const fieldClass =
  'block w-full rounded-xl border border-slate-200 bg-slate-50/60 py-3 text-sm font-medium text-slate-900 shadow-sm outline-none transition-all duration-200 placeholder:font-normal placeholder:text-slate-400 hover:border-slate-300 focus:border-teal-500 focus:bg-white focus:ring-4 focus:ring-teal-500/10';
const labelClass = 'mb-2 block text-[13px] font-semibold text-slate-600';

function RegisterPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { refreshUser } = useUser();
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const redirectTarget = searchParams.get('redirect');
  const loginHref =
    redirectTarget && redirectTarget.startsWith('/')
      ? `/login?redirect=${encodeURIComponent(redirectTarget)}`
      : '/login';

  const { register, handleSubmit, formState: { errors } } = useForm<FormData>({
    resolver: zodResolver(schema),
  });

  const onSubmit = async (data: FormData) => {
    setIsLoading(true);
    try {
      // Exclude confirmPassword from the request payload if necessary, 
      // but authService.register expects RegisterRequest which has specific fields.
      // We need to map FormData to RegisterRequest (omitting confirmPassword).
      const requestData = {
        firstName: data.firstName,
        lastName: data.lastName,
        email: data.email,
        phoneNumber: data.phoneNumber,
        password: data.password,
        role: data.role
      };
      
      const response = await authService.register(requestData);
      persistAuthSession(response, true);
      await refreshUser();
      
      Swal.fire({
        title: 'ثبت‌نام موفق',
        text: 'به سامانه سالمندیار خوش آمدید',
        icon: 'success',
        confirmButtonText: 'ورود به پنل',
        confirmButtonColor: '#0d9488'
      }).then(() => {
        const safeRedirectTarget =
          redirectTarget?.startsWith('/') && canRoleAccessPath(response.role, redirectTarget)
            ? redirectTarget
            : null;
        router.replace(safeRedirectTarget || resolveRoleHomePath(response.role));
      });
    } catch (error: any) { // eslint-disable-line @typescript-eslint/no-explicit-any
      Swal.fire({
        title: 'خطا',
        text: error.response?.data?.error || 'ثبت‌نام با خطا مواجه شد',
        icon: 'error',
        confirmButtonText: 'تلاش مجدد',
        confirmButtonColor: '#ef4444'
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <GuestOnlyRoute>
      <AuthSplitShell mode="register">
        <div className="w-full">
          <header className="mb-6">
            <h2 className="text-2xl font-black tracking-tight text-slate-900">ایجاد حساب کاربری</h2>
            <p className="mt-2 text-sm text-slate-500">
              قبلاً ثبت‌نام کرده‌اید؟{' '}
              <Link href={loginHref} className="font-bold text-teal-600 transition-colors hover:text-teal-500">
                وارد شوید
              </Link>
            </p>
          </header>

          <form className="space-y-4 sm:space-y-5" onSubmit={handleSubmit(onSubmit)}>
            <div className="grid grid-cols-1 gap-x-4 gap-y-4 sm:grid-cols-2 sm:gap-y-5">
              {/* First Name */}
              <div>
                <label htmlFor="firstName" className={labelClass}>نام</label>
                <div className="relative">
                  <span className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-3">
                    <User className="h-5 w-5 text-slate-400" />
                  </span>
                  <input
                    id="firstName"
                    {...register('firstName')}
                    className={`${fieldClass} pl-4 pr-11`}
                    placeholder="نام خود را وارد کنید"
                  />
                </div>
                {errors.firstName && <p className="mt-1.5 text-xs text-red-500">{errors.firstName.message}</p>}
              </div>

              {/* Last Name */}
              <div>
                <label htmlFor="lastName" className={labelClass}>نام خانوادگی</label>
                <div className="relative">
                  <span className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-3">
                    <User className="h-5 w-5 text-slate-400" />
                  </span>
                  <input
                    id="lastName"
                    {...register('lastName')}
                    className={`${fieldClass} pl-4 pr-11`}
                    placeholder="نام خانوادگی را وارد کنید"
                  />
                </div>
                {errors.lastName && <p className="mt-1.5 text-xs text-red-500">{errors.lastName.message}</p>}
              </div>

              {/* Phone Number */}
              <div>
                <label htmlFor="phoneNumber" className={labelClass}>شماره تلفن</label>
                <div className="relative">
                  <span className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-3">
                    <Phone className="h-5 w-5 text-slate-400" />
                  </span>
                  <input
                    id="phoneNumber"
                    {...register('phoneNumber')}
                    className={`${fieldClass} pl-4 pr-11`}
                    placeholder="09123456789"
                    dir="ltr"
                  />
                </div>
                {errors.phoneNumber && <p className="mt-1.5 text-xs text-red-500">{errors.phoneNumber.message}</p>}
              </div>

              {/* Email */}
              <div>
                <label htmlFor="email" className={labelClass}>ایمیل (اختیاری)</label>
                <div className="relative">
                  <span className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-3">
                    <Mail className="h-5 w-5 text-slate-400" />
                  </span>
                  <input
                    id="email"
                    {...register('email')}
                    className={`${fieldClass} pl-4 pr-11`}
                    placeholder="example@mail.com"
                    dir="ltr"
                  />
                </div>
                {errors.email && <p className="mt-1.5 text-xs text-red-500">{errors.email.message}</p>}
              </div>

              {/* Role */}
              <div className="col-span-1 sm:col-span-2">
                <label htmlFor="role" className={labelClass}>نقش کاربری</label>
                <div className="relative">
                  <span className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-3">
                    <Briefcase className="h-5 w-5 text-slate-400" />
                  </span>
                  <select
                    id="role"
                    {...register('role')}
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
                {errors.role && <p className="mt-1.5 text-xs text-red-500">{errors.role.message}</p>}
              </div>

              {/* Password */}
              <div>
                <label htmlFor="password" className={labelClass}>رمز عبور</label>
                <div className="relative">
                  <span className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-3">
                    <Lock className="h-5 w-5 text-slate-400" />
                  </span>
                  <input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    {...register('password')}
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
                {errors.password && <p className="mt-1.5 text-xs text-red-500">{errors.password.message}</p>}
              </div>

              {/* Confirm Password */}
              <div>
                <label htmlFor="confirmPassword" className={labelClass}>تکرار رمز عبور</label>
                <div className="relative">
                  <span className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-3">
                    <Lock className="h-5 w-5 text-slate-400" />
                  </span>
                  <input
                    id="confirmPassword"
                    type={showConfirmPassword ? "text" : "password"}
                    {...register('confirmPassword')}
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
                {errors.confirmPassword && <p className="mt-1.5 text-xs text-red-500">{errors.confirmPassword.message}</p>}
              </div>
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-l from-teal-600 to-teal-500 py-3 text-sm font-bold text-white shadow-lg shadow-teal-600/20 transition-all hover:from-teal-700 hover:to-teal-600 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isLoading ? (
                <div className="h-5 w-5 animate-spin rounded-full border-2 border-white border-t-transparent" />
              ) : (
                <>
                  <UserPlus className="h-5 w-5" />
                  ثبت‌نام
                </>
              )}
            </button>
          </form>
        </div>
      </AuthSplitShell>
    </GuestOnlyRoute>
  );
}

export default function RegisterPage() {
  return (
    <Suspense fallback={null}>
      <RegisterPageContent />
    </Suspense>
  );
}
