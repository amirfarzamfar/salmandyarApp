'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-hot-toast';
import Swal from 'sweetalert2';
import { Pencil, Plus, RefreshCcw, ShieldCheck, Trash2 } from 'lucide-react';
import { organizationRoleService } from '@/services/multi-tenancy';
import { type UpsertOrganizationRoleDto } from '@/types/multi-tenancy';
import { useUser } from '@/components/auth/UserContext';
import { PageHeader, SectionCard, StateBlock, extractApiError } from '@/components/multi-tenancy/MtUi';
import { Button } from '@/components/ui/Button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

const numberFormat = new Intl.NumberFormat('fa-IR');

const inputClass =
  'w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-teal-500 focus:outline-none focus:ring-1 focus:ring-teal-500';

const emptyRole: UpsertOrganizationRoleDto = {
  name: '',
  displayName: '',
  description: '',
  isDefault: false,
  isActive: true,
  sortOrder: 0,
  permissions: [],
};

export default function OrganizationRolesPage() {
  const { user } = useUser();
  const orgId = user?.organizationId ?? null;
  const queryClient = useQueryClient();

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingRoleId, setEditingRoleId] = useState<number | null>(null);
  const [form, setForm] = useState<UpsertOrganizationRoleDto>(emptyRole);

  const rolesQuery = useQuery({
    queryKey: ['organization', orgId, 'roles'],
    queryFn: () => organizationRoleService.getRoles(orgId as number),
    enabled: !!orgId,
  });

  const catalogQuery = useQuery({
    queryKey: ['organization', 'permission-catalog'],
    queryFn: () => organizationRoleService.getPermissionCatalog(),
    staleTime: 10 * 60 * 1000,
  });

  const saveMutation = useMutation({
    mutationFn: () => {
      const payload: UpsertOrganizationRoleDto = {
        ...form,
        displayName: form.displayName || form.name,
        description: form.description || null,
      };
      return editingRoleId
        ? organizationRoleService.updateRole(orgId as number, editingRoleId, payload)
        : organizationRoleService.createRole(orgId as number, payload);
    },
    onSuccess: async () => {
      toast.success(editingRoleId ? 'نقش به‌روزرسانی شد.' : 'نقش ایجاد شد.');
      setDialogOpen(false);
      setEditingRoleId(null);
      setForm(emptyRole);
      await queryClient.invalidateQueries({ queryKey: ['organization', orgId, 'roles'] });
    },
    onError: (error) => toast.error(extractApiError(error)),
  });

  const deleteMutation = useMutation({
    mutationFn: (roleId: number) => organizationRoleService.deleteRole(orgId as number, roleId),
    onSuccess: async () => {
      toast.success('نقش حذف شد.');
      await queryClient.invalidateQueries({ queryKey: ['organization', orgId, 'roles'] });
    },
    onError: (error) => toast.error(extractApiError(error)),
  });

  const openCreate = () => {
    setEditingRoleId(null);
    setForm(emptyRole);
    setDialogOpen(true);
  };

  const togglePermission = (key: string) => {
    const current = form.permissions ?? [];
    setForm({
      ...form,
      permissions: current.includes(key) ? current.filter((k) => k !== key) : [...current, key],
    });
  };

  const confirmDelete = async (roleId: number, name: string) => {
    const result = await Swal.fire({
      title: 'حذف نقش',
      text: `آیا از حذف نقش «${name}» مطمئن هستید؟`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'حذف',
      cancelButtonText: 'انصراف',
      confirmButtonColor: '#e11d48',
    });
    if (result.isConfirmed) deleteMutation.mutate(roleId);
  };

  const roles = rolesQuery.data ?? [];
  const catalog = catalogQuery.data?.groups ?? [];

  return (
    <div className="mx-auto max-w-6xl px-4 py-6">
      <PageHeader
        icon={ShieldCheck}
        title="نقش‌ها و دسترسی‌ها"
        description="تعریف نقش‌های سازمانی و تخصیص مجوزها (RBAC/PBAC)"
        actions={
          <>
            <Button variant="outline" size="sm" onClick={() => rolesQuery.refetch()}>
              <RefreshCcw className="h-4 w-4" />
              به‌روزرسانی
            </Button>
            <Button size="sm" onClick={openCreate}>
              <Plus className="h-4 w-4" />
              نقش جدید
            </Button>
          </>
        }
      />

      <SectionCard title="نقش‌های سازمان" description={`${numberFormat.format(roles.length)} نقش`}>
        <StateBlock
          loading={rolesQuery.isLoading}
          error={rolesQuery.error ? extractApiError(rolesQuery.error) : null}
          onRetry={() => rolesQuery.refetch()}
          empty={roles.length === 0}
          emptyText="نقشی ثبت نشده است."
        >
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {roles.map((role) => (
              <div key={role.id} className="rounded-xl border border-slate-200 p-4">
                <div className="flex items-start justify-between">
                  <div>
                    <h3 className="font-semibold text-slate-800">{role.displayName}</h3>
                    <p className="text-xs text-slate-400">{role.name}</p>
                  </div>
                  <div className="flex flex-col items-end gap-1">
                    {role.isSystem ? (
                      <span className="rounded-full bg-sky-100 px-2 py-0.5 text-[11px] text-sky-700">سیستمی</span>
                    ) : null}
                    {role.isDefault ? (
                      <span className="rounded-full bg-teal-100 px-2 py-0.5 text-[11px] text-teal-700">پیش‌فرض</span>
                    ) : null}
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] ${
                        role.isActive ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-200 text-slate-600'
                      }`}
                    >
                      {role.isActive ? 'فعال' : 'غیرفعال'}
                    </span>
                  </div>
                </div>

                <p className="mt-2 text-xs text-slate-500">
                  تعداد اعضا: {numberFormat.format(role.memberCount)} — تعداد مجوزها: {numberFormat.format(role.permissions.length)}
                </p>

                <div className="mt-3 flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setEditingRoleId(role.id);
                      setForm({
                        name: role.name,
                        displayName: role.displayName,
                        description: role.description ?? '',
                        isDefault: role.isDefault,
                        isActive: role.isActive,
                        sortOrder: role.sortOrder,
                        permissions: role.permissions,
                      });
                      setDialogOpen(true);
                    }}
                  >
                    <Pencil className="h-4 w-4" />
                    ویرایش
                  </Button>
                  {!role.isSystem ? (
                    <Button variant="danger" size="sm" onClick={() => confirmDelete(role.id, role.displayName)}>
                      <Trash2 className="h-4 w-4" />
                      حذف
                    </Button>
                  ) : null}
                </div>
              </div>
            ))}
          </div>
        </StateBlock>
      </SectionCard>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle>{editingRoleId ? 'ویرایش نقش' : 'نقش جدید'}</DialogTitle>
            <DialogDescription>نام نقش و مجوزهای آن را مشخص کنید.</DialogDescription>
          </DialogHeader>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <label className="text-sm">
              نام فنی *
              <input
                className={inputClass}
                value={form.name}
                disabled={!!editingRoleId}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="مثال: supervisor"
              />
            </label>
            <label className="text-sm">
              نام نمایشی
              <input
                className={inputClass}
                value={form.displayName ?? ''}
                onChange={(e) => setForm({ ...form, displayName: e.target.value })}
              />
            </label>
            <label className="text-sm">
              ترتیب نمایش
              <input
                type="number"
                className={inputClass}
                value={form.sortOrder}
                onChange={(e) => setForm({ ...form, sortOrder: Number(e.target.value) })}
              />
            </label>
            <label className="text-sm sm:col-span-3">
              توضیحات
              <textarea
                className={inputClass}
                rows={2}
                value={form.description ?? ''}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
              />
            </label>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={form.isActive}
                onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
              />
              فعال
            </label>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={form.isDefault}
                onChange={(e) => setForm({ ...form, isDefault: e.target.checked })}
              />
              نقش پیش‌فرض اعضای جدید
            </label>
          </div>

          <div className="mt-2">
            <p className="mb-2 text-sm font-medium text-slate-700">مجوزها</p>
            {catalog.length === 0 ? (
              <p className="text-sm text-slate-400">کاتالوگ مجوزها در دسترس نیست.</p>
            ) : (
              <div className="max-h-72 space-y-3 overflow-y-auto rounded-xl border border-slate-100 p-3">
                {catalog.map((group) => (
                  <div key={group.group}>
                    <p className="mb-1 text-xs font-semibold text-slate-500">{group.displayName}</p>
                    <div className="grid grid-cols-1 gap-1 sm:grid-cols-2 lg:grid-cols-3">
                      {group.permissions.map((permission) => (
                        <label
                          key={permission.key}
                          className="flex items-center gap-2 rounded-lg px-2 py-1 text-xs text-slate-600 hover:bg-slate-50"
                        >
                          <input
                            type="checkbox"
                            checked={(form.permissions ?? []).includes(permission.key)}
                            onChange={() => togglePermission(permission.key)}
                          />
                          {permission.displayName}
                        </label>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <DialogFooter>
            <Button variant="ghost" onClick={() => setDialogOpen(false)}>
              انصراف
            </Button>
            <Button
              onClick={() => saveMutation.mutate()}
              disabled={saveMutation.isPending || !form.name.trim()}
            >
              {saveMutation.isPending ? 'در حال ذخیره…' : 'ذخیره'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
