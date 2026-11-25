'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Activity, RefreshCcw, Search } from 'lucide-react';
import { auditService, organizationService } from '@/services/multi-tenancy';
import { type OrganizationAuditLogDto } from '@/types/multi-tenancy';
import {
  PageHeader,
  SectionCard,
  StateBlock,
  ResponsiveTable,
  type DataColumn,
  extractApiError,
} from '@/components/multi-tenancy/MtUi';
import { Button } from '@/components/ui/Button';

const numberFormat = new Intl.NumberFormat('fa-IR');

const inputClass =
  'w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-teal-500 focus:outline-none focus:ring-1 focus:ring-teal-500';

export default function PlatformAuditPage() {
  const [page, setPage] = useState(1);
  const [organizationId, setOrganizationId] = useState('');
  const [action, setAction] = useState('');
  const [entityName, setEntityName] = useState('');

  const orgsQuery = useQuery({
    queryKey: ['platform', 'organizations', 'lookup'],
    queryFn: () => organizationService.getLookup(),
  });

  const auditQuery = useQuery({
    queryKey: ['platform', 'audit', page, organizationId, action, entityName],
    queryFn: () =>
      auditService.getAllAudit({
        pageNumber: page,
        pageSize: 20,
        organizationId: organizationId ? Number(organizationId) : undefined,
        action: action || undefined,
        entityName: entityName || undefined,
      }),
  });

  const items = auditQuery.data?.items ?? [];

  const columns: DataColumn<OrganizationAuditLogDto>[] = [
    {
      key: 'time',
      header: 'زمان',
      mobileHidden: true,
      cell: (log) => (
        <span className="text-xs text-slate-500">
          {new Date(log.occurredAt).toLocaleString('fa-IR')}
        </span>
      ),
    },
    {
      key: 'organization',
      header: 'سازمان',
      primary: true,
      cell: (log) => <span className="text-slate-700">{log.organizationName ?? '—'}</span>,
    },
    {
      key: 'user',
      header: 'کاربر',
      cell: (log) => <span className="text-slate-600">{log.userDisplayName ?? '—'}</span>,
    },
    {
      key: 'action',
      header: 'عملیات',
      cell: (log) => (
        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-700">{log.action}</span>
      ),
    },
    {
      key: 'entity',
      header: 'موجودیت',
      mobileHidden: true,
      cell: (log) => (
        <span className="text-xs text-slate-500">
          {log.entityName ?? '—'}
          {log.entityId ? ` #${log.entityId}` : ''}
        </span>
      ),
    },
    {
      key: 'description',
      header: 'توضیحات',
      mobileHidden: true,
      cell: (log) => <span className="text-xs text-slate-500">{log.description ?? '—'}</span>,
    },
    {
      key: 'impersonation',
      header: 'ورود مدیریتی',
      mobileHidden: true,
      cell: (log) =>
        log.isImpersonation ? (
          <span className="rounded-full bg-amber-100 px-2 py-0.5 text-amber-700">
            بله{log.impersonationReason ? ` — ${log.impersonationReason}` : ''}
          </span>
        ) : (
          <span className="text-slate-400">—</span>
        ),
    },
  ];

  return (
    <div className="mx-auto max-w-6xl px-4 py-6">
      <PageHeader
        icon={Activity}
        title="فعالیت‌های پلتفرم"
        description="گزارش رویدادهای حساس ثبت‌شده در تمام سازمان‌ها"
        actions={
          <Button variant="outline" size="sm" onClick={() => auditQuery.refetch()}>
            <RefreshCcw className="h-4 w-4" />
            به‌روزرسانی
          </Button>
        }
      />

      <SectionCard className="mb-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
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
            placeholder="نوع عملیات (Create / Update / …)"
            value={action}
            onChange={(e) => {
              setAction(e.target.value);
              setPage(1);
            }}
          />
          <div className="relative">
            <Search className="absolute right-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              className={`${inputClass} pr-9`}
              placeholder="نام موجودیت (Organization / …)"
              value={entityName}
              onChange={(e) => {
                setEntityName(e.target.value);
                setPage(1);
              }}
            />
          </div>
        </div>
      </SectionCard>

      <SectionCard
        title="گزارش فعالیت‌ها"
        description={`${numberFormat.format(auditQuery.data?.totalCount ?? 0)} رویداد`}
      >
        <StateBlock
          loading={auditQuery.isLoading}
          error={auditQuery.error ? extractApiError(auditQuery.error) : null}
          onRetry={() => auditQuery.refetch()}
          empty={items.length === 0}
          emptyText="رویدادی ثبت نشده است."
        >
          <ResponsiveTable
            columns={columns}
            rows={items}
            rowKey={(log) => log.id}
            emptyText="رویدادی ثبت نشده است."
          />

          {auditQuery.data && auditQuery.data.totalPages > 1 ? (
            <div className="mt-4 flex items-center justify-center gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={!auditQuery.data.hasPreviousPage}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                قبلی
              </Button>
              <span className="text-xs text-slate-500">
                صفحه {numberFormat.format(auditQuery.data.pageNumber)} از {numberFormat.format(auditQuery.data.totalPages)}
              </span>
              <Button
                variant="outline"
                size="sm"
                disabled={!auditQuery.data.hasNextPage}
                onClick={() => setPage((p) => p + 1)}
              >
                بعدی
              </Button>
            </div>
          ) : null}
        </StateBlock>
      </SectionCard>
    </div>
  );
}
