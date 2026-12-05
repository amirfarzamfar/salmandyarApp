'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-hot-toast';
import { RefreshCcw, Star } from 'lucide-react';
import { marketplaceOperationsService } from '@/services/marketplace-operations.service';
import {
  MarketplaceReviewStatus,
  MarketplaceReviewStatusLabels,
  toMarketplaceOperationsOptions,
  type ServiceReviewDto,
  type ServiceReviewQueryParams,
} from '@/types/marketplace-operations';
import { Badge, PageHeader, ResponsiveTable, SectionCard, StateBlock, extractApiError } from '@/components/multi-tenancy/MtUi';
import { Button } from '@/components/ui/Button';
import { OpsField, Pager, Stars, formatDateTime, opsInputClass } from '@/components/marketplace/MarketplaceOpsKit';

function reviewTone(status: MarketplaceReviewStatus) {
  if (status === MarketplaceReviewStatus.Published) return 'success' as const;
  if (status === MarketplaceReviewStatus.Rejected || status === MarketplaceReviewStatus.Hidden) return 'danger' as const;
  if (status === MarketplaceReviewStatus.PendingModeration) return 'warning' as const;
  return 'default' as const;
}

export default function AdminMarketplaceReviewsPage() {
  const queryClient = useQueryClient();
  const [filters, setFilters] = useState<ServiceReviewQueryParams>({ pageNumber: 1, pageSize: 20 });

  const reviewsQuery = useQuery({
    queryKey: ['admin', 'marketplace', 'ops', 'reviews', filters],
    queryFn: () => marketplaceOperationsService.adminGetReviews(filters),
  });

  const moderateMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: MarketplaceReviewStatus }) =>
      marketplaceOperationsService.adminModerateReview(id, { status, note: null }),
    onSuccess: async () => {
      toast.success('وضعیت نظر بازبینی شد.');
      await queryClient.invalidateQueries({ queryKey: ['admin', 'marketplace', 'ops', 'reviews'] });
    },
    onError: (error) => toast.error(extractApiError(error)),
  });

  const data = reviewsQuery.data;
  const rows = data?.items ?? [];

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader
        icon={Star}
        title="بازار خدمات — نظرات"
        description="نظرات و امتیازهای ثبت‌شده را بازبینی و پنهان/منتشر کنید"
        actions={
          <Button variant="outline" size="sm" onClick={() => reviewsQuery.refetch()}>
            <RefreshCcw className="h-4 w-4" />
            به‌روزرسانی
          </Button>
        }
      />

      <SectionCard className="mb-6">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <OpsField label="وضعیت">
            <select
              value={filters.status ?? ''}
              onChange={(e) =>
                setFilters({
                  ...filters,
                  status: e.target.value ? (Number(e.target.value) as MarketplaceReviewStatus) : undefined,
                  pageNumber: 1,
                })
              }
              className={opsInputClass}
            >
              <option value="">همه</option>
              {toMarketplaceOperationsOptions<MarketplaceReviewStatus>(MarketplaceReviewStatusLabels).map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </OpsField>
          <OpsField label="شناسهٔ پروفایل ارائه‌دهنده">
            <input
              dir="ltr"
              value={filters.providerProfileId ?? ''}
              onChange={(e) => setFilters({ ...filters, providerProfileId: e.target.value || undefined, pageNumber: 1 })}
              placeholder="Guid"
              className={opsInputClass}
            />
          </OpsField>
          <OpsField label="نمایش">
            <label className="flex items-center gap-2 pt-2 text-sm text-slate-700">
              <input
                type="checkbox"
                checked={Boolean(filters.reportedOnly)}
                onChange={(e) => setFilters({ ...filters, reportedOnly: e.target.checked || undefined, pageNumber: 1 })}
              />
              فقط نظرات گزارش‌شده
            </label>
          </OpsField>
        </div>
      </SectionCard>

      <StateBlock
        loading={reviewsQuery.isLoading}
        error={reviewsQuery.error ? extractApiError(reviewsQuery.error) : null}
        onRetry={() => reviewsQuery.refetch()}
        empty={rows.length === 0}
        emptyText="نظری یافت نشد."
      >
        <SectionCard>
          <ResponsiveTable<ServiceReviewDto>
            rows={rows}
            rowKey={(row) => row.id}
            columns={[
              {
                key: 'reviewer',
                header: 'نظر',
                primary: true,
                cell: (row) => (
                  <div>
                    <p className="font-medium text-slate-800">{row.reviewerName || 'کاربر'}</p>
                    <p className="mt-0.5 text-xs text-slate-400">
                      کد {row.bookingCode}
                      {row.isReported ? ' · گزارش‌شده' : ''}
                    </p>
                  </div>
                ),
              },
              { key: 'provider', header: 'ارائه‌دهنده', cell: (row) => <span className="text-slate-600">{row.providerDisplayName}</span> },
              {
                key: 'rating',
                header: 'امتیاز',
                cell: (row) => (
                  <div className="flex items-center gap-2">
                    <Stars value={row.overallRating} readOnly size={14} />
                    <span className="text-xs text-slate-500">{row.overallRating}</span>
                  </div>
                ),
              },
              { key: 'date', header: 'تاریخ', cell: (row) => <span className="text-slate-600">{formatDateTime(row.createdAt)}</span> },
              {
                key: 'status',
                header: 'وضعیت',
                cell: (row) => <Badge tone={reviewTone(row.status)}>{MarketplaceReviewStatusLabels[row.status]}</Badge>,
              },
            ]}
            renderActions={(row) => (
              <select
                value={row.status}
                onChange={(e) => moderateMutation.mutate({ id: row.id, status: Number(e.target.value) as MarketplaceReviewStatus })}
                disabled={moderateMutation.isPending}
                className="rounded-lg border border-slate-200 px-2 py-1 text-xs text-slate-700 outline-none focus:border-teal-400"
              >
                {toMarketplaceOperationsOptions<MarketplaceReviewStatus>(MarketplaceReviewStatusLabels).map((option) => (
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
