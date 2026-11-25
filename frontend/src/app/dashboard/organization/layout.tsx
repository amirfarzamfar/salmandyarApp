'use client';

import { Building2, Loader2 } from 'lucide-react';
import { useUser } from '@/components/auth/UserContext';
import { useTenant } from '@/providers/tenant-provider';

/**
 * محافظ مسیرهای پنل سازمان.
 * این صفحات تنها زمانی قابل استفاده‌اند که کاربر به یک سازمان فعال متصل باشد.
 * انتخاب سازمان فعال توسط سرور و بر اساس عضویت معتبر تعیین می‌شود.
 */
export default function OrganizationLayout({ children }: { children: React.ReactNode }) {
  const { user, loading } = useUser();
  const { branding } = useTenant();

  if (loading) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center text-slate-400">
        <Loader2 className="h-6 w-6 animate-spin" />
      </div>
    );
  }

  if (!user?.organizationId) {
    return (
      <div className="mx-auto max-w-lg rounded-2xl border border-slate-200 bg-white p-8 text-center">
        <Building2 className="mx-auto mb-3 h-10 w-10 text-teal-600" />
        <h2 className="text-lg font-bold text-slate-800">سازمان فعالی انتخاب نشده است</h2>
        <p className="mt-2 text-sm text-slate-500">
          برای مدیریت سازمان، از منوی بالای صفحه یک سازمان را انتخاب کنید یا از مدیر پلتفرم
          بخواهید شما را به سازمان اضافه کند.
        </p>
      </div>
    );
  }

  return (
    <>
      {branding && (
        <div className="mb-4 flex items-center gap-2 text-sm text-slate-500">
          <span className="inline-flex h-2.5 w-2.5 rounded-full bg-teal-500" />
          سازمان فعال: <span className="font-semibold text-slate-700">{branding.displayName}</span>
        </div>
      )}
      {children}
    </>
  );
}
