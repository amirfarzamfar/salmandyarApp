'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-hot-toast';
import { Check, Loader2, RefreshCcw, Store, X } from 'lucide-react';
import { marketplaceAdminService } from '@/services/marketplace-admin.service';
import {
  MarketplacePricingModelLabels,
  ServiceListingStatus,
  ServiceListingStatusLabels,
  toMarketplaceOptions,
  type ServiceListingDto,
  type ServiceListingQueryParams,
} from '@/types/marketplace';
import { Badge, PageHeader, ResponsiveTable, SectionCard, StateBlock, extractApiError } from '@/components/multi-tenancy/MtUi';
import { Button } from '@/components/ui/Button';

const statusTone = (status: ServiceListingStatus) => {
  switch (status) {
    case ServiceListingStatus.Published:
      return 'success' as const;
    case ServiceListingStatus.PendingReview:
      return 'warning' as const;
    case ServiceListingStatus.Rejected:
    case ServiceListingStatus.Suspended:
      return 'danger' as const;
    default:
      return 'muted' as const;
  }
};

function priceLabel(item: ServiceListingDto) {
  if (item.baseAmount == null) return MarketplacePricingModelLabels[item.pricingModel] ?? 'توافقی';
  const amount = item.baseAmount.toLocaleString('en-US').replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[Number(d)]);
  const unit = item.priceUnit?.trim() || MarketplacePricingModelLabels[item.pricingModel];
  return `${amount} تومان${unit ? ` / ${unit}` : ''}`;
}

export default function AdminMarketplaceListingsPage() {
  const queryClient = useQueryClient();
  const [filters, setFilters] = useState<ServiceListingQueryParams>({
    pageNumber: 1,
    pageSize: 20,
    status: ServiceListingStatus.PendingReview,
  });

  const listingsQuery = useQuery({
    queryKey: ['admin', 'marketplace', 'listings', filters],
    queryFn: () => marketplaceAdminService.getListings(filters),
  });

  const reviewMutation = useMutation({
    mutationFn: ({ id, approve, reason }: { id: string; approve: boolean; reason?: string | null }) =>
      marketplaceAdminService.reviewListing(id, approve, reason),
    onSuccess: async () => {
      toast.success('بازبینی خدمت ثبت شد.');
      await queryClient.invalidateQueries({ queryKey: ['admin', 'marketplace', 'listings'] });
    },
    onError: (error) => toast.error(extractApiError(error)),
  });

  const data = listingsQuery.data;
  const rows = (data?.items ?? []) as ServiceListingDto[];

  return (
    <div className="mx-auto max-w-6xl px-4 py-6">
      <PageHeader
        icon={Store}
        title="بازار خدمات — بازبینی خدمات"
        description="خدمات ارسال‌شده توسط ارائه‌دهندگان را تأیید یا رد کنید"
        actions={
          <Button variant="outline" size="sm" onClick={() => listingsQuery.refetch()}>
            <RefreshCcw className="h-4 w-4" />
            به‌روزرسانی
          </Button>
        }
      />

      <SectionCard className="mb-6">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-slate-500">جست‌وجو</span>
            <input
              value={filters.search ?? ''}
              onChange={(event) => setFilters({ ...filters, search: event.target.value || undefined, pageNumber: 1 })}
              placeholder="عنوان خدمت یا ارائه‌دهنده"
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
                  status: event.target.value ? (Number(event.target.value) as ServiceListingStatus) : undefined,
                  pageNumber: 1,
                })
              }
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-800 outline-none focus:border-teal-400"
            >
              <option value="">همه</option>
              {toMarketplaceOptions<ServiceListingStatus>(ServiceListingStatusLabels).map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
        </div>
      </SectionCard>

      <StateBlock
        loading={listingsQuery.isLoading}
        error={listingsQuery.error ? extractApiError(listingsQuery.error) : null}
        onRetry={() => listingsQuery.refetch()}
        empty={rows.length === 0}
        emptyText="خدمتی با این معیارها یافت نشد."
      >
        <SectionCard>
          <ResponsiveTable<ServiceListingDto>
            rows={rows}
            rowKey={(row) => row.id}
            columns={[
              {
                key: 'title',
                header: 'خدمت',
                primary: true,
                cell: (row) => (
                  <div>
                    <p className="font-medium text-slate-800">{row.title}</p>
                    <p className="mt-0.5 text-xs text-slate-400">
                      {row.providerDisplayName} · {row.categoryTitle}
                    </p>
                  </div>
                ),
              },
              { key: 'price', header: 'قیمت', cell: (row) => <span className="text-slate-600">{priceLabel(row)}</span> },
              { key: 'code', header: 'کد', cell: (row) => <span className="text-xs text-slate-500" dir="ltr">{row.code}</span> },
              {
                key: 'status',
                header: 'وضعیت',
                cell: (row) => <Badge tone={statusTone(row.status)}>{ServiceListingStatusLabels[row.status]}</Badge>,
              },
            ]}
            renderActions={(row) => (
              <>
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => reviewMutation.mutate({ id: row.id, approve: true })}
                  disabled={reviewMutation.isPending}
                >
                  <Check className="h-4 w-4" />
                  تأیید
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  className="text-rose-600 hover:bg-rose-50"
                  onClick={() => {
                    const reason = window.prompt('دلیل رد خدمت را وارد کنید:');
                    if (reason === null) return;
                    reviewMutation.mutate({ id: row.id, approve: false, reason: reason || null });
                  }}
                  disabled={reviewMutation.isPending}
                >
                  <X className="h-4 w-4" />
                  رد
                </Button>
              </>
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

      {reviewMutation.isPending && (
        <div className="fixed bottom-4 left-4 flex items-center gap-2 rounded-full bg-slate-900 px-4 py-2 text-xs text-white shadow-lg">
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
          در حال ثبت…
        </div>
      )}
    </div>
  );
}
