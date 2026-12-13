'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { toast } from 'react-hot-toast';
import { Search, UserCog } from 'lucide-react';
import { globalDirectoryService, organizationService } from '@/services/multi-tenancy';
import { type GlobalEmployeeListItemDto } from '@/types/multi-tenancy';
import { translateRole } from '@/utils/role-translation';
import {
  PageHeader,
  SectionCard,
  StateBlock,
  ResponsiveTable,
  type DataColumn,
  extractApiError,
} from '@/components/multi-tenancy/MtUi';
import { Button } from '@/components/ui/Button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

const numberFormat = new Intl.NumberFormat('fa-IR');

const inputClass =
  'w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-teal-500 focus:outline-none focus:ring-1 focus:ring-teal-500';

export default function PlatformEmployeesPage() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [organizationId, setOrganizationId] = useState('');
  const [jobTitle, setJobTitle] = useState('');
  const [detail, setDetail] = useState<GlobalEmployeeListItemDto | null>(null);

  const orgsQuery = useQuery({
    queryKey: ['platform', 'organizations', 'lookup'],
    queryFn: () => organizationService.getLookup(),
  });

  const employeesQuery = useQuery({
    queryKey: ['platform', 'global-employees', page, search, organizationId, jobTitle],
    queryFn: () =>
      globalDirectoryService.getEmployees({
        pageNumber: page,
        pageSize: 20,
        search: search || undefined,
        organizationId: organizationId ? Number(organizationId) : undefined,
        jobTitle: jobTitle || undefined,
      }),
  });

  const openDetail = async (employee: GlobalEmployeeListItemDto) => {
    try {
      setDetail(await globalDirectoryService.getEmployee(employee.userId));
    } catch (error) {
      toast.error(extractApiError(error));
    }
  };

  const items = employeesQuery.data?.items ?? [];

  const columns: DataColumn<GlobalEmployeeListItemDto>[] = [
    {
      key: 'name',
      header: 'نام',
      primary: true,
      cell: (employee) => (
        <button
          type="button"
          onClick={() => openDetail(employee)}
          className="font-medium text-teal-700 hover:underline"
        >
          {employee.fullName}
        </button>
      ),
    },
    {
      key: 'nationalCode',
      header: 'کد ملی',
      mobileHidden: true,
      cell: (employee) => <span className="text-slate-600">{employee.nationalCode ?? '—'}</span>,
    },
    {
      key: 'phone',
      header: 'تلفن',
      cell: (employee) => <span className="text-slate-600">{employee.phoneNumber ?? '—'}</span>,
    },
    {
      key: 'identityRoles',
      header: 'نقش‌های هویتی',
      mobileHidden: true,
      cell: (employee) => (
        <span className="text-xs text-slate-500">
          {employee.identityRoles.map(translateRole).join('، ') || '—'}
        </span>
      ),
    },
    {
      key: 'organizations',
      header: 'سازمان‌ها',
      mobileHidden: true,
      cell: (employee) => (
        <span className="text-xs text-slate-500">
          {employee.organizations.map((link) => link.organizationName).join('، ') || '—'}
        </span>
      ),
    },
    {
      key: 'organizationCount',
      header: 'تعداد سازمان',
      cell: (employee) => (
        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-700">
          {numberFormat.format(employee.organizationCount)}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'وضعیت',
      cell: (employee) => (
        <span
          className={`rounded-full px-2 py-0.5 text-xs ${
            employee.isActive ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-200 text-slate-600'
          }`}
        >
          {employee.isActive ? 'فعال' : 'غیرفعال'}
        </span>
      ),
    },
  ];

  return (
    <div className="mx-auto max-w-6xl px-4 py-6">
      <PageHeader
        icon={UserCog}
        title="دایرکتوری سراسری پرسنل"
        description="مشاهده پرسنل تمام سازمان‌ها و همکاری چندسازمانی آن‌ها"
      />

      <SectionCard className="mb-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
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
          <input
            className={inputClass}
            placeholder="عنوان شغلی…"
            value={jobTitle}
            onChange={(e) => {
              setJobTitle(e.target.value);
              setPage(1);
            }}
          />
        </div>
      </SectionCard>

      <SectionCard
        title="فهرست پرسنل"
        description={`${numberFormat.format(employeesQuery.data?.totalCount ?? 0)} پرسنل`}
      >
        <StateBlock
          loading={employeesQuery.isLoading}
          error={employeesQuery.error ? extractApiError(employeesQuery.error) : null}
          onRetry={() => employeesQuery.refetch()}
          empty={items.length === 0}
          emptyText="پرسنلی یافت نشد."
        >
          <ResponsiveTable
            columns={columns}
            rows={items}
            rowKey={(employee) => employee.userId}
            emptyText="پرسنلی یافت نشد."
          />

          {employeesQuery.data && employeesQuery.data.totalPages > 1 ? (
            <div className="mt-4 flex items-center justify-center gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={!employeesQuery.data.hasPreviousPage}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                قبلی
              </Button>
              <span className="text-xs text-slate-500">
                صفحه {numberFormat.format(employeesQuery.data.pageNumber)} از{' '}
                {numberFormat.format(employeesQuery.data.totalPages)}
              </span>
              <Button
                variant="outline"
                size="sm"
                disabled={!employeesQuery.data.hasNextPage}
                onClick={() => setPage((p) => p + 1)}
              >
                بعدی
              </Button>
            </div>
          ) : null}
        </StateBlock>
      </SectionCard>

      <Dialog open={!!detail} onOpenChange={(open) => !open && setDetail(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{detail?.fullName}</DialogTitle>
            <DialogDescription>پرونده پرسنل در سطح پلتفرم</DialogDescription>
          </DialogHeader>

          {detail ? (
            <div className="space-y-4 text-sm">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                <Info label="کد ملی" value={detail.nationalCode ?? '—'} />
                <Info label="تلفن" value={detail.phoneNumber ?? '—'} />
                <Info label="ایمیل" value={detail.email ?? '—'} />
                <Info label="نقش‌های هویتی" value={detail.identityRoles.map(translateRole).join('، ') || '—'} />
                <Info label="عضویت سازمانی" value={numberFormat.format(detail.organizationCount)} />
                <Info
                  label="اولین همکاری"
                  value={detail.firstJoinedAt ? new Date(detail.firstJoinedAt).toLocaleDateString('fa-IR') : '—'}
                />
              </div>

              <div>
                <p className="mb-2 font-medium text-slate-700">همکاری‌های سازمانی</p>
                <div className="space-y-2">
                  {detail.organizations.map((link) => (
                    <div
                      key={link.organizationId}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-2"
                    >
                      <div>
                        <p className="text-sm font-medium text-slate-800">{link.organizationName}</p>
                        <p className="text-[11px] text-slate-400">
                          {link.organizationTypeTitle}
                          {link.jobTitle ? ` — ${link.jobTitle}` : ''}
                          {link.department ? ` (${link.department})` : ''}
                        </p>
                      </div>
                      <span className="rounded-full bg-slate-200 px-2 py-0.5 text-[11px] text-slate-600">
                        {link.statusTitle}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : null}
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
