'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { ShieldAlert, Loader2 } from 'lucide-react';
import { useUser } from '@/components/auth/UserContext';
import { getStoredToken } from '@/lib/auth-session';
import { getJwtRoles } from '@/lib/auth-jwt';

/**
 * محافظ مسیرهای پنل پلتفرم.
 * فقط Super Admin اجازه مشاهده صفحات مدیریت کل اکوسیستم را دارد.
 * تشخیص بر مبنای تمام نقش‌های توکن (منبع معتبر سمت سرور) انجام می‌شود، نه صرفاً نقش اصلی؛
 * بنابراین کاربران سازمانی (مثل مالک سازمان) هرگز به این بخش راه نمی‌یابند.
 * این محافظ مکمل کنترل سمت سرور است؛ مجوز واقعی در Backend بررسی می‌شود.
 */
export default function PlatformLayout({ children }: { children: React.ReactNode }) {
  const { user, loading } = useUser();
  const router = useRouter();

  const jwtRoles = getJwtRoles(getStoredToken());
  const isSuperAdmin = jwtRoles.length > 0 ? jwtRoles.includes('SuperAdmin') : user?.role === 'SuperAdmin';

  useEffect(() => {
    if (!loading && user && !isSuperAdmin) {
      router.replace('/dashboard');
    }
  }, [loading, user, isSuperAdmin, router]);

  if (loading) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center text-slate-400">
        <Loader2 className="h-6 w-6 animate-spin" />
      </div>
    );
  }

  if (!user || !isSuperAdmin) {
    return (
      <div className="mx-auto max-w-lg rounded-2xl border border-amber-200 bg-amber-50 p-8 text-center">
        <ShieldAlert className="mx-auto mb-3 h-10 w-10 text-amber-500" />
        <h2 className="text-lg font-bold text-amber-900">دسترسی محدود</h2>
        <p className="mt-2 text-sm text-amber-700">
          دسترسی به پنل مدیریت پلتفرم فقط برای مدیر ارشد سامانه مجاز است.
        </p>
      </div>
    );
  }

  return <>{children}</>;
}
