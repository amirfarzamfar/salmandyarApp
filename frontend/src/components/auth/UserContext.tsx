'use client';

import { createContext, useContext, useEffect, useRef, useState, ReactNode, useCallback } from 'react';
import { AuthResponse } from '@/types/auth';
import { useRouter } from 'next/navigation';
import { authService } from '@/services/auth.service';
import { clearAuthSession, getStorageMode, getStoredToken, getStoredUser, persistAuthSession, subscribeToAuthChanges, syncAuthSessionFromBrowserState } from '@/lib/auth-session';
import { isJwtExpired, getJwtTenantContext } from '@/lib/auth-jwt';

interface UserContextType {
  user: AuthResponse | null;
  loading: boolean;
  isAuthenticated: boolean;
  logout: () => Promise<void>;
  refreshUser: () => Promise<AuthResponse | null>;
}

const UserContext = createContext<UserContextType>({
  user: null,
  loading: true,
  isAuthenticated: false,
  logout: async () => {},
  refreshUser: async () => null,
});

export function UserProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();

  // آخرین کاربر شناخته‌شده برای جلوگیری از خروج ناخواسته در پی خطای موقت شبکه.
  const lastKnownUserRef = useRef<AuthResponse | null>(null);

  useEffect(() => {
    lastKnownUserRef.current = user;
  }, [user]);

  const loadUser = useCallback(async () => {
    syncAuthSessionFromBrowserState();

    try {
      const token = getStoredToken();
      const storedUser = getStoredUser();
      
      if (!token) {
        setUser(null);
        return null;
      }

      if (isJwtExpired(token, 5)) {
        clearAuthSession('expired');
        setUser(null);
        return null;
      }
    
      const profile = await authService.getMe();
      // Context سازمان فعال از توکن خوانده می‌شود؛ این Context توسط سرور و بر اساس
      // عضویت معتبر کاربر تزریق شده و تنها منبع معتبر سمت کلاینت است.
      const tenantContext = getJwtTenantContext(token);
      const nextUser: AuthResponse = {
        id: profile.id,
        firstName: profile.firstName,
        lastName: profile.lastName,
        email: profile.email ?? storedUser?.email ?? '',
        phoneNumber: profile.phoneNumber ?? storedUser?.phoneNumber ?? '',
        role: profile.role ?? storedUser?.role ?? '',
        token,
        organizationId: tenantContext.organizationId ?? storedUser?.organizationId ?? null,
        organizationSlug: tenantContext.organizationSlug ?? storedUser?.organizationSlug ?? null,
        organizationRole: tenantContext.organizationRole ?? storedUser?.organizationRole ?? null,
        organizationName: storedUser?.organizationName ?? null,
      };
    
      persistAuthSession(nextUser, getStorageMode() === 'local', 'login', false);
      setUser(nextUser);
      return nextUser;
    } catch (error) {
      // فقط زمانی نشست پاک می‌شود که سرور توکن را صریحاً رد کرده باشد (۴۰۱/۴۰۳).
      // خطای شبکه، تایم‌اوت یا پاسخ‌های موقت (مثل ۵۰۳ وقتی API در دسترس نیست)
      // نباید کاربر را خارج کند؛ در غیر این صورت باز کردن «پیش‌نمایش» در یک تب جدید
      // باعث خروج خودکار از پنل ادمین در همان تبِ باز می‌شد.
      const status = (error as { response?: { status?: number } } | undefined)?.response?.status;
      if (status === 401 || status === 403) {
        clearAuthSession('invalid');
        setUser(null);
        return null;
      }
      // خطای موقت شبکه نباید نشست فعال کاربر را از بین ببرد؛ اگر Storage هم در
      // دسترس نبود، آخرین وضعیت شناخته‌شده حفظ می‌شود تا کاربر از پنل خارج نشود.
      const fallbackUser = getStoredUser() ?? lastKnownUserRef.current;
      setUser(fallbackUser);
      return fallbackUser;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let isMounted = true;
    let isRefreshing = false;

    // فقط بارگذاری اولیه وضعیت «در حال بارگذاری» سراسری را فعال می‌کند. بازبینی‌های
    // بعدی (مثل بازگشت به تب مرورگر) نباید loading را روشن کنند؛ در غیر این صورت
    // ProtectedRoute کل درخت پنل را unmount و سپس remount می‌کند و صفحه عملاً
    // بارگذاری مجدد می‌شود.
    const refresh = async (withLoading = false) => {
      if (!isMounted || isRefreshing) {
        return;
      }

      isRefreshing = true;
      if (withLoading) {
        setLoading(true);
      }

      try {
        await loadUser();
      } finally {
        isRefreshing = false;
      }
    };

    void refresh(true);

    const unsubscribe = subscribeToAuthChanges(() => {
      void refresh();
    });

    // رویداد visibilitychange هم هنگام پنهان‌شدن و هم هنگام نمایان‌شدن تب رخ می‌دهد؛
    // بازبینی فقط در حالت نمایان انجام می‌شود تا جابه‌جایی تب درخواست تکراری ایجاد نکند.
    const handlePageRestore = () => {
      if (document.visibilityState === 'hidden') {
        return;
      }

      void refresh();
    };

    window.addEventListener('pageshow', handlePageRestore);
    document.addEventListener('visibilitychange', handlePageRestore);

    return () => {
      isMounted = false;
      unsubscribe();
      window.removeEventListener('pageshow', handlePageRestore);
      document.removeEventListener('visibilitychange', handlePageRestore);
    };
  }, [loadUser]);

  const logout = async () => {
    await authService.logout();
    setUser(null);
    router.replace('/login');
  };

  return (
    <UserContext.Provider value={{ user, loading, isAuthenticated: !!user, logout, refreshUser: loadUser }}>
      {children}
    </UserContext.Provider>
  );
}

export const useUser = () => useContext(UserContext);
