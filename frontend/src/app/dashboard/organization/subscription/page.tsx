'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-hot-toast';
import { CreditCard, Plus, ReceiptText, RefreshCcw } from 'lucide-react';
import { organizationSubscriptionService } from '@/services/multi-tenancy';
import { type SubscriptionPaymentDto } from '@/types/multi-tenancy';
import { useUser } from '@/components/auth/UserContext';
import {
  PageHeader,
  SectionCard,
  StateBlock,
  ResponsiveTable,
  type DataColumn,
  extractApiError,
} from '@/components/multi-tenancy/MtUi';
import { Button } from '@/components/ui/Button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

const numberFormat = new Intl.NumberFormat('fa-IR');

const inputClass =
  'w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-teal-500 focus:outline-none focus:ring-1 focus:ring-teal-500';

function money(value: number) {
  return `${numberFormat.format(Math.round(value))} ریال`;
}

export default function OrganizationSubscriptionPage() {
  const { user } = useUser();
  const orgId = user?.organizationId ?? null;
  const queryClient = useQueryClient();

  const [renewOpen, setRenewOpen] = useState(false);
  const [renewNotes, setRenewNotes] = useState('');
  const [renewDiscount, setRenewDiscount] = useState(0);

  const [capacityOpen, setCapacityOpen] = useState(false);
  const [extraPatients, setExtraPatients] = useState(0);
  const [extraEmployees, setExtraEmployees] = useState(0);

  const [paymentOpen, setPaymentOpen] = useState(false);
  const [paymentAmount, setPaymentAmount] = useState(0);
  const [paymentReference, setPaymentReference] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('Manual');

  const subscriptionQuery = useQuery({
    queryKey: ['organization', orgId, 'subscription'],
    queryFn: () => organizationSubscriptionService.getCurrent(orgId as number),
    enabled: !!orgId,
  });

  const usageQuery = useQuery({
    queryKey: ['organization', orgId, 'usage'],
    queryFn: () => organizationSubscriptionService.getUsage(orgId as number),
    enabled: !!orgId,
  });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['organization', orgId, 'subscription'] });
    queryClient.invalidateQueries({ queryKey: ['organization', orgId, 'usage'] });
  };

  const renewMutation = useMutation({
    mutationFn: () =>
      organizationSubscriptionService.renew(orgId as number, {
        discountPercent: renewDiscount,
        notes: renewNotes || null,
      }),
    onSuccess: async () => {
      toast.success('اشتراک تمدید شد.');
      setRenewOpen(false);
      setRenewNotes('');
      setRenewDiscount(0);
      await invalidate();
    },
    onError: (error) => toast.error(extractApiError(error)),
  });

  const capacityMutation = useMutation({
    mutationFn: () =>
      organizationSubscriptionService.addCapacity(orgId as number, {
        extraPatientCapacity: extraPatients,
        extraEmployeeCapacity: extraEmployees,
        notes: null,
      }),
    onSuccess: async () => {
      toast.success('ظرفیت به‌روزرسانی شد.');
      setCapacityOpen(false);
      setExtraPatients(0);
      setExtraEmployees(0);
      await invalidate();
    },
    onError: (error) => toast.error(extractApiError(error)),
  });

  const paymentMutation = useMutation({
    mutationFn: () =>
      organizationSubscriptionService.recordPayment(orgId as number, {
        amount: paymentAmount,
        discountAmount: 0,
        currency: 'IRR',
        method: paymentMethod,
        referenceNumber: paymentReference || null,
        idempotencyKey: `org-${orgId}-${Date.now()}`,
      }),
    onSuccess: async () => {
      toast.success('پرداخت ثبت شد.');
      setPaymentOpen(false);
      setPaymentAmount(0);
      setPaymentReference('');
      await invalidate();
    },
    onError: (error) => toast.error(extractApiError(error)),
  });

  const subscription = subscriptionQuery.data;
  const usage = usageQuery.data;

  const paymentColumns: DataColumn<SubscriptionPaymentDto>[] = [
    {
      key: 'amount',
      header: 'مبلغ',
      primary: true,
      cell: (payment) => <span className="text-slate-700">{money(payment.netAmount)}</span>,
    },
    {
      key: 'date',
      header: 'تاریخ',
      mobileHidden: true,
      cell: (payment) => (
        <span className="text-xs text-slate-500">
          {new Date(payment.paymentDate).toLocaleDateString('fa-IR')}
        </span>
      ),
    },
    {
      key: 'method',
      header: 'روش',
      cell: (payment) => <span className="text-slate-600">{payment.method}</span>,
    },
    {
      key: 'status',
      header: 'وضعیت',
      cell: (payment) => (
        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-700">
          {payment.statusTitle}
        </span>
      ),
    },
    {
      key: 'reference',
      header: 'شماره پیگیری',
      mobileHidden: true,
      cell: (payment) => <span className="text-xs text-slate-500">{payment.referenceNumber ?? '—'}</span>,
    },
  ];

  return (
    <div className="mx-auto max-w-5xl px-4 py-6">
      <PageHeader
        icon={CreditCard}
        title="اشتراک و ظرفیت"
        description="مشاهده و مدیریت اشتراک سازمان فعال و ظرفیت منابع"
        actions={
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              subscriptionQuery.refetch();
              usageQuery.refetch();
            }}
          >
            <RefreshCcw className="h-4 w-4" />
            به‌روزرسانی
          </Button>
        }
      />

      <StateBlock
        loading={subscriptionQuery.isLoading}
        error={subscriptionQuery.error ? extractApiError(subscriptionQuery.error) : null}
        onRetry={() => subscriptionQuery.refetch()}
      >
        {subscription ? (
          <SectionCard
            title="اشتراک فعلی"
            actions={
              <>
                <Button variant="outline" size="sm" onClick={() => setCapacityOpen(true)}>
                  <Plus className="h-4 w-4" />
                  افزایش ظرفیت
                </Button>
                <Button variant="outline" size="sm" onClick={() => setPaymentOpen(true)}>
                  <ReceiptText className="h-4 w-4" />
                  ثبت پرداخت
                </Button>
                <Button size="sm" onClick={() => setRenewOpen(true)}>
                  تمدید اشتراک
                </Button>
              </>
            }
          >
            <div className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-3">
              <Info label="پلن" value={subscription.planName ?? '—'} />
              <Info label="وضعیت" value={subscription.statusTitle} />
              <Info
                label="شروع دوره"
                value={subscription.startDate ? new Date(subscription.startDate).toLocaleDateString('fa-IR') : '—'}
              />
              <Info
                label="پایان دوره"
                value={subscription.endDate ? new Date(subscription.endDate).toLocaleDateString('fa-IR') : '—'}
              />
              <Info label="روزهای باقی‌مانده" value={numberFormat.format(subscription.daysRemaining)} />
              <Info label="مبلغ مؤثر" value={money(subscription.effectivePrice)} />
              <Info label="تمدید خودکار" value={subscription.autoRenew ? 'فعال' : 'غیرفعال'} />
              <Info label="ظرفیت اضافه بیمار" value={numberFormat.format(subscription.extraPatientCapacity)} />
              <Info label="ظرفیت اضافه پرسنل" value={numberFormat.format(subscription.extraEmployeeCapacity)} />
            </div>

            {subscription.isExpired ? (
              <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-700">
                اشتراک این سازمان منقضی شده است{subscription.inGracePeriod ? ' (در مهلت تمدید)' : ''}.
              </p>
            ) : null}
          </SectionCard>
        ) : (
          <SectionCard title="اشتراک فعلی">
            <p className="text-sm text-slate-400">
              اشتراکی برای این سازمان ثبت نشده است. برای فعال‌سازی، با مدیر پلتفرم تماس بگیرید.
            </p>
          </SectionCard>
        )}
      </StateBlock>

      <SectionCard title="مصرف ظرفیت" className="mt-6">
        <StateBlock
          loading={usageQuery.isLoading}
          error={usageQuery.error ? extractApiError(usageQuery.error) : null}
          onRetry={() => usageQuery.refetch()}
          empty={!usage}
        >
          {usage ? (
            <div className="space-y-4">
              <Usage label="بیماران" current={usage.patientCount} max={usage.maxPatients} />
              <Usage label="پرسنل" current={usage.employeeCount} max={usage.maxEmployees} />
              <Usage label="مدیران" current={usage.managerCount} max={usage.maxManagers} />
            </div>
          ) : null}
        </StateBlock>
      </SectionCard>

      <SectionCard title="تاریخچه پرداخت‌ها" className="mt-6">
        <StateBlock
          empty={(subscription?.payments.length ?? 0) === 0}
          emptyText="پرداختی ثبت نشده است."
        >
          <ResponsiveTable
            columns={paymentColumns}
            rows={subscription?.payments ?? []}
            rowKey={(payment) => payment.id}
            emptyText="پرداختی ثبت نشده است."
          />
        </StateBlock>
      </SectionCard>

      <Dialog open={renewOpen} onOpenChange={setRenewOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>تمدید اشتراک</DialogTitle>
            <DialogDescription>اشتراک بر اساس پلن فعلی سازمان تمدید می‌شود.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <label className="text-sm">
              درصد تخفیف
              <input
                type="number"
                className={inputClass}
                value={renewDiscount}
                onChange={(e) => setRenewDiscount(Number(e.target.value))}
              />
            </label>
            <label className="text-sm">
              یادداشت
              <textarea className={inputClass} rows={2} value={renewNotes} onChange={(e) => setRenewNotes(e.target.value)} />
            </label>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setRenewOpen(false)}>
              انصراف
            </Button>
            <Button onClick={() => renewMutation.mutate()} disabled={renewMutation.isPending}>
              {renewMutation.isPending ? 'در حال تمدید…' : 'تمدید'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={capacityOpen} onOpenChange={setCapacityOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>افزایش ظرفیت</DialogTitle>
            <DialogDescription>ظرفیت اضافه بیماران و پرسنل را تعیین کنید.</DialogDescription>
          </DialogHeader>
          <div className="grid grid-cols-2 gap-3">
            <label className="text-sm">
              ظرفیت اضافه بیماران
              <input
                type="number"
                className={inputClass}
                value={extraPatients}
                onChange={(e) => setExtraPatients(Number(e.target.value))}
              />
            </label>
            <label className="text-sm">
              ظرفیت اضافه پرسنل
              <input
                type="number"
                className={inputClass}
                value={extraEmployees}
                onChange={(e) => setExtraEmployees(Number(e.target.value))}
              />
            </label>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setCapacityOpen(false)}>
              انصراف
            </Button>
            <Button
              onClick={() => capacityMutation.mutate()}
              disabled={capacityMutation.isPending || (extraPatients <= 0 && extraEmployees <= 0)}
            >
              {capacityMutation.isPending ? 'در حال ذخیره…' : 'ثبت'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={paymentOpen} onOpenChange={setPaymentOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>ثبت پرداخت اشتراک</DialogTitle>
            <DialogDescription>پرداخت انجام‌شده را برای اشتراک سازمان ثبت کنید.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <label className="text-sm">
              مبلغ (ریال)
              <input
                type="number"
                className={inputClass}
                value={paymentAmount}
                onChange={(e) => setPaymentAmount(Number(e.target.value))}
              />
            </label>
            <label className="text-sm">
              روش پرداخت
              <input className={inputClass} value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)} />
            </label>
            <label className="text-sm">
              شماره پیگیری
              <input
                className={inputClass}
                value={paymentReference}
                onChange={(e) => setPaymentReference(e.target.value)}
              />
            </label>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setPaymentOpen(false)}>
              انصراف
            </Button>
            <Button onClick={() => paymentMutation.mutate()} disabled={paymentMutation.isPending || paymentAmount <= 0}>
              {paymentMutation.isPending ? 'در حال ثبت…' : 'ثبت پرداخت'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg bg-slate-50 px-3 py-2">
      <div className="text-[11px] text-slate-400">{label}</div>
      <div className="text-sm text-slate-800">{value}</div>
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
