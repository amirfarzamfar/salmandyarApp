'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-hot-toast';
import { Loader2, RefreshCcw, Repeat } from 'lucide-react';
import { marketplaceOperationsService } from '@/services/marketplace-operations.service';
import {
  MarketplaceReplacementStatus,
  MarketplaceReplacementStatusLabels,
  toMarketplaceOperationsOptions,
  type ProviderReplacementRequestDto,
  type ReplacementQueryParams,
} from '@/types/marketplace-operations';
import { Badge, PageHeader, SectionCard, StateBlock, extractApiError } from '@/components/multi-tenancy/MtUi';
import { Button } from '@/components/ui/Button';
import { OpsField, Pager, Stars, formatDateTime, opsInputClass } from '@/components/marketplace/MarketplaceOpsKit';

function replacementTone(status: MarketplaceReplacementStatus) {
  if (status === MarketplaceReplacementStatus.Approved) return 'success' as const;
  if (status === MarketplaceReplacementStatus.Rejected || status === MarketplaceReplacementStatus.Cancelled) return 'danger' as const;
  if (status === MarketplaceReplacementStatus.Proposed) return 'info' as const;
  return 'warning' as const;
}

export default function AdminMarketplaceReplacementsPage() {
  const queryClient = useQueryClient();
  const [filters, setFilters] = useState<ReplacementQueryParams>({ pageNumber: 1, pageSize: 20 });

  const replacementsQuery = useQuery({
    queryKey: ['admin', 'marketplace', 'ops', 'replacements', filters],
    queryFn: () => marketplaceOperationsService.adminGetReplacements(filters),
  });

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['admin', 'marketplace', 'ops', 'replacements'] });

  const data = replacementsQuery.data;
  const rows = data?.items ?? [];

  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader
        icon={Repeat}
        title="بازار خدمات — جایگزینی نیرو"
        description="درخواست‌های جایگزینی نیرو برای رزروها را بررسی و تعیین وضعیت کنید"
        actions={
          <Button variant="outline" size="sm" onClick={() => replacementsQuery.refetch()}>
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
                  status: e.target.value ? (Number(e.target.value) as MarketplaceReplacementStatus) : undefined,
                  pageNumber: 1,
                })
              }
              className={opsInputClass}
            >
              <option value="">همه</option>
              {toMarketplaceOperationsOptions<MarketplaceReplacementStatus>(MarketplaceReplacementStatusLabels).map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </OpsField>
          <OpsField label="شناسهٔ رزرو">
            <input
              dir="ltr"
              value={filters.bookingId ?? ''}
              onChange={(e) => setFilters({ ...filters, bookingId: e.target.value || undefined, pageNumber: 1 })}
              placeholder="Guid"
              className={opsInputClass}
            />
          </OpsField>
        </div>
      </SectionCard>

      <StateBlock
        loading={replacementsQuery.isLoading}
        error={replacementsQuery.error ? extractApiError(replacementsQuery.error) : null}
        onRetry={() => replacementsQuery.refetch()}
        empty={rows.length === 0}
        emptyText="درخواست جایگزینی یافت نشد."
      >
        <div className="space-y-3">
          {rows.map((replacement) => (
            <AdminReplacementCard key={replacement.id} replacement={replacement} onChanged={invalidate} />
          ))}
        </div>
        <Pager
          page={data?.pageNumber ?? 1}
          totalPages={data?.totalPages ?? 1}
          totalCount={data?.totalCount}
          onPage={(page) => setFilters({ ...filters, pageNumber: page })}
        />
      </StateBlock>
    </div>
  );
}

function AdminReplacementCard({
  replacement,
  onChanged,
}: {
  replacement: ProviderReplacementRequestDto;
  onChanged: () => void;
}) {
  const [approving, setApproving] = useState(false);
  const [providerId, setProviderId] = useState('');
  const [note, setNote] = useState('');

  const resolveMutation = useMutation({
    mutationFn: (approve: boolean) =>
      marketplaceOperationsService.adminResolveReplacement(replacement.id, {
        approve,
        proposedProviderProfileId: approve ? providerId.trim() || null : null,
        note: note.trim() ? note : null,
      }),
    onSuccess: async () => {
      toast.success('درخواست جایگزینی به‌روزرسانی شد.');
      setApproving(false);
      setNote('');
      await onChanged();
    },
    onError: (error) => toast.error(extractApiError(error)),
  });

  const decided =
    replacement.status === MarketplaceReplacementStatus.Approved ||
    replacement.status === MarketplaceReplacementStatus.Rejected ||
    replacement.status === MarketplaceReplacementStatus.Cancelled;

  return (
    <SectionCard>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-slate-800">رزرو {replacement.bookingCode}</p>
          <p className="mt-1 text-xs text-slate-400">ثبت‌شده در {formatDateTime(replacement.createdAt)}</p>
        </div>
        <Badge tone={replacementTone(replacement.status)}>{MarketplaceReplacementStatusLabels[replacement.status]}</Badge>
      </div>

      {replacement.reason && <p className="mt-2 text-xs text-slate-600">دلیل: {replacement.reason}</p>}
      {replacement.proposedProviderDisplayName && (
        <p className="mt-1 text-xs text-slate-600">نیروی پیشنهادی: {replacement.proposedProviderDisplayName}</p>
      )}
      {replacement.decisionNote && (
        <p className="mt-2 rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600">یادداشت: {replacement.decisionNote}</p>
      )}

      {replacement.candidates.length > 0 && (
        <div className="mt-3 space-y-2">
          <p className="text-xs font-medium text-slate-500">نیروهای کاندید:</p>
          {replacement.candidates.map((candidate) => (
            <div
              key={candidate.providerProfileId}
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-100 bg-slate-50/60 px-3 py-2 text-xs"
            >
              <div className="flex items-center gap-2">
                <span className="font-medium text-slate-700">{candidate.displayName}</span>
                {candidate.verified && <Badge tone="success">تأییدشده</Badge>}
                <Stars value={Math.round(candidate.ratingAverage)} readOnly size={12} />
              </div>
              <div className="flex items-center gap-2">
                <span className={candidate.available ? 'text-emerald-600' : 'text-rose-600'}>
                  {candidate.available ? 'آماده' : 'ناموجود'}
                </span>
                {!decided && (
                  <button
                    type="button"
                    onClick={() => {
                      setProviderId(candidate.providerProfileId);
                      setApproving(true);
                    }}
                    className="rounded-lg border border-teal-200 px-2 py-1 text-[11px] font-medium text-teal-700 hover:bg-teal-50"
                  >
                    انتخاب
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {!decided && (
        <div className="mt-4">
          {approving ? (
            <div className="space-y-3 rounded-xl border border-slate-100 bg-slate-50/60 p-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <OpsField label="شناسهٔ پروفایل نیروی جایگزین *">
                  <input dir="ltr" value={providerId} onChange={(e) => setProviderId(e.target.value)} placeholder="Guid" className={opsInputClass} />
                </OpsField>
                <OpsField label="یادداشت (اختیاری)">
                  <input value={note} onChange={(e) => setNote(e.target.value)} className={opsInputClass} />
                </OpsField>
              </div>
              <div className="flex justify-end gap-2">
                <Button variant="ghost" size="sm" onClick={() => setApproving(false)}>
                  انصراف
                </Button>
                <Button
                  size="sm"
                  onClick={() => resolveMutation.mutate(true)}
                  disabled={resolveMutation.isPending || !providerId.trim()}
                >
                  {resolveMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                  تأیید جایگزینی
                </Button>
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap justify-end gap-2">
              <Button
                variant="danger"
                size="sm"
                onClick={() => resolveMutation.mutate(false)}
                disabled={resolveMutation.isPending}
              >
                رد درخواست
              </Button>
              <Button variant="outline" size="sm" onClick={() => setApproving(true)}>
                تعیین نیروی جایگزین
              </Button>
            </div>
          )}
        </div>
      )}
    </SectionCard>
  );
}
