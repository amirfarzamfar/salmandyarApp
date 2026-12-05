'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-hot-toast';
import { CalendarCheck, RefreshCcw } from 'lucide-react';
import { marketplaceOperationsService } from '@/services/marketplace-operations.service';
import {
  MarketplaceBookingStatus,
  MarketplaceBookingStatusLabels,
  toMarketplaceOperationsOptions,
  type ServiceBookingDto,
  type ServiceBookingQueryParams,
} from '@/types/marketplace-operations';
import { Badge, PageHeader, ResponsiveTable, SectionCard, StateBlock, extractApiError } from '@/components/multi-tenancy/MtUi';
import { Button } from '@/components/ui/Button';
import { OpsField, Pager, formatDateTime, opsInputClass } from '@/components/marketplace/MarketplaceOpsKit';

function bookingTone(status: MarketplaceBookingStatus) {
  if (status === MarketplaceBookingStatus.Completed) return 'success' as const;
  if (status === MarketplaceBookingStatus.Cancelled || status === MarketplaceBookingStatus.NoShow) return 'danger' as const;
  if (status === MarketplaceBookingStatus.Disputed) return 'warning' as const;
  if (status === MarketplaceBookingStatus.InProgress) return 'info' as const;
  return 'default' as const;
}

export default function AdminMarketplaceBookingsPage() {
  const queryClient = useQueryClient();
  const [filters, setFilters] = useState<ServiceBookingQueryParams>({ pageNumber: 1, pageSize: 20 });

  const bookingsQuery = useQuery({
    queryKey: ['admin', 'marketplace', 'ops', 'bookings', filters],
    queryFn: () => marketplaceOperationsService.adminGetBookings(filters),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: MarketplaceBookingStatus }) =>
      marketplaceOperationsService.adminUpdateBookingStatus(id, { status, note: null }),
    onSuccess: async () => {
      toast.success('وضعیت رزرو به‌روزرسانی شد.');
      await queryClient.invalidateQueries({ queryKey: ['admin', 'marketplace', 'ops', 'bookings'] });
    },
    onError: (error) => toast.error(extractApiError(error)),
  });

  const data = bookingsQuery.data;
  const rows = data?.items ?? [];

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader
        icon={CalendarCheck}
        title="بازار خدمات — رزروها"
        description="رزروهای ثبت‌شده در بازار و مدیریت وضعیت آن‌ها"
        actions={
          <Button variant="outline" size="sm" onClick={() => bookingsQuery.refetch()}>
            <RefreshCcw className="h-4 w-4" />
            به‌روزرسانی
          </Button>
        }
      />

      <SectionCard className="mb-6">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <OpsField label="جست‌وجو">
            <input
              value={filters.search ?? ''}
              onChange={(e) => setFilters({ ...filters, search: e.target.value || undefined, pageNumber: 1 })}
              placeholder="عنوان یا کد رزرو"
              className={opsInputClass}
            />
          </OpsField>
          <OpsField label="وضعیت">
            <select
              value={filters.status ?? ''}
              onChange={(e) =>
                setFilters({
                  ...filters,
                  status: e.target.value ? (Number(e.target.value) as MarketplaceBookingStatus) : undefined,
                  pageNumber: 1,
                })
              }
              className={opsInputClass}
            >
              <option value="">همه</option>
              {toMarketplaceOperationsOptions<MarketplaceBookingStatus>(MarketplaceBookingStatusLabels).map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </OpsField>
          <OpsField label="شهر">
            <input
              value={filters.city ?? ''}
              onChange={(e) => setFilters({ ...filters, city: e.target.value || undefined, pageNumber: 1 })}
              className={opsInputClass}
            />
          </OpsField>
        </div>
      </SectionCard>

      <StateBlock
        loading={bookingsQuery.isLoading}
        error={bookingsQuery.error ? extractApiError(bookingsQuery.error) : null}
        onRetry={() => bookingsQuery.refetch()}
        empty={rows.length === 0}
        emptyText="رزروی یافت نشد."
      >
        <SectionCard>
          <ResponsiveTable<ServiceBookingDto>
            rows={rows}
            rowKey={(row) => row.id}
            columns={[
              {
                key: 'title',
                header: 'رزرو',
                primary: true,
                cell: (row) => (
                  <div>
                    <p className="font-medium text-slate-800">{row.title}</p>
                    <p className="mt-0.5 text-xs text-slate-400">
                      کد {row.code} · ارائه‌دهنده {row.providerDisplayName}
                    </p>
                  </div>
                ),
              },
              { key: 'seeker', header: 'متقاضی', cell: (row) => <span className="text-slate-600">{row.serviceSeekerName || '—'}</span> },
              { key: 'city', header: 'شهر', cell: (row) => <span className="text-slate-600">{row.city || '—'}</span> },
              { key: 'schedule', header: 'زمان شروع', cell: (row) => <span className="text-slate-600">{formatDateTime(row.scheduledStartAt)}</span> },
              {
                key: 'amount',
                header: 'مبلغ',
                cell: (row) => (
                  <span className="text-slate-600">
                    {row.agreedAmount ? `${row.agreedAmount.toLocaleString('fa-IR')} تومان` : '—'}
                  </span>
                ),
              },
              {
                key: 'status',
                header: 'وضعیت',
                cell: (row) => <Badge tone={bookingTone(row.status)}>{MarketplaceBookingStatusLabels[row.status]}</Badge>,
              },
            ]}
            renderActions={(row) => (
              <select
                value={row.status}
                onChange={(e) => updateMutation.mutate({ id: row.id, status: Number(e.target.value) as MarketplaceBookingStatus })}
                disabled={updateMutation.isPending}
                className="rounded-lg border border-slate-200 px-2 py-1 text-xs text-slate-700 outline-none focus:border-teal-400"
              >
                {toMarketplaceOperationsOptions<MarketplaceBookingStatus>(MarketplaceBookingStatusLabels).map((option) => (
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
