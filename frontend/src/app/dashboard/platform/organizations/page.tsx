'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-hot-toast';
import Swal from 'sweetalert2';
import {
  Building2,
  Pencil,
  Plus,
  RefreshCcw,
  Search,
  ShieldCheck,
  Power,
  Ban,
  CheckCircle2,
  UserCog,
  Eye,
  EyeOff,
  KeyRound,
  CreditCard,
  Trash2,
} from 'lucide-react';
import {
  organizationMemberService,
  organizationRoleService,
  organizationService,
  organizationSidebarService,
  organizationSubscriptionService,
  subscriptionPlanService,
} from '@/services/multi-tenancy';
import {
  ORGANIZATION_STATUS_TITLES,
  ORGANIZATION_TYPE_TITLES,
  OrganizationStatus,
  OrganizationType,
  type AddOrganizationMemberDto,
  type CreateOrganizationDto,
  type CreateOrganizationSubscriptionDto,
  type OrganizationBrandingDto,
  type OrganizationDetailDto,
  type OrganizationListItemDto,
  type OrganizationSidebarItemStateDto,
  type OrganizationRoleDto,
  type OrganizationSettingsDto,
  type UpdateOrganizationDto,
} from '@/types/multi-tenancy';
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

const statusTone: Record<number, 'success' | 'warning' | 'danger' | 'muted'> = {
  [OrganizationStatus.Active]: 'success',
  [OrganizationStatus.PendingApproval]: 'warning',
  [OrganizationStatus.Suspended]: 'danger',
  [OrganizationStatus.Rejected]: 'muted',
  [OrganizationStatus.Inactive]: 'muted',
};

type OrgFormState = {
  name: string;
  slug: string;
  type: OrganizationType;
  city: string;
  province: string;
  address: string;
  contactEmail: string;
  contactPhone: string;
  description: string;
  registrationNumber: string;
  ownerUserId: string;
  subscriptionPlanId: string;
  activateImmediately: boolean;
  isActive: boolean;
};

const emptyForm: OrgFormState = {
  name: '',
  slug: '',
  type: OrganizationType.NursingInstitute,
  city: '',
  province: '',
  address: '',
  contactEmail: '',
  contactPhone: '',
  description: '',
  registrationNumber: '',
  ownerUserId: '',
  subscriptionPlanId: '',
  activateImmediately: true,
  isActive: true,
};

const inputClass =
  'w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-teal-500 focus:outline-none focus:ring-1 focus:ring-teal-500';

type AdminUserFormState = {
  identifier: string;
  firstName: string;
  lastName: string;
  password: string;
  jobTitle: string;
  organizationRoleId: string;
  isOwner: boolean;
};

const emptyAdminForm: AdminUserFormState = {
  identifier: '',
  firstName: '',
  lastName: '',
  password: '',
  jobTitle: '',
  organizationRoleId: '',
  isOwner: false,
};

type AssignPlanFormState = {
  subscriptionPlanId: string;
  startWithTrial: boolean;
  discountPercent: number;
  couponCode: string;
  priceOverride: string;
  autoRenew: boolean;
};

const emptyAssignPlanForm: AssignPlanFormState = {
  subscriptionPlanId: '',
  startWithTrial: false,
  discountPercent: 0,
  couponCode: '',
  priceOverride: '',
  autoRenew: true,
};

export default function PlatformOrganizationsPage() {
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [name, setName] = useState('');
  const [type, setType] = useState<string>('');
  const [status, setStatus] = useState<string>('');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState<OrgFormState>(emptyForm);
  const [detail, setDetail] = useState<OrganizationDetailDto | null>(null);
  const [detailTab, setDetailTab] = useState<'overview' | 'modules' | 'branding' | 'settings'>('overview');
  const [brandingForm, setBrandingForm] = useState<OrganizationBrandingDto | null>(null);
  const [settingsForm, setSettingsForm] = useState<OrganizationSettingsDto | null>(null);
  const [adminOrg, setAdminOrg] = useState<OrganizationListItemDto | null>(null);
  const [adminForm, setAdminForm] = useState<AdminUserFormState>(emptyAdminForm);
  const [showPassword, setShowPassword] = useState(false);
  const [assignOrg, setAssignOrg] = useState<OrganizationListItemDto | null>(null);
  const [assignForm, setAssignForm] = useState<AssignPlanFormState>(emptyAssignPlanForm);

  const listQuery = useQuery({
    queryKey: ['platform', 'organizations', page, name, type, status],
    queryFn: () =>
      organizationService.getPaged({
        pageNumber: page,
        pageSize: 20,
        name: name || undefined,
        type: type ? (Number(type) as OrganizationType) : undefined,
        status: status ? (Number(status) as OrganizationStatus) : undefined,
      }),
  });

  const plansQuery = useQuery({
    queryKey: ['platform', 'subscription-plans', true],
    queryFn: () => subscriptionPlanService.getAll(true),
  });

  const adminRolesQuery = useQuery({
    queryKey: ['platform', 'organizations', adminOrg?.id, 'roles'],
    queryFn: () => organizationRoleService.getRoles(adminOrg!.id),
    enabled: !!adminOrg,
  });

  const detailSidebarQuery = useQuery({
    queryKey: ['platform', 'organizations', detail?.id, 'sidebar'],
    queryFn: () => organizationSidebarService.getSidebar(detail!.id),
    enabled: !!detail && detailTab === 'modules',
  });

  const sidebarMutation = useMutation({
    mutationFn: ({ key, isEnabled }: { key: string; isEnabled: boolean }) =>
      organizationSidebarService.setItemState(detail!.id, key, { isEnabled }),
    onSuccess: async () => {
      toast.success('وضعیت ماژول به‌روزرسانی شد.');
      await queryClient.invalidateQueries({ queryKey: ['platform', 'organizations', detail?.id, 'sidebar'] });
    },
    onError: (error) => toast.error(extractApiError(error)),
  });

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['platform', 'organizations'] });

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (editingId) {
        const dto: UpdateOrganizationDto = {
          name: form.name,
          type: form.type,
          city: form.city || null,
          province: form.province || null,
          address: form.address || null,
          contactEmail: form.contactEmail || null,
          contactPhone: form.contactPhone || null,
          description: form.description || null,
          registrationNumber: form.registrationNumber || null,
          isActive: form.isActive,
        };
        return organizationService.update(editingId, dto);
      }
      const dto: CreateOrganizationDto = {
        name: form.name,
        slug: form.slug || null,
        type: form.type,
        city: form.city || null,
        province: form.province || null,
        address: form.address || null,
        contactEmail: form.contactEmail || null,
        contactPhone: form.contactPhone || null,
        description: form.description || null,
        registrationNumber: form.registrationNumber || null,
        ownerUserId: form.ownerUserId || null,
        subscriptionPlanId: form.subscriptionPlanId ? Number(form.subscriptionPlanId) : null,
        activateImmediately: form.activateImmediately,
      };
      return organizationService.create(dto);
    },
    onSuccess: async () => {
      toast.success(editingId ? 'سازمان به‌روزرسانی شد.' : 'سازمان ایجاد شد.');
      setDialogOpen(false);
      setEditingId(null);
      setForm(emptyForm);
      await invalidate();
    },
    onError: (error) => toast.error(extractApiError(error)),
  });

  const actionMutation = useMutation({
    mutationFn: async ({ action, id, reason }: { action: string; id: number; reason?: string }) => {
      switch (action) {
        case 'approve':
          return organizationService.approve(id);
        case 'reject':
          return organizationService.reject(id, reason ?? '');
        case 'suspend':
          return organizationService.suspend(id, reason ?? '');
        case 'activate':
          return organizationService.activate(id);
        default:
          throw new Error('عملیات نامعتبر');
      }
    },
    onSuccess: async () => {
      toast.success('عملیات با موفقیت انجام شد.');
      await invalidate();
    },
    onError: (error) => toast.error(extractApiError(error)),
  });

  const createAdminMutation = useMutation({
    mutationFn: async () => {
      if (!adminOrg) throw new Error('سازمان انتخاب نشده است.');
      const dto: AddOrganizationMemberDto = {
        identifier: adminForm.identifier.trim(),
        firstName: adminForm.firstName.trim() || null,
        lastName: adminForm.lastName.trim() || null,
        password: adminForm.password,
        jobTitle: adminForm.jobTitle.trim() || null,
        organizationRoleId: adminForm.organizationRoleId ? Number(adminForm.organizationRoleId) : null,
        isOwner: adminForm.isOwner,
        createUserIfNotFound: true,
        sendInvitationIfNotFound: false,
        setAsDefault: true,
      };
      return organizationMemberService.add(adminOrg.id, dto);
    },
    onSuccess: async (result) => {
      toast.success(result.message || 'کاربر ادمین سازمان ایجاد شد.');
      setAdminOrg(null);
      setAdminForm(emptyAdminForm);
      setShowPassword(false);
      await invalidate();
    },
    onError: (error) => toast.error(extractApiError(error)),
  });

  const openAdminDialog = (org: OrganizationListItemDto) => {
    setAdminForm(emptyAdminForm);
    setShowPassword(false);
    setAdminOrg(org);
  };

  const assignPlanMutation = useMutation({
    mutationFn: async () => {
      if (!assignOrg) throw new Error('سازمان انتخاب نشده است.');
      if (!assignForm.subscriptionPlanId) throw new Error('پلن اشتراک را انتخاب کنید.');
      const dto: CreateOrganizationSubscriptionDto = {
        subscriptionPlanId: Number(assignForm.subscriptionPlanId),
        startWithTrial: assignForm.startWithTrial,
        discountPercent: Number(assignForm.discountPercent) || 0,
        couponCode: assignForm.couponCode.trim() || null,
        priceOverride: assignForm.priceOverride.trim() ? Number(assignForm.priceOverride) : null,
        autoRenew: assignForm.autoRenew,
      };
      return organizationSubscriptionService.create(assignOrg.id, dto);
    },
    onSuccess: async () => {
      toast.success('پلن اشتراک با موفقیت تخصیص یافت.');
      setAssignOrg(null);
      setAssignForm(emptyAssignPlanForm);
      await invalidate();
    },
    onError: (error) => toast.error(extractApiError(error)),
  });

  const deleteOrgMutation = useMutation({
    mutationFn: async (org: OrganizationListItemDto) => {
      const result = await Swal.fire({
        icon: 'warning',
        title: 'حذف سازمان',
        html: `آیا از حذف سازمان <b>«${org.name}»</b> مطمئن هستید؟<br/><span style="font-size:12px;color:#64748b">سازمان، مدیران و اشتراک آن حذف می‌شود؛ اما بیماران و پرسنل حفظ می‌شوند. در صورت وجود سوابق مالی، سازمان بایگانی (غیرفعال) می‌شود.</span>`,
        showCancelButton: true,
        confirmButtonText: 'حذف سازمان',
        cancelButtonText: 'انصراف',
        confirmButtonColor: '#dc2626',
      });
      if (!result.isConfirmed) return null;
      return organizationService.remove(org.id);
    },
    onSuccess: async (result) => {
      if (!result) return;
      toast.success(result.message || 'سازمان حذف شد.');
      await invalidate();
    },
    onError: (error) => toast.error(extractApiError(error)),
  });

  const openAssignDialog = (org: OrganizationListItemDto) => {
    setAssignForm(emptyAssignPlanForm);
    setAssignOrg(org);
  };

  const openCreate = () => {
    setEditingId(null);
    setForm(emptyForm);
    setDialogOpen(true);
  };

  const openEdit = (org: OrganizationListItemDto) => {
    setEditingId(org.id);
    setForm({
      name: org.name,
      slug: org.slug,
      type: org.type,
      city: org.city ?? '',
      province: org.province ?? '',
      address: '',
      contactEmail: org.contactEmail ?? '',
      contactPhone: org.contactPhone ?? '',
      description: '',
      registrationNumber: '',
      ownerUserId: '',
      subscriptionPlanId: '',
      activateImmediately: false,
      isActive: org.isActive,
    });
    setDialogOpen(true);
  };

  const openDetail = async (id: number) => {
    try {
      const data = await organizationService.getById(id);
      setDetail(data);
      setDetailTab('overview');
      setBrandingForm(data.branding);
      setSettingsForm(data.settings);
    } catch (error) {
      toast.error(extractApiError(error));
    }
  };

  const confirmReason = async (title: string, confirmText: string) => {
    const result = await Swal.fire({
      title,
      input: 'textarea',
      inputPlaceholder: 'دلیل را وارد کنید…',
      showCancelButton: true,
      confirmButtonText: confirmText,
      cancelButtonText: 'انصراف',
      confirmButtonColor: '#0f766e',
    });
    if (!result.isConfirmed) return null;
    return (result.value as string) || '';
  };

  const saveBranding = async () => {
    if (!detail || !brandingForm) return;
    try {
      await organizationService.updateBranding(detail.id, brandingForm);
      toast.success('برندینگ ذخیره شد.');
      setDetail(await organizationService.getById(detail.id));
    } catch (error) {
      toast.error(extractApiError(error));
    }
  };

  const saveSettings = async () => {
    if (!detail || !settingsForm) return;
    try {
      await organizationService.updateSettings(detail.id, settingsForm);
      toast.success('تنظیمات ذخیره شد.');
      setDetail(await organizationService.getById(detail.id));
    } catch (error) {
      toast.error(extractApiError(error));
    }
  };

  const items = listQuery.data?.items ?? [];

  const orgColumns: DataColumn<OrganizationListItemDto>[] = [
    {
      key: 'name',
      header: 'نام',
      primary: true,
      cell: (org) => (
        <div>
          <button
            type="button"
            className="text-right font-semibold text-slate-800 transition-colors hover:text-teal-700"
            onClick={() => openDetail(org.id)}
          >
            {org.name}
          </button>
          <div className="mt-0.5 flex items-center gap-2 text-[11px] text-slate-400">
            <span>{org.slug}</span>
            {org.ownerName ? <span className="hidden sm:inline">• مالک: {org.ownerName}</span> : null}
          </div>
        </div>
      ),
    },
    {
      key: 'type',
      header: 'نوع',
      mobileHidden: true,
      cell: (org) => <span className="text-slate-600">{org.typeTitle}</span>,
    },
    {
      key: 'status',
      header: 'وضعیت',
      cell: (org) => <Badge tone={statusTone[org.status] ?? 'muted'}>{org.statusTitle}</Badge>,
    },
    {
      key: 'city',
      header: 'شهر',
      mobileHidden: true,
      cell: (org) => <span className="text-slate-600">{org.city ?? '—'}</span>,
    },
    {
      key: 'plan',
      header: 'پلن',
      mobileHidden: true,
      cell: (org) => <span className="text-slate-600">{org.subscriptionPlanName ?? '—'}</span>,
    },
    {
      key: 'patients',
      header: 'بیماران',
      cell: (org) => <span className="text-slate-600">{numberFormat.format(org.patientCount)}</span>,
    },
    {
      key: 'employees',
      header: 'پرسنل',
      cell: (org) => <span className="text-slate-600">{numberFormat.format(org.employeeCount)}</span>,
    },
  ];

  const renderOrgActions = (org: OrganizationListItemDto) => (
    <>
      <button
        type="button"
        title="ایجاد کاربر ادمین سازمان"
        className="rounded-md p-1.5 text-indigo-600 transition-colors hover:bg-indigo-50"
        onClick={() => openAdminDialog(org)}
      >
        <UserCog className="h-4 w-4" />
      </button>
      <button
        type="button"
        title="ویرایش"
        className="rounded-md p-1.5 text-slate-500 transition-colors hover:bg-slate-100"
        onClick={() => openEdit(org)}
      >
        <Pencil className="h-4 w-4" />
      </button>
      <button
        type="button"
        title="تخصیص پلن اشتراک"
        className="rounded-md p-1.5 text-teal-600 transition-colors hover:bg-teal-50"
        onClick={() => openAssignDialog(org)}
      >
        <CreditCard className="h-4 w-4" />
      </button>
      {org.status === OrganizationStatus.PendingApproval ? (
        <>
          <button
            type="button"
            title="تأیید"
            className="rounded-md p-1.5 text-emerald-600 transition-colors hover:bg-emerald-50"
            onClick={() => actionMutation.mutate({ action: 'approve', id: org.id })}
          >
            <CheckCircle2 className="h-4 w-4" />
          </button>
          <button
            type="button"
            title="رد"
            className="rounded-md p-1.5 text-rose-600 transition-colors hover:bg-rose-50"
            onClick={async () => {
              const reason = await confirmReason('رد سازمان', 'رد سازمان');
              if (reason === null) return;
              actionMutation.mutate({ action: 'reject', id: org.id, reason });
            }}
          >
            <Ban className="h-4 w-4" />
          </button>
        </>
      ) : null}
      {org.status === OrganizationStatus.Suspended ? (
        <button
          type="button"
          title="فعال‌سازی"
          className="rounded-md p-1.5 text-emerald-600 transition-colors hover:bg-emerald-50"
          onClick={() => actionMutation.mutate({ action: 'activate', id: org.id })}
        >
          <Power className="h-4 w-4" />
        </button>
      ) : (
        <button
          type="button"
          title="تعلیق"
          className="rounded-md p-1.5 text-amber-600 transition-colors hover:bg-amber-50"
          onClick={async () => {
            const reason = await confirmReason('تعلیق سازمان', 'تعلیق سازمان');
            if (reason === null) return;
            actionMutation.mutate({ action: 'suspend', id: org.id, reason });
          }}
        >
          <Ban className="h-4 w-4" />
        </button>
      )}
      <button
        type="button"
        title="جزئیات"
        className="rounded-md p-1.5 text-sky-600 transition-colors hover:bg-sky-50"
        onClick={() => openDetail(org.id)}
      >
        <ShieldCheck className="h-4 w-4" />
      </button>
      <button
        type="button"
        title="حذف سازمان"
        className="rounded-md p-1.5 text-rose-600 transition-colors hover:bg-rose-50"
        disabled={deleteOrgMutation.isPending}
        onClick={() => deleteOrgMutation.mutate(org)}
      >
        <Trash2 className="h-4 w-4" />
      </button>
    </>
  );

  return (
    <div className="mx-auto max-w-6xl px-4 py-6">
      <PageHeader
        icon={Building2}
        title="مدیریت سازمان‌ها"
        description="ایجاد، ویرایش، تأیید، تعلیق و مدیریت سازمان‌های پلتفرم"
        actions={
          <>
            <Button variant="outline" size="sm" onClick={() => listQuery.refetch()}>
              <RefreshCcw className="h-4 w-4" />
              به‌روزرسانی
            </Button>
            <Button size="sm" onClick={openCreate}>
              <Plus className="h-4 w-4" />
              سازمان جدید
            </Button>
          </>
        }
      />

      <SectionCard className="mb-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
          <div className="relative">
            <Search className="absolute right-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              className={`${inputClass} pr-9`}
              placeholder="جستجوی نام یا شناسه…"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                setPage(1);
              }}
            />
          </div>
          <select
            className={inputClass}
            value={type}
            onChange={(e) => {
              setType(e.target.value);
              setPage(1);
            }}
          >
            <option value="">همه انواع</option>
            {Object.entries(ORGANIZATION_TYPE_TITLES).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
          <select
            className={inputClass}
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
          >
            <option value="">همه وضعیت‌ها</option>
            {Object.entries(ORGANIZATION_STATUS_TITLES).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </div>
      </SectionCard>

      <SectionCard
        title="فهرست سازمان‌ها"
        description={`${numberFormat.format(listQuery.data?.totalCount ?? 0)} سازمان`}
      >
        <StateBlock
          loading={listQuery.isLoading}
          error={listQuery.error ? extractApiError(listQuery.error) : null}
          onRetry={() => listQuery.refetch()}
          empty={items.length === 0}
          emptyText="سازمانی یافت نشد."
        >
          <ResponsiveTable
            columns={orgColumns}
            rows={items}
            rowKey={(org) => org.id}
            renderActions={renderOrgActions}
            emptyText="سازمانی یافت نشد."
          />

          {listQuery.data && listQuery.data.totalPages > 1 ? (
            <div className="mt-4 flex items-center justify-center gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={!listQuery.data.hasPreviousPage}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                قبلی
              </Button>
              <span className="text-xs text-slate-500">
                صفحه {numberFormat.format(listQuery.data.pageNumber)} از {numberFormat.format(listQuery.data.totalPages)}
              </span>
              <Button
                variant="outline"
                size="sm"
                disabled={!listQuery.data.hasNextPage}
                onClick={() => setPage((p) => p + 1)}
              >
                بعدی
              </Button>
            </div>
          ) : null}
        </StateBlock>
      </SectionCard>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{editingId ? 'ویرایش سازمان' : 'ایجاد سازمان جدید'}</DialogTitle>
            <DialogDescription>
              {editingId
                ? 'اطلاعات پایه سازمان را به‌روزرسانی کنید.'
                : 'سازمان جدید را ثبت کنید؛ در صورت فعال‌سازی فوری، اشتراک نیز فعال می‌شود.'}
            </DialogDescription>
          </DialogHeader>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="text-sm">
              نام سازمان *
              <input
                className={inputClass}
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            </label>
            <label className="text-sm">
              نوع سازمان *
              <select
                className={inputClass}
                value={form.type}
                onChange={(e) => setForm({ ...form, type: Number(e.target.value) as OrganizationType })}
              >
                {Object.entries(ORGANIZATION_TYPE_TITLES).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            {!editingId ? (
              <label className="text-sm">
                شناسه یکتا (slug)
                <input
                  className={inputClass}
                  value={form.slug}
                  onChange={(e) => setForm({ ...form, slug: e.target.value })}
                  placeholder="خودکار در صورت خالی بودن"
                />
              </label>
            ) : null}
            <label className="text-sm">
              شهر
              <input className={inputClass} value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} />
            </label>
            <label className="text-sm">
              استان
              <input
                className={inputClass}
                value={form.province}
                onChange={(e) => setForm({ ...form, province: e.target.value })}
              />
            </label>
            <label className="text-sm">
              ایمیل تماس
              <input
                className={inputClass}
                value={form.contactEmail}
                onChange={(e) => setForm({ ...form, contactEmail: e.target.value })}
              />
            </label>
            <label className="text-sm">
              تلفن تماس
              <input
                className={inputClass}
                value={form.contactPhone}
                onChange={(e) => setForm({ ...form, contactPhone: e.target.value })}
              />
            </label>
            <label className="text-sm">
              شماره ثبت
              <input
                className={inputClass}
                value={form.registrationNumber}
                onChange={(e) => setForm({ ...form, registrationNumber: e.target.value })}
              />
            </label>
            <label className="text-sm sm:col-span-2">
              نشانی
              <input
                className={inputClass}
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
              />
            </label>
            <label className="text-sm sm:col-span-2">
              توضیحات
              <textarea
                className={inputClass}
                rows={2}
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
              />
            </label>
            {!editingId ? (
              <>
                <label className="text-sm">
                  شناسه کاربر مالک (اختیاری)
                  <input
                    className={inputClass}
                    value={form.ownerUserId}
                    onChange={(e) => setForm({ ...form, ownerUserId: e.target.value })}
                    placeholder="در صورت خالی بودن، شما مالک می‌شوید"
                  />
                </label>
                <label className="text-sm">
                  پلن اشتراک
                  <select
                    className={inputClass}
                    value={form.subscriptionPlanId}
                    onChange={(e) => setForm({ ...form, subscriptionPlanId: e.target.value })}
                  >
                    <option value="">بدون پلن</option>
                    {(plansQuery.data ?? []).map((plan) => (
                      <option key={plan.id} value={plan.id}>
                        {plan.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={form.activateImmediately}
                    onChange={(e) => setForm({ ...form, activateImmediately: e.target.checked })}
                  />
                  فعال‌سازی فوری سازمان
                </label>
              </>
            ) : (
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={form.isActive}
                  onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
                />
                سازمان فعال است
              </label>
            )}
          </div>

          <DialogFooter>
            <Button variant="ghost" onClick={() => setDialogOpen(false)}>
              انصراف
            </Button>
            <Button onClick={() => saveMutation.mutate()} disabled={saveMutation.isPending || !form.name.trim()}>
              {saveMutation.isPending ? 'در حال ذخیره…' : 'ذخیره'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!detail} onOpenChange={(open) => !open && setDetail(null)}>
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle>جزئیات سازمان — {detail?.name}</DialogTitle>
            <DialogDescription>اطلاعات سازمان، اشتراک، مصرف منابع و برندینگ</DialogDescription>
          </DialogHeader>

          <div className="mb-3 flex gap-2 border-b border-slate-100">
            {(
              [
                ['overview', 'اطلاعات و مصرف'],
                ['modules', 'مدیریت ماژول‌ها'],
                ['branding', 'برندینگ'],
                ['settings', 'تنظیمات'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setDetailTab(key)}
                className={`-mb-px border-b-2 px-3 py-2 text-sm ${
                  detailTab === key ? 'border-teal-600 text-teal-700' : 'border-transparent text-slate-500'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {detail && detailTab === 'overview' ? (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-3">
                <Info label="شناسه (slug)" value={detail.slug} />
                <Info label="نوع" value={detail.typeTitle} />
                <Info label="وضعیت" value={detail.statusTitle} />
                <Info label="شهر" value={detail.city ?? '—'} />
                <Info label="تلفن" value={detail.contactPhone ?? '—'} />
                <Info label="ایمیل" value={detail.contactEmail ?? '—'} />
                <Info label="مالک" value={detail.owner?.fullName ?? '—'} />
                <Info label="تعداد اعضا" value={numberFormat.format(detail.memberCount)} />
                <Info label="تاریخ ایجاد" value={new Date(detail.createdAt).toLocaleDateString('fa-IR')} />
              </div>

              <SectionCard title="اشتراک" className="shadow-none">
                {detail.subscription ? (
                  <div className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-3">
                    <Info label="پلن" value={detail.subscription.planName ?? '—'} />
                    <Info label="وضعیت" value={detail.subscription.statusTitle} />
                    <Info
                      label="پایان دوره"
                      value={
                        detail.subscription.endDate
                          ? new Date(detail.subscription.endDate).toLocaleDateString('fa-IR')
                          : '—'
                      }
                    />
                    <Info label="روزهای باقی‌مانده" value={numberFormat.format(detail.subscription.daysRemaining)} />
                    <Info label="تمدید خودکار" value={detail.subscription.autoRenew ? 'فعال' : 'غیرفعال'} />
                    <Info label="مبلغ مؤثر" value={numberFormat.format(detail.subscription.effectivePrice)} />
                  </div>
                ) : (
                  <p className="text-sm text-slate-400">اشتراکی ثبت نشده است.</p>
                )}
              </SectionCard>

              <SectionCard title="مصرف منابع" className="shadow-none">
                <div className="space-y-3">
                  <Usage label="بیماران" current={detail.usage.patientCount} max={detail.usage.maxPatients} />
                  <Usage label="پرسنل" current={detail.usage.employeeCount} max={detail.usage.maxEmployees} />
                  <Usage label="مدیران" current={detail.usage.managerCount} max={detail.usage.maxManagers} />
                </div>
              </SectionCard>
            </div>
          ) : null}

          {detail && detailTab === 'modules' ? (
            <StateBlock
              loading={detailSidebarQuery.isLoading}
              error={detailSidebarQuery.error ? extractApiError(detailSidebarQuery.error) : null}
              onRetry={() => detailSidebarQuery.refetch()}
              empty={(detailSidebarQuery.data ?? []).length === 0}
              emptyText="ماژولی در دسترس نیست."
            >
              <p className="mb-2 text-xs text-slate-500">
                ماژول‌های اکوسیستم ادمین (منوها و زیرمنوها) را برای این سازمان فعال یا غیرفعال کنید. با غیرفعال‌کردن
                هر مورد، آن منو/زیرمنو برای سازمان و مالک آن نمایش داده نمی‌شود.
              </p>
              <div className="max-h-[60vh] space-y-2 overflow-y-auto">
                {(detailSidebarQuery.data ?? []).map((item: OrganizationSidebarItemStateDto) => (
                  <div key={item.key} className="rounded-xl border border-slate-200 p-3">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex flex-1 flex-wrap items-center gap-2">
                        <h4 className="text-sm font-medium text-slate-800">{item.displayName}</h4>
                        <Badge tone="muted">{item.group}</Badge>
                        {item.isEnabled ? (
                          <Badge tone="success">فعال</Badge>
                        ) : (
                          <Badge tone="warning">غیرفعال</Badge>
                        )}
                      </div>
                      <Button
                        variant={item.isEnabled ? 'outline' : 'primary'}
                        size="sm"
                        disabled={sidebarMutation.isPending}
                        onClick={() => sidebarMutation.mutate({ key: item.key, isEnabled: !item.isEnabled })}
                      >
                        {item.isEnabled ? 'غیرفعال' : 'فعال'}
                      </Button>
                    </div>

                    {item.subItems.length > 0 ? (
                      <div className="mt-2 space-y-1 border-t border-slate-100 pt-2">
                        {item.subItems.map((sub) => (
                          <div key={sub.key} className="flex items-center justify-between gap-3 pr-4">
                            <div className="flex flex-1 items-center gap-2">
                              <span className="text-xs text-slate-600">{sub.displayName}</span>
                              {sub.isEnabled ? (
                                <Badge tone="success">فعال</Badge>
                              ) : (
                                <Badge tone="warning">غیرفعال</Badge>
                              )}
                            </div>
                            <Button
                              variant={sub.isEnabled ? 'outline' : 'primary'}
                              size="sm"
                              disabled={sidebarMutation.isPending}
                              onClick={() => sidebarMutation.mutate({ key: sub.key, isEnabled: !sub.isEnabled })}
                            >
                              {sub.isEnabled ? 'غیرفعال' : 'فعال'}
                            </Button>
                          </div>
                        ))}
                      </div>
                    ) : null}
                  </div>
                ))}
              </div>
            </StateBlock>
          ) : null}

          {detail && detailTab === 'branding' && brandingForm ? (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <TextField
                label="نام نمایشی"
                value={brandingForm.displayName ?? ''}
                onChange={(v) => setBrandingForm({ ...brandingForm, displayName: v })}
              />
              <TextField
                label="نشانی وب"
                value={brandingForm.websiteUrl ?? ''}
                onChange={(v) => setBrandingForm({ ...brandingForm, websiteUrl: v })}
              />
              <TextField
                label="آدرس لوگو"
                value={brandingForm.logoUrl ?? ''}
                onChange={(v) => setBrandingForm({ ...brandingForm, logoUrl: v })}
              />
              <TextField
                label="آدرس فاوآیکون"
                value={brandingForm.faviconUrl ?? ''}
                onChange={(v) => setBrandingForm({ ...brandingForm, faviconUrl: v })}
              />
              <TextField
                label="تلفن پشتیبانی"
                value={brandingForm.supportPhone ?? ''}
                onChange={(v) => setBrandingForm({ ...brandingForm, supportPhone: v })}
              />
              <TextField
                label="ایمیل پشتیبانی"
                value={brandingForm.supportEmail ?? ''}
                onChange={(v) => setBrandingForm({ ...brandingForm, supportEmail: v })}
              />
              <ColorField
                label="رنگ اصلی"
                value={brandingForm.primaryColor}
                onChange={(v) => setBrandingForm({ ...brandingForm, primaryColor: v })}
              />
              <ColorField
                label="رنگ ثانویه"
                value={brandingForm.secondaryColor}
                onChange={(v) => setBrandingForm({ ...brandingForm, secondaryColor: v })}
              />
              <ColorField
                label="رنگ تأکیدی"
                value={brandingForm.accentColor}
                onChange={(v) => setBrandingForm({ ...brandingForm, accentColor: v })}
              />
              <div className="sm:col-span-2">
                <Button size="sm" onClick={saveBranding}>
                  ذخیره برندینگ
                </Button>
              </div>
            </div>
          ) : null}

          {detail && detailTab === 'settings' && settingsForm ? (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <TextField
                label="زبان پیش‌فرض"
                value={settingsForm.defaultCulture}
                onChange={(v) => setSettingsForm({ ...settingsForm, defaultCulture: v })}
              />
              <TextField
                label="منطقهٔ زمانی"
                value={settingsForm.timeZone}
                onChange={(v) => setSettingsForm({ ...settingsForm, timeZone: v })}
              />
              <CheckField
                label="اجازه ثبت‌نام عمومی"
                checked={settingsForm.allowPublicRegistration}
                onChange={(v) => setSettingsForm({ ...settingsForm, allowPublicRegistration: v })}
              />
              <CheckField
                label="تأیید خودکار بیماران"
                checked={settingsForm.autoApprovePatients}
                onChange={(v) => setSettingsForm({ ...settingsForm, autoApprovePatients: v })}
              />
              <CheckField
                label="الزام ورود دو مرحله‌ای برای مدیران"
                checked={settingsForm.enforceTwoFactorForAdmins}
                onChange={(v) => setSettingsForm({ ...settingsForm, enforceTwoFactorForAdmins: v })}
              />
              <label className="text-sm">
                مدت پیش‌فرض نوبت (دقیقه)
                <input
                  type="number"
                  className={inputClass}
                  value={settingsForm.defaultAppointmentDurationMinutes}
                  onChange={(e) =>
                    setSettingsForm({ ...settingsForm, defaultAppointmentDurationMinutes: Number(e.target.value) })
                  }
                />
              </label>
              <div className="sm:col-span-2">
                <Button size="sm" onClick={saveSettings}>
                  ذخیره تنظیمات
                </Button>
              </div>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>

      <Dialog open={!!adminOrg} onOpenChange={(open) => !open && setAdminOrg(null)}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
                <UserCog className="h-4 w-4" />
              </span>
              ایجاد کاربر ادمین سازمان
            </DialogTitle>
            <DialogDescription>
              یک حساب کاربری ادمین برای مدیریت پنل سازمان
              {adminOrg ? <span className="font-semibold text-slate-600"> «{adminOrg.name}»</span> : null} بسازید.
            </DialogDescription>
          </DialogHeader>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="text-sm sm:col-span-2">
              ایمیل یا شماره موبایل *
              <input
                className={inputClass}
                value={adminForm.identifier}
                onChange={(e) => setAdminForm({ ...adminForm, identifier: e.target.value })}
                placeholder="مثال: admin@example.com یا 09120000000"
              />
            </label>
            <label className="text-sm">
              نام
              <input
                className={inputClass}
                value={adminForm.firstName}
                onChange={(e) => setAdminForm({ ...adminForm, firstName: e.target.value })}
              />
            </label>
            <label className="text-sm">
              نام خانوادگی
              <input
                className={inputClass}
                value={adminForm.lastName}
                onChange={(e) => setAdminForm({ ...adminForm, lastName: e.target.value })}
              />
            </label>
            <label className="text-sm sm:col-span-2">
              رمز عبور *
              <div className="relative">
                <input
                  className={`${inputClass} pl-10`}
                  type={showPassword ? 'text' : 'password'}
                  value={adminForm.password}
                  onChange={(e) => setAdminForm({ ...adminForm, password: e.target.value })}
                  placeholder="حداقل ۶ کاراکتر، شامل حرف و عدد"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute left-2 top-2 rounded-md p-1 text-slate-400 hover:bg-slate-100"
                  title={showPassword ? 'پنهان‌کردن رمز' : 'نمایش رمز'}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </label>
            <label className="text-sm">
              نقش سازمانی
              <select
                className={inputClass}
                value={adminForm.organizationRoleId}
                onChange={(e) => setAdminForm({ ...adminForm, organizationRoleId: e.target.value })}
              >
                <option value="">نقش پیش‌فرض سازمان (ادمین)</option>
                {(adminRolesQuery.data ?? []).map((role: OrganizationRoleDto) => (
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
                value={adminForm.jobTitle}
                onChange={(e) => setAdminForm({ ...adminForm, jobTitle: e.target.value })}
                placeholder="مثال: مدیر مؤسسه"
              />
            </label>
            <label className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50/60 p-3 text-sm sm:col-span-2">
              <input
                type="checkbox"
                className="mt-0.5"
                checked={adminForm.isOwner}
                onChange={(e) => setAdminForm({ ...adminForm, isOwner: e.target.checked })}
              />
              <span>
                <span className="block font-medium text-amber-800">تعیین به‌عنوان مالک سازمان</span>
                <span className="text-xs text-amber-700">
                  مالک دسترسی کامل به تنظیمات حساس سازمان دارد و قابل حذف نیست.
                </span>
              </span>
            </label>
          </div>

          <DialogFooter>
            <Button variant="ghost" onClick={() => setAdminOrg(null)}>
              انصراف
            </Button>
            <Button
              onClick={() => createAdminMutation.mutate()}
              disabled={
                createAdminMutation.isPending ||
                !adminForm.identifier.trim() ||
                adminForm.password.trim().length < 6
              }
            >
              <KeyRound className="h-4 w-4" />
              {createAdminMutation.isPending ? 'در حال ایجاد…' : 'ایجاد کاربر ادمین'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!assignOrg} onOpenChange={(open) => !open && setAssignOrg(null)}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-teal-50 text-teal-600">
                <CreditCard className="h-4 w-4" />
              </span>
              تخصیص پلن اشتراک
            </DialogTitle>
            <DialogDescription>
              یک پلن اشتراک برای سازمان
              {assignOrg ? <span className="font-semibold text-slate-600"> «{assignOrg.name}»</span> : null} تخصیص دهید.
            </DialogDescription>
          </DialogHeader>

          {(() => {
            const selectedPlan = (plansQuery.data ?? []).find(
              (plan) => String(plan.id) === assignForm.subscriptionPlanId
            );
            return (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="text-sm sm:col-span-2">
                  پلن اشتراک *
                  <select
                    className={inputClass}
                    value={assignForm.subscriptionPlanId}
                    onChange={(e) => setAssignForm({ ...assignForm, subscriptionPlanId: e.target.value })}
                  >
                    <option value="">انتخاب پلن…</option>
                    {(plansQuery.data ?? []).map((plan) => (
                      <option key={plan.id} value={plan.id}>
                        {plan.name} — {numberFormat.format(plan.price)} تومان / {plan.billingPeriodTitle}
                      </option>
                    ))}
                  </select>
                </label>

                {selectedPlan ? (
                  <div className="rounded-xl border border-teal-100 bg-teal-50/50 p-3 text-xs text-teal-800 sm:col-span-2">
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                      <span>دوره: {selectedPlan.billingPeriodTitle}</span>
                      <span>
                        بیماران: {selectedPlan.maxPatients < 0 ? 'بی‌نهایت' : numberFormat.format(selectedPlan.maxPatients)}
                      </span>
                      <span>
                        پرسنل: {selectedPlan.maxEmployees < 0 ? 'بی‌نهایت' : numberFormat.format(selectedPlan.maxEmployees)}
                      </span>
                      <span>
                        مدیران: {selectedPlan.maxManagers < 0 ? 'بی‌نهایت' : numberFormat.format(selectedPlan.maxManagers)}
                      </span>
                      {selectedPlan.trialDays > 0 ? <span>دوره آزمایشی: {numberFormat.format(selectedPlan.trialDays)} روز</span> : null}
                    </div>
                  </div>
                ) : null}

                <label className="text-sm">
                  درصد تخفیف
                  <input
                    type="number"
                    min={0}
                    max={100}
                    className={inputClass}
                    value={assignForm.discountPercent}
                    onChange={(e) => setAssignForm({ ...assignForm, discountPercent: Number(e.target.value) })}
                  />
                </label>
                <label className="text-sm">
                  کد تخفیف (اختیاری)
                  <input
                    className={inputClass}
                    value={assignForm.couponCode}
                    onChange={(e) => setAssignForm({ ...assignForm, couponCode: e.target.value })}
                  />
                </label>
                <label className="text-sm sm:col-span-2">
                  قیمت سفارشی (اختیاری) — تومان
                  <input
                    type="number"
                    min={0}
                    className={inputClass}
                    value={assignForm.priceOverride}
                    onChange={(e) => setAssignForm({ ...assignForm, priceOverride: e.target.value })}
                    placeholder="در صورت خالی بودن، قیمت پلن اعمال می‌شود"
                  />
                </label>

                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={assignForm.startWithTrial}
                    onChange={(e) => setAssignForm({ ...assignForm, startWithTrial: e.target.checked })}
                  />
                  شروع با دوره آزمایشی
                </label>
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={assignForm.autoRenew}
                    onChange={(e) => setAssignForm({ ...assignForm, autoRenew: e.target.checked })}
                  />
                  تمدید خودکار
                </label>
              </div>
            );
          })()}

          <DialogFooter>
            <Button variant="ghost" onClick={() => setAssignOrg(null)}>
              انصراف
            </Button>
            <Button
              onClick={() => assignPlanMutation.mutate()}
              disabled={assignPlanMutation.isPending || !assignForm.subscriptionPlanId}
            >
              <CreditCard className="h-4 w-4" />
              {assignPlanMutation.isPending ? 'در حال تخصیص…' : 'تخصیص پلن'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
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

function Usage({ label, current, max }: { label: string; current: number; max: number }) {
  const percent = max > 0 ? Math.min(100, Math.round((current / max) * 100)) : 0;
  return (
    <div>
      <div className="mb-1 flex items-center justify-between text-xs text-slate-500">
        <span>{label}</span>
        <span>
          {numberFormat.format(current)} / {max < 0 ? 'بی‌نهایت' : numberFormat.format(max)}
        </span>
      </div>
      <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
        <div className="h-full rounded-full bg-teal-600" style={{ width: `${percent}%` }} />
      </div>
    </div>
  );
}

function TextField({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <label className="text-sm">
      {label}
      <input className={inputClass} value={value} onChange={(e) => onChange(e.target.value)} />
    </label>
  );
}

function ColorField({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <label className="text-sm">
      {label}
      <div className="flex items-center gap-2">
        <input
          type="color"
          className="h-9 w-12 rounded border border-slate-200"
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
        <input className={inputClass} value={value} onChange={(e) => onChange(e.target.value)} />
      </div>
    </label>
  );
}

function CheckField({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex items-center gap-2 text-sm">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      {label}
    </label>
  );
}
