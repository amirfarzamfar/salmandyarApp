'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-hot-toast';
import { ClipboardList, Loader2, RefreshCcw } from 'lucide-react';
import { marketplaceAdminService } from '@/services/marketplace-admin.service';
import {
  MarketplaceRequestStatus,
  MarketplaceRequestStatusLabels,
  toMarketplaceOptions,
  type ServiceRequestDto,
  type ServiceRequestQueryParams,
} from '@/types/marketplace';
import { Badge, PageHeader, ResponsiveTable, SectionCard, StateBlock, extractApiError } from '@/components/multi-tenancy/MtUi';
import { Button } from '@/components/ui/Button';

const statusTone = (status: MarketplaceRequestStatus) => {
  switch (status) {
    case MarketplaceRequestStatus.Approved:
    case MarketplaceRequestStatus.ProposalReceived:
      return 'success' as const;
    case MarketplaceRequestStatus.Submitted:
    case MarketplaceRequestStatus.UnderReview:
    case MarketplaceRequestStatus.Matching:
    case MarketplaceRequestStatus.WaitingForProvider:
      return 'info' as const;
    case MarketplaceRequestStatus.Cancelled:
    case MarketplaceRequestStatus.NoProviderFound:
      return 'danger' as const;
    case MarketplaceRequestStatus.Draft:
      return 'muted' as const;
    default:
      return 'default' as const;
  }
};

export default function AdminMarketplaceRequestsPage() {
  const queryClient = useQueryClient();
  const [filters, setFilters] = useState<ServiceRequestQueryParams>({ pageNumber: 1, pageSize: 20 });

  const requestsQuery = useQuery({
    queryKey: ['admin', 'marketplace', 'requests', filters],
    queryFn: () => marketplaceAdminService.getRequests(filters),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: MarketplaceRequestStatus }) =>
      marketplaceAdminService.updateRequestStatus(id, { status }),
    onSuccess: async () => {
      toast.success('وضعیت درخواست به‌روزرسانی شد.');
      await queryClient.invalidateQueries({ queryKey: ['admin', 'marketplace', 'requests'] });
    },
    onError: (error) => toast.error(extractApiError(error)),
  });

  const data = requestsQuery.data;
  const rows = (data?.items ?? []) as ServiceRequestDto[];

  return (
    <div className="mx-auto max-w-6xl px-4 py-6">
      <PageHeader
        icon={ClipboardList}
        title="بازار خدمات — درخواست‌ها"
        description="درخواست‌های خدمت ثبت‌شده در بازار و وضعیت آن‌ها"
        actions={
          <Button variant="outline" size="sm" onClick={() => requestsQuery.refetch()}>
            <RefreshCcw className="h-4 w-4" />
            به‌روزرسانی
          </Button>
        }
      />

      <SectionCard className="mb-6">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-slate-500">جست‌وجو</span>
            <input
              value={filters.search ?? ''}
              onChange={(event) => setFilters({ ...filters, search: event.target.value || undefined, pageNumber: 1 })}
              placeholder="عنوان یا کد درخواست"
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-800 outline-none focus:border-teal-400"
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-slate-500">وضعیت</span>
            <select
              value={filters.status ?? ''}
              onChange={(event) =>
                setFilters({
                  ...filters,
                  status: event.target.value ? (Number(event.target.value) as MarketplaceRequestStatus) : undefined,
                  pageNumber: 1,
                })
              }
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-800 outline-none focus:border-teal-400"
            >
              <option value="">همه</option>
              {toMarketplaceOptions<MarketplaceRequestStatus>(MarketplaceRequestStatusLabels).map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-slate-500">شهر</span>
            <input
              value={filters.city ?? ''}
              onChange={(event) => setFilters({ ...filters, city: event.target.value || undefined, pageNumber: 1 })}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-800 outline-none focus:border-teal-400"
            />
          </label>
        </div>
      </SectionCard>

      <StateBlock
        loading={requestsQuery.isLoading}
        error={requestsQuery.error ? extractApiError(requestsQuery.error) : null}
        onRetry={() => requestsQuery.refetch()}
        empty={rows.length === 0}
        emptyText="درخواستی یافت نشد."
      >
        <SectionCard>
          <ResponsiveTable<ServiceRequestDto>
            rows={rows}
            rowKey={(row) => row.id}
            columns={[
              {
                key: 'title',
                header: 'درخواست',
                primary: true,
                cell: (row) => (
                  <div>
                    <p className="font-medium text-slate-800">{row.title}</p>
                    <p className="mt-0.5 text-xs text-slate-400">
                      کد {row.code} · {row.categoryTitle}
                    </p>
                  </div>
                ),
              },
              { key: 'seeker', header: 'متقاضی', cell: (row) => <span className="text-slate-600">{row.serviceSeekerName || '—'}</span> },
              { key: 'city', header: 'شهر', cell: (row) => <span className="text-slate-600">{row.city || '—'}</span> },
              {
                key: 'status',
                header: 'وضعیت',
                cell: (row) => <Badge tone={statusTone(row.status)}>{MarketplaceRequestStatusLabels[row.status]}</Badge>,
              },
            ]}
            renderActions={(row) => (
              <select
                value={row.status}
                onChange={(event) => updateMutation.mutate({ id: row.id, status: Number(event.target.value) as MarketplaceRequestStatus })}
                disabled={updateMutation.isPending}
                className="rounded-lg border border-slate-200 px-2 py-1 text-xs text-slate-700 outline-none focus:border-teal-400"
              >
                {toMarketplaceOptions<MarketplaceRequestStatus>(MarketplaceRequestStatusLabels).map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            )}
          />
          <div className="mt-4 flex items-center justify-between gap-2">
            <span className="text-xs text-slate-400">
              صفحهٔ {data?.pageNumber ?? 1} از {data?.totalPages ?? 1} — {data?.totalCount ?? 0} مورد
            </span>
            <div className="flex gap-2">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setFilters({ ...filters, pageNumber: (filters.pageNumber ?? 1) - 1 })}
                disabled={(filters.pageNumber ?? 1) <= 1}
              >
                قبلی
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setFilters({ ...filters, pageNumber: (filters.pageNumber ?? 1) + 1 })}
                disabled={(filters.pageNumber ?? 1) >= (data?.totalPages ?? 1)}
              >
                بعدی
              </Button>
            </div>
          </div>
        </SectionCard>
      </StateBlock>

      {updateMutation.isPending && (
        <div className="fixed bottom-4 left-4 flex items-center gap-2 rounded-full bg-slate-900 px-4 py-2 text-xs text-white shadow-lg">
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
          در حال ثبت…
        </div>
      )}
    </div>
  );
}
