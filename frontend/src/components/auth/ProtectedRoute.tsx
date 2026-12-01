'use client';

import { ReactNode, useEffect, useMemo } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { Loader2 } from 'lucide-react';
import { useUser } from '@/components/auth/UserContext';
import { resolveRoleHomePath } from '@/utils/role-routing';
import { getJwtRoles, getPrimaryJwtRole } from '@/lib/auth-jwt';
import { getStoredToken } from '@/lib/auth-session';

interface ProtectedRouteProps {
  children: ReactNode;
  allowedRoles: string[];
}

export function ProtectedRoute({ children, allowedRoles }: ProtectedRouteProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, loading } = useUser();

  const allowedRoleSet = useMemo(() => new Set(allowedRoles), [allowedRoles]);

  // دسترسی بر پایه «مجموعه کامل نقش‌های کاربر» (از توکن، هم‌راستا با middleware) و نه فقط یک نقش.
  // این کار از حلقه ریدایرکت و صفحه خالی برای کاربران چندنقشی (مثلاً Nurse + Supervisor) جلوگیری می‌کند.
  const userRoles = useMemo(() => {
    const tokenRoles = getJwtRoles(getStoredToken());
    if (tokenRoles.length > 0) {
      return tokenRoles;
    }

    return user?.role ? [user.role] : [];
  }, [user]);

  const hasAccess = userRoles.some((role) => allowedRoleSet.has(role));

  useEffect(() => {
    if (loading) {
      return;
    }

    if (!user) {
      router.replace(`/login?redirect=${encodeURIComponent(pathname)}`);
      return;
    }

    if (!hasAccess) {
      // هم‌راستا با middleware: مقصد خانه بر پایه «نقش اصلی توکن» تعیین می‌شود تا کاربر
      // چندنقشی بین پنل‌ها پینگ‌پونگ نکند و به صفحه خالی نرسد.
      const homeRole = getPrimaryJwtRole(getStoredToken()) ?? user.role;
      router.replace(resolveRoleHomePath(homeRole));
    }
  }, [hasAccess, loading, pathname, router, user]);

  if (loading || !user || !hasAccess) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-teal-600" />
      </div>
    );
  }

  return <>{children}</>;
}
