'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { toast } from 'react-hot-toast';
import { Search, Users } from 'lucide-react';
import { globalDirectoryService, organizationService } from '@/services/multi-tenancy';
import {
  type GlobalPatientDetailDto,
  type GlobalPatientListItemDto,
} from '@/types/multi-tenancy';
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

export default function PlatformPatientsPage() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [organizationId, setOrganizationId] = useState('');
  const [multiOrgOnly, setMultiOrgOnly] = useState(false);
  const [detail, setDetail] = useState<GlobalPatientDetailDto | null>(null);

  const orgsQuery = useQuery({
    queryKey: ['platform', 'organizations', 'lookup'],
    queryFn: () => organizationService.getLookup(),
  });

  const patientsQuery = useQuery({
    queryKey: ['platform', 'global-patients', page, search, organizationId, multiOrgOnly],
    queryFn: () =>
      globalDirectoryService.getPatients({
        pageNumber: page,
        pageSize: 20,
        search: search || undefined,
        organizationId: organizationId ? Number(organizationId) : undefined,
        multiOrganizationOnly: multiOrgOnly || undefined,
      }),
  });

  const openDetail = async (patient: GlobalPatientListItemDto) => {
    try {
      setDetail(await globalDirectoryService.getPatient(patient.careRecipientId));
    } catch (error) {
      toast.error(extractApiError(error));
    }
  };

  const items = patientsQuery.data?.items ?? [];

  const columns: DataColumn<GlobalPatientListItemDto>[] = [
    {
      key: 'name',
      header: 'نام',
      primary: true,
      cell: (patient) => (
        <button
          type="button"
          onClick={() => openDetail(patient)}
          className="font-medium text-teal-700 hover:underline"
        >
          {patient.fullName}
        </button>
      ),
    },
    {
      key: 'nationalCode',
      header: 'کد ملی',
      mobileHidden: true,
      cell: (patient) => <span className="text-slate-600">{patient.nationalCode ?? '—'}</span>,
    },
    {
      key: 'phone',
      header: 'تلفن',
      mobileHidden: true,
      cell: (patient) => <span className="text-slate-600">{patient.phoneNumber ?? '—'}</span>,
    },
    {
      key: 'age',
      header: 'سن',
      cell: (patient) => <span className="text-slate-600">{patient.age ?? '—'}</span>,
    },
    {
      key: 'status',
      header: 'وضعیت',
      cell: (patient) => <span className="text-slate-600">{patient.currentStatus}</span>,
    },
    {
      key: 'organizationCount',
      header: 'تعداد سازمان',
      cell: (patient) => (
        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-700">
          {numberFormat.format(patient.organizationCount)}
        </span>
      ),
    },
    {
      key: 'organizations',
      header: 'سازمان‌ها',
      mobileHidden: true,
      cell: (patient) => (
        <span className="text-xs text-slate-500">
          {patient.organizations.map((link) => link.organizationName).join('، ') || '—'}
        </span>
      ),
    },
  ];

  return (
    <div className="mx-auto max-w-6xl px-4 py-6">
      <PageHeader
        icon={Users}
        title="دایرکتوری سراسری بیماران"
        description="مشاهده بیماران تمام سازمان‌ها و عضویت چندسازمانی آن‌ها"
      />

      <SectionCard className="mb-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="relative">
            <Search className="absolute right-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              className={`${inputClass} pr-9`}
              placeholder="جستجوی نام / کد ملی / تلفن…"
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
          <label className="flex items-center gap-2 self-center text-sm text-slate-600">
            <input type="checkbox" checked={multiOrgOnly} onChange={(e) => setMultiOrgOnly(e.target.checked)} />
            فقط بیماران چندسازمانی
          </label>
        </div>
      </SectionCard>

      <SectionCard
        title="فهرست بیماران"
        description={`${numberFormat.format(patientsQuery.data?.totalCount ?? 0)} بیمار`}
      >
        <StateBlock
          loading={patientsQuery.isLoading}
          error={patientsQuery.error ? extractApiError(patientsQuery.error) : null}
          onRetry={() => patientsQuery.refetch()}
          empty={items.length === 0}
          emptyText="بیماری یافت نشد."
        >
          <ResponsiveTable
            columns={columns}
            rows={items}
            rowKey={(patient) => patient.careRecipientId}
            emptyText="بیماری یافت نشد."
          />

          {patientsQuery.data && patientsQuery.data.totalPages > 1 ? (
            <div className="mt-4 flex items-center justify-center gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={!patientsQuery.data.hasPreviousPage}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                قبلی
              </Button>
              <span className="text-xs text-slate-500">
                صفحه {numberFormat.format(patientsQuery.data.pageNumber)} از{' '}
                {numberFormat.format(patientsQuery.data.totalPages)}
              </span>
              <Button
                variant="outline"
                size="sm"
                disabled={!patientsQuery.data.hasNextPage}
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
            <DialogDescription>پرونده بیمار در سطح پلتفرم</DialogDescription>
          </DialogHeader>

          {detail ? (
            <div className="space-y-4 text-sm">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                <Info label="کد ملی" value={detail.nationalCode ?? '—'} />
                <Info label="تلفن" value={detail.phoneNumber ?? '—'} />
                <Info
                  label="تاریخ تولد"
                  value={new Date(detail.dateOfBirth).toLocaleDateString('fa-IR')}
                />
                <Info label="وضعیت فعلی" value={detail.currentStatus} />
                <Info label="تشخیص اصلی" value={detail.primaryDiagnosis || '—'} />
                <Info label="پرستار مسئول" value={detail.responsibleNurseName ?? '—'} />
                <Info label="علائم حیاتی ثبت‌شده" value={numberFormat.format(detail.vitalSignCount)} />
                <Info label="گزارش‌های پرستاری" value={numberFormat.format(detail.nursingReportCount)} />
                <Info label="عضویت سازمانی" value={numberFormat.format(detail.organizationCount)} />
              </div>

              <div>
                <p className="mb-2 font-medium text-slate-700">سازمان‌های مرتبط</p>
                <div className="space-y-2">
                  {detail.organizations.map((link) => (
                    <div
                      key={link.organizationId}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-2"
                    >
                      <div>
                        <p className="text-sm font-medium text-slate-800">{link.organizationName}</p>
                        <p className="text-[11px] text-slate-400">
                          {link.organizationTypeTitle} {link.organizationPatientCode ? `— کد: ${link.organizationPatientCode}` : ''}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 text-[11px]">
                        {link.isPrimary ? (
                          <span className="rounded-full bg-teal-100 px-2 py-0.5 text-teal-700">سازمان اصلی</span>
                        ) : null}
                        <span className="rounded-full bg-slate-200 px-2 py-0.5 text-slate-600">{link.statusTitle}</span>
                      </div>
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
