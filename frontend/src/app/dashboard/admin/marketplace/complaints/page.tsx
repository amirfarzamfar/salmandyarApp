'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-hot-toast';
import { Loader2, MessageSquareWarning, RefreshCcw } from 'lucide-react';
import { marketplaceOperationsService } from '@/services/marketplace-operations.service';
import {
  MarketplaceComplaintStatus,
  MarketplaceComplaintStatusLabels,
  MarketplaceComplaintType,
  MarketplaceComplaintTypeLabels,
  toMarketplaceOperationsOptions,
  type ComplaintQueryParams,
  type MarketplaceComplaintDto,
} from '@/types/marketplace-operations';
import { Badge, PageHeader, SectionCard, StateBlock, extractApiError } from '@/components/multi-tenancy/MtUi';
import { Button } from '@/components/ui/Button';
import { OpsField, Pager, formatDateTime, opsInputClass } from '@/components/marketplace/MarketplaceOpsKit';

function complaintTone(status: MarketplaceComplaintStatus) {
  if (status === MarketplaceComplaintStatus.Resolved) return 'success' as const;
  if (status === MarketplaceComplaintStatus.Rejected || status === MarketplaceComplaintStatus.Closed) return 'danger' as const;
  if (status === MarketplaceComplaintStatus.UnderReview || status === MarketplaceComplaintStatus.AwaitingProvider) return 'info' as const;
  return 'warning' as const;
}

export default function AdminMarketplaceComplaintsPage() {
  const queryClient = useQueryClient();
  const [filters, setFilters] = useState<ComplaintQueryParams>({ pageNumber: 1, pageSize: 20 });

  const complaintsQuery = useQuery({
    queryKey: ['admin', 'marketplace', 'ops', 'complaints', filters],
    queryFn: () => marketplaceOperationsService.adminGetComplaints(filters),
  });

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['admin', 'marketplace', 'ops', 'complaints'] });

  const data = complaintsQuery.data;
  const rows = data?.items ?? [];

  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader
        icon={MessageSquareWarning}
        title="بازار خدمات — شکایت‌ها"
        description="شکایت‌های ثبت‌شده را بررسی، پیگیری و تعیین وضعیت کنید"
        actions={
          <Button variant="outline" size="sm" onClick={() => complaintsQuery.refetch()}>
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
              placeholder="عنوان یا کد شکایت"
              className={opsInputClass}
            />
          </OpsField>
          <OpsField label="وضعیت">
            <select
              value={filters.status ?? ''}
              onChange={(e) =>
                setFilters({
                  ...filters,
                  status: e.target.value ? (Number(e.target.value) as MarketplaceComplaintStatus) : undefined,
                  pageNumber: 1,
                })
              }
              className={opsInputClass}
            >
              <option value="">همه</option>
              {toMarketplaceOperationsOptions<MarketplaceComplaintStatus>(MarketplaceComplaintStatusLabels).map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </OpsField>
          <OpsField label="موضوع">
            <select
              value={filters.type ?? ''}
              onChange={(e) =>
                setFilters({
                  ...filters,
                  type: e.target.value ? (Number(e.target.value) as MarketplaceComplaintType) : undefined,
                  pageNumber: 1,
                })
              }
              className={opsInputClass}
            >
              <option value="">همه</option>
              {toMarketplaceOperationsOptions<MarketplaceComplaintType>(MarketplaceComplaintTypeLabels).map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </OpsField>
        </div>
      </SectionCard>

      <StateBlock
        loading={complaintsQuery.isLoading}
        error={complaintsQuery.error ? extractApiError(complaintsQuery.error) : null}
        onRetry={() => complaintsQuery.refetch()}
        empty={rows.length === 0}
        emptyText="شکایتی یافت نشد."
      >
        <div className="space-y-3">
          {rows.map((complaint) => (
            <AdminComplaintCard key={complaint.id} complaint={complaint} onChanged={invalidate} />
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

function AdminComplaintCard({
  complaint,
  onChanged,
}: {
  complaint: MarketplaceComplaintDto;
  onChanged: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState<MarketplaceComplaintStatus>(complaint.status);
  const [note, setNote] = useState('');

  const resolveMutation = useMutation({
    mutationFn: () =>
      marketplaceOperationsService.adminResolveComplaint(complaint.id, {
        status,
        resolutionNote: note.trim() ? note : null,
      }),
    onSuccess: async () => {
      toast.success('شکایت به‌روزرسانی شد.');
      setOpen(false);
      setNote('');
      await onChanged();
    },
    onError: (error) => toast.error(extractApiError(error)),
  });

  return (
    <SectionCard>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-slate-800">{complaint.title}</p>
          <p className="mt-1 text-xs text-slate-400">
            کد {complaint.code} · {MarketplaceComplaintTypeLabels[complaint.type]} ·{' '}
            {complaint.complainantName || 'کاربر'} · {formatDateTime(complaint.createdAt)}
          </p>
        </div>
        <Badge tone={complaintTone(complaint.status)}>{MarketplaceComplaintStatusLabels[complaint.status]}</Badge>
      </div>

      {complaint.againstProviderDisplayName && (
        <p className="mt-2 text-xs text-slate-500">در برابر: {complaint.againstProviderDisplayName}</p>
      )}
      {complaint.bookingCode && <p className="mt-1 text-xs text-slate-500">رزرو مرتبط: {complaint.bookingCode}</p>}
      {complaint.description && <p className="mt-2 text-xs text-slate-600">{complaint.description}</p>}
      {complaint.providerResponse && (
        <p className="mt-2 rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600">
          پاسخ ارائه‌دهنده: {complaint.providerResponse}
        </p>
      )}
      {complaint.resolutionNote && (
        <p className="mt-2 rounded-lg bg-emerald-50 px-3 py-2 text-xs text-emerald-700">
          نتیجه: {complaint.resolutionNote}
        </p>
      )}

      <div className="mt-4 flex justify-end">
        <Button variant="outline" size="sm" onClick={() => setOpen((v) => !v)}>
          رسیدگی
        </Button>
      </div>

      {open && (
        <div className="mt-3 space-y-3 rounded-xl border border-slate-100 bg-slate-50/60 p-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <OpsField label="وضعیت جدید">
              <select
                value={status}
                onChange={(e) => setStatus(Number(e.target.value) as MarketplaceComplaintStatus)}
                className={opsInputClass}
              >
                {toMarketplaceOperationsOptions<MarketplaceComplaintStatus>(MarketplaceComplaintStatusLabels).map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </OpsField>
            <OpsField label="یادداشت رسیدگی">
              <input value={note} onChange={(e) => setNote(e.target.value)} className={opsInputClass} />
            </OpsField>
          </div>
          <div className="flex justify-end">
            <Button size="sm" onClick={() => resolveMutation.mutate()} disabled={resolveMutation.isPending}>
              {resolveMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
              ثبت رسیدگی
            </Button>
          </div>
        </div>
      )}
    </SectionCard>
  );
}
