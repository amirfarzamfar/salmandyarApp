'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-hot-toast';
import Swal from 'sweetalert2';
import { KeyRound, LogOut, Pencil, Power, Search, ShieldCheck, Trash2, UserCog } from 'lucide-react';
import {
  organizationManagerService,
  organizationRoleService,
  organizationService,
} from '@/services/multi-tenancy';
import {
  OrganizationMemberStatus,
  type OrganizationManagerDetailDto,
  type OrganizationManagerLinkDto,
  type OrganizationManagerListItemDto,
  type UpdateOrganizationManagerProfileDto,
} from '@/types/multi-tenancy';
import { translateRole } from '@/utils/role-translation';
import {
  Badge,
  PageHeader,
  ResponsiveTable,
  SectionCard,
  StateBlock,
  extractApiError,
  type DataColumn,
} from '@/components/multi-tenancy/MtUi';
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

const memberStatusTone: Record<number, 'success' | 'warning' | 'danger' | 'muted'> = {
  [OrganizationMemberStatus.Active]: 'success',
  [OrganizationMemberStatus.Pending]: 'warning',
  [OrganizationMemberStatus.Suspended]: 'danger',
  [OrganizationMemberStatus.Removed]: 'muted',
};

export default function PlatformManagersPage() {
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [organizationId, setOrganizationId] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [roleName, setRoleName] = useState('');
  const [onlyOwners, setOnlyOwners] = useState(false);
  const [detail, setDetail] = useState<OrganizationManagerDetailDto | null>(null);
  const [accessLink, setAccessLink] = useState<OrganizationManagerLinkDto | null>(null);
  const [editManager, setEditManager] = useState<OrganizationManagerListItemDto | null>(null);
  const [editForm, setEditForm] = useState({
    firstName: '',
    lastName: '',
    nationalCode: '',
    phoneNumber: '',
    email: '',
  });

  const orgsQuery = useQuery({
    queryKey: ['platform', 'organizations', 'lookup'],
    queryFn: () => organizationService.getLookup(),
  });

  const managersQuery = useQuery({
    queryKey: ['platform', 'organization-managers', page, search, organizationId, statusFilter, roleName, onlyOwners],
    queryFn: () =>
      organizationManagerService.getManagers({
        pageNumber: page,
        pageSize: 20,
        search: search || undefined,
        organizationId: organizationId ? Number(organizationId) : undefined,
        isActive: statusFilter === '' ? undefined : statusFilter === 'active',
        roleName: roleName || undefined,
        onlyOwners: onlyOwners || undefined,
      }),
  });

  const invalidateDetail = (userId: string) => {
    queryClient.invalidateQueries({ queryKey: ['platform', 'organization-managers'] });
    organizationManagerService
      .getManager(userId)
      .then((fresh) => setDetail(fresh))
      .catch(() => undefined);
  };

  const accountMutation = useMutation({
    mutationFn: ({ userId, isActive }: { userId: string; isActive: boolean }) =>
      organizationManagerService.updateAccountStatus(userId, { isActive }),
    onSuccess: (result) => {
      toast.success(result.isActive ? 'حساب کاربری فعال شد.' : 'حساب کاربری غیرفعال شد.');
      invalidateDetail(result.userId);
    },
    onError: (error) => toast.error(extractApiError(error)),
  });

  const resetPasswordMutation = useMutation({
    mutationFn: ({ userId, newPassword }: { userId: string; newPassword: string }) =>
      organizationManagerService.resetPassword(userId, { newPassword }),
    onSuccess: () => toast.success('رمز عبور با موفقیت تغییر کرد.'),
    onError: (error) => toast.error(extractApiError(error)),
  });

  const forceLogoutMutation = useMutation({
    mutationFn: (userId: string) => organizationManagerService.forceLogout(userId),
    onSuccess: () => toast.success('کاربر به‌صورت اجباری از سیستم خارج شد.'),
    onError: (error) => toast.error(extractApiError(error)),
  });

  const accessMutation = useMutation({
    mutationFn: ({
      userId,
      organizationId: orgId,
      organizationRoleId,
      isOwner,
      directPermissionKeysCsv,
    }: {
      userId: string;
      organizationId: number;
      organizationRoleId?: number | null;
      isOwner?: boolean;
      directPermissionKeysCsv?: string | null;
    }) =>
      organizationManagerService.updateOrganizationAccess(userId, orgId, {
        organizationRoleId,
        isOwner,
        directPermissionKeysCsv,
      }),
    onSuccess: (result) => {
      toast.success('دسترسی سازمانی به‌روزرسانی شد.');
      setAccessLink(null);
      setDetail(result);
      queryClient.invalidateQueries({ queryKey: ['platform', 'organization-managers'] });
    },
    onError: (error) => toast.error(extractApiError(error)),
  });

  const openDetail = async (manager: OrganizationManagerListItemDto) => {
    try {
      setDetail(await organizationManagerService.getManager(manager.userId));
    } catch (error) {
      toast.error(extractApiError(error));
    }
  };

  const updateProfileMutation = useMutation({
    mutationFn: async () => {
      if (!editManager) throw new Error('مدیر انتخاب نشده است.');
      const dto: UpdateOrganizationManagerProfileDto = {
        firstName: editForm.firstName.trim(),
        lastName: editForm.lastName.trim(),
        nationalCode: editForm.nationalCode.trim() || null,
        phoneNumber: editForm.phoneNumber.trim() || null,
        email: editForm.email.trim() || null,
      };
      return organizationManagerService.updateProfile(editManager.userId, dto);
    },
    onSuccess: async (result) => {
      toast.success('اطلاعات مدیر به‌روزرسانی شد.');
      setEditManager(null);
      if (detail?.userId === result.userId) setDetail(result);
      await queryClient.invalidateQueries({ queryKey: ['platform', 'organization-managers'] });
    },
    onError: (error) => toast.error(extractApiError(error)),
  });

  const deleteManagerMutation = useMutation({
    mutationFn: async (manager: OrganizationManagerListItemDto) => {
      const confirmed = await Swal.fire({
        title: 'حذف کامل کاربر',
        html: `آیا از حذف کامل کاربر <b>«${manager.fullName}»</b> مطمئن هستید؟<br/><span style="font-size:12px;color:#64748b">این کاربر و دسترسی‌های سازمانی او به‌طور کامل حذف می‌شود و قابل بازگشت نیست.</span>`,
        icon: 'warning',
        showCancelButton: true,
        confirmButtonText: 'حذف کاربر',
        cancelButtonText: 'انصراف',
        confirmButtonColor: '#dc2626',
      });
      if (!confirmed.isConfirmed) return false;
      await organizationManagerService.remove(manager.userId);
      return true;
    },
    onSuccess: async (removed, manager) => {
      if (!removed) return;
      toast.success('کاربر حذف شد.');
      if (detail?.userId === manager.userId) setDetail(null);
      await queryClient.invalidateQueries({ queryKey: ['platform', 'organization-managers'] });
    },
    onError: (error) => toast.error(extractApiError(error)),
  });

  const openEditManager = (manager: OrganizationManagerListItemDto) => {
    const [firstName, ...rest] = (manager.fullName ?? '').trim().split(' ');
    setEditForm({
      firstName: firstName ?? '',
      lastName: rest.join(' '),
      nationalCode: manager.nationalCode ?? '',
      phoneNumber: manager.phoneNumber ?? '',
      email: manager.email ?? '',
    });
    setEditManager(manager);
  };

  const handleToggleAccount = async (manager: OrganizationManagerListItemDto) => {
    if (manager.isActive) {
      const confirmed = await Swal.fire({
        title: 'غیرفعال‌سازی حساب مدیر',
        text: `آیا از غیرفعال‌سازی حساب «${manager.fullName}» مطمئن هستید؟`,
        icon: 'warning',
        showCancelButton: true,
        confirmButtonText: 'غیرفعال کن',
        cancelButtonText: 'انصراف',
        confirmButtonColor: '#e11d48',
      });
      if (!confirmed.isConfirmed) return;
    }
    accountMutation.mutate({ userId: manager.userId, isActive: !manager.isActive });
  };

  const handleResetPassword = async (manager: OrganizationManagerListItemDto) => {
    const result = await Swal.fire({
      title: 'ریست رمز عبور',
      input: 'password',
      inputLabel: `رمز عبور جدید برای «${manager.fullName}»`,
      inputPlaceholder: 'حداقل ۶ کاراکتر',
      showCancelButton: true,
      confirmButtonText: 'ذخیره',
      cancelButtonText: 'انصراف',
      inputValidator: (value) => (!value || value.length < 6 ? 'رمز باید حداقل ۶ کاراکتر باشد.' : null),
    });

    if (result.isConfirmed && typeof result.value === 'string') {
      resetPasswordMutation.mutate({ userId: manager.userId, newPassword: result.value });
    }
  };

  const handleForceLogout = async (manager: OrganizationManagerListItemDto) => {
    const confirmed = await Swal.fire({
      title: 'خروج اجباری',
      text: `کاربر «${manager.fullName}» از تمام دستگاه‌ها خارج شود؟`,
      icon: 'question',
      showCancelButton: true,
      confirmButtonText: 'خروج اجباری',
      cancelButtonText: 'انصراف',
    });
    if (confirmed.isConfirmed) {
      forceLogoutMutation.mutate(manager.userId);
    }
  };

  const items = managersQuery.data?.items ?? [];

  const columns: DataColumn<OrganizationManagerListItemDto>[] = [
    {
      key: 'name',
      header: 'نام مدیر',
      primary: true,
      cell: (manager) => (
        <button
          type="button"
          onClick={() => openDetail(manager)}
          className="font-medium text-teal-700 hover:underline"
        >
          {manager.fullName}
        </button>
      ),
    },
    {
      key: 'phone',
      header: 'تلفن',
      cell: (manager) => <span className="text-slate-600">{manager.phoneNumber ?? '—'}</span>,
    },
    {
      key: 'email',
      header: 'ایمیل',
      mobileHidden: true,
      cell: (manager) => <span className="text-slate-600">{manager.email ?? '—'}</span>,
    },
    {
      key: 'organizations',
      header: 'سازمان‌ها',
      cell: (manager) => (
        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-700">
          {numberFormat.format(manager.managerOrganizationCount)}
        </span>
      ),
    },
    {
      key: 'roles',
      header: 'نقش سازمانی / سازمان',
      mobileHidden: true,
      cell: (manager) => (
        <div className="flex flex-col gap-1">
          {manager.organizations.slice(0, 2).map((link) => (
            <span key={link.memberId} className="text-xs text-slate-600">
              <Badge tone={link.isOwner ? 'info' : 'default'}>
                {link.isOwner ? 'مالک' : link.roleDisplayName ?? 'مدیر'}
              </Badge>
              <span className="text-slate-400"> {link.organizationName}</span>
            </span>
          ))}
          {manager.organizations.length > 2 ? (
            <span className="text-xs text-slate-400">+{manager.organizations.length - 2}</span>
          ) : null}
        </div>
      ),
    },
    {
      key: 'status',
      header: 'وضعیت حساب',
      cell: (manager) => (
        <div className="flex flex-wrap items-center gap-1">
          <Badge tone={manager.isActive ? 'success' : 'muted'}>
            {manager.isActive ? 'فعال' : 'غیرفعال'}
          </Badge>
          {manager.isLocked ? <Badge tone="danger">قفل‌شده</Badge> : null}
        </div>
      ),
    },
    {
      key: 'lastLogin',
      header: 'آخرین ورود',
      mobileHidden: true,
      cell: (manager) => (
        <span className="text-xs text-slate-500">
          {manager.lastLoginDate ? new Date(manager.lastLoginDate).toLocaleDateString('fa-IR') : '—'}
        </span>
      ),
    },
  ];

  return (
    <div className="mx-auto max-w-6xl px-4 py-6">
      <PageHeader
        icon={UserCog}
        title="مدیران سازمان‌ها"
        description="کنترل حساب کاربری و دسترسی مدیران و مالکان سازمان‌ها"
      />

      <SectionCard className="mb-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="relative">
            <Search className="absolute right-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              className={`${inputClass} pr-9`}
              placeholder="جستجوی نام / کد ملی / ایمیل…"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
            />
          </div>
          <select
            className={inputClass}
            value={organizationId}
            onChange={(e) => {
              setOrganizationId(e.target.value);
              setPage(1);
            }}
          >
            <option value="">همه سازمان‌ها</option>
            {(orgsQuery.data ?? []).map((org) => (
              <option key={org.id} value={org.id}>
                {org.name}
              </option>
            ))}
          </select>
          <select
            className={inputClass}
            value={roleName}
            onChange={(e) => {
              setRoleName(e.target.value);
              setPage(1);
            }}
          >
            <option value="">همه نقش‌ها</option>
            <option value="OrganizationOwner">مالکان سازمان</option>
            <option value="OrganizationAdmin">مدیران سازمان</option>
          </select>
          <div className="flex items-center gap-3">
            <select
              className={inputClass}
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
            >
              <option value="">همه وضعیت‌ها</option>
              <option value="active">فعال</option>
              <option value="inactive">غیرفعال</option>
            </select>
            <label className="flex shrink-0 items-center gap-1.5 text-xs text-slate-600">
              <input
                type="checkbox"
                checked={onlyOwners}
                onChange={(e) => {
                  setOnlyOwners(e.target.checked);
                  setPage(1);
                }}
              />
              فقط مالکان
            </label>
          </div>
        </div>
      </SectionCard>

      <SectionCard
        title="فهرست مدیران و ادمین‌ها"
        description={`${numberFormat.format(managersQuery.data?.totalCount ?? 0)} مدیر`}
      >
        <StateBlock
          loading={managersQuery.isLoading}
          error={managersQuery.error ? extractApiError(managersQuery.error) : null}
          onRetry={() => managersQuery.refetch()}
          empty={items.length === 0}
          emptyText="مدیری یافت نشد."
        >
          <ResponsiveTable
            columns={columns}
            rows={items}
            rowKey={(manager) => manager.userId}
            emptyText="مدیری یافت نشد."
            renderActions={(manager) => (
              <>
                <Button
                  variant={manager.isActive ? 'outline' : 'primary'}
                  size="sm"
                  onClick={() => handleToggleAccount(manager)}
                  disabled={accountMutation.isPending}
                >
                  <Power className="h-3.5 w-3.5" />
                  {manager.isActive ? 'غیرفعال' : 'فعال‌سازی'}
                </Button>
                <Button variant="ghost" size="sm" onClick={() => openEditManager(manager)}>
                  <Pencil className="h-3.5 w-3.5" />
                  ویرایش
                </Button>
                <Button variant="ghost" size="sm" onClick={() => openDetail(manager)}>
                  <ShieldCheck className="h-3.5 w-3.5" />
                  جزئیات
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  className="text-rose-600 hover:bg-rose-50"
                  onClick={() => deleteManagerMutation.mutate(manager)}
                  disabled={deleteManagerMutation.isPending}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  حذف
                </Button>
              </>
            )}
          />

          {managersQuery.data && managersQuery.data.totalPages > 1 ? (
            <div className="mt-4 flex items-center justify-center gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={!managersQuery.data.hasPreviousPage}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                قبلی
              </Button>
              <span className="text-xs text-slate-500">
                صفحه {numberFormat.format(managersQuery.data.pageNumber)} از{' '}
                {numberFormat.format(managersQuery.data.totalPages)}
              </span>
              <Button
                variant="outline"
                size="sm"
                disabled={!managersQuery.data.hasNextPage}
                onClick={() => setPage((p) => p + 1)}
              >
                بعدی
              </Button>
            </div>
          ) : null}
        </StateBlock>
      </SectionCard>

      {/* دیالوگ جزئیات و کنترل مدیر */}
      <Dialog open={!!detail} onOpenChange={(open) => !open && setDetail(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{detail?.fullName}</DialogTitle>
            <DialogDescription>کنترل حساب کاربری و دسترسی‌های سازمانی مدیر</DialogDescription>
          </DialogHeader>

          {detail ? (
            <div className="space-y-4 text-sm">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                <Info label="کد ملی" value={detail.nationalCode ?? '—'} />
                <Info label="تلفن" value={detail.phoneNumber ?? '—'} />
                <Info label="ایمیل" value={detail.email ?? '—'} />
                <Info label="وضعیت حساب" value={detail.isActive ? 'فعال' : 'غیرفعال'} />
                <Info label="نقش‌های هویتی" value={detail.identityRoles.map(translateRole).join('، ') || '—'} />
                <Info
                  label="آخرین ورود"
                  value={detail.lastLoginDate ? new Date(detail.lastLoginDate).toLocaleDateString('fa-IR') : '—'}
                />
              </div>

              <div className="flex flex-wrap gap-2 rounded-lg bg-slate-50 p-3">
                <Button
                  variant={detail.isActive ? 'outline' : 'primary'}
                  size="sm"
                  onClick={() => handleToggleAccount(detail)}
                  disabled={accountMutation.isPending}
                >
                  <Power className="h-3.5 w-3.5" />
                  {detail.isActive ? 'غیرفعال‌سازی حساب' : 'فعال‌سازی حساب'}
                </Button>
                <Button variant="outline" size="sm" onClick={() => handleResetPassword(detail)}>
                  <KeyRound className="h-3.5 w-3.5" />
                  ریست رمز عبور
                </Button>
                <Button variant="outline" size="sm" onClick={() => handleForceLogout(detail)}>
                  <LogOut className="h-3.5 w-3.5" />
                  خروج اجباری
                </Button>
              </div>

              <div>
                <p className="mb-2 font-medium text-slate-700">دسترسی‌های سازمانی</p>
                <div className="space-y-2">
                  {detail.organizations.map((link) => (
                    <div key={link.memberId} className="rounded-lg border border-slate-100 bg-slate-50 px-3 py-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="text-sm font-medium text-slate-800">{link.organizationName}</p>
                          <p className="text-[11px] text-slate-400">
                            {link.organizationTypeTitle}
                            {link.jobTitle ? ` — ${link.jobTitle}` : ''}
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-1">
                          {link.isOwner ? <Badge tone="info">مالک سازمان</Badge> : null}
                          <Badge tone="default">{link.roleDisplayName ?? link.roleName ?? 'بدون نقش'}</Badge>
                          <Badge tone={memberStatusTone[link.status] ?? 'muted'}>{link.statusTitle}</Badge>
                          <Button variant="ghost" size="sm" onClick={() => setAccessLink(link)}>
                            <ShieldCheck className="h-3.5 w-3.5" />
                            ویرایش دسترسی
                          </Button>
                        </div>
                      </div>
                      {link.permissions.length > 0 ? (
                        <p className="mt-1.5 text-[11px] text-slate-500">
                          مجوزهای مستقیم: {numberFormat.format(link.permissions.length)} مورد
                        </p>
                      ) : null}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>

      {/* دیالوگ ویرایش دسترسی سازمانی */}
      {accessLink && detail ? (
        <AccessEditorDialog
          link={accessLink}
          submitting={accessMutation.isPending}
          onClose={() => setAccessLink(null)}
          onSubmit={(payload) =>
            accessMutation.mutate({ userId: detail.userId, organizationId: accessLink.organizationId, ...payload })
          }
        />
      ) : null}

      {/* دیالوگ ویرایش اطلاعات مدیر */}
      <Dialog open={!!editManager} onOpenChange={(open) => !open && setEditManager(null)}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-slate-600">
                <Pencil className="h-4 w-4" />
              </span>
              ویرایش اطلاعات مدیر
            </DialogTitle>
            <DialogDescription>
              اطلاعات پروفایل کاربر
              {editManager ? <span className="font-semibold text-slate-600"> «{editManager.fullName}»</span> : null} را
              به‌روزرسانی کنید.
            </DialogDescription>
          </DialogHeader>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="text-sm">
              نام *
              <input
                className={inputClass}
                value={editForm.firstName}
                onChange={(e) => setEditForm({ ...editForm, firstName: e.target.value })}
              />
            </label>
            <label className="text-sm">
              نام خانوادگی *
              <input
                className={inputClass}
                value={editForm.lastName}
                onChange={(e) => setEditForm({ ...editForm, lastName: e.target.value })}
              />
            </label>
            <label className="text-sm">
              کد ملی
              <input
                className={inputClass}
                value={editForm.nationalCode}
                onChange={(e) => setEditForm({ ...editForm, nationalCode: e.target.value })}
              />
            </label>
            <label className="text-sm">
              شماره موبایل
              <input
                className={inputClass}
                value={editForm.phoneNumber}
                onChange={(e) => setEditForm({ ...editForm, phoneNumber: e.target.value })}
              />
            </label>
            <label className="text-sm sm:col-span-2">
              ایمیل
              <input
                className={inputClass}
                value={editForm.email}
                onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
              />
            </label>
          </div>

          <DialogFooter>
            <Button variant="ghost" onClick={() => setEditManager(null)} disabled={updateProfileMutation.isPending}>
              انصراف
            </Button>
            <Button
              onClick={() => updateProfileMutation.mutate()}
              disabled={updateProfileMutation.isPending || !editForm.firstName.trim()}
            >
              {updateProfileMutation.isPending ? 'در حال ذخیره…' : 'ذخیره تغییرات'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function AccessEditorDialog({
  link,
  submitting,
  onClose,
  onSubmit,
}: {
  link: OrganizationManagerLinkDto;
  submitting: boolean;
  onClose: () => void;
  onSubmit: (payload: {
    organizationRoleId?: number | null;
    isOwner?: boolean;
    directPermissionKeysCsv?: string | null;
  }) => void;
}) {
  const [roleId, setRoleId] = useState<string>(link.organizationRoleId ? String(link.organizationRoleId) : '');
  const [isOwner, setIsOwner] = useState<boolean>(link.isOwner);
  const [selectedPermissions, setSelectedPermissions] = useState<string[]>(link.permissions ?? []);

  const rolesQuery = useQuery({
    queryKey: ['platform', 'organizations', link.organizationId, 'roles'],
    queryFn: () => organizationRoleService.getRoles(link.organizationId),
  });

  const catalogQuery = useQuery({
    queryKey: ['platform', 'permissions', 'catalog'],
    queryFn: () => organizationRoleService.getPermissionCatalog(),
  });

  const togglePermission = (key: string) => {
    setSelectedPermissions((prev) =>
      prev.includes(key) ? prev.filter((p) => p !== key) : [...prev, key]
    );
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>ویرایش دسترسی سازمانی</DialogTitle>
          <DialogDescription>
            {link.organizationName} — تنظیم نقش، مالکیت و مجوزهای مستقیم برای این کاربر
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 text-sm">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs text-slate-500">نقش سازمانی</label>
              <select
                className={inputClass}
                value={roleId}
                onChange={(e) => setRoleId(e.target.value)}
                disabled={rolesQuery.isLoading}
              >
                <option value="">— انتخاب نقش —</option>
                {(rolesQuery.data ?? [])
                  .filter((role) => role.isActive)
                  .map((role) => (
                    <option key={role.id} value={role.id}>
                      {role.displayName}
                    </option>
                  ))}
              </select>
            </div>
            <div className="flex items-end">
              <label className="flex items-center gap-2 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={isOwner}
                  disabled={link.isOwner}
                  onChange={(e) => setIsOwner(e.target.checked)}
                />
                مالک سازمان
                {link.isOwner ? <span className="text-[11px] text-slate-400">(قابل لغو نیست)</span> : null}
              </label>
            </div>
          </div>

          <div>
            <p className="mb-1.5 text-xs text-slate-500">مجوزهای مستقیم (فراتر از نقش)</p>
            <StateBlock
              loading={catalogQuery.isLoading}
              error={catalogQuery.error ? extractApiError(catalogQuery.error) : null}
              onRetry={() => catalogQuery.refetch()}
            >
              <div className="max-h-64 space-y-3 overflow-y-auto rounded-lg border border-slate-100 p-3">
                {(catalogQuery.data?.groups ?? []).map((group) => (
                  <div key={group.group}>
                    <p className="mb-1 text-xs font-medium text-slate-600">{group.displayName}</p>
                    <div className="grid grid-cols-1 gap-1 sm:grid-cols-2">
                      {group.permissions.map((permission) => (
                        <label key={permission.key} className="flex items-center gap-1.5 text-xs text-slate-600">
                          <input
                            type="checkbox"
                            checked={selectedPermissions.includes(permission.key)}
                            onChange={() => togglePermission(permission.key)}
                          />
                          {permission.displayName}
                        </label>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </StateBlock>
          </div>
        </div>

        <DialogFooter>
          <Button variant="ghost" onClick={onClose} disabled={submitting}>
            انصراف
          </Button>
          <Button
            onClick={() =>
              onSubmit({
                organizationRoleId: roleId ? Number(roleId) : undefined,
                isOwner,
                directPermissionKeysCsv: selectedPermissions.join(','),
              })
            }
            disabled={submitting}
          >
            ذخیره دسترسی
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg bg-slate-50 px-3 py-2">
      <div className="text-[11px] text-slate-400">{label}</div>
      <div className="text-sm text-slate-800">{value}</div>
    </div>
  );
}
