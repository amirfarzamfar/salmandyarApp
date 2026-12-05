'use client';

import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { RefreshCcw, SlidersHorizontal, TrendingUp } from 'lucide-react';
import { marketplaceIntelligenceService } from '@/services/marketplace-intelligence.service';
import type { ProviderPerformanceDto, ProviderPerformanceQueryParams } from '@/types/marketplace-intelligence';
import { Badge, PageHeader, ResponsiveTable, SectionCard, StateBlock, extractApiError } from '@/components/multi-tenancy/MtUi';
import { OpsField, Pager, opsInputClass } from '@/components/marketplace/MarketplaceOpsKit';
import { Button } from '@/components/ui/Button';

/** قالب‌بندی عدد فارسی. */
const num = (value: number) => value.toLocaleString('fa-IR');

/** نمایش مبلغ به تومان. */
const money = (value?: number | null) =>
  value == null ? '—' : `${value.toLocaleString('fa-IR')} تومان`;

/** گزینه‌های مرتب‌سازی عملکرد. */
const SORT_OPTIONS = [
  { value: 'score', label: 'امتیاز عملکرد' },
  { value: 'revenue', label: 'درآمد' },
  { value: 'rating', label: 'رضایت' },
  { value: 'bookings', label: 'تعداد رزرو' },
];

const PAGE_SIZE = 20;

/** رنگ برچسب امتیاز عملکرد. */
function scoreTone(score: number): 'success' | 'info' | 'warning' {
  if (score >= 80) return 'success';
  if (score >= 60) return 'info';
  return 'warning';
}

/** صفحهٔ عملکرد ارائه‌دهندگان بازار. */
export default function ProviderPerformancePage() {
  const [search, setSearch] = useState('');
  const [city, setCity] = useState('');
  const [sortBy, setSortBy] = useState('score');
  const [top, setTop] = useState(50);
  const [page, setPage] = useState(1);

  const params: ProviderPerformanceQueryParams = {
    search: search.trim() || undefined,
    city: city.trim() || undefined,
    sortBy,
    top: top > 0 ? top : undefined,
  };

  const performanceQuery = useQuery({
    queryKey: ['admin', 'marketplace', 'intelligence', 'provider-performance', params],
    queryFn: () => marketplaceIntelligenceService.adminGetProviderPerformance(params),
  });

  const rows = performanceQuery.data ?? [];
  const totalPages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const pageRows = useMemo(
    () => rows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE),
    [rows, page],
  );

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <PageHeader
        icon={TrendingUp}
        title="عملکرد ارائه‌دهندگان"
        description="رتبه‌بندی ارائه‌دهندگان بازار بر اساس امتیاز، درآمد و رضایت"
        actions={
          <Button variant="outline" size="sm" onClick={() => performanceQuery.refetch()}>
            <RefreshCcw className="h-4 w-4" />
            به‌روزرسانی
          </Button>
        }
      />

      <SectionCard title="فیلترها" description="جست‌وجو و مرتب‌سازی نتایج">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <OpsField label="جست‌وجو">
            <input
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
              placeholder="نام ارائه‌دهنده"
              className={opsInputClass}
            />
          </OpsField>
          <OpsField label="شهر">
            <input
              value={city}
              onChange={(event) => {
                setCity(event.target.value);
                setPage(1);
              }}
              placeholder="مثلاً تهران"
              className={opsInputClass}
            />
          </OpsField>
          <OpsField label="مرتب‌سازی">
            <select
              value={sortBy}
              onChange={(event) => {
                setSortBy(event.target.value);
                setPage(1);
              }}
              className={opsInputClass}
            >
              {SORT_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </OpsField>
          <OpsField label="حداکثر نتایج">
            <input
              type="number"
              min={1}
              value={top}
              onChange={(event) => {
                setTop(Number(event.target.value) || 0);
                setPage(1);
              }}
              className={opsInputClass}
            />
          </OpsField>
        </div>
      </SectionCard>

      <StateBlock
        loading={performanceQuery.isLoading}
        error={performanceQuery.error ? extractApiError(performanceQuery.error) : null}
        onRetry={() => performanceQuery.refetch()}
        empty={rows.length === 0}
        emptyText="ارائه‌دهنده‌ای مطابق فیلترها یافت نشد."
      >
        <SectionCard
          title="رتبه‌بندی ارائه‌دهندگان"
          actions={
            <span className="inline-flex items-center gap-1 text-xs text-slate-400">
              <SlidersHorizontal className="h-3.5 w-3.5" />
              {num(rows.length)} نتیجه
            </span>
          }
        >
          <ResponsiveTable<ProviderPerformanceDto>
            rows={pageRows}
            rowKey={(row) => row.providerProfileId}
            emptyText="ارائه‌دهنده‌ای یافت نشد."
            columns={[
              {
                key: 'name',
                header: 'نام نمایشی',
                primary: true,
                cell: (row) => (
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-slate-800">{row.displayName}</span>
                    {row.verified ? <Badge tone="success">تأییدشده</Badge> : null}
                  </div>
                ),
              },
              { key: 'city', header: 'شهر', cell: (row) => <span className="text-slate-600">{row.city || '—'}</span> },
              {
                key: 'rating',
                header: 'امتیاز',
                cell: (row) => (
                  <span className="text-slate-600">
                    {row.ratingAverage.toFixed(1)}
                    <span className="mr-1 text-xs text-slate-400">({num(row.ratingCount)})</span>
                  </span>
                ),
              },
              { key: 'totalBookings', header: 'کل رزروها', cell: (row) => <span className="text-slate-600">{num(row.totalBookings)}</span> },
              { key: 'completed', header: 'تکمیل‌شده', cell: (row) => <span className="text-slate-600">{num(row.completedBookings)}</span> },
              { key: 'completionRate', header: 'نرخ تکمیل', cell: (row) => <span className="text-slate-600">{row.completionRate.toFixed(1)}٪</span> },
              { key: 'complaints', header: 'شکایت‌ها', cell: (row) => <span className="text-slate-600">{num(row.complaintsCount)}</span> },
              { key: 'gross', header: 'درآمد ناخالص', cell: (row) => <span className="text-slate-600">{money(row.grossRevenue)}</span> },
              { key: 'net', header: 'درآمد خالص', cell: (row) => <span className="text-slate-600">{money(row.netRevenue)}</span> },
              {
                key: 'score',
                header: 'امتیاز عملکرد',
                cell: (row) => <Badge tone={scoreTone(row.score)}>{row.score.toFixed(1)}</Badge>,
              },
            ]}
          />
          <Pager
            page={page}
            totalPages={totalPages}
            onPage={setPage}
            totalCount={rows.length}
          />
        </SectionCard>
      </StateBlock>
    </div>
  );
}
