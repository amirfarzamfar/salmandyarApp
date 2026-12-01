'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-hot-toast';
import Swal from 'sweetalert2';
import { Mail, RefreshCcw, Search, Trash2, UserPlus, Users } from 'lucide-react';
import { organizationMemberService, organizationRoleService } from '@/services/multi-tenancy';
import {
  MEMBER_STATUS_TITLES,
  OrganizationMemberStatus,
  type AddOrganizationMemberDto,
  type OrganizationMemberDto,
} from '@/types/multi-tenancy';
import { useUser } from '@/components/auth/UserContext';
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

const emptyAddForm: AddOrganizationMemberDto = {
  identifier: '',
  fullName: '',
  jobTitle: '',
  organizationRoleId: null,
  department: '',
  employeeCode: '',
  setAsDefault: false,
  sendInvitationIfNotFound: true,
  password: null,
  userId: null,
};

export default function OrganizationMembersPage() {
  const { user } = useUser();
  const orgId = user?.organizationId ?? null;
  const queryClient = useQueryClient();

  const [tab, setTab] = useState<'members' | 'invitations'>('members');
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [form, setForm] = useState<AddOrganizationMemberDto>(emptyAddForm);
  const [roleDialogOpen, setRoleDialogOpen] = useState(false);
  const [roleEditMember, setRoleEditMember] = useState<OrganizationMemberDto | null>(null);
  const [roleEditValue, setRoleEditValue] = useState<string>('');

  const membersQuery = useQuery({
    queryKey: ['organization', orgId, 'members', page, search, statusFilter],
    queryFn: () =>
      organizationMemberService.getPaged(orgId as number, {
        pageNumber: page,
        pageSize: 20,
        search: search || undefined,
        status: statusFilter ? (Number(statusFilter) as OrganizationMemberStatus) : undefined,
      }),
    enabled: !!orgId,
  });

  const invitationsQuery = useQuery({
    queryKey: ['organization', orgId, 'invitations', page],
    queryFn: () => organizationMemberService.getInvitations(orgId as number, { pageNumber: page, pageSize: 20 }),
    enabled: !!orgId && tab === 'invitations',
  });

  const rolesQuery = useQuery({
    queryKey: ['organization', orgId, 'roles'],
    queryFn: () => organizationRoleService.getRoles(orgId as number),
    enabled: !!orgId,
  });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['organization', orgId, 'members'] });
    queryClient.invalidateQueries({ queryKey: ['organization', orgId, 'invitations'] });
  };

  const addMutation = useMutation({
    mutationFn: () => {
      const payload: AddOrganizationMemberDto = {
        ...form,
        identifier: form.identifier?.trim() || null,
        fullName: form.fullName?.trim() || null,
        jobTitle: form.jobTitle?.trim() || null,
        department: form.department?.trim() || null,
        employeeCode: form.employeeCode?.trim() || null,
        organizationRoleId: form.organizationRoleId ?? null,
      };
      return organizationMemberService.add(orgId as number, payload);
    },
    onSuccess: async (result) => {
      toast.success(result.message || 'عضو افزوده شد.');
      setDialogOpen(false);
      setForm(emptyAddForm);
      await invalidate();
    },
    onError: (error) => toast.error(extractApiError(error)),
  });

  const statusMutation = useMutation({
    mutationFn: ({ memberId, isActive }: { memberId: number; isActive: boolean }) =>
      organizationMemberService.setStatus(orgId as number, memberId, isActive),
    onSuccess: async () => {
      toast.success('وضعیت عضو به‌روزرسانی شد.');
      await invalidate();
    },
    onError: (error) => toast.error(extractApiError(error)),
  });

  const removeMutation = useMutation({
    mutationFn: (memberId: number) => organizationMemberService.remove(orgId as number, memberId),
    onSuccess: async () => {
      toast.success('عضو حذف شد.');
      await invalidate();
    },
    onError: (error) => toast.error(extractApiError(error)),
  });

  const updateRoleMutation = useMutation({
    mutationFn: ({ memberId, organizationRoleId }: { memberId: number; organizationRoleId: number }) =>
      organizationMemberService.update(orgId as number, memberId, { organizationRoleId }),
    onSuccess: async () => {
      toast.success('نقش عضو به‌روزرسانی شد.');
      setRoleDialogOpen(false);
      setRoleEditMember(null);
      await invalidate();
    },
    onError: (error) => toast.error(extractApiError(error)),
  });

  const revokeMutation = useMutation({
    mutationFn: (invitationId: number) => organizationMemberService.revokeInvitation(orgId as number, invitationId),
    onSuccess: async () => {
      toast.success('دعوت‌نامه لغو شد.');
      await invalidate();
    },
    onError: (error) => toast.error(extractApiError(error)),
  });

  const confirmRemove = async (member: OrganizationMemberDto) => {
    const result = await Swal.fire({
      title: 'حذف عضو',
      text: `آیا از حذف «${member.fullName}» از سازمان مطمئن هستید؟`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'حذف',
      cancelButtonText: 'انصراف',
      confirmButtonColor: '#e11d48',
    });
    if (result.isConfirmed) removeMutation.mutate(member.id);
  };

  const openRoleDialog = (member: OrganizationMemberDto) => {
    setRoleEditMember(member);
    setRoleEditValue(member.organizationRoleId ? String(member.organizationRoleId) : '');
    setRoleDialogOpen(true);
  };

  const members = membersQuery.data?.items ?? [];
  const invitations = invitationsQuery.data?.items ?? [];

  const statusTone = (status: OrganizationMemberStatus): 'success' | 'warning' | 'muted' =>
    status === OrganizationMemberStatus.Active
      ? 'success'
      : status === OrganizationMemberStatus.Pending
        ? 'warning'
        : 'muted';

  const memberColumns: DataColumn<OrganizationMemberDto>[] = [
    {
      key: 'name',
      header: 'نام',
      primary: true,
      cell: (member) => (
        <div>
          <div className="flex items-center gap-2">
            <span className="font-semibold text-slate-800">{member.fullName}</span>
            {member.isOwner ? <Badge tone="info">مالک</Badge> : null}
          </div>
          <div className="text-[11px] text-slate-400">{member.email ?? member.phoneNumber ?? '—'}</div>
        </div>
      ),
    },
    {
      key: 'role',
      header: 'نقش',
      cell: (member) => (
        <span className="text-slate-600">{member.roleDisplayName ?? member.roleName ?? '—'}</span>
      ),
    },
    {
      key: 'jobTitle',
      header: 'عنوان شغلی',
      mobileHidden: true,
      cell: (member) => <span className="text-slate-600">{member.jobTitle ?? '—'}</span>,
    },
    {
      key: 'phone',
      header: 'تلفن',
      mobileHidden: true,
      cell: (member) => <span className="text-slate-600" dir="ltr">{member.phoneNumber ?? '—'}</span>,
    },
    {
      key: 'status',
      header: 'وضعیت',
      cell: (member) => <Badge tone={statusTone(member.status)}>{member.statusTitle}</Badge>,
    },
  ];

  const renderMemberActions = (member: OrganizationMemberDto) => (
    <>
      <Button
        variant="ghost"
        size="sm"
        disabled={member.status === OrganizationMemberStatus.Active}
        onClick={() => statusMutation.mutate({ memberId: member.id, isActive: true })}
      >
        فعال‌سازی
      </Button>
      <Button
        variant="ghost"
        size="sm"
        disabled={member.status !== OrganizationMemberStatus.Active || member.isOwner}
        onClick={() => statusMutation.mutate({ memberId: member.id, isActive: false })}
      >
        تعلیق
      </Button>
      <Button variant="ghost" size="sm" disabled={member.isOwner} onClick={() => openRoleDialog(member)}>
        ویرایش نقش
      </Button>
      <button
        type="button"
        title="حذف"
        disabled={member.isOwner}
        className="rounded-md p-1.5 text-rose-600 transition-colors hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-40"
        onClick={() => confirmRemove(member)}
      >
        <Trash2 className="h-4 w-4" />
      </button>
    </>
  );

  const invitationColumns: DataColumn<(typeof invitations)[number]>[] = [
    {
      key: 'identifier',
      header: 'شناسه/نام',
      primary: true,
      cell: (invitation) => (
        <div>
          <div className="font-semibold text-slate-800">{invitation.fullName ?? '—'}</div>
          <div className="text-[11px] text-slate-400">{invitation.identifier}</div>
        </div>
      ),
    },
    {
      key: 'role',
      header: 'نقش',
      cell: (invitation) => <span className="text-slate-600">{invitation.roleDisplayName ?? '—'}</span>,
    },
    {
      key: 'status',
      header: 'وضعیت',
      cell: (invitation) => <Badge tone="default">{invitation.statusTitle}</Badge>,
    },
    {
      key: 'expiresAt',
      header: 'انقضا',
      cell: (invitation) => (
        <span className="text-xs text-slate-500">
          {new Date(invitation.expiresAt).toLocaleDateString('fa-IR')}
        </span>
      ),
    },
  ];

  const renderInvitationActions = (invitation: (typeof invitations)[number]) =>
    invitation.status === 0 ? (
      <Button variant="ghost" size="sm" onClick={() => revokeMutation.mutate(invitation.id)}>
        لغو
      </Button>
    ) : (
      <span className="text-xs text-slate-400">—</span>
    );

  return (
    <div className="mx-auto max-w-6xl px-4 py-6">
      <PageHeader
        icon={Users}
        title="اعضای سازمان"
        description="مدیریت اعضا، نقش‌ها و دعوت‌نامه‌های سازمان فعال"
        actions={
          <>
            <Button variant="outline" size="sm" onClick={() => (tab === 'members' ? membersQuery.refetch() : invitationsQuery.refetch())}>
              <RefreshCcw className="h-4 w-4" />
              به‌روزرسانی
            </Button>
            <Button size="sm" onClick={() => setDialogOpen(true)}>
              <UserPlus className="h-4 w-4" />
              افزودن عضو
            </Button>
          </>
        }
      />

      <div className="mb-4 flex gap-2 border-b border-slate-100">
        <button
          type="button"
          onClick={() => {
            setTab('members');
            setPage(1);
          }}
          className={`-mb-px border-b-2 px-4 py-2 text-sm ${
            tab === 'members' ? 'border-teal-600 text-teal-700' : 'border-transparent text-slate-500'
          }`}
        >
          اعضا
        </button>
        <button
          type="button"
          onClick={() => {
            setTab('invitations');
            setPage(1);
          }}
          className={`-mb-px border-b-2 px-4 py-2 text-sm ${
            tab === 'invitations' ? 'border-teal-600 text-teal-700' : 'border-transparent text-slate-500'
          }`}
        >
          دعوت‌نامه‌ها
        </button>
      </div>

      {tab === 'members' ? (
        <SectionCard
          title="فهرست اعضا"
          description={`${numberFormat.format(membersQuery.data?.totalCount ?? 0)} عضو`}
          actions={
            <div className="flex flex-wrap gap-2">
              <div className="relative">
                <Search className="absolute right-3 top-2.5 h-4 w-4 text-slate-400" />
                <input
                  className={`${inputClass} w-52 pr-9`}
                  placeholder="جستجو…"
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(1);
                  }}
                />
              </div>
              <select
                className={`${inputClass} w-44`}
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setPage(1);
                }}
              >
                <option value="">همه وضعیت‌ها</option>
                {Object.entries(MEMBER_STATUS_TITLES).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
          }
        >
          <StateBlock
            loading={membersQuery.isLoading}
            error={membersQuery.error ? extractApiError(membersQuery.error) : null}
            onRetry={() => membersQuery.refetch()}
            empty={members.length === 0}
            emptyText="عضوی یافت نشد."
          >
            <ResponsiveTable
              columns={memberColumns}
              rows={members}
              rowKey={(member) => member.id}
              renderActions={renderMemberActions}
              emptyText="عضوی یافت نشد."
            />

            {membersQuery.data && membersQuery.data.totalPages > 1 ? (
              <Pager
                page={membersQuery.data.pageNumber}
                totalPages={membersQuery.data.totalPages}
                hasPrev={membersQuery.data.hasPreviousPage}
                hasNext={membersQuery.data.hasNextPage}
                onChange={setPage}
              />
            ) : null}
          </StateBlock>
        </SectionCard>
      ) : (
        <SectionCard
          title="دعوت‌نامه‌ها"
          description={`${numberFormat.format(invitationsQuery.data?.totalCount ?? 0)} دعوت‌نامه`}
        >
          <StateBlock
            loading={invitationsQuery.isLoading}
            error={invitationsQuery.error ? extractApiError(invitationsQuery.error) : null}
            onRetry={() => invitationsQuery.refetch()}
            empty={invitations.length === 0}
            emptyText="دعوت‌نامه‌ای ثبت نشده است."
          >
            <ResponsiveTable
              columns={invitationColumns}
              rows={invitations}
              rowKey={(invitation) => invitation.id}
              renderActions={renderInvitationActions}
              emptyText="دعوت‌نامه‌ای ثبت نشده است."
            />

            {invitationsQuery.data && invitationsQuery.data.totalPages > 1 ? (
              <Pager
                page={invitationsQuery.data.pageNumber}
                totalPages={invitationsQuery.data.totalPages}
                hasPrev={invitationsQuery.data.hasPreviousPage}
                hasNext={invitationsQuery.data.hasNextPage}
                onChange={setPage}
              />
            ) : null}
          </StateBlock>
        </SectionCard>
      )}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>افزودن عضو به سازمان</DialogTitle>
            <DialogDescription>
              با واردکردن ایمیل یا تلفن، اگر کاربر موجود باشد به سازمان اضافه و در غیر این صورت دعوت‌نامه ارسال می‌شود.
            </DialogDescription>
          </DialogHeader>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="text-sm sm:col-span-2">
              ایمیل یا شماره تلفن *
              <input
                className={inputClass}
                value={form.identifier ?? ''}
                onChange={(e) => setForm({ ...form, identifier: e.target.value })}
                placeholder="مثال: user@example.com یا 09120000000"
              />
            </label>
            <label className="text-sm">
              نام و نام خانوادگی
              <input
                className={inputClass}
                value={form.fullName ?? ''}
                onChange={(e) => setForm({ ...form, fullName: e.target.value })}
              />
            </label>
            <label className="text-sm">
              نقش سازمانی
              <select
                className={inputClass}
                value={form.organizationRoleId ?? ''}
                onChange={(e) =>
                  setForm({ ...form, organizationRoleId: e.target.value ? Number(e.target.value) : null })
                }
              >
                <option value="">بدون نقش</option>
                {(rolesQuery.data ?? []).map((role) => (
                  <option key={role.id} value={role.id}>
                    {role.displayName}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-sm">
              عنوان شغلی
              <input
                className={inputClass}
                value={form.jobTitle ?? ''}
                onChange={(e) => setForm({ ...form, jobTitle: e.target.value })}
              />
            </label>
            <label className="text-sm">
              دپارتمان
              <input
                className={inputClass}
                value={form.department ?? ''}
                onChange={(e) => setForm({ ...form, department: e.target.value })}
              />
            </label>
            <label className="text-sm">
              کد پرسنلی
              <input
                className={inputClass}
                value={form.employeeCode ?? ''}
                onChange={(e) => setForm({ ...form, employeeCode: e.target.value })}
              />
            </label>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={form.setAsDefault ?? false}
                onChange={(e) => setForm({ ...form, setAsDefault: e.target.checked })}
              />
              سازمان پیش‌فرض کاربر
            </label>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={form.sendInvitationIfNotFound ?? false}
                onChange={(e) => setForm({ ...form, sendInvitationIfNotFound: e.target.checked })}
              />
              ارسال دعوت‌نامه در صورت نبود کاربر
            </label>
          </div>

          <DialogFooter>
            <Button variant="ghost" onClick={() => setDialogOpen(false)}>
              انصراف
            </Button>
            <Button
              onClick={() => addMutation.mutate()}
              disabled={addMutation.isPending || !(form.identifier ?? '').trim()}
            >
              <Mail className="h-4 w-4" />
              {addMutation.isPending ? 'در حال ارسال…' : 'افزودن / دعوت'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={roleDialogOpen} onOpenChange={setRoleDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>ویرایش نقش سازمانی</DialogTitle>
            <DialogDescription>
              نقش «{roleEditMember?.fullName ?? ''}» را تعیین کنید. با ذخیره، دسترسی‌های سازمانی و پنل ورود کاربر به‌روزرسانی می‌شود.
            </DialogDescription>
          </DialogHeader>

          <label className="text-sm">
            نقش سازمانی
            <select
              className={inputClass}
              value={roleEditValue}
              onChange={(e) => setRoleEditValue(e.target.value)}
            >
              <option value="">انتخاب نقش…</option>
              {(rolesQuery.data ?? []).map((role) => (
                <option key={role.id} value={role.id}>
                  {role.displayName}
                </option>
              ))}
            </select>
          </label>

          <DialogFooter>
            <Button variant="ghost" onClick={() => setRoleDialogOpen(false)}>
              انصراف
            </Button>
            <Button
              onClick={() => {
                if (!roleEditMember || !roleEditValue) return;
                updateRoleMutation.mutate({
                  memberId: roleEditMember.id,
                  organizationRoleId: Number(roleEditValue),
                });
              }}
              disabled={updateRoleMutation.isPending || !roleEditValue}
            >
              {updateRoleMutation.isPending ? 'در حال ذخیره…' : 'ذخیره'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function Pager({
  page,
  totalPages,
  hasPrev,
  hasNext,
  onChange,
}: {
  page: number;
  totalPages: number;
  hasPrev: boolean;
  hasNext: boolean;
  onChange: (page: number) => void;
}) {
  return (
    <div className="mt-4 flex items-center justify-center gap-2">
      <Button variant="outline" size="sm" disabled={!hasPrev} onClick={() => onChange(Math.max(1, page - 1))}>
        قبلی
      </Button>
      <span className="text-xs text-slate-500">
        صفحه {numberFormat.format(page)} از {numberFormat.format(totalPages)}
      </span>
      <Button variant="outline" size="sm" disabled={!hasNext} onClick={() => onChange(page + 1)}>
        بعدی
      </Button>
    </div>
  );
}
