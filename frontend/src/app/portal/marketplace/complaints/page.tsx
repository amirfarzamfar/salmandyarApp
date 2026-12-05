'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-hot-toast';
import { Loader2, MessageSquareWarning, Plus, RefreshCcw, Trash2 } from 'lucide-react';
import { marketplaceOperationsService } from '@/services/marketplace-operations.service';
import {
  MarketplaceComplaintStatus,
  MarketplaceComplaintStatusLabels,
  MarketplaceComplaintType,
  MarketplaceComplaintTypeLabels,
  toMarketplaceOperationsOptions,
  type CreateComplaintDto,
  type MarketplaceComplaintDto,
} from '@/types/marketplace-operations';
import { Badge, PageHeader, SectionCard, StateBlock, extractApiError } from '@/components/multi-tenancy/MtUi';
import { Button } from '@/components/ui/Button';
import { OpsField, formatDateTime, opsInputClass } from '@/components/marketplace/MarketplaceOpsKit';

const EMPTY: CreateComplaintDto = {
  bookingId: '',
  serviceRequestId: '',
  againstProviderProfileId: '',
  type: MarketplaceComplaintType.ServiceQuality,
  title: '',
  description: '',
  attachmentPaths: [],
};

function complaintTone(status: MarketplaceComplaintStatus) {
  if (status === MarketplaceComplaintStatus.Resolved) return 'success' as const;
  if (status === MarketplaceComplaintStatus.Rejected || status === MarketplaceComplaintStatus.Closed) return 'danger' as const;
  if (status === MarketplaceComplaintStatus.UnderReview || status === MarketplaceComplaintStatus.AwaitingProvider) return 'info' as const;
  return 'warning' as const;
}

function orNull(value: string | null | undefined) {
  const trimmed = (value ?? '').trim();
  return trimmed ? trimmed : null;
}

export default function PortalComplaintsPage() {
  const queryClient = useQueryClient();
  const [form, setForm] = useState<CreateComplaintDto>(EMPTY);

  const complaintsQuery = useQuery({
    queryKey: ['portal', 'marketplace', 'ops', 'complaints'],
    queryFn: () => marketplaceOperationsService.getMyComplaints(),
  });

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['portal', 'marketplace', 'ops', 'complaints'] });

  const createMutation = useMutation({
    mutationFn: () =>
      marketplaceOperationsService.createComplaint({
        ...form,
        bookingId: orNull(form.bookingId),
        serviceRequestId: orNull(form.serviceRequestId),
        againstProviderProfileId: orNull(form.againstProviderProfileId),
        attachmentPaths: [],
      }),
    onSuccess: async () => {
      toast.success('شکایت ثبت شد.');
      setForm(EMPTY);
      await invalidate();
    },
    onError: (error) => toast.error(extractApiError(error)),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => marketplaceOperationsService.deleteComplaint(id),
    onSuccess: async () => {
      toast.success('شکایت حذف شد.');
      await invalidate();
    },
    onError: (error) => toast.error(extractApiError(error)),
  });

  const complaints = complaintsQuery.data ?? [];

  return (
    <div className="space-y-5">
      <PageHeader
        icon={MessageSquareWarning}
        title="شکایت‌ها و اختلاف‌ها"
        description="مشکل خود را با ارائه‌دهنده یا رزرو ثبت کنید و وضعیت رسیدگی را دنبال کنید."
        actions={
          <Button variant="outline" size="sm" onClick={() => complaintsQuery.refetch()}>
            <RefreshCcw className="h-4 w-4" />
            به‌روزرسانی
          </Button>
        }
      />

      <SectionCard title="ثبت شکایت جدید">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <OpsField label="موضوع">
            <select
              value={form.type}
              onChange={(e) => setForm({ ...form, type: Number(e.target.value) as MarketplaceComplaintType })}
              className={opsInputClass}
            >
              {toMarketplaceOperationsOptions<MarketplaceComplaintType>(MarketplaceComplaintTypeLabels).map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </OpsField>
          <OpsField label="عنوان *">
            <input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className={opsInputClass} />
          </OpsField>
          <OpsField label="شناسهٔ رزرو (اختیاری)">
            <input
              dir="ltr"
              value={form.bookingId ?? ''}
              onChange={(e) => setForm({ ...form, bookingId: e.target.value })}
              placeholder="Guid"
              className={opsInputClass}
            />
          </OpsField>
          <OpsField label="شناسهٔ درخواست خدمت (اختیاری)">
            <input
              dir="ltr"
              value={form.serviceRequestId ?? ''}
              onChange={(e) => setForm({ ...form, serviceRequestId: e.target.value })}
              placeholder="Guid"
              className={opsInputClass}
            />
          </OpsField>
          <OpsField label="شناسهٔ پروفایل ارائه‌دهنده (اختیاری)" className="sm:col-span-2">
            <input
              dir="ltr"
              value={form.againstProviderProfileId ?? ''}
              onChange={(e) => setForm({ ...form, againstProviderProfileId: e.target.value })}
              placeholder="Guid"
              className={opsInputClass}
            />
          </OpsField>
          <OpsField label="شرح شکایت" className="sm:col-span-2">
            <textarea
              rows={4}
              value={form.description ?? ''}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className={opsInputClass}
            />
          </OpsField>
        </div>
        <div className="mt-4 flex justify-end">
          <Button size="sm" onClick={() => createMutation.mutate()} disabled={createMutation.isPending || !form.title.trim()}>
            {createMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
            <Plus className="h-4 w-4" />
            ثبت شکایت
          </Button>
        </div>
      </SectionCard>

      <StateBlock
        loading={complaintsQuery.isLoading}
        error={complaintsQuery.error ? extractApiError(complaintsQuery.error) : null}
        onRetry={() => complaintsQuery.refetch()}
        empty={complaints.length === 0}
        emptyText="هنوز شکایتی ثبت نکرده‌اید."
      >
        <div className="space-y-3">
          {complaints.map((complaint) => (
            <ComplaintCard
              key={complaint.id}
              complaint={complaint}
              onDelete={() => deleteMutation.mutate(complaint.id)}
              deleting={deleteMutation.isPending}
            />
          ))}
        </div>
      </StateBlock>
    </div>
  );
}

function ComplaintCard({
  complaint,
  onDelete,
  deleting,
}: {
  complaint: MarketplaceComplaintDto;
  onDelete: () => void;
  deleting: boolean;
}) {
  const canDelete = complaint.status === MarketplaceComplaintStatus.Open;

  return (
    <SectionCard>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-slate-800">{complaint.title}</p>
          <p className="mt-1 text-xs text-slate-400">
            کد {complaint.code} · {MarketplaceComplaintTypeLabels[complaint.type]} · {formatDateTime(complaint.createdAt)}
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
          نتیجهٔ رسیدگی: {complaint.resolutionNote}
        </p>
      )}

      {canDelete && (
        <div className="mt-4 flex justify-end">
          <Button variant="ghost" size="sm" onClick={onDelete} disabled={deleting}>
            {deleting && <Loader2 className="h-4 w-4 animate-spin" />}
            <Trash2 className="h-4 w-4" />
            حذف شکایت
          </Button>
        </div>
      )}
    </SectionCard>
  );
}
