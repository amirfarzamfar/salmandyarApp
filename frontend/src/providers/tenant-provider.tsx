'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  ReactNode,
} from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useUser } from '@/components/auth/UserContext';
import { tenantService } from '@/services/multi-tenancy/tenant.service';
import type {
  MyOrganizationDto,
  TenantBrandingDto,
} from '@/types/multi-tenancy';

interface TenantContextType {
  branding: TenantBrandingDto | null;
  myOrganizations: MyOrganizationDto[];
  currentOrganizationId: number | null;
  loading: boolean;
  /** تغییر سازمان فعال و به‌روزرسانی نشست و برندینگ. */
  switchOrganization: (organizationId: number, options?: { impersonate?: boolean; reason?: string }) => Promise<void>;
  refresh: () => Promise<void>;
}

const TenantContext = createContext<TenantContextType>({
  branding: null,
  myOrganizations: [],
  currentOrganizationId: null,
  loading: false,
  switchOrganization: async () => {},
  refresh: async () => {},
});

const DEFAULT_PRIMARY = '#0f766e';
const DEFAULT_SECONDARY = '#0ea5e9';
const DEFAULT_ACCENT = '#14b8a6';

function applyBrandingVariables(branding: TenantBrandingDto | null) {
  if (typeof document === 'undefined') {
    return;
  }

  const root = document.documentElement;
  const primary = branding?.primaryColor || DEFAULT_PRIMARY;
  const secondary = branding?.secondaryColor || DEFAULT_SECONDARY;
  const accent = branding?.accentColor || DEFAULT_ACCENT;

  root.style.setProperty('--org-primary', primary);
  root.style.setProperty('--org-secondary', secondary);
  root.style.setProperty('--org-accent', accent);
  root.setAttribute('data-org-slug', branding?.organizationSlug ?? '');
}

export function TenantProvider({ children }: { children: ReactNode }) {
  const { user, isAuthenticated } = useUser();
  const queryClient = useQueryClient();
  const [branding, setBranding] = useState<TenantBrandingDto | null>(null);
  const [myOrganizations, setMyOrganizations] = useState<MyOrganizationDto[]>([]);
  const [loading, setLoading] = useState(false);
  const isMountedRef = useRef(true);

  const organizationSlug = user?.organizationSlug ?? null;

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const loadBranding = useCallback(async () => {
    if (!organizationSlug) {
      setBranding(null);
      applyBrandingVariables(null);
      return;
    }

    try {
      const data = await tenantService.getBrandingBySlug(organizationSlug);
      if (!isMountedRef.current) return;
      setBranding(data);
      applyBrandingVariables(data);
    } catch {
      // خطای دریافت برندینگ نباید مانع استفاده از پنل شود؛ مقادیر پیش‌فرض اعمال می‌شوند.
      if (isMountedRef.current) {
        setBranding(null);
        applyBrandingVariables(null);
      }
    }
  }, [organizationSlug]);

  const loadMyOrganizations = useCallback(async () => {
    if (!isAuthenticated) {
      setMyOrganizations([]);
      return;
    }

    try {
      const data = await tenantService.getMyOrganizations();
      if (!isMountedRef.current) return;
      setMyOrganizations(data);
    } catch {
      if (isMountedRef.current) {
        setMyOrganizations([]);
      }
    }
  }, [isAuthenticated]);

  const refresh = useCallback(async () => {
    if (!isAuthenticated) {
      return;
    }

    setLoading(true);
    try {
      await Promise.all([loadBranding(), loadMyOrganizations()]);
    } finally {
      if (isMountedRef.current) {
        setLoading(false);
      }
    }
  }, [isAuthenticated, loadBranding, loadMyOrganizations]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const switchOrganization = useCallback(
    async (organizationId: number, options?: { impersonate?: boolean; reason?: string }) => {
      const result = await tenantService.switchOrganization({
        organizationId,
        impersonate: options?.impersonate ?? false,
        reason: options?.reason ?? null,
      });

      // ذخیره‌سازی توکن جدید با Context سازمان فعال و پاک‌سازی کش کوئری‌ها تا
      // داده‌های سازمان قبلی در پنل نمایش داده نشوند.
      const { persistAuthSession, getStorageMode } = await import('@/lib/auth-session');
      const storedUser = user;
      if (storedUser) {
        persistAuthSession(
          {
            ...storedUser,
            token: result.token,
            organizationId: result.organizationId,
            organizationName: result.organizationName,
            organizationSlug: result.organizationSlug,
            organizationRole: result.roleName ?? null,
          },
          getStorageMode() === 'local'
        );
      }

      queryClient.clear();

      if (typeof window !== 'undefined') {
        window.location.reload();
      }
    },
    [queryClient, user]
  );

  const value = useMemo<TenantContextType>(
    () => ({
      branding,
      myOrganizations,
      currentOrganizationId: branding?.organizationId ?? user?.organizationId ?? null,
      loading,
      switchOrganization,
      refresh,
    }),
    [branding, myOrganizations, user?.organizationId, loading, switchOrganization, refresh]
  );

  return <TenantContext.Provider value={value}>{children}</TenantContext.Provider>;
}

export const useTenant = () => useContext(TenantContext);
