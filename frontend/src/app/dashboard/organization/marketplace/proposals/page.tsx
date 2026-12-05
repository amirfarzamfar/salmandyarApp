'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ClipboardList, RefreshCcw } from 'lucide-react';
import { marketplaceOperationsService } from '@/services/marketplace-operations.service';
import {
  MarketplaceProposalStatus,
  MarketplaceProposalStatusLabels,
  toMarketplaceOperationsOptions,
  type ServiceProposalDto,
  type ServiceProposalQueryParams,
} from '@/types/marketplace-operations';
import { Badge, PageHeader, ResponsiveTable, SectionCard, StateBlock, extractApiError } from '@/components/multi-tenancy/MtUi';
import { Button } from '@/components/ui/Button';
import { OpsField, Pager, formatDateTime, opsInputClass } from '@/components/marketplace/MarketplaceOpsKit';

function proposalTone(status: MarketplaceProposalStatus) {
  if (status === MarketplaceProposalStatus.Accepted) return 'success' as const;
  if (status === MarketplaceProposalStatus.Rejected || status === MarketplaceProposalStatus.Expired || status === MarketplaceProposalStatus.Withdrawn)
    return 'danger' as const;
  if (status === MarketplaceProposalStatus.UnderReview) return 'info' as const;
  return 'default' as const;
}

export default function OrganizationMarketplaceProposalsPage() {
  const [filters, setFilters] = useState<ServiceProposalQueryParams>({ pageNumber: 1, pageSize: 20 });

  const proposalsQuery = useQuery({
    queryKey: ['organization', 'marketplace', 'ops', 'proposals', filters],
    queryFn: () => marketplaceOperationsService.orgGetProposals(filters),
  });

  const data = proposalsQuery.data;
  const rows = data?.items ?? [];

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader
        icon={ClipboardList}
        title="بازار خدمات سازمان — پیشنهادها"
        description="پیشنهادهای ثبت‌شده توسط ارائه‌دهندهٔ حقوقی سازمان"
        actions={
          <Button variant="outline" size="sm" onClick={() => proposalsQuery.refetch()}>
            <RefreshCcw className="h-4 w-4" />
            به‌روزرسانی
          </Button>
        }
      />

      <SectionCard className="mb-6">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <OpsField label="وضعیت">
            <select
              value={filters.status ?? ''}
              onChange={(e) =>
                setFilters({
                  ...filters,
                  status: e.target.value ? (Number(e.target.value) as MarketplaceProposalStatus) : undefined,
                  pageNumber: 1,
                })
              }
              className={opsInputClass}
            >
              <option value="">همه</option>
              {toMarketplaceOperationsOptions<MarketplaceProposalStatus>(MarketplaceProposalStatusLabels).map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </OpsField>
          <OpsField label="شناسهٔ درخواست خدمت">
            <input
              dir="ltr"
              value={filters.serviceRequestId ?? ''}
              onChange={(e) => setFilters({ ...filters, serviceRequestId: e.target.value || undefined, pageNumber: 1 })}
              placeholder="Guid"
              className={opsInputClass}
            />
          </OpsField>
        </div>
      </SectionCard>

      <StateBlock
        loading={proposalsQuery.isLoading}
        error={proposalsQuery.error ? extractApiError(proposalsQuery.error) : null}
        onRetry={() => proposalsQuery.refetch()}
        empty={rows.length === 0}
        emptyText="پیشنهادی یافت نشد."
      >
        <SectionCard>
          <ResponsiveTable<ServiceProposalDto>
            rows={rows}
            rowKey={(row) => row.id}
            columns={[
              {
                key: 'provider',
                header: 'ارائه‌دهنده',
                primary: true,
                cell: (row) => (
                  <div>
                    <p className="font-medium text-slate-800">{row.providerDisplayName}</p>
                    <p className="mt-0.5 text-xs text-slate-400">کد {row.code}</p>
                  </div>
                ),
              },
              { key: 'request', header: 'درخواست', cell: (row) => <span className="text-slate-600">{row.requestTitle || row.requestCode}</span> },
              {
                key: 'amount',
                header: 'مبلغ',
                cell: (row) => <span className="text-slate-600">{row.amount.toLocaleString('fa-IR')} تومان</span>,
              },
              { key: 'created', header: 'تاریخ ثبت', cell: (row) => <span className="text-slate-600">{formatDateTime(row.createdAt)}</span> },
              {
                key: 'status',
                header: 'وضعیت',
                cell: (row) => <Badge tone={proposalTone(row.status)}>{MarketplaceProposalStatusLabels[row.status]}</Badge>,
              },
            ]}
          />
          <Pager
            page={data?.pageNumber ?? 1}
            totalPages={data?.totalPages ?? 1}
            totalCount={data?.totalCount}
            onPage={(page) => setFilters({ ...filters, pageNumber: page })}
          />
        </SectionCard>
      </StateBlock>
    </div>
  );
}
