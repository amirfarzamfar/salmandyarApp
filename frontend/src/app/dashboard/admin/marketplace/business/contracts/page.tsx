'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { FileSignature, RefreshCcw, X } from 'lucide-react';
import { marketplaceBusinessService } from '@/services/marketplace-business.service';
import {
  MarketplaceContractStatus,
  MarketplaceContractStatusLabels,
  toMarketplaceBusinessOptions,
  type MarketplaceContractDto,
  type MarketplaceContractQueryParams,
} from '@/types/marketplace-business';
import { Badge, PageHeader, ResponsiveTable, SectionCard, StateBlock, extractApiError } from '@/components/multi-tenancy/MtUi';
import { Button } from '@/components/ui/Button';
import { OpsField, Pager, formatDateTime, opsInputClass } from '@/components/marketplace/MarketplaceOpsKit';

const money = (v?: number | null) => (v == null ? '—' : `${v.toLocaleString('fa-IR')} تومان`);

const statusTone = (status: MarketplaceContractStatus) => {
  if (status === MarketplaceContractStatus.Active) return 'success' as const;
  if (status === MarketplaceContractStatus.Completed) return 'info' as const;
  if (status === MarketplaceContractStatus.Cancelled) return 'danger' as const;
  if (status === MarketplaceContractStatus.Draft) return 'muted' as const;
  return 'warning' as const;
};

export default function AdminMarketplaceContractsPage() {
  const [filters, setFilters] = useState<MarketplaceContractQueryParams>({ pageNumber: 1, pageSize: 20 });
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const contractsQuery = useQuery({
    queryKey: ['admin', 'marketplace', 'business', 'contracts', filters],
    queryFn: () => marketplaceBusinessService.adminGetContracts(filters),
  });

  const detailQuery = useQuery({
    queryKey: ['admin', 'marketplace', 'business', 'contract', selectedId],
    queryFn: () => marketplaceBusinessService.adminGetContract(selectedId as string),
    enabled: !!selectedId,
  });

  const data = contractsQuery.data;
  const rows = data?.items ?? [];

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <PageHeader
        icon={FileSignature}
        title="کسب‌وکار بازار — قراردادها"
        description="مشاهدهٔ قراردادهای بازار بین متقاضی و ارائه‌دهنده"
        actions={
          <Button variant="outline" size="sm" onClick={() => contractsQuery.refetch()}>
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
              placeholder="کد یا عنوان قرارداد"
              className={opsInputClass}
            />
          </OpsField>
          <OpsField label="وضعیت">
            <select
              value={filters.status ?? ''}
              onChange={(e) =>
                setFilters({
                  ...filters,
                  status: e.target.value ? (Number(e.target.value) as MarketplaceContractStatus) : undefined,
                  pageNumber: 1,
                })
              }
              className={opsInputClass}
            >
              <option value="">همه</option>
              {toMarketplaceBusinessOptions<MarketplaceContractStatus>(MarketplaceContractStatusLabels).map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </OpsField>
        </div>
      </SectionCard>

      <StateBlock
        loading={contractsQuery.isLoading}
        error={contractsQuery.error ? extractApiError(contractsQuery.error) : null}
        onRetry={() => contractsQuery.refetch()}
        empty={rows.length === 0}
        emptyText="قراردادی یافت نشد."
      >
        <SectionCard>
          <ResponsiveTable<MarketplaceContractDto>
            rows={rows}
            rowKey={(row) => row.id}
            columns={[
              {
                key: 'code',
                header: 'کد قرارداد',
                primary: true,
                cell: (row) => (
                  <div>
                    <p className="font-medium text-slate-800">{row.code}</p>
                    <p className="mt-0.5 text-xs text-slate-400">{row.title}</p>
                  </div>
                ),
              },
              {
                key: 'provider',
                header: 'ارائه‌دهنده',
                cell: (row) => <span className="text-slate-600">{row.providerDisplayName || '—'}</span>,
              },
              {
                key: 'seeker',
                header: 'متقاضی',
                cell: (row) => <span className="text-slate-600">{row.seekerName || '—'}</span>,
              },
              { key: 'amount', header: 'مبلغ', cell: (row) => <span className="text-slate-600">{money(row.amount)}</span> },
              {
                key: 'status',
                header: 'وضعیت',
                cell: (row) => <Badge tone={statusTone(row.status)}>{MarketplaceContractStatusLabels[row.status]}</Badge>,
              },
              {
                key: 'createdAt',
                header: 'تاریخ ایجاد',
                mobileHidden: true,
                cell: (row) => <span className="text-xs text-slate-500">{formatDateTime(row.createdAt)}</span>,
              },
            ]}
            renderActions={(row) => (
              <Button variant="outline" size="sm" onClick={() => setSelectedId(row.id)}>
                مشاهده
              </Button>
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

      {selectedId && (
        <ContractDetailModal
          contract={detailQuery.data ?? null}
          loading={detailQuery.isLoading}
          error={detailQuery.error ? extractApiError(detailQuery.error) : null}
          onClose={() => setSelectedId(null)}
        />
      )}
    </div>
  );
}

function ContractDetailModal({
  contract,
  loading,
  error,
  onClose,
}: {
  contract: MarketplaceContractDto | null;
  loading: boolean;
  error: string | null;
  onClose: () => void;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4 backdrop-blur-sm">
      <div className="max-h-[85vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-5 shadow-xl" dir="rtl">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-lg font-bold text-slate-800">
            <FileSignature className="h-5 w-5 text-teal-600" />
            جزئیات قرارداد
          </h2>
          <button type="button" onClick={onClose} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100">
            <X className="h-5 w-5" />
          </button>
        </div>

        <StateBlock loading={loading} error={error} empty={!loading && !contract} emptyText="قراردادی یافت نشد.">
          {contract ? (
            <div className="space-y-4">
              <div>
                <p className="text-sm font-semibold text-slate-800">{contract.title}</p>
                <p className="mt-0.5 text-xs text-slate-400">
                  کد {contract.code} · رزرو {contract.bookingCode}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-3">
                <Info label="وضعیت" value={MarketplaceContractStatusLabels[contract.status]} />
                <Info label="ارائه‌دهنده" value={contract.providerDisplayName || '—'} />
                <Info label="متقاضی" value={contract.seekerName || '—'} />
                <Info label="مبلغ" value={money(contract.amount)} />
                <Info label="تاریخ ایجاد" value={formatDateTime(contract.createdAt)} />
              </div>

              <div className="rounded-xl border border-slate-100 bg-slate-50/60 p-3">
                <p className="mb-1 text-xs font-medium text-slate-500">شرایط قرارداد</p>
                <p className="whitespace-pre-wrap text-sm leading-6 text-slate-700">{contract.terms || '—'}</p>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="rounded-xl border border-slate-100 p-3">
                  <p className="mb-1 text-xs font-medium text-slate-500">امضای متقاضی</p>
                  <p className="text-sm text-slate-700">{contract.seekerSignatureName || '—'}</p>
                  <p className="mt-0.5 text-xs text-slate-400">{formatDateTime(contract.seekerSignedAt)}</p>
                </div>
                <div className="rounded-xl border border-slate-100 p-3">
                  <p className="mb-1 text-xs font-medium text-slate-500">امضای ارائه‌دهنده</p>
                  <p className="text-sm text-slate-700">{contract.providerSignatureName || '—'}</p>
                  <p className="mt-0.5 text-xs text-slate-400">{formatDateTime(contract.providerSignedAt)}</p>
                </div>
              </div>

              {contract.cancelledAt && (
                <p className="rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-700">
                  لغو شده در {formatDateTime(contract.cancelledAt)}
                  {contract.cancelReason ? ` — دلیل: ${contract.cancelReason}` : ''}
                </p>
              )}
            </div>
          ) : null}
        </StateBlock>
      </div>
    </div>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-xs text-slate-400">{label}</p>
      <p className="mt-0.5 text-slate-700">{value}</p>
    </div>
  );
}
