'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-hot-toast';
import {
  CalendarCheck,
  FileText,
  Loader2,
  Plus,
  RefreshCcw,
  Repeat,
  Star,
  XCircle,
} from 'lucide-react';
import { marketplaceOperationsService } from '@/services/marketplace-operations.service';
import { marketplaceProviderService } from '@/services/marketplace-provider.service';
import {
  MarketplaceBookingStatus,
  MarketplaceBookingStatusLabels,
  MarketplaceCancellationReason,
  MarketplaceCancellationReasonLabels,
  MarketplaceExecutionReportStatusLabels,
  MarketplaceProposalStatus,
  MarketplaceReplacementStatusLabels,
  toMarketplaceOperationsOptions,
  type CreateServiceReviewDto,
  type ServiceBookingDto,
} from '@/types/marketplace-operations';
import { Badge, PageHeader, SectionCard, StateBlock, extractApiError } from '@/components/multi-tenancy/MtUi';
import { Button } from '@/components/ui/Button';
import { OpsField, Stars, formatDateTime, opsInputClass } from '@/components/marketplace/MarketplaceOpsKit';

function bookingTone(status: MarketplaceBookingStatus) {
  if (status === MarketplaceBookingStatus.Completed) return 'success' as const;
  if (status === MarketplaceBookingStatus.Cancelled || status === MarketplaceBookingStatus.NoShow) return 'danger' as const;
  if (status === MarketplaceBookingStatus.Disputed) return 'warning' as const;
  if (status === MarketplaceBookingStatus.InProgress) return 'info' as const;
  return 'default' as const;
}

const toIso = (value: string) => (value.trim() ? new Date(value).toISOString() : null);

export default function PortalBookingsPage() {
  const queryClient = useQueryClient();

  const bookingsQuery = useQuery({
    queryKey: ['portal', 'marketplace', 'ops', 'my-bookings'],
    queryFn: () => marketplaceOperationsService.getMyBookings(),
  });

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['portal', 'marketplace', 'ops', 'my-bookings'] });

  const bookings = bookingsQuery.data ?? [];

  return (
    <div className="space-y-5">
      <PageHeader
        icon={CalendarCheck}
        title="رزروهای من"
        description="رزرو قطعی خدمت را از پیشنهاد پذیرفته‌شده ایجاد کنید، لغو کنید و گزارش اجرا و نظر خود را ثبت کنید."
        actions={
          <Button variant="outline" size="sm" onClick={() => bookingsQuery.refetch()}>
            <RefreshCcw className="h-4 w-4" />
            به‌روزرسانی
          </Button>
        }
      />

      <CreateBookingCard onCreated={invalidate} />

      <StateBlock
        loading={bookingsQuery.isLoading}
        error={bookingsQuery.error ? extractApiError(bookingsQuery.error) : null}
        onRetry={() => bookingsQuery.refetch()}
        empty={bookings.length === 0}
        emptyText="هنوز رزروی ثبت نشده است."
      >
        <div className="space-y-3">
          {bookings.map((booking) => (
            <SeekerBookingCard key={booking.id} booking={booking} onChanged={invalidate} />
          ))}
        </div>
      </StateBlock>
    </div>
  );
}

function CreateBookingCard({ onCreated }: { onCreated: () => void }) {
  const [manualRequestId, setManualRequestId] = useState('');
  const [proposalId, setProposalId] = useState('');
  const [scheduledStartAt, setScheduledStartAt] = useState('');
  const [agreementTerms, setAgreementTerms] = useState('');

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

  const acceptedProposals = (proposalsQuery.data ?? []).filter(
    (proposal) => proposal.status === MarketplaceProposalStatus.Accepted,
  );

  const handleRequestChange = (value: string) => {
    setManualRequestId(value);
    setProposalId('');
  };

  const createMutation = useMutation({
    mutationFn: () =>
      marketplaceOperationsService.createBooking({
        proposalId,
        scheduledStartAt: toIso(scheduledStartAt),
        agreementTerms: agreementTerms.trim() ? agreementTerms : null,
      }),
    onSuccess: () => {
      toast.success('رزرو خدمت ثبت شد.');
      setProposalId('');
      setScheduledStartAt('');
      setAgreementTerms('');
      onCreated();
    },
    onError: (error) => toast.error(extractApiError(error)),
  });

  return (
    <SectionCard title="ایجاد رزرو از پیشنهاد پذیرفته‌شده">
      <StateBlock
        loading={requestsQuery.isLoading}
        error={requestsQuery.error ? extractApiError(requestsQuery.error) : null}
        onRetry={() => requestsQuery.refetch()}
        empty={requests.length === 0}
        emptyText="برای ایجاد رزرو ابتدا باید درخواست خدمت ثبت کنید."
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <OpsField label="درخواست خدمت">
            <select value={requestId} onChange={(e) => handleRequestChange(e.target.value)} className={opsInputClass}>
              {requests.map((request) => (
                <option key={request.id} value={request.id}>
                  {request.title} — {request.code}
                </option>
              ))}
            </select>
          </OpsField>
          <OpsField label="پیشنهاد پذیرفته‌شده">
            <select
              value={proposalId}
              onChange={(e) => setProposalId(e.target.value)}
              disabled={proposalsQuery.isLoading || acceptedProposals.length === 0}
              className={opsInputClass}
            >
              <option value="">انتخاب پیشنهاد…</option>
              {acceptedProposals.map((proposal) => (
                <option key={proposal.id} value={proposal.id}>
                  {proposal.providerDisplayName} — {proposal.amount.toLocaleString('fa-IR')} تومان
                </option>
              ))}
            </select>
          </OpsField>
          <OpsField label="زمان شروع (اختیاری)">
            <input
              type="datetime-local"
              value={scheduledStartAt}
              onChange={(e) => setScheduledStartAt(e.target.value)}
              className={opsInputClass}
            />
          </OpsField>
          <OpsField label="شرایط توافق (اختیاری)">
            <input value={agreementTerms} onChange={(e) => setAgreementTerms(e.target.value)} className={opsInputClass} />
          </OpsField>
        </div>

        {!proposalsQuery.isLoading && acceptedProposals.length === 0 && (
          <p className="mt-3 text-xs text-slate-400">
            برای این درخواست پیشنهاد پذیرفته‌شده‌ای وجود ندارد. ابتدا از صفحهٔ «پیشنهادهای دریافتی» یکی را بپذیرید.
          </p>
        )}

        <div className="mt-4 flex justify-end">
          <Button
            size="sm"
            onClick={() => createMutation.mutate()}
            disabled={createMutation.isPending || !proposalId}
          >
            {createMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
            <Plus className="h-4 w-4" />
            ایجاد رزرو
          </Button>
        </div>
      </StateBlock>
    </SectionCard>
  );
}

function SeekerBookingCard({ booking, onChanged }: { booking: ServiceBookingDto; onChanged: () => void }) {
  const queryClient = useQueryClient();
  const [cancelling, setCancelling] = useState(false);
  const [cancelReason, setCancelReason] = useState<MarketplaceCancellationReason>(MarketplaceCancellationReason.SeekerWithdrew);
  const [cancelNote, setCancelNote] = useState('');
  const [reportOpen, setReportOpen] = useState(false);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [replacementOpen, setReplacementOpen] = useState(false);
  const [replacementReason, setReplacementReason] = useState('');

  const cancelMutation = useMutation({
    mutationFn: () =>
      marketplaceOperationsService.cancelBooking(booking.id, {
        reason: cancelReason,
        note: cancelNote.trim() ? cancelNote : null,
      }),
    onSuccess: async () => {
      toast.success('رزرو لغو شد.');
      setCancelling(false);
      await onChanged();
    },
    onError: (error) => toast.error(extractApiError(error)),
  });

  const replacementMutation = useMutation({
    mutationFn: () =>
      marketplaceOperationsService.createReplacement({
        bookingId: booking.id,
        reason: replacementReason.trim() ? replacementReason : null,
      }),
    onSuccess: async () => {
      toast.success('درخواست جایگزینی ثبت شد.');
      setReplacementReason('');
      await queryClient.invalidateQueries({ queryKey: ['portal', 'marketplace', 'ops', 'replacement', booking.id] });
    },
    onError: (error) => toast.error(extractApiError(error)),
  });

  const canCancel =
    booking.status !== MarketplaceBookingStatus.Cancelled &&
    booking.status !== MarketplaceBookingStatus.Completed &&
    booking.status !== MarketplaceBookingStatus.NoShow;
  const canReview = booking.status === MarketplaceBookingStatus.Completed && !booking.hasReview;

  return (
    <SectionCard>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-slate-800">{booking.title}</p>
          <p className="mt-1 text-xs text-slate-400">
            کد {booking.code} · ارائه‌دهنده {booking.providerDisplayName} · {booking.categoryTitle}
          </p>
        </div>
        <Badge tone={bookingTone(booking.status)}>{MarketplaceBookingStatusLabels[booking.status]}</Badge>
      </div>

      <dl className="mt-3 grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
        <Info label="زمان شروع" value={formatDateTime(booking.scheduledStartAt)} />
        <Info label="مدت" value={booking.durationMinutes ? `${booking.durationMinutes} دقیقه` : '—'} />
        <Info label="مبلغ توافقی" value={booking.agreedAmount ? `${booking.agreedAmount.toLocaleString('fa-IR')} تومان` : '—'} />
        <Info label="شهر" value={booking.city || '—'} />
      </dl>

      <div className="mt-4 flex flex-wrap gap-2">
        {booking.hasExecutionReport && (
          <Button size="sm" variant="outline" onClick={() => setReportOpen((open) => !open)}>
            <FileText className="h-4 w-4" />
            گزارش اجرا
          </Button>
        )}
        {canReview && (
          <Button size="sm" variant="primary" onClick={() => setReviewOpen((open) => !open)}>
            <Star className="h-4 w-4" />
            ثبت نظر
          </Button>
        )}
        {canCancel && (
          <Button
            size="sm"
            variant="outline"
            onClick={() => setReplacementOpen((open) => !open)}
          >
            <Repeat className="h-4 w-4" />
            درخواست جایگزینی
          </Button>
        )}
        {canCancel && (
          <Button size="sm" variant="danger" onClick={() => setCancelling((open) => !open)}>
            <XCircle className="h-4 w-4" />
            لغو رزرو
          </Button>
        )}
      </div>

      {booking.cancellationReason !== MarketplaceCancellationReason.None && (
        <p className="mt-3 text-xs text-rose-600">
          دلیل لغو: {MarketplaceCancellationReasonLabels[booking.cancellationReason]}
          {booking.cancellationNote ? ` — ${booking.cancellationNote}` : ''}
        </p>
      )}

      {cancelling && (
        <div className="mt-4 space-y-3 rounded-xl border border-rose-100 bg-rose-50/50 p-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <OpsField label="دلیل لغو">
              <select
                value={cancelReason}
                onChange={(e) => setCancelReason(Number(e.target.value) as MarketplaceCancellationReason)}
                className={opsInputClass}
              >
                {toMarketplaceOperationsOptions<MarketplaceCancellationReason>(MarketplaceCancellationReasonLabels)
                  .filter((option) => option.value !== MarketplaceCancellationReason.None)
                  .map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
              </select>
            </OpsField>
            <OpsField label="توضیح (اختیاری)">
              <input value={cancelNote} onChange={(e) => setCancelNote(e.target.value)} className={opsInputClass} />
            </OpsField>
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" size="sm" onClick={() => setCancelling(false)}>
              انصراف
            </Button>
            <Button variant="danger" size="sm" onClick={() => cancelMutation.mutate()} disabled={cancelMutation.isPending}>
              {cancelMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
              تأیید لغو
            </Button>
          </div>
        </div>
      )}

      {replacementOpen && (
        <ReplacementPanel bookingId={booking.id} reason={replacementReason} onReason={setReplacementReason} onRequest={() => replacementMutation.mutate()} busy={replacementMutation.isPending} />
      )}

      {reportOpen && <ExecutionReportView bookingId={booking.id} />}

      {reviewOpen && <ReviewForm bookingId={booking.id} onSaved={onChanged} />}
    </SectionCard>
  );
}

function ReplacementPanel({
  bookingId,
  reason,
  onReason,
  onRequest,
  busy,
}: {
  bookingId: string;
  reason: string;
  onReason: (value: string) => void;
  onRequest: () => void;
  busy: boolean;
}) {
  const replacementQuery = useQuery({
    queryKey: ['portal', 'marketplace', 'ops', 'replacement', bookingId],
    queryFn: () => marketplaceOperationsService.getReplacementByBooking(bookingId),
  });

  const replacement = replacementQuery.data;

  return (
    <div className="mt-4 space-y-3 rounded-xl border border-amber-100 bg-amber-50/50 p-4">
      <h3 className="text-sm font-semibold text-slate-700">درخواست جایگزینی نیرو</h3>
      {replacement ? (
        <div className="space-y-1 text-xs text-slate-600">
          <Badge tone="warning">{MarketplaceReplacementStatusLabels[replacement.status]}</Badge>
          <p>کد رزرو: {replacement.bookingCode}</p>
          {replacement.reason && <p>دلیل: {replacement.reason}</p>}
          {replacement.proposedProviderDisplayName && <p>پیشنهاد جایگزین: {replacement.proposedProviderDisplayName}</p>}
        </div>
      ) : (
        <>
          <OpsField label="دلیل درخواست جایگزینی (اختیاری)">
            <input value={reason} onChange={(e) => onReason(e.target.value)} className={opsInputClass} />
          </OpsField>
          <div className="flex justify-end">
            <Button size="sm" variant="outline" onClick={onRequest} disabled={busy}>
              {busy && <Loader2 className="h-4 w-4 animate-spin" />}
              ثبت درخواست
            </Button>
          </div>
        </>
      )}
    </div>
  );
}

function ExecutionReportView({ bookingId }: { bookingId: string }) {
  const reportQuery = useQuery({
    queryKey: ['portal', 'marketplace', 'ops', 'execution', bookingId],
    queryFn: () => marketplaceOperationsService.getExecutionReport(bookingId),
  });

  if (reportQuery.isLoading) {
    return (
      <div className="mt-4 flex items-center gap-2 text-sm text-slate-400">
        <Loader2 className="h-4 w-4 animate-spin" /> در حال بارگذاری گزارش…
      </div>
    );
  }

  const report = reportQuery.data;
  if (!report) {
    return <p className="mt-4 text-sm text-slate-400">گزارشی برای این رزرو ثبت نشده است.</p>;
  }

  return (
    <div className="mt-4 space-y-2 rounded-xl border border-slate-100 bg-slate-50/60 p-4">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-slate-700">گزارش اجرای خدمت</h3>
        <Badge tone="info">{MarketplaceExecutionReportStatusLabels[report.status]}</Badge>
      </div>
      <dl className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-3">
        <Info label="شروع" value={formatDateTime(report.startedAt)} />
        <Info label="پایان" value={formatDateTime(report.endedAt)} />
      </dl>
      {report.summary && <p className="text-xs text-slate-600">خلاصه: {report.summary}</p>}
      {report.reportContent && <p className="text-xs text-slate-600">شرح: {report.reportContent}</p>}
      {report.issues && <p className="text-xs text-amber-700">مسائل: {report.issues}</p>}
    </div>
  );
}

function ReviewForm({ bookingId, onSaved }: { bookingId: string; onSaved: () => void }) {
  const [form, setForm] = useState<CreateServiceReviewDto>({
    bookingId,
    punctualityRating: 5,
    professionalismRating: 5,
    qualityRating: 5,
    commitmentRating: 5,
    communicationRating: 5,
    overallRating: 5,
    comment: '',
  });

  const createMutation = useMutation({
    mutationFn: () =>
      marketplaceOperationsService.createReview({ ...form, comment: form.comment?.trim() ? form.comment : null }),
    onSuccess: async () => {
      toast.success('نظر شما ثبت شد.');
      await onSaved();
    },
    onError: (error) => toast.error(extractApiError(error)),
  });

  const ratingFields: { key: keyof CreateServiceReviewDto; label: string }[] = [
    { key: 'punctualityRating', label: 'وقت‌شناسی' },
    { key: 'professionalismRating', label: 'حرفه‌ای بودن' },
    { key: 'qualityRating', label: 'کیفیت خدمت' },
    { key: 'commitmentRating', label: 'تعهد' },
    { key: 'communicationRating', label: 'ارتباط' },
    { key: 'overallRating', label: 'امتیاز کلی' },
  ];

  return (
    <div className="mt-4 space-y-3 rounded-xl border border-teal-100 bg-teal-50/40 p-4">
      <h3 className="text-sm font-semibold text-slate-700">ثبت نظر و امتیاز</h3>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {ratingFields.map((field) => (
          <div key={field.key} className="flex items-center justify-between gap-3 rounded-lg bg-white px-3 py-2">
            <span className="text-xs text-slate-500">{field.label}</span>
            <Stars
              value={form[field.key] as number}
              onChange={(value) => setForm({ ...form, [field.key]: value })}
            />
          </div>
        ))}
      </div>
      <OpsField label="متن نظر (اختیاری)">
        <textarea
          rows={3}
          value={form.comment ?? ''}
          onChange={(e) => setForm({ ...form, comment: e.target.value })}
          className={opsInputClass}
        />
      </OpsField>
      <div className="flex justify-end">
        <Button size="sm" onClick={() => createMutation.mutate()} disabled={createMutation.isPending}>
          {createMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
          ثبت نظر
        </Button>
      </div>
    </div>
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
