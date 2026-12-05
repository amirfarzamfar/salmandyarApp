'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-hot-toast';
import { CheckCircle2, FileText, Loader2, PlayCircle, RefreshCcw, Save, Star } from 'lucide-react';
import { marketplaceOperationsService } from '@/services/marketplace-operations.service';
import {
  MarketplaceAttendanceStatus,
  MarketplaceAttendanceStatusLabels,
  MarketplaceBookingStatus,
  MarketplaceBookingStatusLabels,
  MarketplaceExecutionReportStatusLabels,
  type SaveExecutionReportDto,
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

export default function NurseBookingsPage() {
  const queryClient = useQueryClient();

  const bookingsQuery = useQuery({
    queryKey: ['marketplace', 'ops', 'provider-bookings'],
    queryFn: () => marketplaceOperationsService.getProviderBookings(),
  });

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['marketplace', 'ops', 'provider-bookings'] });

  const actionMutation = useMutation({
    mutationFn: ({ id, action }: { id: string; action: 'confirm' | 'start' | 'complete' }) => {
      if (action === 'confirm') return marketplaceOperationsService.confirmBooking(id);
      if (action === 'start') return marketplaceOperationsService.startBooking(id);
      return marketplaceOperationsService.completeBooking(id);
    },
    onSuccess: async () => {
      toast.success('وضعیت رزرو به‌روزرسانی شد.');
      await invalidate();
    },
    onError: (error) => toast.error(extractApiError(error)),
  });

  const bookings = bookingsQuery.data ?? [];

  return (
    <div className="space-y-5">
      <PageHeader
        icon={CheckCircle2}
        title="رزروهای ارائه‌دهنده"
        description="رزروهای واگذارشده به شما را تأیید، شروع و تکمیل کنید و گزارش اجرای خدمت را ثبت کنید."
        actions={
          <Button variant="outline" size="sm" onClick={() => bookingsQuery.refetch()}>
            <RefreshCcw className="h-4 w-4" />
            به‌روزرسانی
          </Button>
        }
      />

      <StateBlock
        loading={bookingsQuery.isLoading}
        error={bookingsQuery.error ? extractApiError(bookingsQuery.error) : null}
        onRetry={() => bookingsQuery.refetch()}
        empty={bookings.length === 0}
        emptyText="هنوز رزروی برای شما ثبت نشده است."
      >
        <div className="space-y-3">
          {bookings.map((booking) => (
            <ProviderBookingCard
              key={booking.id}
              booking={booking}
              busy={actionMutation.isPending}
              onAction={(action) => actionMutation.mutate({ id: booking.id, action })}
              onReportSaved={invalidate}
            />
          ))}
        </div>
      </StateBlock>
    </div>
  );
}

function ProviderBookingCard({
  booking,
  busy,
  onAction,
  onReportSaved,
}: {
  booking: ServiceBookingDto;
  busy: boolean;
  onAction: (action: 'confirm' | 'start' | 'complete') => void;
  onReportSaved: () => void;
}) {
  const [reportOpen, setReportOpen] = useState(false);
  const [reviewOpen, setReviewOpen] = useState(false);

  const reviewQuery = useQuery({
    queryKey: ['marketplace', 'ops', 'booking-review', booking.id],
    queryFn: () => marketplaceOperationsService.getReviewByBooking(booking.id),
    enabled: reviewOpen,
  });

  return (
    <SectionCard>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-slate-800">{booking.title}</p>
          <p className="mt-1 text-xs text-slate-400">
            کد {booking.code} · متقاضی {booking.serviceSeekerName || '—'}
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
        {booking.status === MarketplaceBookingStatus.PendingConfirmation && (
          <Button size="sm" onClick={() => onAction('confirm')} disabled={busy}>
            <CheckCircle2 className="h-4 w-4" />
            تأیید رزرو
          </Button>
        )}
        {(booking.status === MarketplaceBookingStatus.Confirmed || booking.status === MarketplaceBookingStatus.Scheduled) && (
          <Button size="sm" onClick={() => onAction('start')} disabled={busy}>
            <PlayCircle className="h-4 w-4" />
            شروع اجرا
          </Button>
        )}
        {booking.status === MarketplaceBookingStatus.InProgress && (
          <Button size="sm" onClick={() => onAction('complete')} disabled={busy}>
            <CheckCircle2 className="h-4 w-4" />
            تکمیل خدمت
          </Button>
        )}
        <Button size="sm" variant="outline" onClick={() => setReportOpen((open) => !open)}>
          <FileText className="h-4 w-4" />
          گزارش اجرا
        </Button>
        {booking.hasReview && (
          <Button size="sm" variant="ghost" onClick={() => setReviewOpen((open) => !open)}>
            <Star className="h-4 w-4" />
            مشاهدهٔ نظر
          </Button>
        )}
      </div>

      {reportOpen && (
        <ExecutionReportPanel bookingId={booking.id} onSaved={onReportSaved} />
      )}

      {reviewOpen && (
        <div className="mt-4 rounded-xl border border-slate-100 bg-slate-50/60 p-4">
          {reviewQuery.isLoading ? (
            <div className="flex items-center gap-2 text-sm text-slate-400">
              <Loader2 className="h-4 w-4 animate-spin" /> در حال بارگذاری…
            </div>
          ) : reviewQuery.data ? (
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <span className="text-xs text-slate-500">امتیاز کلی:</span>
                <Stars value={reviewQuery.data.overallRating} readOnly size={16} />
              </div>
              {reviewQuery.data.comment && <p className="text-sm text-slate-600">{reviewQuery.data.comment}</p>}
              {reviewQuery.data.providerReply && (
                <p className="text-xs text-teal-700">پاسخ شما: {reviewQuery.data.providerReply}</p>
              )}
            </div>
          ) : (
            <p className="text-sm text-slate-400">نظری برای این رزرو ثبت نشده است.</p>
          )}
        </div>
      )}
    </SectionCard>
  );
}

function ExecutionReportPanel({ bookingId, onSaved }: { bookingId: string; onSaved: () => void }) {
  const queryClient = useQueryClient();
  const [form, setForm] = useState<SaveExecutionReportDto>({
    attendance: MarketplaceAttendanceStatus.OnTime,
    startedAt: '',
    endedAt: '',
    summary: '',
    issues: '',
    reportContent: '',
    vitalSignsJson: '',
    submit: false,
  });

  const reportQuery = useQuery({
    queryKey: ['marketplace', 'ops', 'execution', bookingId],
    queryFn: () => marketplaceOperationsService.getExecutionReport(bookingId),
  });

  const saveMutation = useMutation({
    mutationFn: (submit: boolean) =>
      marketplaceOperationsService.saveExecutionReport(bookingId, {
        ...form,
        startedAt: form.startedAt?.trim() ? form.startedAt : null,
        endedAt: form.endedAt?.trim() ? form.endedAt : null,
        submit,
      }),
    onSuccess: async (_data, submit) => {
      toast.success(submit ? 'گزارش نهایی ثبت شد.' : 'گزارش ذخیره شد.');
      await queryClient.invalidateQueries({ queryKey: ['marketplace', 'ops', 'execution', bookingId] });
      onSaved();
    },
    onError: (error) => toast.error(extractApiError(error)),
  });

  const report = reportQuery.data;

  return (
    <div className="mt-4 rounded-xl border border-slate-100 bg-slate-50/60 p-4">
      <div className="mb-3 flex items-center justify-between">
        <h3 className="text-sm font-semibold text-slate-700">گزارش اجرای خدمت</h3>
        {report && (
          <Badge tone="info">{MarketplaceExecutionReportStatusLabels[report.status]}</Badge>
        )}
      </div>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        <OpsField label="وضعیت حضور">
          <select
            value={form.attendance}
            onChange={(e) => setForm({ ...form, attendance: Number(e.target.value) as MarketplaceAttendanceStatus })}
            className={opsInputClass}
          >
            {Object.entries(MarketplaceAttendanceStatusLabels).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </OpsField>
        <div className="grid grid-cols-2 gap-3">
          <OpsField label="شروع">
            <input
              type="datetime-local"
              value={form.startedAt ?? ''}
              onChange={(e) => setForm({ ...form, startedAt: e.target.value })}
              className={opsInputClass}
            />
          </OpsField>
          <OpsField label="پایان">
            <input
              type="datetime-local"
              value={form.endedAt ?? ''}
              onChange={(e) => setForm({ ...form, endedAt: e.target.value })}
              className={opsInputClass}
            />
          </OpsField>
        </div>
        <OpsField label="خلاصه">
          <input
            value={form.summary ?? ''}
            onChange={(e) => setForm({ ...form, summary: e.target.value })}
            className={opsInputClass}
          />
        </OpsField>
        <OpsField label="مسائل و مشکلات">
          <input
            value={form.issues ?? ''}
            onChange={(e) => setForm({ ...form, issues: e.target.value })}
            className={opsInputClass}
          />
        </OpsField>
        <OpsField label="شرح گزارش" className="md:col-span-2">
          <textarea
            rows={4}
            value={form.reportContent ?? ''}
            onChange={(e) => setForm({ ...form, reportContent: e.target.value })}
            className={opsInputClass}
          />
        </OpsField>
        <OpsField label="علائم حیاتی (JSON)" className="md:col-span-2">
          <textarea
            dir="ltr"
            rows={2}
            value={form.vitalSignsJson ?? ''}
            onChange={(e) => setForm({ ...form, vitalSignsJson: e.target.value })}
            placeholder='{"bp":"120/80"}'
            className={opsInputClass}
          />
        </OpsField>
      </div>

      <div className="mt-4 flex justify-end gap-2">
        <Button variant="outline" size="sm" onClick={() => saveMutation.mutate(false)} disabled={saveMutation.isPending}>
          {saveMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
          <Save className="h-4 w-4" />
          ذخیره پیش‌نویس
        </Button>
        <Button variant="primary" size="sm" onClick={() => saveMutation.mutate(true)} disabled={saveMutation.isPending}>
          ثبت نهایی گزارش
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
