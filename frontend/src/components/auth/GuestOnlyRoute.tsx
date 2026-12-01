'use client';

import { ReactNode, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2 } from 'lucide-react';
import { useUser } from '@/components/auth/UserContext';
import { resolveRoleHomePath } from '@/utils/role-routing';
import { getPrimaryJwtRole } from '@/lib/auth-jwt';
import { getStoredToken } from '@/lib/auth-session';

export function GuestOnlyRoute({ children }: { children: ReactNode }) {
  const router = useRouter();
  const { user, loading } = useUser();

  useEffect(() => {
    if (!loading && user) {
      // مقصد خانه از «نقش اصلی توکن» (هم‌راستا با middleware) خوانده می‌شود تا کاربر چندنقشی
      // (مثلاً Nurse + Supervisor) پس از ورود، درگیر جابه‌جایی بین پنل‌ها و صفحه خالی نشود.
      const homeRole = getPrimaryJwtRole(getStoredToken()) ?? user.role;
      router.replace(resolveRoleHomePath(homeRole));
    }
  }, [loading, router, user]);

  if (loading || user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gray-50">
        <Loader2 className="h-8 w-8 animate-spin text-teal-600" />
      </div>
    );
  }

  return <>{children}</>;
}
