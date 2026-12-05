'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-hot-toast';
import { CreditCard, FilePlus2, FileText, Loader2, Plus, Receipt, RefreshCcw, Wallet } from 'lucide-react';
import { marketplaceBusinessService } from '@/services/marketplace-business.service';
import {
  MarketplaceContractStatus,
  MarketplaceContractStatusLabels,
  MarketplacePaymentMethod,
  MarketplacePaymentMethodLabels,
  MarketplacePaymentStatus,
  MarketplacePaymentStatusLabels,
  toMarketplaceBusinessOptions,
  type MarketplaceContractDto,
  type MarketplacePaymentDto,
  type UpsertMarketplaceContractDto,
} from '@/types/marketplace-business';
import {
  Badge,
  ResponsiveTable,
  SectionCard,
  StateBlock,
  extractApiError,
} from '@/components/multi-tenancy/MtUi';
import { OpsField, formatDateTime, opsInputClass } from '@/components/marketplace/MarketplaceOpsKit';
import { Button } from '@/components/ui/Button';

/** نمایش مبلغ با جداکنندهٔ فارسی و واحد تومان. */
const money = (value: number) => `${value.toLocaleString('fa-IR')} تومان`;

type Tab = 'payments' | 'contracts';

/** رنگ برچسب وضعیت پرداخت. */
function paymentTone(status: MarketplacePaymentStatus) {
  if (status === MarketplacePaymentStatus.Paid) return 'success' as const;
  if (status === MarketplacePaymentStatus.Pending) return 'warning' as const;
  if (status === MarketplacePaymentStatus.Failed) return 'danger' as const;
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

export default function PortalMarketplaceBusinessPage() {
  const [tab, setTab] = useState<Tab>('payments');

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 pb-8 sm:px-6">
      {/* سرصفحهٔ تیره مطابق سبک پنل پورتال */}
      <section className="rounded-[20px] bg-[#173f40] p-5 text-white sm:p-6">
        <h1 className="flex items-center gap-2 text-2xl font-black">
          <Wallet className="h-6 w-6" />
          پرداخت‌ها و قراردادها
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-7 text-white/85">
          پرداخت‌های خدمت خود را پیگیری کنید، پرداخت جدید ثبت نمایید و قراردادهای بازار را مدیریت کنید.
        </p>
      </section>

      {/* نوار تب‌ها */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setTab('payments')}
          className={`inline-flex items-center gap-2 rounded-2xl px-4 py-2 text-sm font-bold transition ${
            tab === 'payments' ? 'bg-teal-600 text-white shadow' : 'border border-gray-100 bg-white text-gray-600'
          }`}
        >
          <Receipt className="h-4 w-4" />
          پرداخت‌ها
        </button>
        <button
          type="button"
          onClick={() => setTab('contracts')}
          className={`inline-flex items-center gap-2 rounded-2xl px-4 py-2 text-sm font-bold transition ${
            tab === 'contracts' ? 'bg-teal-600 text-white shadow' : 'border border-gray-100 bg-white text-gray-600'
          }`}
        >
          <FileText className="h-4 w-4" />
          قراردادها
        </button>
      </div>

      {tab === 'payments' && <PaymentsTab />}
      {tab === 'contracts' && <ContractsTab />}
    </div>
  );
}

/* ============================ پرداخت‌ها ============================ */

function PaymentsTab() {
  const queryClient = useQueryClient();
  const [bookingId, setBookingId] = useState('');
  const [method, setMethod] = useState<MarketplacePaymentMethod>(MarketplacePaymentMethod.Online);
  const [reference, setReference] = useState('');
  const [markAsPaid, setMarkAsPaid] = useState(true);

  const paymentsQuery = useQuery({
    queryKey: ['portal', 'marketplace', 'business', 'my-payments'],
    queryFn: () => marketplaceBusinessService.getMyPayments(),
  });

  const invalidate = () =>
    queryClient.invalidateQueries({ queryKey: ['portal', 'marketplace', 'business', 'my-payments'] });

  const recordMutation = useMutation({
    mutationFn: () =>
      marketplaceBusinessService.recordPayment({
        bookingId: bookingId.trim(),
        method,
        reference: reference.trim() ? reference.trim() : null,
        markAsPaid,
      }),
    onSuccess: async () => {
      toast.success('پرداخت ثبت شد.');
      setBookingId('');
      setReference('');
      await invalidate();
    },
    onError: (error) => toast.error(extractApiError(error)),
  });

  const rows: MarketplacePaymentDto[] = paymentsQuery.data ?? [];

  return (
    <div className="space-y-5">
      <SectionCard title="ثبت پرداخت جدید" description="با وارد کردن شناسهٔ رزرو، پرداخت مربوط به آن را ثبت کنید.">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <OpsField label="شناسهٔ رزرو">
            <input
              value={bookingId}
              onChange={(e) => setBookingId(e.target.value)}
              placeholder="booking id"
              className={opsInputClass}
            />
          </OpsField>
          <OpsField label="روش پرداخت">
            <select
              value={method}
              onChange={(e) => setMethod(Number(e.target.value) as MarketplacePaymentMethod)}
              className={opsInputClass}
            >
              {toMarketplaceBusinessOptions<MarketplacePaymentMethod>(MarketplacePaymentMethodLabels).map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </OpsField>
          <OpsField label="شمارهٔ پیگیری (اختیاری)">
            <input value={reference} onChange={(e) => setReference(e.target.value)} className={opsInputClass} />
          </OpsField>
        </div>
        <label className="mt-3 flex items-center gap-2 text-sm text-slate-600">
          <input type="checkbox" checked={markAsPaid} onChange={(e) => setMarkAsPaid(e.target.checked)} />
          ثبت به‌عنوان پرداخت‌شده
        </label>
        <div className="mt-4 flex justify-end">
          <Button
            size="sm"
            onClick={() => recordMutation.mutate()}
            disabled={recordMutation.isPending || !bookingId.trim()}
          >
            {recordMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <CreditCard className="h-4 w-4" />}
            ثبت پرداخت
          </Button>
        </div>
      </SectionCard>

      <SectionCard
        title="پرداخت‌های من"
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
              { key: 'provider', header: 'ارائه‌دهنده', cell: (row) => row.providerDisplayName },
              { key: 'amount', header: 'مبلغ', cell: (row) => money(row.amount) },
              { key: 'commission', header: 'کمیسیون', cell: (row) => money(row.commissionAmount), mobileHidden: true },
              {
                key: 'net',
                header: 'مبلغ خالص',
                cell: (row) => money(row.netProviderAmount ?? row.amount),
                mobileHidden: true,
              },
              {
                key: 'status',
                header: 'وضعیت',
                cell: (row) => (
                  <Badge tone={paymentTone(row.status)}>
                    {row.statusTitle || MarketplacePaymentStatusLabels[row.status]}
                  </Badge>
                ),
              },
              { key: 'method', header: 'روش', cell: (row) => row.methodTitle },
              { key: 'paidAt', header: 'تاریخ پرداخت', cell: (row) => formatDateTime(row.paidAt), mobileHidden: true },
            ]}
          />
        </StateBlock>
      </SectionCard>
    </div>
  );
}

/* ============================ قراردادها ============================ */

const EMPTY_CONTRACT: UpsertMarketplaceContractDto = {
  bookingId: '',
  title: '',
  terms: '',
  amount: null,
};

function ContractsTab() {
  const queryClient = useQueryClient();
  const [form, setForm] = useState<UpsertMarketplaceContractDto>(EMPTY_CONTRACT);

  const contractsQuery = useQuery({
    queryKey: ['portal', 'marketplace', 'business', 'my-contracts'],
    queryFn: () => marketplaceBusinessService.getMyContracts(),
  });

  const invalidate = () =>
    queryClient.invalidateQueries({ queryKey: ['portal', 'marketplace', 'business', 'my-contracts'] });

  const createMutation = useMutation({
    mutationFn: () =>
      marketplaceBusinessService.createOrUpdateContract({
        bookingId: form.bookingId.trim(),
        title: form.title.trim(),
        terms: form.terms.trim(),
        amount: form.amount && form.amount > 0 ? form.amount : null,
      }),
    onSuccess: async () => {
      toast.success('قرارداد ثبت شد.');
      setForm(EMPTY_CONTRACT);
      await invalidate();
    },
    onError: (error) => toast.error(extractApiError(error)),
  });

  const signMutation = useMutation({
    mutationFn: ({ id, signatureName }: { id: string; signatureName: string }) =>
      marketplaceBusinessService.signContract(id, { signatureName }),
    onSuccess: async () => {
      toast.success('قرارداد امضا شد.');
      await invalidate();
    },
    onError: (error) => toast.error(extractApiError(error)),
  });

  const cancelMutation = useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) =>
      marketplaceBusinessService.cancelContract(id, { reason }),
    onSuccess: async () => {
      toast.success('قرارداد لغو شد.');
      await invalidate();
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
    <div className="space-y-5">
      <SectionCard title="ایجاد قرارداد جدید" description="برای یک رزرو، قرارداد ایجاد یا به‌روزرسانی کنید.">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <OpsField label="شناسهٔ رزرو">
            <input
              value={form.bookingId}
              onChange={(e) => setForm({ ...form, bookingId: e.target.value })}
              placeholder="booking id"
              className={opsInputClass}
            />
          </OpsField>
          <OpsField label="عنوان قرارداد">
            <input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className={opsInputClass} />
          </OpsField>
          <OpsField label="مبلغ (اختیاری)">
            <input
              type="number"
              value={form.amount ?? ''}
              onChange={(e) => setForm({ ...form, amount: e.target.value ? Number(e.target.value) : null })}
              className={opsInputClass}
            />
          </OpsField>
          <OpsField label="شرایط قرارداد" className="sm:col-span-2">
            <textarea
              rows={3}
              value={form.terms}
              onChange={(e) => setForm({ ...form, terms: e.target.value })}
              className={opsInputClass}
            />
          </OpsField>
        </div>
        <div className="mt-4 flex justify-end">
          <Button
            size="sm"
            onClick={() => createMutation.mutate()}
            disabled={createMutation.isPending || !form.bookingId.trim() || !form.title.trim() || !form.terms.trim()}
          >
            {createMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <FilePlus2 className="h-4 w-4" />}
            ثبت قرارداد
          </Button>
        </div>
      </SectionCard>

      <SectionCard title="قراردادهای من">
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
                    <Plus className="h-4 w-4" />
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
    </div>
  );
}
