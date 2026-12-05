'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-hot-toast';
import { Banknote, Loader2, RefreshCcw } from 'lucide-react';
import { marketplaceBusinessService } from '@/services/marketplace-business.service';
import {
  MarketplacePaymentMethod,
  MarketplacePaymentMethodLabels,
  MarketplaceSettlementStatus,
  MarketplaceSettlementStatusLabels,
  toMarketplaceBusinessOptions,
  type MarketplaceSettlementDto,
  type MarketplaceSettlementQueryParams,
} from '@/types/marketplace-business';
import { Badge, PageHeader, ResponsiveTable, SectionCard, StateBlock, extractApiError } from '@/components/multi-tenancy/MtUi';
import { Button } from '@/components/ui/Button';
import { OpsField, Pager, formatDateTime, opsInputClass } from '@/components/marketplace/MarketplaceOpsKit';

const money = (v?: number | null) => (v == null ? '—' : `${v.toLocaleString('fa-IR')} تومان`);

const statusTone = (status: MarketplaceSettlementStatus) => {
  if (status === MarketplaceSettlementStatus.Paid) return 'success' as const;
  if (status === MarketplaceSettlementStatus.Rejected || status === MarketplaceSettlementStatus.Cancelled)
    return 'danger' as const;
  if (status === MarketplaceSettlementStatus.Processing) return 'info' as const;
  return 'warning' as const;
};

export default function AdminMarketplaceSettlementsPage() {
  const queryClient = useQueryClient();
  const [filters, setFilters] = useState<MarketplaceSettlementQueryParams>({ pageNumber: 1, pageSize: 20 });

  const settlementsQuery = useQuery({
    queryKey: ['admin', 'marketplace', 'business', 'settlements', filters],
    queryFn: () => marketplaceBusinessService.adminGetSettlements(filters),
  });

  const invalidate = () =>
    queryClient.invalidateQueries({ queryKey: ['admin', 'marketplace', 'business', 'settlements'] });

  const data = settlementsQuery.data;
  const rows = data?.items ?? [];

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <PageHeader
        icon={Banknote}
        title="کسب‌وکار بازار — تسویه‌ها"
        description="بررسی، تأیید یا لغو درخواست‌های تسویهٔ مالی ارائه‌دهندگان"
        actions={
          <Button variant="outline" size="sm" onClick={() => settlementsQuery.refetch()}>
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
              placeholder="کد تسویه یا نام ارائه‌دهنده"
              className={opsInputClass}
            />
          </OpsField>
          <OpsField label="وضعیت">
            <select
              value={filters.status ?? ''}
              onChange={(e) =>
                setFilters({
                  ...filters,
                  status: e.target.value ? (Number(e.target.value) as MarketplaceSettlementStatus) : undefined,
                  pageNumber: 1,
                })
              }
              className={opsInputClass}
            >
              <option value="">همه</option>
              {toMarketplaceBusinessOptions<MarketplaceSettlementStatus>(MarketplaceSettlementStatusLabels).map(
                (option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ),
              )}
            </select>
          </OpsField>
        </div>
      </SectionCard>

      <StateBlock
        loading={settlementsQuery.isLoading}
        error={settlementsQuery.error ? extractApiError(settlementsQuery.error) : null}
        onRetry={() => settlementsQuery.refetch()}
        empty={rows.length === 0}
        emptyText="تسویه‌ای یافت نشد."
      >
        <SectionCard>
          <ResponsiveTable<MarketplaceSettlementDto>
            rows={rows}
            rowKey={(row) => row.id}
            columns={[
              {
                key: 'code',
                header: 'کد تسویه',
                primary: true,
                cell: (row) => <span className="font-medium text-slate-800">{row.code}</span>,
              },
              {
                key: 'provider',
                header: 'ارائه‌دهنده',
                cell: (row) => <span className="text-slate-600">{row.providerDisplayName || '—'}</span>,
              },
              { key: 'amount', header: 'مبلغ', cell: (row) => <span className="text-slate-600">{money(row.amount)}</span> },
              {
                key: 'ledger',
                header: 'تعداد اقلام',
                cell: (row) => <span className="text-slate-600">{row.ledgerEntryCount}</span>,
              },
              {
                key: 'period',
                header: 'بازهٔ مالی',
                cell: (row) => (
                  <span className="text-xs text-slate-500">
                    {formatDateTime(row.periodStart)} ← {formatDateTime(row.periodEnd)}
                  </span>
                ),
              },
              {
                key: 'status',
                header: 'وضعیت',
                cell: (row) => (
                  <Badge tone={statusTone(row.status)}>{MarketplaceSettlementStatusLabels[row.status]}</Badge>
                ),
              },
            ]}
            renderActions={(row) => <SettlementActions settlement={row} onChanged={invalidate} />}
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

function SettlementActions({
  settlement,
  onChanged,
}: {
  settlement: MarketplaceSettlementDto;
  onChanged: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [method, setMethod] = useState<string>('');
  const [reference, setReference] = useState('');
  const [note, setNote] = useState('');

  const processMutation = useMutation({
    mutationFn: (approve: boolean) =>
      marketplaceBusinessService.adminProcessSettlement(settlement.id, {
        approve,
        method: method ? (Number(method) as MarketplacePaymentMethod) : null,
        reference: reference.trim() ? reference.trim() : null,
        note: note.trim() ? note.trim() : null,
      }),
    onSuccess: async () => {
      toast.success('تسویه پردازش شد.');
      setOpen(false);
      await onChanged();
    },
    onError: (error) => toast.error(extractApiError(error)),
  });

  const cancelMutation = useMutation({
    mutationFn: () => marketplaceBusinessService.adminCancelSettlement(settlement.id),
    onSuccess: async () => {
      toast.success('تسویه لغو شد.');
      await onChanged();
    },
    onError: (error) => toast.error(extractApiError(error)),
  });

  const actionable =
    settlement.status === MarketplaceSettlementStatus.Requested ||
    settlement.status === MarketplaceSettlementStatus.Processing;

  if (!actionable) {
    return <span className="text-xs text-slate-400">—</span>;
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-1">
        <Button variant="outline" size="sm" onClick={() => setOpen((v) => !v)}>
          پردازش
        </Button>
        <Button
          variant="ghost"
          size="sm"
          disabled={cancelMutation.isPending}
          onClick={() => {
            if (window.confirm(`لغو تسویهٔ ${settlement.code}؟`)) cancelMutation.mutate();
          }}
        >
          لغو
        </Button>
      </div>

      {open && (
        <div className="w-full min-w-[240px] space-y-2 rounded-xl border border-slate-100 bg-slate-50/60 p-3">
          <OpsField label="روش پرداخت">
            <select value={method} onChange={(e) => setMethod(e.target.value)} className={opsInputClass}>
              <option value="">—</option>
              {toMarketplaceBusinessOptions<MarketplacePaymentMethod>(MarketplacePaymentMethodLabels).map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </OpsField>
          <OpsField label="شماره پیگیری">
            <input value={reference} onChange={(e) => setReference(e.target.value)} className={opsInputClass} />
          </OpsField>
          <OpsField label="یادداشت">
            <input value={note} onChange={(e) => setNote(e.target.value)} className={opsInputClass} />
          </OpsField>
          <div className="flex justify-end gap-2">
            <Button
              variant="danger"
              size="sm"
              disabled={processMutation.isPending}
              onClick={() => processMutation.mutate(false)}
            >
              {processMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
              رد
            </Button>
            <Button size="sm" disabled={processMutation.isPending} onClick={() => processMutation.mutate(true)}>
              {processMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
              تأیید
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
