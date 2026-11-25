'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-hot-toast';
import { Plus, RefreshCcw, Wallet } from 'lucide-react';
import { commissionService, financeService, organizationService } from '@/services/multi-tenancy';
import {
  SETTLEMENT_STATUS_TITLES,
  TRANSACTION_TYPE_TITLES,
  OrganizationTransactionType,
  type OrganizationCommissionDto,
  type OrganizationFinancialSummaryDto,
  type OrganizationTransactionDto,
  type UpsertOrganizationCommissionDto,
} from '@/types/multi-tenancy';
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

const emptyCommission: UpsertOrganizationCommissionDto = {
  title: '',
  commissionPercent: 0,
  calculationBase: 'ServiceAmount',
  applicableServiceKeysCsv: '',
  startDate: null,
  endDate: null,
  isActive: true,
  notes: '',
};

export default function PlatformFinancePage() {
  const queryClient = useQueryClient();
  const [txPage, setTxPage] = useState(1);
  const [txOrgFilter, setTxOrgFilter] = useState('');
  const [txTypeFilter, setTxTypeFilter] = useState('');
  const [commissionOrgId, setCommissionOrgId] = useState<string>('');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingCommissionId, setEditingCommissionId] = useState<number | null>(null);
  const [commissionForm, setCommissionForm] = useState<UpsertOrganizationCommissionDto>(emptyCommission);

  const orgsQuery = useQuery({
    queryKey: ['platform', 'organizations', 'lookup'],
    queryFn: () => organizationService.getLookup(),
  });

  const summariesQuery = useQuery({
    queryKey: ['platform', 'finance', 'summaries'],
    queryFn: () => financeService.getAllSummaries(),
  });

  const transactionsQuery = useQuery({
    queryKey: ['platform', 'finance', 'transactions', txPage, txOrgFilter, txTypeFilter],
    queryFn: () =>
      financeService.getAllTransactions({
        pageNumber: txPage,
        pageSize: 20,
        organizationId: txOrgFilter ? Number(txOrgFilter) : undefined,
        type: txTypeFilter ? (Number(txTypeFilter) as OrganizationTransactionType) : undefined,
      }),
  });

  const commissionsQuery = useQuery({
    queryKey: ['platform', 'finance', 'commissions', commissionOrgId],
    queryFn: () => commissionService.getCommissions(Number(commissionOrgId)),
    enabled: !!commissionOrgId,
  });

  const saveCommission = useMutation({
    mutationFn: async () => {
      const orgId = Number(commissionOrgId);
      const payload: UpsertOrganizationCommissionDto = {
        ...commissionForm,
        applicableServiceKeysCsv: commissionForm.applicableServiceKeysCsv || null,
        notes: commissionForm.notes || null,
      };
      return editingCommissionId
        ? commissionService.updateCommission(orgId, editingCommissionId, payload)
        : commissionService.createCommission(orgId, payload);
    },
    onSuccess: async () => {
      toast.success(editingCommissionId ? 'کمیسیون به‌روزرسانی شد.' : 'کمیسیون ثبت شد.');
      setDialogOpen(false);
      setEditingCommissionId(null);
      setCommissionForm(emptyCommission);
      await queryClient.invalidateQueries({ queryKey: ['platform', 'finance', 'commissions'] });
      await queryClient.invalidateQueries({ queryKey: ['platform', 'finance', 'summaries'] });
    },
    onError: (error) => toast.error(extractApiError(error)),
  });

  const settleMutation = useMutation({
    mutationFn: ({ commissionId, amount }: { commissionId: number; amount: number }) =>
      commissionService.settleCommission(Number(commissionOrgId), commissionId, amount),
    onSuccess: async () => {
      toast.success('تسویه ثبت شد.');
      await queryClient.invalidateQueries({ queryKey: ['platform', 'finance', 'commissions'] });
      await queryClient.invalidateQueries({ queryKey: ['platform', 'finance', 'summaries'] });
    },
    onError: (error) => toast.error(extractApiError(error)),
  });

  const summaries = summariesQuery.data ?? [];
  const totals = summaries.reduce(
    (acc, row) => ({
      subscription: acc.subscription + row.totalSubscriptionRevenue,
      accrued: acc.accrued + row.totalCommissionAccrued,
      settled: acc.settled + row.totalCommissionSettled,
      outstanding: acc.outstanding + row.outstandingCommission,
    }),
    { subscription: 0, accrued: 0, settled: 0, outstanding: 0 }
  );

  const summaryColumns: DataColumn<OrganizationFinancialSummaryDto>[] = [
    {
      key: 'organization',
      header: 'سازمان',
      primary: true,
      cell: (row) => <span className="font-medium text-slate-800">{row.organizationName}</span>,
    },
    {
      key: 'subscription',
      header: 'درآمد اشتراک',
      cell: (row) => <span className="text-slate-600">{money(row.totalSubscriptionRevenue)}</span>,
    },
    {
      key: 'accrued',
      header: 'کمیسیون تعهدی',
      mobileHidden: true,
      cell: (row) => <span className="text-slate-600">{money(row.totalCommissionAccrued)}</span>,
    },
    {
      key: 'settled',
      header: 'تسویه‌شده',
      mobileHidden: true,
      cell: (row) => <span className="text-slate-600">{money(row.totalCommissionSettled)}</span>,
    },
    {
      key: 'outstanding',
      header: 'معوق',
      cell: (row) => <span className="text-rose-600">{money(row.outstandingCommission)}</span>,
    },
    {
      key: 'paymentCount',
      header: 'تعداد پرداخت',
      mobileHidden: true,
      cell: (row) => <span className="text-slate-600">{numberFormat.format(row.paymentCount)}</span>,
    },
  ];

  const transactionColumns: DataColumn<OrganizationTransactionDto>[] = [
    {
      key: 'organization',
      header: 'سازمان',
      primary: true,
      cell: (tx) => <span className="text-slate-800">{tx.organizationName}</span>,
    },
    {
      key: 'type',
      header: 'نوع',
      cell: (tx) => <span className="text-slate-600">{tx.typeTitle}</span>,
    },
    {
      key: 'direction',
      header: 'جهت',
      cell: (tx) => (
        <span
          className={`rounded-full px-2 py-0.5 text-xs ${
            tx.direction === 1 ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'
          }`}
        >
          {tx.direction === 1 ? 'بستانکار' : 'بدهکار'}
        </span>
      ),
    },
    {
      key: 'amount',
      header: 'مبلغ',
      cell: (tx) => <span className="text-slate-700">{money(tx.amount)}</span>,
    },
    {
      key: 'description',
      header: 'توضیحات',
      mobileHidden: true,
      cell: (tx) => <span className="text-xs text-slate-500">{tx.description ?? '—'}</span>,
    },
    {
      key: 'date',
      header: 'تاریخ',
      mobileHidden: true,
      cell: (tx) => (
        <span className="text-xs text-slate-500">
          {new Date(tx.occurredAt).toLocaleDateString('fa-IR')}
        </span>
      ),
    },
  ];

  const commissionColumns: DataColumn<OrganizationCommissionDto>[] = [
    {
      key: 'title',
      header: 'عنوان',
      primary: true,
      cell: (commission) => (
        <span className="font-medium text-slate-800">{commission.title}</span>
      ),
    },
    {
      key: 'percent',
      header: 'درصد',
      cell: (commission) => (
        <span className="text-slate-600">{numberFormat.format(commission.commissionPercent)}%</span>
      ),
    },
    {
      key: 'calculationBase',
      header: 'مبنای محاسبه',
      mobileHidden: true,
      cell: (commission) => (
        <span className="text-xs text-slate-500">{commission.calculationBase}</span>
      ),
    },
    {
      key: 'accrued',
      header: 'تعهدی',
      mobileHidden: true,
      cell: (commission) => (
        <span className="text-slate-600">{money(commission.accruedAmount)}</span>
      ),
    },
    {
      key: 'outstanding',
      header: 'معوق',
      cell: (commission) => (
        <span className="text-rose-600">{money(commission.outstandingAmount)}</span>
      ),
    },
    {
      key: 'settlement',
      header: 'وضعیت تسویه',
      cell: (commission) => (
        <span className="text-xs text-slate-600">
          {SETTLEMENT_STATUS_TITLES[commission.settlementStatus] ?? commission.settlementStatusTitle}
        </span>
      ),
    },
  ];

  return (
    <div className="mx-auto max-w-6xl px-4 py-6">
      <PageHeader
        icon={Wallet}
        title="مالی و کمیسیون پلتفرم"
        description="خلاصه درآمد، تراکنش‌ها و مدیریت کمیسیون سازمان‌ها"
        actions={
          <Button variant="outline" size="sm" onClick={() => { summariesQuery.refetch(); transactionsQuery.refetch(); }}>
            <RefreshCcw className="h-4 w-4" />
            به‌روزرسانی
          </Button>
        }
      />

      <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label="درآمد اشتراک" value={money(totals.subscription)} />
        <Stat label="کمیسیون تعهدی" value={money(totals.accrued)} />
        <Stat label="کمیسیون تسویه‌شده" value={money(totals.settled)} />
        <Stat label="کمیسیون معوق" value={money(totals.outstanding)} tone="danger" />
      </div>

      <SectionCard
        title="خلاصه مالی سازمان‌ها"
        description={`${numberFormat.format(summaries.length)} سازمان`}
        className="mb-6"
      >
        <StateBlock
          loading={summariesQuery.isLoading}
          error={summariesQuery.error ? extractApiError(summariesQuery.error) : null}
          onRetry={() => summariesQuery.refetch()}
          empty={summaries.length === 0}
          emptyText="داده مالی ثبت نشده است."
        >
          <ResponsiveTable
            columns={summaryColumns}
            rows={summaries}
            rowKey={(row) => row.organizationId}
            emptyText="داده مالی ثبت نشده است."
          />
        </StateBlock>
      </SectionCard>

      <SectionCard
        title="تراکنش‌های مالی"
        description={`${numberFormat.format(transactionsQuery.data?.totalCount ?? 0)} تراکنش`}
        className="mb-6"
        actions={
          <div className="flex flex-wrap gap-2">
            <select
              className={`${inputClass} w-44`}
              value={txOrgFilter}
              onChange={(e) => {
                setTxOrgFilter(e.target.value);
                setTxPage(1);
              }}
            >
              <option value="">همه سازمان‌ها</option>
              {(orgsQuery.data ?? []).map((org) => (
                <option key={org.id} value={org.id}>
                  {org.name}
                </option>
              ))}
            </select>
            <select
              className={`${inputClass} w-40`}
              value={txTypeFilter}
              onChange={(e) => {
                setTxTypeFilter(e.target.value);
                setTxPage(1);
              }}
            >
              <option value="">همه انواع</option>
              {Object.entries(TRANSACTION_TYPE_TITLES).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </div>
        }
      >
        <StateBlock
          loading={transactionsQuery.isLoading}
          error={transactionsQuery.error ? extractApiError(transactionsQuery.error) : null}
          onRetry={() => transactionsQuery.refetch()}
          empty={(transactionsQuery.data?.items.length ?? 0) === 0}
          emptyText="تراکنشی یافت نشد."
        >
          <ResponsiveTable
            columns={transactionColumns}
            rows={transactionsQuery.data?.items ?? []}
            rowKey={(tx) => tx.id}
            emptyText="تراکنشی یافت نشد."
          />

          {transactionsQuery.data && transactionsQuery.data.totalPages > 1 ? (
            <div className="mt-4 flex items-center justify-center gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={!transactionsQuery.data.hasPreviousPage}
                onClick={() => setTxPage((p) => Math.max(1, p - 1))}
              >
                قبلی
              </Button>
              <span className="text-xs text-slate-500">
                صفحه {numberFormat.format(transactionsQuery.data.pageNumber)} از{' '}
                {numberFormat.format(transactionsQuery.data.totalPages)}
              </span>
              <Button
                variant="outline"
                size="sm"
                disabled={!transactionsQuery.data.hasNextPage}
                onClick={() => setTxPage((p) => p + 1)}
              >
                بعدی
              </Button>
            </div>
          ) : null}
        </StateBlock>
      </SectionCard>

      <SectionCard
        title="کمیسیون سازمان‌ها"
        description="برای مدیریت کمیسیون، یک سازمان را انتخاب کنید."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <select
              className={`${inputClass} w-48`}
              value={commissionOrgId}
              onChange={(e) => setCommissionOrgId(e.target.value)}
            >
              <option value="">انتخاب سازمان…</option>
              {(orgsQuery.data ?? []).map((org) => (
                <option key={org.id} value={org.id}>
                  {org.name}
                </option>
              ))}
            </select>
            <Button
              size="sm"
              disabled={!commissionOrgId}
              onClick={() => {
                setEditingCommissionId(null);
                setCommissionForm(emptyCommission);
                setDialogOpen(true);
              }}
            >
              <Plus className="h-4 w-4" />
              کمیسیون جدید
            </Button>
          </div>
        }
      >
        {!commissionOrgId ? (
          <p className="text-sm text-slate-400">یک سازمان را انتخاب کنید.</p>
        ) : (
          <StateBlock
            loading={commissionsQuery.isLoading}
            error={commissionsQuery.error ? extractApiError(commissionsQuery.error) : null}
            onRetry={() => commissionsQuery.refetch()}
            empty={(commissionsQuery.data?.length ?? 0) === 0}
            emptyText="کمیسیونی ثبت نشده است."
          >
            <ResponsiveTable
              columns={commissionColumns}
              rows={commissionsQuery.data ?? []}
              rowKey={(commission) => commission.id}
              emptyText="کمیسیونی ثبت نشده است."
              renderActions={(commission) => (
                <>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setEditingCommissionId(commission.id);
                      setCommissionForm({
                        title: commission.title,
                        commissionPercent: commission.commissionPercent,
                        calculationBase: commission.calculationBase,
                        applicableServiceKeysCsv: commission.applicableServiceKeysCsv ?? '',
                        startDate: commission.startDate,
                        endDate: commission.endDate,
                        isActive: commission.isActive,
                        notes: commission.notes ?? '',
                      });
                      setDialogOpen(true);
                    }}
                  >
                    ویرایش
                  </Button>
                  {commission.outstandingAmount > 0 ? (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        settleMutation.mutate({
                          commissionId: commission.id,
                          amount: commission.outstandingAmount,
                        })
                      }
                    >
                      تسویه کامل
                    </Button>
                  ) : null}
                </>
              )}
            />
          </StateBlock>
        )}
      </SectionCard>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>{editingCommissionId ? 'ویرایش کمیسیون' : 'کمیسیون جدید'}</DialogTitle>
            <DialogDescription>تعریف درصد کمیسیون و مبنای محاسبه برای سازمان انتخابی</DialogDescription>
          </DialogHeader>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="text-sm sm:col-span-2">
              عنوان *
              <input
                className={inputClass}
                value={commissionForm.title}
                onChange={(e) => setCommissionForm({ ...commissionForm, title: e.target.value })}
              />
            </label>
            <label className="text-sm">
              درصد کمیسیون
              <input
                type="number"
                className={inputClass}
                value={commissionForm.commissionPercent}
                onChange={(e) => setCommissionForm({ ...commissionForm, commissionPercent: Number(e.target.value) })}
              />
            </label>
            <label className="text-sm">
              مبنای محاسبه
              <input
                className={inputClass}
                value={commissionForm.calculationBase}
                onChange={(e) => setCommissionForm({ ...commissionForm, calculationBase: e.target.value })}
              />
            </label>
            <label className="text-sm">
              تاریخ شروع
              <input
                type="date"
                className={inputClass}
                value={commissionForm.startDate?.slice(0, 10) ?? ''}
                onChange={(e) =>
                  setCommissionForm({
                    ...commissionForm,
                    startDate: e.target.value ? new Date(e.target.value).toISOString() : null,
                  })
                }
              />
            </label>
            <label className="text-sm">
              تاریخ پایان
              <input
                type="date"
                className={inputClass}
                value={commissionForm.endDate?.slice(0, 10) ?? ''}
                onChange={(e) =>
                  setCommissionForm({
                    ...commissionForm,
                    endDate: e.target.value ? new Date(e.target.value).toISOString() : null,
                  })
                }
              />
            </label>
            <label className="text-sm sm:col-span-2">
              کلید خدمات مشمول (با کاما جدا شود)
              <input
                className={inputClass}
                value={commissionForm.applicableServiceKeysCsv ?? ''}
                onChange={(e) => setCommissionForm({ ...commissionForm, applicableServiceKeysCsv: e.target.value })}
              />
            </label>
            <label className="text-sm sm:col-span-2">
              یادداشت
              <textarea
                className={inputClass}
                rows={2}
                value={commissionForm.notes ?? ''}
                onChange={(e) => setCommissionForm({ ...commissionForm, notes: e.target.value })}
              />
            </label>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={commissionForm.isActive}
                onChange={(e) => setCommissionForm({ ...commissionForm, isActive: e.target.checked })}
              />
              فعال
            </label>
          </div>

          <DialogFooter>
            <Button variant="ghost" onClick={() => setDialogOpen(false)}>
              انصراف
            </Button>
            <Button onClick={() => saveCommission.mutate()} disabled={saveCommission.isPending || !commissionForm.title.trim()}>
              {saveCommission.isPending ? 'در حال ذخیره…' : 'ذخیره'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function Stat({ label, value, tone = 'default' }: { label: string; value: string; tone?: 'default' | 'danger' }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <p className="text-sm text-slate-500">{label}</p>
      <p className={`mt-2 text-lg font-bold ${tone === 'danger' ? 'text-rose-600' : 'text-slate-900'}`}>{value}</p>
    </div>
  );
}
