'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-hot-toast';
import {
  Banknote,
  CalendarClock,
  Coins,
  CreditCard,
  Crown,
  FileText,
  Loader2,
  Plus,
  Receipt,
  RefreshCcw,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { marketplaceBusinessService } from '@/services/marketplace-business.service';
import { marketplaceIntelligenceService } from '@/services/marketplace-intelligence.service';
import { marketplaceProviderService } from '@/services/marketplace-provider.service';
import {
  MarketplaceContractStatus,
  MarketplaceContractStatusLabels,
  MarketplacePaymentStatus,
  MarketplacePaymentStatusLabels,
  MarketplaceSettlementStatus,
  SubscriptionStatus,
  SubscriptionStatusLabels,
  type MarketplaceContractDto,
  type MarketplacePaymentDto,
  type MarketplaceProviderPlanDto,
  type MarketplaceProviderSubscriptionDto,
  type MarketplaceSettlementDto,
  type ProviderEarningsDto,
} from '@/types/marketplace-business';
import type { CapacityForecastDto } from '@/types/marketplace-intelligence';
import {
  Badge,
  PageHeader,
  ResponsiveTable,
  SectionCard,
  StateBlock,
  StatCard,
  extractApiError,
} from '@/components/multi-tenancy/MtUi';
import { OpsField, formatDateTime, opsInputClass } from '@/components/marketplace/MarketplaceOpsKit';
import { Button } from '@/components/ui/Button';

/** نمایش مبلغ با جداکنندهٔ فارسی و واحد تومان. */
const money = (value: number) => `${value.toLocaleString('fa-IR')} تومان`;

/** نمایش نرخ/درصد با یک رقم اعشار. */
const percent = (value: number) => `${value.toFixed(1)}٪`;

/** تبدیل ورودی تاریخ به ISO در صورت وجود مقدار. */
const toIsoOrNull = (value: string) => (value.trim() ? new Date(value).toISOString() : null);

type Tab = 'earnings' | 'payments' | 'settlements' | 'subscription' | 'contracts' | 'capacity';

const TABS: { key: Tab; label: string; icon: typeof Coins }[] = [
  { key: 'earnings', label: 'درآمد', icon: Coins },
  { key: 'payments', label: 'پرداخت‌ها', icon: CreditCard },
  { key: 'settlements', label: 'تسویه', icon: Banknote },
  { key: 'subscription', label: 'اشتراک', icon: Crown },
  { key: 'contracts', label: 'قراردادها', icon: FileText },
  { key: 'capacity', label: 'ظرفیت', icon: CalendarClock },
];

/** رنگ برچسب وضعیت پرداخت. */
function paymentTone(status: MarketplacePaymentStatus) {
  if (status === MarketplacePaymentStatus.Paid) return 'success' as const;
  if (status === MarketplacePaymentStatus.Pending) return 'warning' as const;
  if (status === MarketplacePaymentStatus.Failed) return 'danger' as const;
  return 'muted' as const;
}

/** رنگ برچسب وضعیت تسویه. */
function settlementTone(status: MarketplaceSettlementStatus) {
  if (status === MarketplaceSettlementStatus.Paid) return 'success' as const;
  if (status === MarketplaceSettlementStatus.Processing) return 'info' as const;
  if (status === MarketplaceSettlementStatus.Requested) return 'warning' as const;
  return 'danger' as const;
}

/** رنگ برچسب وضعیت اشتراک. */
function subscriptionTone(status: SubscriptionStatus) {
  if (status === SubscriptionStatus.Active) return 'success' as const;
  if (status === SubscriptionStatus.Trial) return 'info' as const;
  if (status === SubscriptionStatus.PendingPayment) return 'warning' as const;
  return 'muted' as const;
}

/** رنگ برچسب وضعیت قرارداد. */
function contractTone(status: MarketplaceContractStatus) {
  if (status === MarketplaceContractStatus.Active) return 'success' as const;
  if (status === MarketplaceContractStatus.Completed) return 'info' as const;
  if (status === MarketplaceContractStatus.Cancelled) return 'danger' as const;
  if (status === MarketplaceContractStatus.Draft) return 'muted' as const;
  return 'warning' as const;
}

export default function NurseMarketplaceBusinessPage() {
  const [tab, setTab] = useState<Tab>('earnings');

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <PageHeader
        icon={TrendingUp}
        title="کسب‌وکار و درآمدزایی"
        description="مدیریت درآمد، پرداخت‌ها، تسویه، اشتراک، قراردادها و پیش‌بینی ظرفیت خدمات بازار."
      />

      {/* نوار تب‌ها */}
      <div className="flex flex-wrap gap-2">
        {TABS.map((item) => {
          const Icon = item.icon;
          const active = tab === item.key;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => setTab(item.key)}
              className={`inline-flex items-center gap-2 rounded-2xl px-4 py-2 text-sm font-bold transition ${
                active ? 'bg-teal-600 text-white shadow' : 'border border-slate-200 bg-white text-slate-600'
              }`}
            >
              <Icon className="h-4 w-4" />
              {item.label}
            </button>
          );
        })}
      </div>

      {tab === 'earnings' && <EarningsTab />}
      {tab === 'payments' && <PaymentsTab />}
      {tab === 'settlements' && <SettlementsTab />}
      {tab === 'subscription' && <SubscriptionTab />}
      {tab === 'contracts' && <ContractsTab />}
      {tab === 'capacity' && <CapacityTab />}
    </div>
  );
}

/* ============================ درآمد ============================ */

function EarningsTab() {
  const earningsQuery = useQuery({
    queryKey: ['marketplace', 'business', 'my-earnings'],
    queryFn: () => marketplaceBusinessService.getMyEarnings(),
  });

  const data: ProviderEarningsDto | undefined = earningsQuery.data;

  return (
    <StateBlock
      loading={earningsQuery.isLoading}
      error={earningsQuery.error ? extractApiError(earningsQuery.error) : null}
      onRetry={() => earningsQuery.refetch()}
      empty={!data}
      emptyText="اطلاعات درآمدی برای نمایش وجود ندارد."
    >
      {data ? (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <StatCard label="درآمد ناخالص" value={money(data.grossEarned)} icon={Coins} tone="info" />
          <StatCard label="کمیسیون پرداخت‌شده" value={money(data.commissionPaid)} icon={Banknote} tone="warning" />
          <StatCard label="درآمد خالص" value={money(data.netEarned)} icon={TrendingUp} tone="success" />
          <StatCard label="مبلغ تسویه‌شده" value={money(data.settledAmount)} icon={Receipt} tone="success" />
          <StatCard label="ماندهٔ تسویه‌نشده" value={money(data.unsettledBalance)} icon={Wallet} tone="danger" />
          <StatCard label="تعداد رزرو پرداخت‌شده" value={data.paidBookingsCount.toLocaleString('fa-IR')} icon={CalendarClock} tone="default" />
          <StatCard label="نرخ کمیسیون مؤثر" value={percent(data.effectiveCommissionPercent)} icon={TrendingUp} tone="info" />
        </div>
      ) : null}
    </StateBlock>
  );
}

/* ============================ پرداخت‌ها ============================ */

function PaymentsTab() {
  const paymentsQuery = useQuery({
    queryKey: ['marketplace', 'business', 'provider-payments'],
    queryFn: () => marketplaceBusinessService.getProviderPayments(),
  });

  const rows: MarketplacePaymentDto[] = paymentsQuery.data ?? [];

  return (
    <SectionCard
      title="پرداخت‌های دریافتی"
      description="پرداخت‌های ثبت‌شده برای رزروهای شما؛ شامل مبلغ، کمیسیون و مبلغ خالص."
      actions={
        <Button variant="outline" size="sm" onClick={() => paymentsQuery.refetch()}>
          <RefreshCcw className="h-4 w-4" />
          به‌روزرسانی
        </Button>
      }
    >
      <StateBlock
        loading={paymentsQuery.isLoading}
        error={paymentsQuery.error ? extractApiError(paymentsQuery.error) : null}
        onRetry={() => paymentsQuery.refetch()}
        empty={rows.length === 0}
        emptyText="هنوز پرداختی ثبت نشده است."
      >
        <ResponsiveTable
          rows={rows}
          rowKey={(row) => row.id}
          columns={[
            {
              key: 'booking',
              header: 'رزرو',
              primary: true,
              cell: (row) => (
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-slate-800">{row.bookingTitle}</p>
                  <p className="text-xs text-slate-400">کد {row.bookingCode}</p>
                </div>
              ),
            },
            { key: 'payer', header: 'پرداخت‌کننده', cell: (row) => row.payerName || '—' },
            { key: 'amount', header: 'مبلغ', cell: (row) => money(row.amount) },
            { key: 'commission', header: 'کمیسیون', cell: (row) => money(row.commissionAmount), mobileHidden: true },
            { key: 'net', header: 'مبلغ خالص', cell: (row) => money(row.netProviderAmount), mobileHidden: true },
            { key: 'method', header: 'روش', cell: (row) => row.methodTitle },
            {
              key: 'status',
              header: 'وضعیت',
              cell: (row) => (
                <Badge tone={paymentTone(row.status)}>
                  {row.statusTitle || MarketplacePaymentStatusLabels[row.status]}
                </Badge>
              ),
            },
            { key: 'paidAt', header: 'تاریخ پرداخت', cell: (row) => formatDateTime(row.paidAt), mobileHidden: true },
          ]}
        />
      </StateBlock>
    </SectionCard>
  );
}

/* ============================ تسویه ============================ */

function SettlementsTab() {
  const queryClient = useQueryClient();
  const [note, setNote] = useState('');
  const [periodStart, setPeriodStart] = useState('');
  const [periodEnd, setPeriodEnd] = useState('');

  const settlementsQuery = useQuery({
    queryKey: ['marketplace', 'business', 'my-settlements'],
    queryFn: () => marketplaceBusinessService.getMySettlements(),
  });

  const requestMutation = useMutation({
    mutationFn: () =>
      marketplaceBusinessService.requestSettlement({
        note: note.trim() ? note : null,
        periodStart: toIsoOrNull(periodStart),
        periodEnd: toIsoOrNull(periodEnd),
      }),
    onSuccess: async () => {
      toast.success('درخواست تسویه ثبت شد.');
      setNote('');
      setPeriodStart('');
      setPeriodEnd('');
      await queryClient.invalidateQueries({ queryKey: ['marketplace', 'business', 'my-settlements'] });
    },
    onError: (error) => toast.error(extractApiError(error)),
  });

  const rows: MarketplaceSettlementDto[] = settlementsQuery.data ?? [];

  return (
    <div className="space-y-5">
      <SectionCard title="درخواست تسویهٔ جدید">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <OpsField label="یادداشت (اختیاری)">
            <input value={note} onChange={(e) => setNote(e.target.value)} className={opsInputClass} />
          </OpsField>
          <OpsField label="شروع دوره (اختیاری)">
            <input type="date" value={periodStart} onChange={(e) => setPeriodStart(e.target.value)} className={opsInputClass} />
          </OpsField>
          <OpsField label="پایان دوره (اختیاری)">
            <input type="date" value={periodEnd} onChange={(e) => setPeriodEnd(e.target.value)} className={opsInputClass} />
          </OpsField>
        </div>
        <div className="mt-4 flex justify-end">
          <Button size="sm" onClick={() => requestMutation.mutate()} disabled={requestMutation.isPending}>
            {requestMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
            ثبت درخواست تسویه
          </Button>
        </div>
      </SectionCard>

      <SectionCard title="تاریخچهٔ تسویه‌ها">
        <StateBlock
          loading={settlementsQuery.isLoading}
          error={settlementsQuery.error ? extractApiError(settlementsQuery.error) : null}
          onRetry={() => settlementsQuery.refetch()}
          empty={rows.length === 0}
          emptyText="هنوز تسویه‌ای ثبت نشده است."
        >
          <ResponsiveTable
            rows={rows}
            rowKey={(row) => row.id}
            columns={[
              {
                key: 'code',
                header: 'کد تسویه',
                primary: true,
                cell: (row) => <span className="text-sm font-semibold text-slate-800">{row.code}</span>,
              },
              { key: 'amount', header: 'مبلغ', cell: (row) => money(row.amount) },
              {
                key: 'status',
                header: 'وضعیت',
                cell: (row) => (
                  <Badge tone={settlementTone(row.status)}>{row.statusTitle || '—'}</Badge>
                ),
              },
              { key: 'entries', header: 'تعداد رکورد', cell: (row) => row.ledgerEntryCount.toLocaleString('fa-IR'), mobileHidden: true },
              { key: 'note', header: 'یادداشت', cell: (row) => row.note || '—', mobileHidden: true },
              { key: 'requestedAt', header: 'تاریخ درخواست', cell: (row) => formatDateTime(row.requestedAt), mobileHidden: true },
              { key: 'processedAt', header: 'تاریخ پردازش', cell: (row) => formatDateTime(row.processedAt), mobileHidden: true },
            ]}
          />
        </StateBlock>
      </SectionCard>
    </div>
  );
}

/* ============================ اشتراک ============================ */

function SubscriptionTab() {
  const queryClient = useQueryClient();

  const subscriptionQuery = useQuery({
    queryKey: ['marketplace', 'business', 'my-subscription'],
    queryFn: () => marketplaceBusinessService.getMySubscription(),
  });
  const plansQuery = useQuery({
    queryKey: ['marketplace', 'business', 'plans'],
    queryFn: () => marketplaceBusinessService.getPlans(),
  });

  const subscription: MarketplaceProviderSubscriptionDto | null | undefined = subscriptionQuery.data;
  const plans: MarketplaceProviderPlanDto[] = plansQuery.data ?? [];

  const invalidateSubscription = () =>
    queryClient.invalidateQueries({ queryKey: ['marketplace', 'business', 'my-subscription'] });

  const subscribeMutation = useMutation({
    mutationFn: (planId: number) =>
      subscription
        ? marketplaceBusinessService.changePlan({ planId })
        : marketplaceBusinessService.subscribe({
            planId,
            discountPercent: 0,
            useTrial: false,
            autoRenew: true,
          }),
    onSuccess: async () => {
      toast.success(subscription ? 'پلن اشتراک تغییر کرد.' : 'اشتراک شما فعال شد.');
      await invalidateSubscription();
    },
    onError: (error) => toast.error(extractApiError(error)),
  });

  const cancelMutation = useMutation({
    mutationFn: () => marketplaceBusinessService.cancelSubscription(),
    onSuccess: async () => {
      toast.success('اشتراک لغو شد.');
      await invalidateSubscription();
    },
    onError: (error) => toast.error(extractApiError(error)),
  });

  return (
    <div className="space-y-5">
      <SectionCard
        title="اشتراک فعلی"
        actions={
          subscription ? (
            <Button
              variant="danger"
              size="sm"
              onClick={() => {
                if (window.confirm('از لغو اشتراک مطمئن هستید؟')) cancelMutation.mutate();
              }}
              disabled={cancelMutation.isPending}
            >
              {cancelMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
              لغو اشتراک
            </Button>
          ) : null
        }
      >
        <StateBlock
          loading={subscriptionQuery.isLoading}
          error={subscriptionQuery.error ? extractApiError(subscriptionQuery.error) : null}
          onRetry={() => subscriptionQuery.refetch()}
        >
          {subscription ? (
            <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <InfoBox label="پلن" value={subscription.planName} />
              <InfoBox label="وضعیت" value={subscription.statusTitle || SubscriptionStatusLabels[subscription.status]} />
              <InfoBox label="مبلغ مؤثر" value={money(subscription.effectivePrice)} />
              <InfoBox label="تاریخ شروع" value={formatDateTime(subscription.startDate)} />
              <InfoBox label="تاریخ پایان" value={formatDateTime(subscription.endDate)} />
              <InfoBox label="تمدید خودکار" value={subscription.autoRenew ? 'فعال' : 'غیرفعال'} />
            </dl>
          ) : (
            <p className="text-sm text-slate-400">هنوز اشتراکی فعال نکرده‌اید. از میان پلن‌های زیر یکی را انتخاب کنید.</p>
          )}
        </StateBlock>
      </SectionCard>

      <SectionCard title="پلن‌های اشتراک" description="پلن مناسب خود را انتخاب کنید؛ در صورت وجود اشتراک، پلن جایگزین می‌شود.">
        <StateBlock
          loading={plansQuery.isLoading}
          error={plansQuery.error ? extractApiError(plansQuery.error) : null}
          onRetry={() => plansQuery.refetch()}
          empty={plans.length === 0}
          emptyText="پلنی برای نمایش وجود ندارد."
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {plans.map((plan) => {
              const isCurrent = subscription?.planId === plan.id;
              return (
                <div
                  key={plan.id}
                  className={`flex flex-col gap-3 rounded-2xl border p-4 shadow-sm ${
                    plan.isFeatured ? 'border-teal-300 bg-teal-50/40' : 'border-slate-200 bg-white'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-base font-bold text-slate-800">{plan.name}</p>
                      <p className="text-xs text-slate-400">{plan.billingPeriodTitle}</p>
                    </div>
                    {plan.isFeatured && <Badge tone="info">ویژه</Badge>}
                  </div>

                  {plan.description && <p className="text-xs text-slate-500">{plan.description}</p>}

                  <p className="text-lg font-black text-slate-900">{money(plan.price)}</p>

                  <ul className="space-y-1 text-xs text-slate-500">
                    {plan.commissionDiscountPercent > 0 && (
                      <li>تخفیف کمیسیون: {percent(plan.commissionDiscountPercent)}</li>
                    )}
                    {plan.trialDays > 0 && <li>دورهٔ آزمایشی: {plan.trialDays.toLocaleString('fa-IR')} روز</li>}
                    {plan.featureHighlights && <li>{plan.featureHighlights}</li>}
                  </ul>

                  <div className="mt-auto">
                    <Button
                      size="sm"
                      variant={isCurrent ? 'outline' : 'primary'}
                      className="w-full"
                      disabled={subscribeMutation.isPending || isCurrent}
                      onClick={() => subscribeMutation.mutate(plan.id)}
                    >
                      {subscribeMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                      {isCurrent ? 'پلن فعلی' : subscription ? 'تغییر پلن' : 'اشتراک'}
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        </StateBlock>
      </SectionCard>
    </div>
  );
}

/* ============================ قراردادها ============================ */

function ContractsTab() {
  const queryClient = useQueryClient();

  const contractsQuery = useQuery({
    queryKey: ['marketplace', 'business', 'my-contracts'],
    queryFn: () => marketplaceBusinessService.getMyContracts(),
  });

  const invalidateContracts = () =>
    queryClient.invalidateQueries({ queryKey: ['marketplace', 'business', 'my-contracts'] });

  const signMutation = useMutation({
    mutationFn: ({ id, signatureName }: { id: string; signatureName: string }) =>
      marketplaceBusinessService.signContract(id, { signatureName }),
    onSuccess: async () => {
      toast.success('قرارداد امضا شد.');
      await invalidateContracts();
    },
    onError: (error) => toast.error(extractApiError(error)),
  });

  const cancelMutation = useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) =>
      marketplaceBusinessService.cancelContract(id, { reason }),
    onSuccess: async () => {
      toast.success('قرارداد لغو شد.');
      await invalidateContracts();
    },
    onError: (error) => toast.error(extractApiError(error)),
  });

  const rows: MarketplaceContractDto[] = contractsQuery.data ?? [];

  const handleSign = (contract: MarketplaceContractDto) => {
    const signatureName = window.prompt('نام امضاکننده را وارد کنید:');
    if (signatureName && signatureName.trim()) {
      signMutation.mutate({ id: contract.id, signatureName: signatureName.trim() });
    }
  };

  const handleCancel = (contract: MarketplaceContractDto) => {
    const reason = window.prompt('دلیل لغو قرارداد را وارد کنید:');
    if (reason && reason.trim()) {
      cancelMutation.mutate({ id: contract.id, reason: reason.trim() });
    }
  };

  const needsSignature = (status: MarketplaceContractStatus) =>
    status === MarketplaceContractStatus.AwaitingSeekerSignature ||
    status === MarketplaceContractStatus.AwaitingProviderSignature;

  const canCancel = (status: MarketplaceContractStatus) =>
    status !== MarketplaceContractStatus.Cancelled && status !== MarketplaceContractStatus.Completed;

  return (
    <SectionCard title="قراردادها" description="قراردادهای ثبت‌شده برای رزروهای شما را امضا یا لغو کنید.">
      <StateBlock
        loading={contractsQuery.isLoading}
        error={contractsQuery.error ? extractApiError(contractsQuery.error) : null}
        onRetry={() => contractsQuery.refetch()}
        empty={rows.length === 0}
        emptyText="هنوز قراردادی ثبت نشده است."
      >
        <ResponsiveTable
          rows={rows}
          rowKey={(row) => row.id}
          columns={[
            {
              key: 'code',
              header: 'کد',
              primary: true,
              cell: (row) => (
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-800">{row.code}</p>
                  <p className="truncate text-xs text-slate-400">{row.title}</p>
                </div>
              ),
            },
            { key: 'title', header: 'عنوان', cell: (row) => row.title, mobileHidden: true },
            { key: 'bookingCode', header: 'کد رزرو', cell: (row) => row.bookingCode },
            { key: 'amount', header: 'مبلغ', cell: (row) => money(row.amount) },
            {
              key: 'status',
              header: 'وضعیت',
              cell: (row) => (
                <Badge tone={contractTone(row.status)}>
                  {row.statusTitle || MarketplaceContractStatusLabels[row.status]}
                </Badge>
              ),
            },
          ]}
          renderActions={(row) => (
            <>
              {needsSignature(row.status) && (
                <Button variant="primary" size="sm" onClick={() => handleSign(row)} disabled={signMutation.isPending}>
                  امضا
                </Button>
              )}
              {canCancel(row.status) && (
                <Button variant="danger" size="sm" onClick={() => handleCancel(row)} disabled={cancelMutation.isPending}>
                  لغو
                </Button>
              )}
            </>
          )}
        />
      </StateBlock>
    </SectionCard>
  );
}

/* ============================ ظرفیت ============================ */

function CapacityTab() {
  const [days, setDays] = useState(14);

  // پروفایل ارائه‌دهنده ممکن است وجود نداشته باشد؛ خطا را می‌گیریم و null برمی‌گردانیم.
  const providerQuery = useQuery({
    queryKey: ['marketplace', 'provider', 'me'],
    queryFn: async () => {
      try {
        return await marketplaceProviderService.getMyProvider();
      } catch {
        return null;
      }
    },
  });

  const providerId = providerQuery.data?.id ?? null;

  const forecastMutation = useMutation({
    mutationFn: () => marketplaceIntelligenceService.getCapacityForecast(providerId as string, days),
    onError: (error) => toast.error(extractApiError(error)),
  });

  const forecast: CapacityForecastDto | undefined = forecastMutation.data;

  return (
    <div className="space-y-5">
      <SectionCard title="پیش‌بینی ظرفیت" description="بازهٔ زمانی را انتخاب کنید و ظرفیت آزاد/رزروشدهٔ خود را ببینید.">
        <StateBlock loading={providerQuery.isLoading} error={providerQuery.error ? extractApiError(providerQuery.error) : null}>
          {!providerId ? (
            <p className="text-sm text-slate-400">برای مشاهدهٔ ظرفیت ابتدا باید پروفایل ارائه‌دهندهٔ خود را تکمیل کنید.</p>
          ) : (
            <div className="flex flex-wrap items-end gap-3">
              <OpsField label="تعداد روز">
                <input
                  type="number"
                  min={1}
                  value={days}
                  onChange={(e) => setDays(Number(e.target.value) || 1)}
                  className={opsInputClass}
                />
              </OpsField>
              <Button size="sm" onClick={() => forecastMutation.mutate()} disabled={forecastMutation.isPending}>
                {forecastMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                محاسبهٔ ظرفیت
              </Button>
            </div>
          )}
        </StateBlock>
      </SectionCard>

      {forecast && (
        <>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard label="ظرفیت کل" value={forecast.totalAvailableSlots.toLocaleString('fa-IR')} icon={CalendarClock} tone="info" />
            <StatCard label="رزروشده" value={forecast.totalBookedSlots.toLocaleString('fa-IR')} icon={CalendarClock} tone="warning" />
            <StatCard label="ظرفیت باقی‌مانده" value={forecast.totalRemaining.toLocaleString('fa-IR')} icon={CalendarClock} tone="success" />
            <StatCard label="درصد اشتغال" value={percent(forecast.utilizationPercent)} icon={TrendingUp} tone="default" />
          </div>

          <SectionCard title="جزئیات روزانه">
            <ResponsiveTable
              rows={forecast.days}
              rowKey={(row) => row.date}
              columns={[
                { key: 'date', header: 'تاریخ', primary: true, cell: (row) => formatDateTime(row.date) },
                { key: 'available', header: 'ظرفیت', cell: (row) => row.availableSlots.toLocaleString('fa-IR') },
                { key: 'booked', header: 'رزروشده', cell: (row) => row.bookedSlots.toLocaleString('fa-IR') },
                { key: 'remaining', header: 'باقی‌مانده', cell: (row) => row.remaining.toLocaleString('fa-IR') },
                { key: 'util', header: 'درصد اشتغال', cell: (row) => percent(row.utilizationPercent), mobileHidden: true },
              ]}
            />
          </SectionCard>
        </>
      )}
    </div>
  );
}

/* ============================ کمکی ============================ */

function InfoBox({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-slate-100 bg-slate-50/60 px-3 py-2">
      <dt className="text-[11px] text-slate-400">{label}</dt>
      <dd className="mt-0.5 text-sm text-slate-700">{value}</dd>
    </div>
  );
}
