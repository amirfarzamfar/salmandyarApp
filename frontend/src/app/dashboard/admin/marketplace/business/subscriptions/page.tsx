'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-hot-toast';
import { RefreshCcw, Repeat } from 'lucide-react';
import { marketplaceBusinessService } from '@/services/marketplace-business.service';
import {
  SubscriptionStatus,
  SubscriptionStatusLabels,
  toMarketplaceBusinessOptions,
  type MarketplaceProviderSubscriptionDto,
  type MarketplaceProviderSubscriptionQueryParams,
} from '@/types/marketplace-business';
import { Badge, PageHeader, ResponsiveTable, SectionCard, StateBlock, extractApiError } from '@/components/multi-tenancy/MtUi';
import { Button } from '@/components/ui/Button';
import { OpsField, Pager, formatDateTime, opsInputClass } from '@/components/marketplace/MarketplaceOpsKit';

const money = (v?: number | null) => (v == null ? '—' : `${v.toLocaleString('fa-IR')} تومان`);

const statusTone = (status: SubscriptionStatus) => {
  if (status === SubscriptionStatus.Active) return 'success' as const;
  if (status === SubscriptionStatus.Expired || status === SubscriptionStatus.Cancelled) return 'danger' as const;
  if (status === SubscriptionStatus.Suspended) return 'warning' as const;
  return 'info' as const;
};

export default function AdminMarketplaceSubscriptionsPage() {
  const queryClient = useQueryClient();
  const [filters, setFilters] = useState<MarketplaceProviderSubscriptionQueryParams>({
    pageNumber: 1,
    pageSize: 20,
  });

  const subscriptionsQuery = useQuery({
    queryKey: ['admin', 'marketplace', 'business', 'subscriptions', filters],
    queryFn: () => marketplaceBusinessService.adminGetSubscriptions(filters),
  });

  const plansQuery = useQuery({
    queryKey: ['admin', 'marketplace', 'business', 'plans'],
    queryFn: () => marketplaceBusinessService.adminGetPlans(true),
  });

  const invalidate = () =>
    queryClient.invalidateQueries({ queryKey: ['admin', 'marketplace', 'business', 'subscriptions'] });

  const statusMutation = useMutation({
    mutationFn: ({ id, status }: { id: number; status: SubscriptionStatus }) =>
      marketplaceBusinessService.adminSetSubscriptionStatus(id, status),
    onSuccess: async () => {
      toast.success('وضعیت اشتراک به‌روزرسانی شد.');
      await invalidate();
    },
    onError: (error) => toast.error(extractApiError(error)),
  });

  const data = subscriptionsQuery.data;
  const rows = data?.items ?? [];

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <PageHeader
        icon={Repeat}
        title="کسب‌وکار بازار — اشتراک‌های ارائه‌دهنده"
        description="مشاهده و مدیریت وضعیت اشتراک ارائه‌دهندگان در پلن‌های بازار"
        actions={
          <Button variant="outline" size="sm" onClick={() => subscriptionsQuery.refetch()}>
            <RefreshCcw className="h-4 w-4" />
            به‌روزرسانی
          </Button>
        }
      />

      <SectionCard>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <OpsField label="جست‌وجو">
            <input
              value={filters.search ?? ''}
              onChange={(e) => setFilters({ ...filters, search: e.target.value || undefined, pageNumber: 1 })}
              placeholder="نام ارائه‌دهنده یا پلن"
              className={opsInputClass}
            />
          </OpsField>
          <OpsField label="وضعیت">
            <select
              value={filters.status ?? ''}
              onChange={(e) =>
                setFilters({
                  ...filters,
                  status: e.target.value ? (Number(e.target.value) as SubscriptionStatus) : undefined,
                  pageNumber: 1,
                })
              }
              className={opsInputClass}
            >
              <option value="">همه</option>
              {toMarketplaceBusinessOptions<SubscriptionStatus>(SubscriptionStatusLabels).map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </OpsField>
          <OpsField label="پلن">
            <select
              value={filters.planId ?? ''}
              onChange={(e) =>
                setFilters({
                  ...filters,
                  planId: e.target.value ? Number(e.target.value) : undefined,
                  pageNumber: 1,
                })
              }
              className={opsInputClass}
            >
              <option value="">همه</option>
              {(plansQuery.data ?? []).map((plan) => (
                <option key={plan.id} value={plan.id}>
                  {plan.name}
                </option>
              ))}
            </select>
          </OpsField>
        </div>
      </SectionCard>

      <StateBlock
        loading={subscriptionsQuery.isLoading}
        error={subscriptionsQuery.error ? extractApiError(subscriptionsQuery.error) : null}
        onRetry={() => subscriptionsQuery.refetch()}
        empty={rows.length === 0}
        emptyText="اشتراکی یافت نشد."
      >
        <SectionCard>
          <ResponsiveTable<MarketplaceProviderSubscriptionDto>
            rows={rows}
            rowKey={(row) => row.id}
            columns={[
              {
                key: 'provider',
                header: 'ارائه‌دهنده',
                primary: true,
                cell: (row) => <span className="font-medium text-slate-800">{row.providerDisplayName}</span>,
              },
              { key: 'plan', header: 'پلن', cell: (row) => <span className="text-slate-600">{row.planName}</span> },
              {
                key: 'status',
                header: 'وضعیت',
                cell: (row) => <Badge tone={statusTone(row.status)}>{SubscriptionStatusLabels[row.status]}</Badge>,
              },
              {
                key: 'price',
                header: 'مبلغ مؤثر',
                cell: (row) => <span className="text-slate-600">{money(row.effectivePrice)}</span>,
              },
              {
                key: 'start',
                header: 'شروع',
                cell: (row) => <span className="text-xs text-slate-500">{formatDateTime(row.startDate)}</span>,
              },
              {
                key: 'end',
                header: 'پایان',
                cell: (row) => <span className="text-xs text-slate-500">{formatDateTime(row.endDate)}</span>,
              },
              {
                key: 'autoRenew',
                header: 'تمدید خودکار',
                cell: (row) => (
                  <Badge tone={row.autoRenew ? 'success' : 'muted'}>{row.autoRenew ? 'فعال' : 'غیرفعال'}</Badge>
                ),
              },
            ]}
            renderActions={(row) => (
              <select
                value={row.status}
                onChange={(e) =>
                  statusMutation.mutate({ id: row.id, status: Number(e.target.value) as SubscriptionStatus })
                }
                disabled={statusMutation.isPending}
                className="rounded-lg border border-slate-200 px-2 py-1 text-xs text-slate-700 outline-none focus:border-teal-400"
              >
                {toMarketplaceBusinessOptions<SubscriptionStatus>(SubscriptionStatusLabels).map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            )}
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
