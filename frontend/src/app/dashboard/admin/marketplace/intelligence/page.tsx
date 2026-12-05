'use client';

import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Building2, CheckCircle2, Layers, MapPin, RefreshCcw, TrendingUp } from 'lucide-react';
import { marketplaceIntelligenceService } from '@/services/marketplace-intelligence.service';
import type { CityDemandDto } from '@/types/marketplace-intelligence';
import { Badge, PageHeader, ResponsiveTable, SectionCard, StateBlock, StatCard, extractApiError } from '@/components/multi-tenancy/MtUi';
import { formatDateTime } from '@/components/marketplace/MarketplaceOpsKit';
import { Button } from '@/components/ui/Button';

/** قالب‌بندی عدد فارسی. */
const num = (value: number) => value.toLocaleString('fa-IR');

/** نمایش مبلغ به تومان. */
const money = (value?: number | null) =>
  value == null ? '—' : `${value.toLocaleString('fa-IR')} تومان`;

/** صفحهٔ تحلیل تقاضای جغرافیایی بازار. */
export default function GeographicDemandPage() {
  const [selectedCity, setSelectedCity] = useState<string | null>(null);

  const demandQuery = useQuery({
    queryKey: ['admin', 'marketplace', 'intelligence', 'geographic-demand'],
    queryFn: () => marketplaceIntelligenceService.adminGetGeographicDemand(),
  });

  const data = demandQuery.data;
  const cities = data?.cities ?? [];

  // شهر انتخاب‌شده برای نمایش دسته‌های پرتقاضا.
  const selected = useMemo(
    () => cities.find((city) => city.city === selectedCity) ?? null,
    [cities, selectedCity],
  );

  const totalCompleted = cities.reduce((sum, city) => sum + city.completedBookings, 0);

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <PageHeader
        icon={MapPin}
        title="تحلیل تقاضای جغرافیایی"
        description="توزیع تقاضا و عرضهٔ خدمات بازار به تفکیک شهر"
        actions={
          <Button variant="outline" size="sm" onClick={() => demandQuery.refetch()}>
            <RefreshCcw className="h-4 w-4" />
            به‌روزرسانی
          </Button>
        }
      />

      <StateBlock
        loading={demandQuery.isLoading}
        error={demandQuery.error ? extractApiError(demandQuery.error) : null}
        onRetry={() => demandQuery.refetch()}
      >
        {data ? (
          <div className="space-y-5">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <StatCard label="کل درخواست‌ها" value={num(data.totalRequests)} icon={TrendingUp} />
              <StatCard label="کل رزروها" value={num(data.totalBookings)} icon={CheckCircle2} tone="success" />
              <StatCard label="رزروهای تکمیل‌شده" value={num(totalCompleted)} icon={Layers} tone="info" />
              <StatCard
                label="شهرهای دارای تقاضا"
                value={num(cities.length)}
                icon={Building2}
                tone="info"
                hint={`تولید گزارش: ${formatDateTime(data.generatedAt)}`}
              />
            </div>

            <SectionCard
              title="تقاضا به تفکیک شهر"
              description="برای مشاهدهٔ دسته‌های پرتقاضای هر شهر، روی «دسته‌ها» بزنید."
            >
              <ResponsiveTable<CityDemandDto>
                rows={cities}
                rowKey={(row) => row.city}
                emptyText="داده‌ای برای نمایش وجود ندارد."
                columns={[
                  {
                    key: 'city',
                    header: 'شهر',
                    primary: true,
                    cell: (row) => (
                      <div>
                        <span className="font-medium text-slate-800">{row.city}</span>
                        {row.province ? (
                          <span className="mt-0.5 block text-xs text-slate-400">{row.province}</span>
                        ) : null}
                      </div>
                    ),
                  },
                  { key: 'requests', header: 'درخواست', cell: (row) => <span className="text-slate-600">{num(row.requestCount)}</span> },
                  { key: 'bookings', header: 'رزرو', cell: (row) => <span className="text-slate-600">{num(row.bookingCount)}</span> },
                  { key: 'completed', header: 'تکمیل‌شده', cell: (row) => <span className="text-slate-600">{num(row.completedBookings)}</span> },
                  { key: 'providers', header: 'ارائه‌دهنده', cell: (row) => <span className="text-slate-600">{num(row.providerCount)}</span> },
                  { key: 'budget', header: 'میانگین بودجه', cell: (row) => <span className="text-slate-600">{money(row.averageBudget)}</span> },
                  {
                    key: 'ratio',
                    header: 'نسبت تقاضا به عرضه',
                    cell: (row) => (
                      <Badge tone={row.demandSupplyRatio > 1 ? 'warning' : 'success'}>
                        {row.demandSupplyRatio.toFixed(1)}
                        {row.demandSupplyRatio > 1 ? ' — کمبود ارائه‌دهنده' : ''}
                      </Badge>
                    ),
                  },
                ]}
                renderActions={(row) => (
                  <Button variant="outline" size="sm" onClick={() => setSelectedCity(row.city)}>
                    دسته‌ها
                  </Button>
                )}
              />
            </SectionCard>

            {selected ? (
              <SectionCard
                title={`دسته‌های پرتقاضا — ${selected.city}`}
                description="بر اساس تعداد درخواست و رزرو ثبت‌شده"
              >
                <ResponsiveTable
                  rows={selected.topCategories}
                  rowKey={(row) => row.categoryId}
                  emptyText="دسته‌بندی‌ای برای این شهر ثبت نشده است."
                  columns={[
                    {
                      key: 'title',
                      header: 'دسته',
                      primary: true,
                      cell: (row) => <span className="font-medium text-slate-800">{row.categoryTitle}</span>,
                    },
                    { key: 'requests', header: 'درخواست', cell: (row) => <span className="text-slate-600">{num(row.requestCount)}</span> },
                    { key: 'bookings', header: 'رزرو', cell: (row) => <span className="text-slate-600">{num(row.bookingCount)}</span> },
                    { key: 'revenue', header: 'درآمد ناخالص', cell: (row) => <span className="text-slate-600">{money(row.grossRevenue)}</span> },
                  ]}
                />
              </SectionCard>
            ) : null}
          </div>
        ) : null}
      </StateBlock>
    </div>
  );
}
