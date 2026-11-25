'use client';

import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { Building2, CreditCard, Users, UserCog, Activity, HeartPulse } from 'lucide-react';
import { organizationService } from '@/services/multi-tenancy';
import { useUser } from '@/components/auth/UserContext';
import { PageHeader, SectionCard, StatCard, StateBlock, extractApiError } from '@/components/multi-tenancy/MtUi';

const numberFormat = new Intl.NumberFormat('fa-IR');

export default function OrganizationOverviewPage() {
  const { user } = useUser();
  const orgId = user?.organizationId ?? null;

  const detailQuery = useQuery({
    queryKey: ['organization', orgId, 'detail'],
    queryFn: () => organizationService.getById(orgId as number),
    enabled: !!orgId,
  });

  const performanceQuery = useQuery({
    queryKey: ['organization', orgId, 'performance'],
    queryFn: () => organizationService.getPerformance(orgId as number),
    enabled: !!orgId,
  });

  const detail = detailQuery.data;

  return (
    <div className="mx-auto max-w-6xl px-4 py-6">
      <PageHeader
        icon={Building2}
        title={detail?.name ? `پنل سازمان ${detail.name}` : 'پنل سازمان'}
        description="نمای کلی سازمان فعال شما"
        actions={
          <>
            <Link
              href="/dashboard/organization/members"
              className="rounded-full border border-slate-200 px-4 py-2 text-sm text-slate-700 hover:border-teal-300 hover:text-teal-700"
            >
              اعضای سازمان
            </Link>
            <Link
              href="/dashboard/organization/subscription"
              className="rounded-full border border-slate-200 px-4 py-2 text-sm text-slate-700 hover:border-teal-300 hover:text-teal-700"
            >
              اشتراک و ظرفیت
            </Link>
          </>
        }
      />

      <StateBlock
        loading={detailQuery.isLoading}
        error={detailQuery.error ? extractApiError(detailQuery.error) : null}
        onRetry={() => detailQuery.refetch()}
      >
        {detail ? (
          <div className="space-y-6">
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
              <StatCard label="اعضای سازمان" value={numberFormat.format(detail.memberCount)} icon={Users} />
              <StatCard label="بیماران" value={numberFormat.format(detail.patientCount)} icon={HeartPulse} tone="info" />
              <StatCard label="پرسنل" value={numberFormat.format(detail.employeeCount)} icon={UserCog} tone="info" />
              <StatCard
                label="وضعیت"
                value={detail.statusTitle}
                icon={Activity}
                tone={detail.status === 1 ? 'success' : 'warning'}
              />
            </div>

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <SectionCard title="اشتراک فعال">
                {detail.subscription ? (
                  <div className="space-y-3 text-sm">
                    <Row label="پلن" value={detail.subscription.planName ?? '—'} />
                    <Row label="وضعیت" value={detail.subscription.statusTitle} />
                    <Row
                      label="پایان دوره"
                      value={
                        detail.subscription.endDate
                          ? new Date(detail.subscription.endDate).toLocaleDateString('fa-IR')
                          : '—'
                      }
                    />
                    <Row label="روزهای باقی‌مانده" value={numberFormat.format(detail.subscription.daysRemaining)} />
                    <Row label="تمدید خودکار" value={detail.subscription.autoRenew ? 'فعال' : 'غیرفعال'} />
                  </div>
                ) : (
                  <p className="text-sm text-slate-400">
                    اشتراکی برای این سازمان ثبت نشده است. با مدیر پلتفرم تماس بگیرید.
                  </p>
                )}
              </SectionCard>

              <SectionCard title="مصرف ظرفیت">
                <div className="space-y-3">
                  <Usage label="بیماران" current={detail.usage.patientCount} max={detail.usage.maxPatients} />
                  <Usage label="پرسنل" current={detail.usage.employeeCount} max={detail.usage.maxEmployees} />
                  <Usage label="مدیران" current={detail.usage.managerCount} max={detail.usage.maxManagers} />
                </div>
                <p className="mt-3 text-xs text-slate-400">
                  <CreditCard className="ml-1 inline h-3.5 w-3.5" />
                  مدیریت ظرفیت از طریق صفحه «اشتراک و ظرفیت» انجام می‌شود.
                </p>
              </SectionCard>
            </div>

            <SectionCard title="آمار عملکرد" description="بر اساس داده‌های سازمان فعال">
              <StateBlock
                loading={performanceQuery.isLoading}
                error={performanceQuery.error ? extractApiError(performanceQuery.error) : null}
                onRetry={() => performanceQuery.refetch()}
                empty={!performanceQuery.data}
              >
                {performanceQuery.data ? (
                  <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                    <Metric label="بیماران فعال" value={performanceQuery.data.activePatientCount} />
                    <Metric label="گزارش‌های پرستاری" value={performanceQuery.data.nursingReportCount} />
                    <Metric label="درخواست‌های خدمت" value={performanceQuery.data.serviceRequestCount} />
                    <Metric label="ثبت علائم حیاتی" value={performanceQuery.data.vitalSignCount} />
                  </div>
                ) : null}
              </StateBlock>
              {performanceQuery.data?.lastActivityAt ? (
                <p className="mt-3 text-xs text-slate-400">
                  آخرین فعالیت: {new Date(performanceQuery.data.lastActivityAt).toLocaleString('fa-IR')}
                </p>
              ) : null}
            </SectionCard>
          </div>
        ) : null}
      </StateBlock>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2">
      <span className="text-slate-500">{label}</span>
      <span className="font-medium text-slate-800">{value}</span>
    </div>
  );
}

function Metric({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-xl bg-slate-50 px-3 py-3">
      <p className="text-xs text-slate-400">{label}</p>
      <p className="mt-1 text-lg font-bold text-slate-800">{numberFormat.format(value)}</p>
    </div>
  );
}

function Usage({ label, current, max }: { label: string; current: number; max: number }) {
  const percent = max > 0 ? Math.min(100, Math.round((current / max) * 100)) : 0;
  return (
    <div>
      <div className="mb-1 flex items-center justify-between text-xs text-slate-500">
        <span>{label}</span>
        <span>
          {numberFormat.format(current)} / {max < 0 ? 'بی‌نهایت' : numberFormat.format(max)}
        </span>
      </div>
      <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
        <div className="h-full rounded-full bg-teal-600" style={{ width: `${percent}%` }} />
      </div>
    </div>
  );
}
