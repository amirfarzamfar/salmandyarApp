'use client';

import { useMemo } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import {
  Activity,
  AlertTriangle,
  BarChart2,
  Building2,
  CreditCard,
  HandCoins,
  RefreshCcw,
  TrendingUp,
  Users,
  UserCog,
} from 'lucide-react';
import { toast } from 'react-hot-toast';
import { superAdminDashboardService } from '@/services/multi-tenancy';
import { PageHeader, SectionCard, StatCard, StateBlock, extractApiError } from '@/components/multi-tenancy/MtUi';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/badge';

const numberFormat = new Intl.NumberFormat('fa-IR');

function formatMoney(value: number) {
  return `${numberFormat.format(Math.round(value))} ریال`;
}

export default function PlatformDashboardPage() {
  const { data, isLoading, error, refetch, isRefetching } = useQuery({
    queryKey: ['platform', 'dashboard', 'summary'],
    queryFn: () => superAdminDashboardService.getSummary(),
  });

  const processExpirations = async () => {
    try {
      const result = await superAdminDashboardService.processExpirations();
      toast.success(`${numberFormat.format(result.processed)} اشتراک منقضی پردازش شد.`);
      await refetch();
    } catch (err) {
      toast.error(extractApiError(err, 'پردازش انقضای اشتراک‌ها ناموفق بود'));
    }
  };

  const maxGrowth = useMemo(
    () => Math.max(1, ...(data?.growth ?? []).map((point) => point.count)),
    [data]
  );

  return (
    <div className="mx-auto max-w-6xl px-4 py-6">
      <PageHeader
        icon={BarChart2}
        title="داشبورد مدیریت پلتفرم"
        description="نمای کلی اکوسیستم چندسازمانی سالمندیار"
        actions={
          <>
            <Button variant="outline" size="sm" onClick={() => refetch()} disabled={isRefetching}>
              <RefreshCcw className={`h-4 w-4 ${isRefetching ? 'animate-spin' : ''}`} />
              به‌روزرسانی
            </Button>
            <Button size="sm" onClick={processExpirations}>
              پردازش انقضای اشتراک‌ها
            </Button>
          </>
        }
      />

      <StateBlock loading={isLoading} error={error ? extractApiError(error) : null} onRetry={() => refetch()}>
        {data ? (
          <div className="space-y-6">
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
              <StatCard label="کل سازمان‌ها" value={numberFormat.format(data.totalOrganizations)} icon={Building2} />
              <StatCard
                label="سازمان‌های فعال"
                value={numberFormat.format(data.activeOrganizations)}
                icon={Building2}
                tone="success"
              />
              <StatCard
                label="در انتظار تأیید"
                value={numberFormat.format(data.pendingOrganizations)}
                icon={AlertTriangle}
                tone="warning"
              />
              <StatCard
                label="تعلیق‌شده"
                value={numberFormat.format(data.suspendedOrganizations)}
                icon={Building2}
                tone="danger"
              />
            </div>

            <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
              <StatCard
                label="اشتراک فعال"
                value={numberFormat.format(data.activeSubscriptions)}
                icon={CreditCard}
                tone="success"
              />
              <StatCard
                label="دوره آزمایشی"
                value={numberFormat.format(data.trialSubscriptions)}
                icon={CreditCard}
                tone="info"
              />
              <StatCard
                label="اشتراک منقضی/لغو"
                value={numberFormat.format(data.expiredSubscriptions)}
                icon={CreditCard}
                tone="warning"
              />
              <StatCard
                label="سازمان‌های جدید (۳۰ روز)"
                value={numberFormat.format(data.newOrganizationsLast30Days)}
                icon={TrendingUp}
                tone="info"
              />
            </div>

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
              <StatCard label="کل بیماران" value={numberFormat.format(data.totalPatients)} icon={Users} tone="info" />
              <StatCard label="کل پرسنل" value={numberFormat.format(data.totalEmployees)} icon={UserCog} tone="info" />
              <StatCard label="کاربران فعال" value={numberFormat.format(data.activeUsers)} icon={Activity} />
            </div>

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
              <StatCard
                label="درآمد اشتراک"
                value={formatMoney(data.subscriptionRevenue)}
                icon={CreditCard}
                tone="success"
              />
              <StatCard label="درآمد کمیسیون" value={formatMoney(data.commissionRevenue)} icon={HandCoins} tone="success" />
              <StatCard label="بدهی معوق" value={formatMoney(data.outstandingDebt)} icon={AlertTriangle} tone="danger" />
            </div>

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <SectionCard title="روند رشد سازمان‌ها (۶ ماه اخیر)" description="تعداد سازمان‌های ایجادشده در هر ماه">
                {data.growth.length === 0 ? (
                  <p className="text-sm text-slate-400">داده‌ای موجود نیست.</p>
                ) : (
                  <div className="flex h-48 items-end justify-between gap-3">
                    {data.growth.map((point) => (
                      <div key={point.period} className="flex flex-1 flex-col items-center gap-2">
                        <span className="text-xs font-semibold text-slate-600">{numberFormat.format(point.count)}</span>
                        <div
                          className="w-full rounded-t-lg bg-teal-500/80 transition-all"
                          style={{ height: `${Math.max(4, (point.count / maxGrowth) * 100)}%` }}
                        />
                        <span className="text-[11px] text-slate-400">{point.period}</span>
                      </div>
                    ))}
                  </div>
                )}
              </SectionCard>

              <SectionCard title="تفکیک بر اساس نوع سازمان">
                {data.typeBreakdown.length === 0 ? (
                  <p className="text-sm text-slate-400">داده‌ای موجود نیست.</p>
                ) : (
                  <ul className="space-y-2">
                    {data.typeBreakdown
                      .slice()
                      .sort((a, b) => b.count - a.count)
                      .map((item) => (
                        <li key={item.type} className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2">
                          <span className="text-sm text-slate-700">{item.typeTitle}</span>
                          <Badge variant="secondary">{numberFormat.format(item.count)}</Badge>
                        </li>
                      ))}
                  </ul>
                )}
              </SectionCard>
            </div>

            <SectionCard title="دسترسی سریع">
              <div className="flex flex-wrap gap-2">
                <Link
                  href="/dashboard/platform/organizations"
                  className="rounded-full border border-slate-200 px-4 py-2 text-sm text-slate-700 hover:border-teal-300 hover:text-teal-700"
                >
                  مدیریت سازمان‌ها
                </Link>
                <Link
                  href="/dashboard/platform/subscription-plans"
                  className="rounded-full border border-slate-200 px-4 py-2 text-sm text-slate-700 hover:border-teal-300 hover:text-teal-700"
                >
                  پلن‌های اشتراک
                </Link>
                <Link
                  href="/dashboard/platform/finance"
                  className="rounded-full border border-slate-200 px-4 py-2 text-sm text-slate-700 hover:border-teal-300 hover:text-teal-700"
                >
                  مالی و کمیسیون
                </Link>
                <Link
                  href="/dashboard/platform/audit"
                  className="rounded-full border border-slate-200 px-4 py-2 text-sm text-slate-700 hover:border-teal-300 hover:text-teal-700"
                >
                  فعالیت‌های پلتفرم
                </Link>
              </div>
            </SectionCard>
          </div>
        ) : null}
      </StateBlock>
    </div>
  );
}
