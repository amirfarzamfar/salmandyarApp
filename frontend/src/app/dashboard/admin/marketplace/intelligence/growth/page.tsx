'use client';

import { useQuery } from '@tanstack/react-query';
import { Building2, Layers, RefreshCcw, Store, Tag, TrendingUp, Users } from 'lucide-react';
import { marketplaceIntelligenceService } from '@/services/marketplace-intelligence.service';
import type { CategoryCoverageDto, CityCoverageDto } from '@/types/marketplace-intelligence';
import { PageHeader, ResponsiveTable, SectionCard, StateBlock, StatCard, extractApiError } from '@/components/multi-tenancy/MtUi';
import { formatDateTime } from '@/components/marketplace/MarketplaceOpsKit';
import { Button } from '@/components/ui/Button';

/** قالب‌بندی عدد فارسی. */
const num = (value: number) => value.toLocaleString('fa-IR');

/** نمایش مبلغ به تومان. */
const money = (value?: number | null) =>
  value == null ? '—' : `${value.toLocaleString('fa-IR')} تومان`;

/** صفحهٔ گسترش و پوشش بازار. */
export default function MarketplaceGrowthPage() {
  const growthQuery = useQuery({
    queryKey: ['admin', 'marketplace', 'intelligence', 'growth-stats'],
    queryFn: () => marketplaceIntelligenceService.adminGetGrowthStats(),
  });

  const data = growthQuery.data;
  const topCities = data?.topCities ?? [];
  const topCategories = data?.topCategories ?? [];

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <PageHeader
        icon={TrendingUp}
        title="گسترش و پوشش بازار"
        description="آمار کلی رشد، پوشش جغرافیایی و دسته‌بندی‌های بازار"
        actions={
          <Button variant="outline" size="sm" onClick={() => growthQuery.refetch()}>
            <RefreshCcw className="h-4 w-4" />
            به‌روزرسانی
          </Button>
        }
      />

      <StateBlock
        loading={growthQuery.isLoading}
        error={growthQuery.error ? extractApiError(growthQuery.error) : null}
        onRetry={() => growthQuery.refetch()}
      >
        {data ? (
          <div className="space-y-5">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <StatCard label="تعداد شهرها" value={num(data.citiesCount)} icon={Building2} tone="info" />
              <StatCard label="ارائه‌دهندگان فعال" value={num(data.activeProvidersCount)} icon={Users} />
              <StatCard label="ارائه‌دهندگان تأییدشده" value={num(data.verifiedProvidersCount)} icon={Users} tone="success" />
              <StatCard label="تعداد دسته‌بندی‌ها" value={num(data.categoriesCount)} icon={Tag} />
              <StatCard label="خدمات فعال" value={num(data.activeListingsCount)} icon={Store} tone="info" />
              <StatCard label="درخواست‌های ۳۰ روز اخیر" value={num(data.requestsLast30Days)} icon={TrendingUp} />
              <StatCard label="رزروهای ۳۰ روز اخیر" value={num(data.bookingsLast30Days)} icon={Layers} />
              <StatCard label="رزروهای تکمیل‌شده ۳۰ روز اخیر" value={num(data.completedBookingsLast30Days)} icon={Layers} tone="success" />
              <StatCard
                label="درآمد ۳۰ روز اخیر"
                value={money(data.revenueLast30Days)}
                icon={TrendingUp}
                tone="success"
                hint={`تولید گزارش: ${formatDateTime(data.generatedAt)}`}
              />
            </div>

            <SectionCard title="پوشش شهرها" description="توزیع ارائه‌دهندگان، خدمات و رزرو در شهرهای برتر">
              <ResponsiveTable<CityCoverageDto>
                rows={topCities}
                rowKey={(row) => row.city}
                emptyText="شهر پوشش‌داده‌شده‌ای ثبت نشده است."
                columns={[
                  { key: 'city', header: 'شهر', primary: true, cell: (row) => <span className="font-medium text-slate-800">{row.city}</span> },
                  { key: 'providers', header: 'ارائه‌دهنده', cell: (row) => <span className="text-slate-600">{num(row.providersCount)}</span> },
                  { key: 'listings', header: 'خدمات', cell: (row) => <span className="text-slate-600">{num(row.listingsCount)}</span> },
                  { key: 'bookings', header: 'رزرو', cell: (row) => <span className="text-slate-600">{num(row.bookingsCount)}</span> },
                ]}
              />
            </SectionCard>

            <SectionCard title="پوشش دسته‌بندی‌ها" description="توزیع خدمات، درخواست و رزرو در دسته‌های برتر">
              <ResponsiveTable<CategoryCoverageDto>
                rows={topCategories}
                rowKey={(row) => row.categoryId}
                emptyText="دسته‌بندی پوشش‌داده‌شده‌ای ثبت نشده است."
                columns={[
                  { key: 'title', header: 'دسته', primary: true, cell: (row) => <span className="font-medium text-slate-800">{row.categoryTitle}</span> },
                  { key: 'listings', header: 'خدمات', cell: (row) => <span className="text-slate-600">{num(row.listingsCount)}</span> },
                  { key: 'requests', header: 'درخواست', cell: (row) => <span className="text-slate-600">{num(row.requestsCount)}</span> },
                  { key: 'bookings', header: 'رزرو', cell: (row) => <span className="text-slate-600">{num(row.bookingsCount)}</span> },
                ]}
              />
            </SectionCard>
          </div>
        ) : null}
      </StateBlock>
    </div>
  );
}
