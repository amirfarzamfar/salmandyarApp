'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-hot-toast';
import { CreditCard, Loader2, RefreshCcw, RotateCcw } from 'lucide-react';
import { marketplaceBusinessService } from '@/services/marketplace-business.service';
import {
  MarketplacePaymentStatus,
  MarketplacePaymentStatusLabels,
  toMarketplaceBusinessOptions,
  type MarketplacePaymentDto,
  type MarketplacePaymentQueryParams,
} from '@/types/marketplace-business';
import { Badge, PageHeader, ResponsiveTable, SectionCard, StateBlock, extractApiError } from '@/components/multi-tenancy/MtUi';
import { Button } from '@/components/ui/Button';
import { OpsField, Pager, formatDateTime, opsInputClass } from '@/components/marketplace/MarketplaceOpsKit';

const money = (v?: number | null) => (v == null ? '—' : `${v.toLocaleString('fa-IR')} تومان`);

const statusTone = (status: MarketplacePaymentStatus) => {
  if (status === MarketplacePaymentStatus.Paid) return 'success' as const;
  if (status === MarketplacePaymentStatus.Failed) return 'danger' as const;
  if (status === MarketplacePaymentStatus.Refunded || status === MarketplacePaymentStatus.PartiallyRefunded)
    return 'warning' as const;
  return 'info' as const;
};

interface RefundState {
  id: string;
  code: string;
  amount: string;
  reason: string;
}

export default function AdminMarketplacePaymentsPage() {
  const queryClient = useQueryClient();
  const [filters, setFilters] = useState<MarketplacePaymentQueryParams>({ pageNumber: 1, pageSize: 20 });
  const [refund, setRefund] = useState<RefundState | null>(null);

  const paymentsQuery = useQuery({
    queryKey: ['admin', 'marketplace', 'business', 'payments', filters],
    queryFn: () => marketplaceBusinessService.adminGetPayments(filters),
  });

  const invalidate = () =>
    queryClient.invalidateQueries({ queryKey: ['admin', 'marketplace', 'business', 'payments'] });

  const markPaidMutation = useMutation({
    mutationFn: (id: string) => marketplaceBusinessService.adminMarkPaymentPaid(id),
    onSuccess: async () => {
      toast.success('پرداخت با وضعیت پرداخت‌شده ثبت شد.');
      await invalidate();
    },
    onError: (error) => toast.error(extractApiError(error)),
  });

  const refundMutation = useMutation({
    mutationFn: () =>
      marketplaceBusinessService.adminRefundPayment(refund!.id, {
        amount: Number(refund!.amount) || 0,
        reason: refund!.reason.trim() ? refund!.reason.trim() : null,
      }),
    onSuccess: async () => {
      toast.success('بازگشت وجه ثبت شد.');
      setRefund(null);
      await invalidate();
    },
    onError: (error) => toast.error(extractApiError(error)),
  });

  const data = paymentsQuery.data;
  const rows = data?.items ?? [];

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <PageHeader
        icon={CreditCard}
        title="کسب‌وکار بازار — پرداخت‌ها"
        description="مدیریت پرداخت‌های رزروها، ثبت پرداخت و بازگشت وجه"
        actions={
          <Button variant="outline" size="sm" onClick={() => paymentsQuery.refetch()}>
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
              placeholder="کد پرداخت یا رزرو"
              className={opsInputClass}
            />
          </OpsField>
          <OpsField label="وضعیت">
            <select
              value={filters.status ?? ''}
              onChange={(e) =>
                setFilters({
                  ...filters,
                  status: e.target.value ? (Number(e.target.value) as MarketplacePaymentStatus) : undefined,
                  pageNumber: 1,
                })
              }
              className={opsInputClass}
            >
              <option value="">همه</option>
              {toMarketplaceBusinessOptions<MarketplacePaymentStatus>(MarketplacePaymentStatusLabels).map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </OpsField>
          <OpsField label="از تاریخ">
            <input
              type="date"
              value={filters.fromDate ?? ''}
              onChange={(e) => setFilters({ ...filters, fromDate: e.target.value || undefined, pageNumber: 1 })}
              className={opsInputClass}
            />
          </OpsField>
          <OpsField label="تا تاریخ">
            <input
              type="date"
              value={filters.toDate ?? ''}
              onChange={(e) => setFilters({ ...filters, toDate: e.target.value || undefined, pageNumber: 1 })}
              className={opsInputClass}
            />
          </OpsField>
        </div>
      </SectionCard>

      {refund && (
        <SectionCard title={`بازگشت وجه — ${refund.code}`}>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <OpsField label="مبلغ بازگشت (تومان)">
              <input
                value={refund.amount}
                onChange={(e) => setRefund({ ...refund, amount: e.target.value })}
                inputMode="numeric"
                className={opsInputClass}
              />
            </OpsField>
            <OpsField label="دلیل">
              <input
                value={refund.reason}
                onChange={(e) => setRefund({ ...refund, reason: e.target.value })}
                className={opsInputClass}
              />
            </OpsField>
          </div>
          <div className="mt-4 flex justify-end gap-2">
            <Button variant="ghost" size="sm" onClick={() => setRefund(null)}>
              انصراف
            </Button>
            <Button size="sm" onClick={() => refundMutation.mutate()} disabled={refundMutation.isPending}>
              {refundMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
              ثبت بازگشت وجه
            </Button>
          </div>
        </SectionCard>
      )}

      <StateBlock
        loading={paymentsQuery.isLoading}
        error={paymentsQuery.error ? extractApiError(paymentsQuery.error) : null}
        onRetry={() => paymentsQuery.refetch()}
        empty={rows.length === 0}
        emptyText="پرداختی یافت نشد."
      >
        <SectionCard>
          <ResponsiveTable<MarketplacePaymentDto>
            rows={rows}
            rowKey={(row) => row.id}
            columns={[
              {
                key: 'booking',
                header: 'رزرو / پرداخت',
                primary: true,
                cell: (row) => (
                  <div>
                    <p className="font-medium text-slate-800">{row.bookingTitle}</p>
                    <p className="mt-0.5 text-xs text-slate-400">
                      کد رزرو {row.bookingCode} · پرداخت {row.code}
                    </p>
                  </div>
                ),
              },
              {
                key: 'provider',
                header: 'ارائه‌دهنده',
                cell: (row) => <span className="text-slate-600">{row.providerDisplayName || '—'}</span>,
              },
              {
                key: 'payer',
                header: 'پرداخت‌کننده',
                cell: (row) => <span className="text-slate-600">{row.payerName || '—'}</span>,
              },
              { key: 'amount', header: 'مبلغ', cell: (row) => <span className="text-slate-600">{money(row.amount)}</span> },
              {
                key: 'commission',
                header: 'کمیسیون',
                cell: (row) => <span className="text-slate-600">{money(row.commissionAmount)}</span>,
              },
              {
                key: 'net',
                header: 'سهم ارائه‌دهنده',
                cell: (row) => <span className="text-slate-600">{money(row.netProviderAmount)}</span>,
              },
              {
                key: 'status',
                header: 'وضعیت',
                cell: (row) => <Badge tone={statusTone(row.status)}>{MarketplacePaymentStatusLabels[row.status]}</Badge>,
              },
              {
                key: 'createdAt',
                header: 'تاریخ ثبت',
                mobileHidden: true,
                cell: (row) => <span className="text-xs text-slate-500">{formatDateTime(row.createdAt)}</span>,
              },
            ]}
            renderActions={(row) => (
              <>
                {row.status === MarketplacePaymentStatus.Pending && (
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={markPaidMutation.isPending}
                    onClick={() => markPaidMutation.mutate(row.id)}
                  >
                    ثبت پرداخت
                  </Button>
                )}
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setRefund({ id: row.id, code: row.code, amount: String(row.amount), reason: '' })}
                >
                  <RotateCcw className="h-4 w-4" />
                  بازگشت
                </Button>
              </>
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
