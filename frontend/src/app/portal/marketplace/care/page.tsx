'use client';

import { useState, type FormEvent } from 'react';
import { useQuery } from '@tanstack/react-query';
import { FileText, HeartPulse, RefreshCcw, Search, Stethoscope } from 'lucide-react';
import { marketplaceCareIntegrationService } from '@/services/marketplace-care-integration.service';
import type { FamilyCareBookingDto, FamilyCareSummaryDto } from '@/types/marketplace-care-integration';
import { Badge, PageHeader, ResponsiveTable, SectionCard, StateBlock, StatCard, extractApiError } from '@/components/multi-tenancy/MtUi';
import { OpsField, formatDateTime, opsInputClass } from '@/components/marketplace/MarketplaceOpsKit';
import { Button } from '@/components/ui/Button';
import { MarketplaceBookingStatus, MarketplaceBookingStatusLabels } from '@/types/marketplace-operations';

function bookingTone(status: MarketplaceBookingStatus) {
  if (status === MarketplaceBookingStatus.Completed) return 'success' as const;
  if (status === MarketplaceBookingStatus.Cancelled || status === MarketplaceBookingStatus.NoShow) return 'danger' as const;
  if (status === MarketplaceBookingStatus.Disputed) return 'warning' as const;
  if (status === MarketplaceBookingStatus.InProgress) return 'info' as const;
  return 'default' as const;
}

/** پیش‌نمایش کوتاه متن گزارش پرستاری. */
function preview(content: string, max = 140) {
  const trimmed = content.trim();
  return trimmed.length > max ? `${trimmed.slice(0, max)}…` : trimmed;
}

export default function PortalCareSummaryPage() {
  const [inputId, setInputId] = useState('');
  const [careRecipientId, setCareRecipientId] = useState<number | null>(null);

  // تا زمانی که شناسه وارد و تأیید نشود، هیچ درخواستی ارسال نمی‌شود.
  const summaryQuery = useQuery({
    queryKey: ['marketplace', 'care-integration', 'family-summary', careRecipientId],
    queryFn: () => marketplaceCareIntegrationService.getFamilySummary(careRecipientId as number),
    enabled: careRecipientId != null,
  });

  const summary = summaryQuery.data;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const value = Number(inputId);
    if (!inputId.trim() || Number.isNaN(value)) {
      setCareRecipientId(null);
      return;
    }
    setCareRecipientId(value);
  };

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <PageHeader
        icon={HeartPulse}
        title="خلاصهٔ مراقبتی خانواده"
        description="وضعیت مراقبت بیمار، برنامهٔ فعال، پرستار مسئول و گزارش‌های اخیر پرستاری"
        actions={
          summary ? (
            <Button variant="outline" size="sm" onClick={() => summaryQuery.refetch()}>
              <RefreshCcw className="h-4 w-4" />
              به‌روزرسانی
            </Button>
          ) : null
        }
      />

      <SectionCard title="مشاهدهٔ پروندهٔ بیمار">
        <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
          <OpsField label="شناسهٔ پروندهٔ بیمار (CareRecipientId)">
            <input
              type="number"
              value={inputId}
              onChange={(e) => setInputId(e.target.value)}
              placeholder="مثلاً 1024"
              className={opsInputClass}
            />
          </OpsField>
          <Button type="submit" size="sm">
            <Search className="h-4 w-4" />
            نمایش خلاصه
          </Button>
        </form>
        <p className="mt-2 text-xs text-slate-400">
          شناسهٔ پروندهٔ بیمار را از کارشناس مراقبت یا مرکز خدمات دریافت کنید. تا زمان ورود شناسه، اطلاعاتی بارگذاری نمی‌شود.
        </p>
      </SectionCard>

      {careRecipientId != null ? (
        <StateBlock
          loading={summaryQuery.isLoading}
          error={summaryQuery.error ? extractApiError(summaryQuery.error) : null}
          onRetry={() => summaryQuery.refetch()}
          empty={!summary}
          emptyText="خلاصه‌ای برای این پرونده یافت نشد."
        >
          {summary ? <FamilySummary summary={summary} /> : null}
        </StateBlock>
      ) : null}
    </div>
  );
}

function FamilySummary({ summary }: { summary: FamilyCareSummaryDto }) {
  const reports = summary.recentNursingReports ?? [];

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <StatCard label="رزروهای فعال" value={summary.activeBookingsCount} icon={HeartPulse} tone="info" />
        <StatCard label="رزروهای تکمیل‌شده" value={summary.completedBookingsCount} icon={FileText} tone="success" />
      </div>

      <SectionCard title="اطلاعات بیمار">
        <dl className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-3">
          <Info label="نام بیمار" value={summary.careRecipientName || '—'} />
          <Info label="سطح مراقبت" value={summary.careLevel || '—'} />
          <Info label="وضعیت جاری" value={summary.currentStatus || '—'} />
          <Info label="برنامهٔ مراقبتی فعال" value={summary.activeCarePlanTitle || '—'} />
          <Info label="پرستار مسئول" value={summary.responsibleNurseName || '—'} />
        </dl>
      </SectionCard>

      <SectionCard title="رزروهای اخیر">
        <ResponsiveTable<FamilyCareBookingDto>
          rows={summary.recentBookings}
          rowKey={(row) => row.bookingId}
          emptyText="رزروی برای این پرونده ثبت نشده است."
          columns={[
            {
              key: 'title',
              header: 'رزرو',
              primary: true,
              cell: (row) => (
                <div>
                  <p className="font-medium text-slate-800">{row.title}</p>
                  <p className="mt-0.5 text-xs text-slate-400">کد {row.code}</p>
                </div>
              ),
            },
            {
              key: 'provider',
              header: 'ارائه‌دهنده',
              cell: (row) => <span className="text-slate-600">{row.providerDisplayName || '—'}</span>,
            },
            {
              key: 'status',
              header: 'وضعیت',
              cell: (row) => <Badge tone={bookingTone(row.status)}>{MarketplaceBookingStatusLabels[row.status]}</Badge>,
            },
            {
              key: 'report',
              header: 'گزارش اجرا',
              cell: (row) => (row.hasExecutionReport ? <Badge tone="success">ثبت‌شده</Badge> : <Badge tone="muted">ندارد</Badge>),
            },
            {
              key: 'schedule',
              header: 'زمان شروع',
              cell: (row) => <span className="text-slate-600">{formatDateTime(row.scheduledStartAt)}</span>,
            },
          ]}
        />
      </SectionCard>

      <SectionCard title="گزارش‌های اخیر پرستاری">
        {reports.length === 0 ? (
          <p className="text-xs text-slate-400">گزارش پرستاری برای این پرونده ثبت نشده است.</p>
        ) : (
          <ul className="space-y-2">
            {reports.map((report) => (
              <li key={report.id} className="rounded-lg border border-slate-100 bg-white px-3 py-2">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
                  <span className="flex items-center gap-1">
                    <Stethoscope className="h-3.5 w-3.5 text-teal-600" />
                    شیفت {report.shift || '—'} · {formatDateTime(report.reportDate)}
                  </span>
                  <span>جزئیات: {report.detailCount}</span>
                </div>
                <p className="mt-1 text-sm text-slate-600">{preview(report.content)}</p>
              </li>
            ))}
          </ul>
        )}
      </SectionCard>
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
