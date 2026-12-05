'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowDownToLine,
  Banknote,
  BarChart3,
  Coins,
  RefreshCcw,
  TrendingUp,
  Undo2,
  Wallet,
} from 'lucide-react';
import { marketplaceBusinessService } from '@/services/marketplace-business.service';
import type { MarketplaceBusinessReportQueryParams } from '@/types/marketplace-business';
import { PageHeader, ResponsiveTable, SectionCard, StatCard, StateBlock, extractApiError } from '@/components/multi-tenancy/MtUi';
import { Button } from '@/components/ui/Button';
import { OpsField, opsInputClass } from '@/components/marketplace/MarketplaceOpsKit';

const money = (v?: number | null) => (v == null ? '—' : `${v.toLocaleString('fa-IR')} تومان`);

const monthLabel = (year: number, month: number) => {
  try {
    return new Date(year, month - 1, 1).toLocaleDateString('fa-IR', { year: 'numeric', month: 'long' });
  } catch {
    return `${year}/${month}`;
  }
};

export default function AdminMarketplaceReportsPage() {
  const [draft, setDraft] = useState<MarketplaceBusinessReportQueryParams>({});
  const [applied, setApplied] = useState<MarketplaceBusinessReportQueryParams>({});

  const summaryQuery = useQuery({
    queryKey: ['admin', 'marketplace', 'business', 'reports', 'summary', applied],
    queryFn: () => marketplaceBusinessService.adminGetBusinessSummary(applied),
  });

  const breakdownQuery = useQuery({
    queryKey: ['admin', 'marketplace', 'business', 'reports', 'revenue-breakdown', applied],
    queryFn: () => marketplaceBusinessService.adminGetRevenueBreakdown(applied),
  });

  const apply = () => {
    setApplied({
      fromDate: draft.fromDate || undefined,
      toDate: draft.toDate || undefined,
    });
  };

  const summary = summaryQuery.data;
  const breakdown = breakdownQuery.data;

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <PageHeader
        icon={BarChart3}
        title="کسب‌وکار بازار — گزارش‌ها"
        description="خلاصهٔ درآمد، کمیسیون و تفکیک درآمد بر اساس دسته، ارائه‌دهنده و ماه"
        actions={
          <Button variant="outline" size="sm" onClick={apply}>
            <RefreshCcw className="h-4 w-4" />
            به‌روزرسانی
          </Button>
        }
      />

      <SectionCard>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <OpsField label="از تاریخ">
            <input
              type="date"
              value={draft.fromDate ?? ''}
              onChange={(e) => setDraft({ ...draft, fromDate: e.target.value })}
              className={opsInputClass}
            />
          </OpsField>
          <OpsField label="تا تاریخ">
            <input
              type="date"
              value={draft.toDate ?? ''}
              onChange={(e) => setDraft({ ...draft, toDate: e.target.value })}
              className={opsInputClass}
            />
          </OpsField>
          <div className="flex items-end">
            <Button size="sm" onClick={apply}>
              اعمال فیلتر
            </Button>
          </div>
        </div>
      </SectionCard>

      <StateBlock
        loading={summaryQuery.isLoading}
        error={summaryQuery.error ? extractApiError(summaryQuery.error) : null}
        onRetry={() => summaryQuery.refetch()}
        empty={!summaryQuery.isLoading && !summary}
        emptyText="داده‌ای برای این بازه یافت نشد."
      >
        {summary ? (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <StatCard
              label="درآمد ناخالص کل"
              value={money(summary.totalGrossRevenue)}
              icon={TrendingUp}
              tone="info"
              hint={`${summary.paidPaymentsCount} پرداخت موفق`}
            />
            <StatCard
              label="درآمد کمیسیون"
              value={money(summary.totalCommissionRevenue)}
              icon={Coins}
              tone="success"
            />
            <StatCard label="سهم خالص ارائه‌دهندگان" value={money(summary.totalProviderNet)} icon={Wallet} />
            <StatCard
              label="مبالغ بازگشت‌داده‌شده"
              value={money(summary.totalRefunded)}
              icon={Undo2}
              tone="warning"
            />
            <StatCard
              label="تسویهٔ معوق"
              value={money(summary.outstandingSettlement)}
              icon={ArrowDownToLine}
              tone="danger"
            />
            <StatCard
              label="درآمد ماهانهٔ تکرارشونده (MRR)"
              value={money(summary.monthlyRecurringRevenue)}
              icon={Banknote}
              tone="success"
              hint={`${summary.activeProviderSubscriptions} اشتراک فعال`}
            />
          </div>
        ) : null}
      </StateBlock>

      <StateBlock
        loading={breakdownQuery.isLoading}
        error={breakdownQuery.error ? extractApiError(breakdownQuery.error) : null}
        onRetry={() => breakdownQuery.refetch()}
        empty={!breakdownQuery.isLoading && !breakdown}
        emptyText="تفکیک درآمدی یافت نشد."
      >
        {breakdown ? (
          <div className="space-y-5">
            <SectionCard title="درآمد بر اساس دستهٔ خدمت">
              <ResponsiveTable
                rows={breakdown.byCategory}
                rowKey={(row) => row.categoryId}
                columns={[
                  { key: 'title', header: 'دسته', primary: true, cell: (row) => <span className="font-medium text-slate-800">{row.categoryTitle}</span> },
                  { key: 'gross', header: 'ناخالص', cell: (row) => <span className="text-slate-600">{money(row.gross)}</span> },
                  { key: 'commission', header: 'کمیسیون', cell: (row) => <span className="text-slate-600">{money(row.commission)}</span> },
                  { key: 'net', header: 'خالص', cell: (row) => <span className="text-slate-600">{money(row.net)}</span> },
                  { key: 'bookings', header: 'رزروها', cell: (row) => <span className="text-slate-600">{row.bookings}</span> },
                ]}
                emptyText="داده‌ای برای این دسته‌بندی وجود ندارد."
              />
            </SectionCard>

            <SectionCard title="درآمد بر اساس ارائه‌دهنده">
              <ResponsiveTable
                rows={breakdown.byProvider}
                rowKey={(row) => row.providerProfileId}
                columns={[
                  { key: 'title', header: 'ارائه‌دهنده', primary: true, cell: (row) => <span className="font-medium text-slate-800">{row.providerDisplayName}</span> },
                  { key: 'gross', header: 'ناخالص', cell: (row) => <span className="text-slate-600">{money(row.gross)}</span> },
                  { key: 'commission', header: 'کمیسیون', cell: (row) => <span className="text-slate-600">{money(row.commission)}</span> },
                  { key: 'net', header: 'خالص', cell: (row) => <span className="text-slate-600">{money(row.net)}</span> },
                  { key: 'unsettled', header: 'تسویه‌نشده', cell: (row) => <span className="text-slate-600">{money(row.unsettled)}</span> },
                  { key: 'bookings', header: 'رزروها', cell: (row) => <span className="text-slate-600">{row.bookings}</span> },
                ]}
                emptyText="داده‌ای برای این ارائه‌دهنده‌ها وجود ندارد."
              />
            </SectionCard>

            <SectionCard title="درآمد ماهانه">
              <ResponsiveTable
                rows={breakdown.monthly}
                rowKey={(row) => `${row.year}-${row.month}`}
                columns={[
                  { key: 'period', header: 'ماه', primary: true, cell: (row) => <span className="font-medium text-slate-800">{monthLabel(row.year, row.month)}</span> },
                  { key: 'gross', header: 'ناخالص', cell: (row) => <span className="text-slate-600">{money(row.gross)}</span> },
                  { key: 'commission', header: 'کمیسیون', cell: (row) => <span className="text-slate-600">{money(row.commission)}</span> },
                  { key: 'net', header: 'خالص', cell: (row) => <span className="text-slate-600">{money(row.net)}</span> },
                  { key: 'bookings', header: 'رزروها', cell: (row) => <span className="text-slate-600">{row.bookings}</span> },
                ]}
                emptyText="دادهٔ ماهانه‌ای وجود ندارد."
              />
            </SectionCard>
          </div>
        ) : null}
      </StateBlock>
    </div>
  );
}
