'use client';

import { useEffect, useRef, useState } from 'react';
import { Building2, Check, ChevronsUpDown, ShieldAlert } from 'lucide-react';
import Swal from 'sweetalert2';
import { useUser } from '@/components/auth/UserContext';
import { useTenant } from '@/providers/tenant-provider';
import { getStoredToken } from '@/lib/auth-session';
import { getJwtRoles } from '@/lib/auth-jwt';
import { ORGANIZATION_TYPE_TITLES } from '@/types/multi-tenancy';

/**
 * انتخاب‌گر سازمان فعال.
 * کاربر می‌تواند بین سازمان‌هایی که عضو آن‌هاست جابه‌جا شود.
 * Super Admin در صورت عدم عضویت، با ثبت دلیل وارد سازمان می‌شود (Impersonation).
 */
export function OrganizationSwitcher() {
  const { user } = useUser();
  const { myOrganizations, currentOrganizationId, switchOrganization, loading } = useTenant();
  const [isOpen, setIsOpen] = useState(false);
  const [isSwitching, setIsSwitching] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  // نقش «مدیر ارشد» از تمام نقش‌های توکن خوانده می‌شود (نه فقط نقش اصلی) تا با
  // لایه‌های محافظ سمت سرور (middleware و layout پنل پلتفرم) کاملاً هم‌راستا باشد.
  const jwtRoles = getJwtRoles(getStoredToken());
  const isSuperAdmin = jwtRoles.length > 0 ? jwtRoles.includes('SuperAdmin') : user?.role === 'SuperAdmin';
  const current =
    myOrganizations.find((org) => org.organizationId === currentOrganizationId) ?? null;
  const currentName = current?.name ?? user?.organizationName ?? user?.organizationSlug ?? null;

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  if (!isSuperAdmin && myOrganizations.length <= 0) {
    return null;
  }

  const handleSwitch = async (organizationId: number) => {
    if (organizationId === currentOrganizationId) {
      setIsOpen(false);
      return;
    }

    const target = myOrganizations.find((org) => org.organizationId === organizationId);
    const isMember = Boolean(target);

    // کاربر غیرمدیر ارشد فقط مجاز است بین سازمان‌هایی که واقعاً عضو آن‌هاست جابه‌جا شود؛
    // ورود مدیریتی (Impersonation) به سازمانی که عضو آن نیست برای او مسدود است.
    if (!isMember && !isSuperAdmin) {
      setIsOpen(false);
      await Swal.fire({
        icon: 'error',
        title: 'دسترسی مجاز نیست',
        text: 'شما عضو این سازمان نیستید و امکان ورود به آن را ندارید.',
        confirmButtonText: 'باشه',
      });
      return;
    }

    setIsSwitching(true);
    try {
      if (!isMember) {
        // ورود مدیریتی فقط برای Super Admin و با ثبت دلیل مجاز است.
        const { value: reason, isConfirmed } = await Swal.fire({
          title: 'ورود مدیریتی به سازمان',
          input: 'textarea',
          inputLabel: 'دلیل ورود مدیریتی (الزامی)',
          inputPlaceholder: 'مثال: پشتیبانی فنی و رفع اشکال گزارش‌شده',
          showCancelButton: true,
          confirmButtonText: 'ورود',
          cancelButtonText: 'انصراف',
          inputValidator: (value) => (!value ? 'ثبت دلیل الزامی است.' : undefined),
        });

        if (!isConfirmed || !reason) {
          return;
        }
      }

      await switchOrganization(organizationId, {
        impersonate: !isMember,
        reason: !isMember ? 'ورود مدیریتی از انتخاب‌گر سازمان' : undefined,
      });
    } catch (error: unknown) {
      const message =
        (error as { response?: { data?: { error?: string } } })?.response?.data?.error ??
        'تغییر سازمان با خطا مواجه شد.';
      await Swal.fire({ icon: 'error', title: 'خطا', text: message, confirmButtonText: 'باشه' });
    } finally {
      setIsSwitching(false);
      setIsOpen(false);
    }
  };

  return (
    <div className="relative" ref={containerRef}>
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        disabled={isSwitching || loading}
        className="inline-flex h-10 max-w-[16rem] items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-60"
        aria-label="انتخاب سازمان فعال"
      >
        <Building2 className="h-4 w-4 shrink-0 text-teal-600" />
        <span className="truncate">{currentName ?? 'بدون سازمان'}</span>
        <ChevronsUpDown className="h-4 w-4 shrink-0 text-slate-400" />
      </button>

      {isOpen && (
        <div className="absolute left-0 z-50 mt-2 w-72 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl">
          <div className="border-b border-slate-100 px-3 py-2 text-xs font-semibold text-slate-500">
            سازمان‌های شما
          </div>
          <div className="max-h-72 overflow-y-auto py-1">
            {myOrganizations.length === 0 && (
              <p className="px-3 py-3 text-sm text-slate-400">عضویت سازمانی ثبت نشده است.</p>
            )}
            {myOrganizations.map((org) => {
              const isCurrent = org.organizationId === currentOrganizationId;
              return (
                <button
                  key={org.organizationId}
                  type="button"
                  onClick={() => void handleSwitch(org.organizationId)}
                  className={`flex w-full items-center justify-between gap-2 px-3 py-2 text-right text-sm transition-colors ${
                    isCurrent ? 'bg-teal-50 text-teal-800' : 'text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <span className="flex min-w-0 flex-col">
                    <span className="truncate font-medium">{org.name}</span>
                    <span className="truncate text-xs text-slate-400">
                      {ORGANIZATION_TYPE_TITLES[org.type] ?? ''}
                      {org.roleName ? ` • ${org.roleName}` : ''}
                    </span>
                  </span>
                  {isCurrent && <Check className="h-4 w-4 shrink-0 text-teal-600" />}
                </button>
              );
            })}
          </div>
          {isSuperAdmin && (
            <div className="flex items-center gap-2 border-t border-slate-100 px-3 py-2 text-xs text-slate-500">
              <ShieldAlert className="h-3.5 w-3.5 text-amber-500" />
              به عنوان مدیر ارشد می‌توانید با ثبت دلیل به هر سازمان وارد شوید.
            </div>
          )}
        </div>
      )}
    </div>
  );
}
