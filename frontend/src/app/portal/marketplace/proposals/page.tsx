'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-hot-toast';
import { Check, ClipboardList, Loader2, RefreshCcw, X } from 'lucide-react';
import { marketplaceOperationsService } from '@/services/marketplace-operations.service';
import { marketplaceProviderService } from '@/services/marketplace-provider.service';
import { MarketplaceRequestStatusLabels } from '@/types/marketplace';
import {
  MarketplaceProposalStatus,
  MarketplaceProposalStatusLabels,
  type ServiceProposalDto,
} from '@/types/marketplace-operations';
import { Badge, PageHeader, SectionCard, StateBlock, extractApiError } from '@/components/multi-tenancy/MtUi';
import { Button } from '@/components/ui/Button';
import { OpsField, Stars, formatDateTime, opsInputClass } from '@/components/marketplace/MarketplaceOpsKit';

export default function PortalProposalsPage() {
  const [manualRequestId, setManualRequestId] = useState('');

  const requestsQuery = useQuery({
    queryKey: ['portal', 'marketplace', 'ops', 'my-requests'],
    queryFn: () => marketplaceProviderService.getMyRequests(),
  });

  const requests = requestsQuery.data ?? [];
  const requestId = manualRequestId || requests[0]?.id || '';

  const proposalsQuery = useQuery({
    queryKey: ['portal', 'marketplace', 'ops', 'proposals', requestId],
    queryFn: () => marketplaceOperationsService.getProposalsForRequest(requestId),
    enabled: Boolean(requestId),
  });

  const proposals = proposalsQuery.data ?? [];
  const selectedRequest = requests.find((item) => item.id === requestId);

  return (
    <div className="space-y-5">
      <PageHeader
        icon={ClipboardList}
        title="پیشنهادهای دریافتی"
        description="برای هر درخواست خدمت، پیشنهادهای ارائه‌دهندگان را بررسی و تأیید یا رد کنید."
        actions={
          <Button variant="outline" size="sm" onClick={() => proposalsQuery.refetch()} disabled={!requestId}>
            <RefreshCcw className="h-4 w-4" />
            به‌روزرسانی
          </Button>
        }
      />

      <SectionCard title="انتخاب درخواست خدمت">
        <StateBlock
          loading={requestsQuery.isLoading}
          error={requestsQuery.error ? extractApiError(requestsQuery.error) : null}
          onRetry={() => requestsQuery.refetch()}
          empty={requests.length === 0}
          emptyText="هنوز درخواست خدمتی ثبت نکرده‌اید."
        >
          <OpsField label="درخواست">
            <select value={requestId} onChange={(e) => setManualRequestId(e.target.value)} className={opsInputClass}>
              {requests.map((request) => (
                <option key={request.id} value={request.id}>
                  {request.title} — {MarketplaceRequestStatusLabels[request.status]}
                </option>
              ))}
            </select>
          </OpsField>
          {selectedRequest && (
            <p className="mt-3 text-xs text-slate-400">
              کد {selectedRequest.code} · {selectedRequest.categoryTitle}
              {selectedRequest.city ? ` · ${selectedRequest.city}` : ''}
            </p>
          )}
        </StateBlock>
      </SectionCard>

      {requestId && (
        <StateBlock
          loading={proposalsQuery.isLoading}
          error={proposalsQuery.error ? extractApiError(proposalsQuery.error) : null}
          onRetry={() => proposalsQuery.refetch()}
          empty={proposals.length === 0}
          emptyText="برای این درخواست هنوز پیشنهادی ثبت نشده است."
        >
          <div className="space-y-3">
            {proposals.map((proposal) => (
              <ProposalDecisionCard key={proposal.id} proposal={proposal} requestId={requestId} />
            ))}
          </div>
        </StateBlock>
      )}
    </div>
  );
}

function ProposalDecisionCard({ proposal, requestId }: { proposal: ServiceProposalDto; requestId: string }) {
  const queryClient = useQueryClient();
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState('');

  const decideMutation = useMutation({
    mutationFn: (payload: { accept: boolean; reason?: string }) =>
      marketplaceOperationsService.decideProposal(proposal.id, {
        accept: payload.accept,
        reason: payload.reason ?? null,
      }),
    onSuccess: async (_data, payload) => {
      toast.success(payload.accept ? 'پیشنهاد پذیرفته شد.' : 'پیشنهاد رد شد.');
      setRejecting(false);
      setReason('');
      await queryClient.invalidateQueries({ queryKey: ['portal', 'marketplace', 'ops', 'proposals', requestId] });
    },
    onError: (error) => toast.error(extractApiError(error)),
  });

  const decisionMade =
    proposal.status === MarketplaceProposalStatus.Accepted ||
    proposal.status === MarketplaceProposalStatus.Rejected ||
    proposal.status === MarketplaceProposalStatus.Withdrawn ||
    proposal.status === MarketplaceProposalStatus.Expired;

  return (
    <SectionCard>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="flex items-center gap-2 text-sm font-semibold text-slate-800">
            {proposal.providerDisplayName}
            {proposal.providerVerified && <Badge tone="success">تأییدشده</Badge>}
          </p>
          <div className="mt-1 flex items-center gap-2 text-xs text-slate-400">
            <Stars value={Math.round(proposal.providerRatingAverage)} readOnly size={12} />
            <span>کد {proposal.code}</span>
          </div>
        </div>
        <Badge tone={proposal.status === MarketplaceProposalStatus.Accepted ? 'success' : 'info'}>
          {MarketplaceProposalStatusLabels[proposal.status]}
        </Badge>
      </div>

      <dl className="mt-3 grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
        <Info label="مبلغ" value={`${proposal.amount.toLocaleString('fa-IR')} تومان`} />
        <Info label="مدت" value={proposal.durationMinutes ? `${proposal.durationMinutes} دقیقه` : '—'} />
        <Info label="شروع پیشنهادی" value={formatDateTime(proposal.proposedStartAt)} />
        <Info label="اعتبار" value={formatDateTime(proposal.expiresAt)} />
      </dl>

      {proposal.description && <p className="mt-3 text-xs text-slate-500">{proposal.description}</p>}
      {proposal.terms && <p className="mt-1 text-xs text-slate-500">شرایط: {proposal.terms}</p>}
      {proposal.includedServices.length > 0 && (
        <p className="mt-1 text-xs text-slate-500">خدمات شامل: {proposal.includedServices.join('، ')}</p>
      )}

      {!decisionMade && (
        <div className="mt-4 space-y-3">
          {rejecting && (
            <OpsField label="دلیل رد (اختیاری)">
              <input value={reason} onChange={(e) => setReason(e.target.value)} className={opsInputClass} />
            </OpsField>
          )}
          <div className="flex flex-wrap justify-end gap-2">
            {rejecting ? (
              <>
                <Button variant="ghost" size="sm" onClick={() => setRejecting(false)}>
                  انصراف
                </Button>
                <Button
                  variant="danger"
                  size="sm"
                  onClick={() => decideMutation.mutate({ accept: false, reason: reason.trim() })}
                  disabled={decideMutation.isPending}
                >
                  {decideMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                  <X className="h-4 w-4" />
                  تأیید رد پیشنهاد
                </Button>
              </>
            ) : (
              <>
                <Button variant="outline" size="sm" onClick={() => setRejecting(true)}>
                  <X className="h-4 w-4" />
                  رد پیشنهاد
                </Button>
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => decideMutation.mutate({ accept: true })}
                  disabled={decideMutation.isPending}
                >
                  {decideMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                  <Check className="h-4 w-4" />
                  پذیرش پیشنهاد
                </Button>
              </>
            )}
          </div>
        </div>
      )}

      {proposal.rejectionReason && (
        <p className="mt-3 text-xs text-rose-600">دلیل رد: {proposal.rejectionReason}</p>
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
