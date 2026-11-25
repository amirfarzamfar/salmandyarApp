'use client';

import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-hot-toast';
import { Palette, RefreshCcw, Save } from 'lucide-react';
import { organizationService } from '@/services/multi-tenancy';
import { type OrganizationBrandingDto } from '@/types/multi-tenancy';
import { useUser } from '@/components/auth/UserContext';
import { PageHeader, SectionCard, StateBlock, extractApiError } from '@/components/multi-tenancy/MtUi';
import { Button } from '@/components/ui/Button';

const EMPTY: OrganizationBrandingDto = {
  displayName: '',
  logoUrl: '',
  faviconUrl: '',
  loginBackgroundUrl: '',
  primaryColor: '#0f766e',
  secondaryColor: '#0ea5e9',
  accentColor: '#14b8a6',
  supportPhone: '',
  supportEmail: '',
  websiteUrl: '',
};

export default function OrganizationBrandingPage() {
  const { user } = useUser();
  const orgId = user?.organizationId ?? null;
  const queryClient = useQueryClient();
  const [form, setForm] = useState<OrganizationBrandingDto>(EMPTY);

  const brandingQuery = useQuery({
    queryKey: ['organization', orgId, 'branding'],
    queryFn: () => organizationService.getBranding(orgId as number),
    enabled: !!orgId,
  });

  // مقداردهی فرم پس از دریافت اطلاعات برندینگ از سرور
  useEffect(() => {
    if (brandingQuery.data) {
      setForm({ ...EMPTY, ...brandingQuery.data });
    }
  }, [brandingQuery.data]);

  const saveMutation = useMutation({
    mutationFn: () => organizationService.updateBranding(orgId as number, form),
    onSuccess: async (data) => {
      toast.success('برندینگ سازمان ذخیره شد.');
      setForm({ ...EMPTY, ...data });
      await queryClient.invalidateQueries({ queryKey: ['organization', orgId, 'branding'] });
    },
    onError: (error) => toast.error(extractApiError(error)),
  });

  const update = <K extends keyof OrganizationBrandingDto>(key: K, value: OrganizationBrandingDto[K]) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  return (
    <div className="mx-auto max-w-6xl px-4 py-6">
      <PageHeader
        icon={Palette}
        title="برندینگ سازمان"
        description="هویت بصری سازمان شما در پنل و صفحات عمومی"
        actions={
          <Button variant="outline" size="sm" onClick={() => brandingQuery.refetch()}>
            <RefreshCcw className="h-4 w-4" />
            بازنشانی از سرور
          </Button>
        }
      />

      <StateBlock
        loading={brandingQuery.isLoading}
        error={brandingQuery.error ? extractApiError(brandingQuery.error) : null}
        onRetry={() => brandingQuery.refetch()}
      >
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <div className="space-y-6 lg:col-span-2">
            <SectionCard title="اطلاعات هویتی">
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <TextField
                  label="نام نمایشی"
                  value={form.displayName ?? ''}
                  onChange={(v) => update('displayName', v)}
                  placeholder="نام سازمان برای نمایش به کاربران"
                />
                <TextField
                  label="نشانی وب‌سایت"
                  value={form.websiteUrl ?? ''}
                  onChange={(v) => update('websiteUrl', v)}
                  placeholder="https://example.ir"
                />
                <TextField
                  label="تلفن پشتیبانی"
                  value={form.supportPhone ?? ''}
                  onChange={(v) => update('supportPhone', v)}
                  placeholder="021-00000000"
                />
                <TextField
                  label="ایمیل پشتیبانی"
                  value={form.supportEmail ?? ''}
                  onChange={(v) => update('supportEmail', v)}
                  placeholder="support@example.ir"
                />
              </div>
            </SectionCard>

            <SectionCard title="لوگو و تصاویر">
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <TextField
                  label="نشانی لوگو"
                  value={form.logoUrl ?? ''}
                  onChange={(v) => update('logoUrl', v)}
                  placeholder="https://.../logo.png"
                />
                <TextField
                  label="نشانی فاوآیکون"
                  value={form.faviconUrl ?? ''}
                  onChange={(v) => update('faviconUrl', v)}
                  placeholder="https://.../favicon.ico"
                />
                <div className="md:col-span-2">
                  <TextField
                    label="تصویر پس‌زمینه صفحه ورود"
                    value={form.loginBackgroundUrl ?? ''}
                    onChange={(v) => update('loginBackgroundUrl', v)}
                    placeholder="https://.../login-bg.jpg"
                  />
                </div>
              </div>
            </SectionCard>

            <SectionCard title="رنگ‌های سازمان">
              <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                <ColorField
                  label="رنگ اصلی"
                  value={form.primaryColor}
                  onChange={(v) => update('primaryColor', v)}
                />
                <ColorField
                  label="رنگ ثانویه"
                  value={form.secondaryColor}
                  onChange={(v) => update('secondaryColor', v)}
                />
                <ColorField
                  label="رنگ تأکیدی"
                  value={form.accentColor}
                  onChange={(v) => update('accentColor', v)}
                />
              </div>
            </SectionCard>

            <div className="flex justify-end">
              <Button
                variant="primary"
                onClick={() => saveMutation.mutate()}
                disabled={saveMutation.isPending}
              >
                <Save className="h-4 w-4" />
                {saveMutation.isPending ? 'در حال ذخیره...' : 'ذخیره تغییرات'}
              </Button>
            </div>
          </div>

          <div className="lg:col-span-1">
            <SectionCard title="پیش‌نمایش">
              <div
                className="overflow-hidden rounded-xl border border-slate-200"
                style={{ borderColor: form.primaryColor }}
              >
                <div
                  className="flex items-center gap-3 px-4 py-4"
                  style={{ backgroundColor: form.primaryColor }}
                >
                  {form.logoUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={form.logoUrl}
                      alt="لوگوی سازمان"
                      className="h-10 w-10 rounded-lg bg-white/90 object-contain p-1"
                    />
                  ) : (
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-white/90 text-sm font-bold text-slate-700">
                      {(form.displayName ?? 'س').slice(0, 1)}
                    </div>
                  )}
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-white">
                      {form.displayName || 'نام سازمان'}
                    </p>
                    <p className="truncate text-[11px] text-white/80">
                      {form.websiteUrl || 'وب‌سایت سازمان'}
                    </p>
                  </div>
                </div>
                <div className="space-y-3 bg-white p-4">
                  <div className="h-3 w-2/3 rounded-full" style={{ backgroundColor: form.secondaryColor }} />
                  <div className="h-3 w-1/2 rounded-full bg-slate-200" />
                  <div className="flex items-center gap-2 pt-1">
                    <span
                      className="rounded-full px-3 py-1 text-xs font-medium text-white"
                      style={{ backgroundColor: form.accentColor }}
                    >
                      دکمه تأکیدی
                    </span>
                    <span
                      className="rounded-full border px-3 py-1 text-xs font-medium"
                      style={{ borderColor: form.primaryColor, color: form.primaryColor }}
                    >
                      دکمه ثانویه
                    </span>
                  </div>
                </div>
              </div>
              <div className="mt-4 space-y-2 text-xs text-slate-500">
                {form.supportPhone ? <p>پشتیبانی: {form.supportPhone}</p> : null}
                {form.supportEmail ? <p>ایمیل: {form.supportEmail}</p> : null}
              </div>
            </SectionCard>
          </div>
        </div>
      </StateBlock>
    </div>
  );
}

function TextField({
  label,
  value,
  onChange,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-medium text-slate-500">{label}</span>
      <input
        type="text"
        value={value}
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value)}
        className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-800 outline-none focus:border-teal-400"
      />
    </label>
  );
}

function ColorField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-medium text-slate-500">{label}</span>
      <div className="flex items-center gap-2">
        <input
          type="color"
          value={value || '#000000'}
          onChange={(event) => onChange(event.target.value)}
          className="h-10 w-12 cursor-pointer rounded-lg border border-slate-200 bg-white p-1"
        />
        <input
          type="text"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-800 outline-none focus:border-teal-400"
        />
      </div>
    </label>
  );
}
