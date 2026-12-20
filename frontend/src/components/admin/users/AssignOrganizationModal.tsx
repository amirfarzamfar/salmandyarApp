'use client';

import { useEffect, useState } from 'react';
import { Building2, RefreshCw, ShieldCheck, X } from 'lucide-react';
import { toast } from 'react-hot-toast';
import type { UserDetailDto } from '@/services/user.service';
import { organizationService } from '@/services/multi-tenancy/organization.service';
import { organizationRoleService } from '@/services/multi-tenancy/organization-role.service';
import { organizationMemberService } from '@/services/multi-tenancy/organization-member.service';
import type { OrganizationLookupDto, OrganizationRoleDto } from '@/types/multi-tenancy';

interface Props {
  user: UserDetailDto | null;
  isOpen: boolean;
  onClose: () => void;
  onSaved: () => void;
}

function extractApiErrorMessage(error: any) {
  const status: number | undefined = error?.response?.status;
  const data = error?.response?.data;

  const candidates = [
    data?.error,
    data?.message,
    data?.detail,
    data?.title,
    typeof data === 'string' ? data : null
  ].filter(Boolean) as string[];

  if (candidates.length > 0) {
    return candidates[0];
  }

  if (status === 403) {
    return 'این عملیات فقط برای مدیر ارشد سامانه مجاز است.';
  }
  if (status === 404) {
    return 'کاربر یا سازمان انتخاب‌شده یافت نشد.';
  }
  if (status === 409) {
    return 'ظرفیت پرسنل سازمان مقصد تکمیل است یا تعارضی رخ داد.';
  }
  if (status && status >= 500) {
    return 'خطای سرور رخ داده است. لطفاً دوباره تلاش کنید.';
  }

  return 'انجام عملیات ناموفق بود.';
}

export function AssignOrganizationModal({ user, isOpen, onClose, onSaved }: Props) {
  const [organizations, setOrganizations] = useState<OrganizationLookupDto[]>([]);
  const [roles, setRoles] = useState<OrganizationRoleDto[]>([]);
  const [selectedOrganizationId, setSelectedOrganizationId] = useState<number | ''>('');
  const [selectedRoleId, setSelectedRoleId] = useState<number | ''>('');
  const [jobTitle, setJobTitle] = useState('');
  const [removeFromOtherOrganizations, setRemoveFromOtherOrganizations] = useState(false);
  const [setAsDefault, setSetAsDefault] = useState(true);
  const [loading, setLoading] = useState(false);
  const [rolesLoading, setRolesLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const fullName = user ? `${user.firstName} ${user.lastName}`.trim() : '';
  const currentOrganizations = user?.organizations ?? [];

  const resetForm = () => {
    setSelectedOrganizationId('');
    setSelectedRoleId('');
    setJobTitle('');
    // اگر کاربر از قبل عضو سازمانی است، پیش‌فرض روی «انتقال کامل» قرار می‌گیرد تا انتقال واقعی انجام شود.
    setRemoveFromOtherOrganizations(currentOrganizations.length > 0);
    setSetAsDefault(true);
    setRoles([]);
  };

  const loadOrganizations = async () => {
    try {
      setLoading(true);
      const data = await organizationService.getLookup();
      setOrganizations(data);
    } catch (error) {
      toast.error(extractApiErrorMessage(error));
    } finally {
      setLoading(false);
    }
  };

  const loadRoles = async (organizationId: number) => {
    try {
      setRolesLoading(true);
      const data = await organizationRoleService.getRoles(organizationId);
      setRoles(data);
    } catch (error) {
      setRoles([]);
      toast.error(extractApiErrorMessage(error));
    } finally {
      setRolesLoading(false);
    }
  };

  useEffect(() => {
    if (!isOpen) {
      return;
    }
    resetForm();
    void loadOrganizations();
  }, [isOpen]);

  const handleOrganizationChange = (value: string) => {
    const parsed = value ? Number(value) : '';
    setSelectedOrganizationId(parsed);
    setSelectedRoleId('');
    setRoles([]);
    if (parsed) {
      void loadRoles(parsed);
    }
  };

  const handleSubmit = async () => {
    if (!user) {
      return;
    }
    if (!selectedOrganizationId) {
      toast.error('انتخاب سازمان مقصد الزامی است.');
      return;
    }

    try {
      setSaving(true);
      const result = await organizationMemberService.assignUserToOrganization(user.id, {
        organizationId: Number(selectedOrganizationId),
        organizationRoleId: selectedRoleId ? Number(selectedRoleId) : null,
        jobTitle: jobTitle.trim() ? jobTitle.trim() : null,
        removeFromOtherOrganizations,
        setAsDefault
      });

      toast.success(result.message || 'عملیات با موفقیت انجام شد.');
      onSaved();
      onClose();
    } catch (error) {
      toast.error(extractApiErrorMessage(error));
    } finally {
      setSaving(false);
    }
  };

  if (!isOpen || !user) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-[130] flex items-start justify-center overflow-y-auto bg-slate-950/55 p-3 backdrop-blur-sm sm:items-center sm:p-4">
      <div className="relative my-2 max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-3xl bg-white p-4 shadow-2xl sm:my-auto sm:p-5 md:p-6">
        <button
          type="button"
          onClick={onClose}
          className="absolute left-4 top-4 rounded-full bg-slate-100 p-2 text-slate-500 transition hover:bg-slate-200"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="flex items-center gap-3 border-b border-slate-100 pb-5">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-700">
            <Building2 className="h-6 w-6" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-slate-900">تخصیص / انتقال سازمان کاربر</h2>
            <p className="mt-1 text-sm text-slate-500">{fullName}</p>
          </div>
        </div>

        <div className="mt-5 space-y-5">
          <div className="rounded-2xl border border-indigo-100 bg-indigo-50 px-4 py-3 text-xs leading-6 text-indigo-800">
            <ShieldCheck className="mb-1 inline h-4 w-4" /> با این عملیات، کاربر همراه با نقش سازمانی انتخاب‌شده به
            سازمان مقصد متصل می‌شود؛ حتی اگر عضو سازمان دیگر (یا سازمان اصلی سالمندیار) باشد.
          </div>

          {currentOrganizations.length > 0 ? (
            <div>
              <label className="mb-2 block text-sm font-medium text-slate-700">سازمان فعلی کاربر</label>
              <div className="flex flex-wrap gap-2">
                {currentOrganizations.map((organization) => (
                  <span
                    key={organization.organizationId}
                    className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-3 py-1 text-xs text-slate-700"
                  >
                    <Building2 className="h-3.5 w-3.5 text-slate-400" />
                    {organization.organizationName}
                    {organization.roleDisplayName ? (
                      <span className="text-slate-400">· {organization.roleDisplayName}</span>
                    ) : null}
                    {organization.isDefault ? (
                      <span className="rounded-full bg-indigo-100 px-1.5 text-[10px] font-medium text-indigo-700">
                        پیش‌فرض
                      </span>
                    ) : null}
                  </span>
                ))}
              </div>
            </div>
          ) : null}

          <div>
            <label className="mb-2 block text-sm font-medium text-slate-700">سازمان مقصد</label>
            <div className="flex items-center gap-2">
              <select
                value={selectedOrganizationId}
                onChange={(event) => handleOrganizationChange(event.target.value)}
                disabled={loading}
                className="w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm text-slate-700 outline-none transition focus:border-indigo-400 focus:ring-4 focus:ring-indigo-50 disabled:opacity-60"
              >
                <option value="">{loading ? 'در حال دریافت...' : 'انتخاب سازمان...'}</option>
                {organizations.map((organization) => (
                  <option key={organization.id} value={organization.id}>
                    {organization.name} {organization.typeTitle ? `- ${organization.typeTitle}` : ''}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => void loadOrganizations()}
                disabled={loading}
                className="rounded-2xl border border-slate-200 p-3 text-slate-500 transition hover:bg-slate-50 disabled:opacity-60"
                title="بروزرسانی فهرست سازمان‌ها"
              >
                <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
              </button>
            </div>
          </div>

          <div>
            <label className="mb-2 block text-sm font-medium text-slate-700">نقش سازمانی (اختیاری)</label>
            <select
              value={selectedRoleId}
              onChange={(event) => setSelectedRoleId(event.target.value ? Number(event.target.value) : '')}
              disabled={!selectedOrganizationId || rolesLoading}
              className="w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm text-slate-700 outline-none transition focus:border-indigo-400 focus:ring-4 focus:ring-indigo-50 disabled:opacity-60"
            >
              <option value="">
                {!selectedOrganizationId
                  ? 'ابتدا سازمان را انتخاب کنید'
                  : rolesLoading
                    ? 'در حال دریافت...'
                    : 'نقش فعلی کاربر (پیش‌فرض)'}
              </option>
              {roles.map((role) => (
                <option key={role.id} value={role.id}>
                  {role.displayName || role.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-2 block text-sm font-medium text-slate-700">عنوان شغلی (اختیاری)</label>
            <input
              value={jobTitle}
              onChange={(event) => setJobTitle(event.target.value)}
              placeholder="مثال: سرپرست شیفت"
              className="w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm text-slate-700 outline-none transition focus:border-indigo-400 focus:ring-4 focus:ring-indigo-50"
            />
          </div>

          <div className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50/70 px-4 py-3">
            <label className="flex items-start gap-3 text-sm text-slate-700">
              <input
                type="checkbox"
                checked={setAsDefault}
                onChange={(event) => setSetAsDefault(event.target.checked)}
                className="mt-1 h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
              />
              <span>
                سازمان مقصد به‌عنوان سازمان پیش‌فرض کاربر تنظیم شود.
              </span>
            </label>
            <label className="flex items-start gap-3 text-sm text-slate-700">
              <input
                type="checkbox"
                checked={removeFromOtherOrganizations}
                onChange={(event) => setRemoveFromOtherOrganizations(event.target.checked)}
                className="mt-1 h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
              />
              <span>
                انتقال کامل: عضویت کاربر از سایر سازمان‌ها حذف شود.
                <span className="mt-1 block text-xs text-rose-600">
                  توجه: مالکیت سازمان‌ها حفظ می‌شود و سازمانی بدون مالک نمی‌ماند.
                </span>
              </span>
            </label>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-3 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="rounded-2xl border border-slate-200 px-5 py-3 text-sm font-medium text-slate-600 transition hover:bg-slate-50"
            >
              انصراف
            </button>
            <button
              type="button"
              onClick={() => void handleSubmit()}
              disabled={saving || !selectedOrganizationId}
              className="rounded-2xl bg-indigo-600 px-5 py-3 text-sm font-bold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {saving ? 'در حال اعمال...' : 'اعمال تخصیص سازمان'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
