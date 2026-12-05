'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-hot-toast';
import { Loader2, Plus, RefreshCcw, Send, Undo2 } from 'lucide-react';
import { marketplaceOperationsService } from '@/services/marketplace-operations.service';
import {
  MarketplaceProposalStatus,
  MarketplaceProposalStatusLabels,
  type CreateServiceProposalDto,
  type ServiceProposalDto,
} from '@/types/marketplace-operations';
import { Badge, PageHeader, SectionCard, StateBlock, extractApiError } from '@/components/multi-tenancy/MtUi';
import { Button } from '@/components/ui/Button';
import { OpsField, formatDateTime, opsInputClass } from '@/components/marketplace/MarketplaceOpsKit';

const EMPTY: CreateServiceProposalDto = {
  serviceRequestId: '',
  serviceListingId: '',
  amount: 0,
  durationMinutes: null,
  proposedStartAt: '',
  terms: '',
  description: '',
  includedServices: [],
  additionalFees: null,
  expiresAt: '',
};

function statusTone(status: MarketplaceProposalStatus) {
  if (status === MarketplaceProposalStatus.Accepted) return 'success' as const;
  if (status === MarketplaceProposalStatus.Rejected || status === MarketplaceProposalStatus.Withdrawn) return 'danger' as const;
  if (status === MarketplaceProposalStatus.Expired) return 'muted' as const;
  return 'info' as const;
}

export default function NurseProposalsPage() {
  const queryClient = useQueryClient();
  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState<CreateServiceProposalDto>(EMPTY);

  const proposalsQuery = useQuery({
    queryKey: ['marketplace', 'ops', 'my-proposals'],
    queryFn: () => marketplaceOperationsService.getMyProposals(),
  });

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['marketplace', 'ops', 'my-proposals'] });

  const createMutation = useMutation({
    mutationFn: () =>
      marketplaceOperationsService.createProposal({
        ...form,
        amount: Number(form.amount) || 0,
        serviceListingId: form.serviceListingId?.trim() ? form.serviceListingId.trim() : null,
        proposedStartAt: form.proposedStartAt?.trim() ? form.proposedStartAt : null,
        expiresAt: form.expiresAt?.trim() ? form.expiresAt : null,
      }),
    onSuccess: async () => {
      toast.success('پیشنهاد ثبت شد.');
      setForm(EMPTY);
      setFormOpen(false);
      await invalidate();
    },
    onError: (error) => toast.error(extractApiError(error)),
  });

  const withdrawMutation = useMutation({
    mutationFn: (id: string) => marketplaceOperationsService.withdrawProposal(id),
    onSuccess: async () => {
      toast.success('پیشنهاد پس گرفته شد.');
      await invalidate();
    },
    onError: (error) => toast.error(extractApiError(error)),
  });

  const proposals = proposalsQuery.data ?? [];

  const submit = () => {
    if (!form.serviceRequestId.trim()) {
      toast.error('شناسهٔ درخواست خدمت الزامی است.');
      return;
    }
    createMutation.mutate();
  };

  return (
    <div className="space-y-5">
      <PageHeader
        icon={Send}
        title="پیشنهادهای من"
        description="برای درخواست‌های خدمت بازار پیشنهاد قیمت ثبت کنید و پیشنهادهای خود را مدیریت کنید."
        actions={
          <>
            <Button variant="outline" size="sm" onClick={() => proposalsQuery.refetch()}>
              <RefreshCcw className="h-4 w-4" />
              به‌روزرسانی
            </Button>
            <Button variant="primary" size="sm" onClick={() => setFormOpen((open) => !open)}>
              <Plus className="h-4 w-4" />
              پیشنهاد جدید
            </Button>
          </>
        }
      />

      {formOpen && (
        <SectionCard
          title="ثبت پیشنهاد قیمت"
          actions={
            <Button variant="ghost" size="sm" onClick={() => setFormOpen(false)}>
              انصراف
            </Button>
          }
        >
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <OpsField label="شناسهٔ درخواست خدمت (GUID) *">
              <input
                dir="ltr"
                value={form.serviceRequestId}
                onChange={(e) => setForm({ ...form, serviceRequestId: e.target.value })}
                className={opsInputClass}
              />
            </OpsField>
            <OpsField label="شناسهٔ خدمت مرتبط (اختیاری)">
              <input
                dir="ltr"
                value={form.serviceListingId ?? ''}
                onChange={(e) => setForm({ ...form, serviceListingId: e.target.value })}
                className={opsInputClass}
              />
            </OpsField>
            <OpsField label="مبلغ (تومان) *">
              <input
                type="number"
                value={form.amount || ''}
                onChange={(e) => setForm({ ...form, amount: Number(e.target.value) })}
                className={opsInputClass}
              />
            </OpsField>
            <OpsField label="مدت (دقیقه)">
              <input
                type="number"
                value={form.durationMinutes ?? ''}
                onChange={(e) => setForm({ ...form, durationMinutes: e.target.value ? Number(e.target.value) : null })}
                className={opsInputClass}
              />
            </OpsField>
            <OpsField label="هزینهٔ اضافی (تومان)">
              <input
                type="number"
                value={form.additionalFees ?? ''}
                onChange={(e) => setForm({ ...form, additionalFees: e.target.value ? Number(e.target.value) : null })}
                className={opsInputClass}
              />
            </OpsField>
            <OpsField label="زمان پیشنهادی شروع">
              <input
                type="datetime-local"
                value={form.proposedStartAt ?? ''}
                onChange={(e) => setForm({ ...form, proposedStartAt: e.target.value })}
                className={opsInputClass}
              />
            </OpsField>
            <OpsField label="اعتبار پیشنهاد تا">
              <input
                type="datetime-local"
                value={form.expiresAt ?? ''}
                onChange={(e) => setForm({ ...form, expiresAt: e.target.value })}
                className={opsInputClass}
              />
            </OpsField>
            <OpsField label="خدمات شامل (با کاما جدا کنید)">
              <input
                value={form.includedServices.join('، ')}
                onChange={(e) =>
                  setForm({
                    ...form,
                    includedServices: e.target.value.split(/[،,]/).map((v) => v.trim()).filter(Boolean),
                  })
                }
                className={opsInputClass}
              />
            </OpsField>
            <OpsField label="شرایط" className="md:col-span-1">
              <textarea
                rows={3}
                value={form.terms ?? ''}
                onChange={(e) => setForm({ ...form, terms: e.target.value })}
                className={opsInputClass}
              />
            </OpsField>
            <OpsField label="توضیحات">
              <textarea
                rows={3}
                value={form.description ?? ''}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                className={opsInputClass}
              />
            </OpsField>
          </div>
          <div className="mt-4 flex justify-end">
            <Button variant="primary" onClick={submit} disabled={createMutation.isPending}>
              {createMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
              ثبت پیشنهاد
            </Button>
          </div>
        </SectionCard>
      )}

      <StateBlock
        loading={proposalsQuery.isLoading}
        error={proposalsQuery.error ? extractApiError(proposalsQuery.error) : null}
        onRetry={() => proposalsQuery.refetch()}
        empty={proposals.length === 0}
        emptyText="هنوز پیشنهادی ثبت نکرده‌اید."
      >
        <div className="space-y-3">
          {proposals.map((proposal) => (
            <ProposalCard
              key={proposal.id}
              proposal={proposal}
              onWithdraw={() => withdrawMutation.mutate(proposal.id)}
              withdrawing={withdrawMutation.isPending}
            />
          ))}
        </div>
      </StateBlock>
    </div>
  );
}

function ProposalCard({
  proposal,
  onWithdraw,
  withdrawing,
}: {
  proposal: ServiceProposalDto;
  onWithdraw: () => void;
  withdrawing: boolean;
}) {
  const canWithdraw =
    proposal.status === MarketplaceProposalStatus.Submitted || proposal.status === MarketplaceProposalStatus.UnderReview;
  return (
    <SectionCard>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-slate-800">{proposal.requestTitle}</p>
          <p className="mt-1 text-xs text-slate-400">
            کد {proposal.code} · کد درخواست {proposal.requestCode}
          </p>
        </div>
        <Badge tone={statusTone(proposal.status)}>{MarketplaceProposalStatusLabels[proposal.status]}</Badge>
      </div>
      <dl className="mt-3 grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
        <Info label="مبلغ" value={`${proposal.amount.toLocaleString('fa-IR')} تومان`} />
        <Info label="مدت" value={proposal.durationMinutes ? `${proposal.durationMinutes} دقیقه` : '—'} />
        <Info label="شروع پیشنهادی" value={formatDateTime(proposal.proposedStartAt)} />
        <Info label="اعتبار" value={formatDateTime(proposal.expiresAt)} />
      </dl>
      {proposal.terms && <p className="mt-3 text-xs text-slate-500">شرایط: {proposal.terms}</p>}
      {proposal.rejectionReason && (
        <p className="mt-2 text-xs text-rose-600">دلیل رد: {proposal.rejectionReason}</p>
      )}
      {canWithdraw && (
        <div className="mt-3 flex justify-end">
          <Button variant="ghost" size="sm" onClick={onWithdraw} disabled={withdrawing}>
            <Undo2 className="h-4 w-4" />
            پس‌گرفتن پیشنهاد
          </Button>
        </div>
      )}
    </SectionCard>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-slate-100 bg-slate-50/60 px-2.5 py-1.5">
      <dt className="text-[11px] text-slate-400">{label}</dt>
      <dd className="mt-0.5 text-xs text-slate-700">{value}</dd>
    </div>
  );
}
