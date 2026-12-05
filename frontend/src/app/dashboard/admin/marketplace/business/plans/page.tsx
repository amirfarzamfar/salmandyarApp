'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-hot-toast';
import { Loader2, Package, Plus, RefreshCcw, Trash2, X } from 'lucide-react';
import { marketplaceBusinessService } from '@/services/marketplace-business.service';
import {
  BillingPeriod,
  BillingPeriodLabels,
  toMarketplaceBusinessOptions,
  type MarketplaceProviderPlanDto,
  type UpsertMarketplaceProviderPlanDto,
} from '@/types/marketplace-business';
import { Badge, PageHeader, ResponsiveTable, SectionCard, StateBlock, extractApiError } from '@/components/multi-tenancy/MtUi';
import { Button } from '@/components/ui/Button';
import { OpsField, opsInputClass } from '@/components/marketplace/MarketplaceOpsKit';

const money = (v?: number | null) => (v == null ? '—' : `${v.toLocaleString('fa-IR')} تومان`);

interface PlanFormState {
  id: number | null;
  name: string;
  code: string;
  description: string;
  price: string;
  billingPeriod: BillingPeriod;
  commissionDiscountPercent: string;
  trialDays: string;
  featureHighlights: string;
  sortOrder: string;
  isActive: boolean;
  isFeatured: boolean;
}

const emptyForm: PlanFormState = {
  id: null,
  name: '',
  code: '',
  description: '',
  price: '0',
  billingPeriod: BillingPeriod.Monthly,
  commissionDiscountPercent: '0',
  trialDays: '0',
  featureHighlights: '',
  sortOrder: '0',
  isActive: true,
  isFeatured: false,
};

export default function AdminMarketplacePlansPage() {
  const queryClient = useQueryClient();
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState<PlanFormState>(emptyForm);

  const plansQuery = useQuery({
    queryKey: ['admin', 'marketplace', 'business', 'plans'],
    queryFn: () => marketplaceBusinessService.adminGetPlans(true),
  });

  const invalidate = () =>
    queryClient.invalidateQueries({ queryKey: ['admin', 'marketplace', 'business', 'plans'] });

  const saveMutation = useMutation({
    mutationFn: (payload: UpsertMarketplaceProviderPlanDto) =>
      form.id
        ? marketplaceBusinessService.adminUpdatePlan(form.id, payload)
        : marketplaceBusinessService.adminCreatePlan(payload),
    onSuccess: async () => {
      toast.success(form.id ? 'پلن به‌روزرسانی شد.' : 'پلن ایجاد شد.');
      setForm(emptyForm);
      setShowForm(false);
      await invalidate();
    },
    onError: (error) => toast.error(extractApiError(error)),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => marketplaceBusinessService.adminDeletePlan(id),
    onSuccess: async () => {
      toast.success('پلن حذف شد.');
      await invalidate();
    },
    onError: (error) => toast.error(extractApiError(error)),
  });

  const startEdit = (plan: MarketplaceProviderPlanDto) => {
    setForm({
      id: plan.id,
      name: plan.name,
      code: plan.code,
      description: plan.description ?? '',
      price: String(plan.price),
      billingPeriod: plan.billingPeriod,
      commissionDiscountPercent: String(plan.commissionDiscountPercent),
      trialDays: String(plan.trialDays),
      featureHighlights: plan.featureHighlights ?? '',
      sortOrder: String(plan.sortOrder),
      isActive: plan.isActive,
      isFeatured: plan.isFeatured,
    });
    setShowForm(true);
  };

  const handleSubmit = () => {
    if (!form.name.trim()) {
      toast.error('نام پلن الزامی است.');
      return;
    }
    const payload: UpsertMarketplaceProviderPlanDto = {
      name: form.name.trim(),
      code: form.code.trim() ? form.code.trim() : null,
      description: form.description.trim() ? form.description.trim() : null,
      price: Number(form.price) || 0,
      billingPeriod: form.billingPeriod,
      commissionDiscountPercent: Number(form.commissionDiscountPercent) || 0,
      trialDays: Number(form.trialDays) || 0,
      featureHighlights: form.featureHighlights.trim() ? form.featureHighlights.trim() : null,
      sortOrder: Number(form.sortOrder) || 0,
      isActive: form.isActive,
      isFeatured: form.isFeatured,
    };
    saveMutation.mutate(payload);
  };

  const rows = plansQuery.data ?? [];

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <PageHeader
        icon={Package}
        title="کسب‌وکار بازار — پلن‌های اشتراک"
        description="تعریف پلن‌های اشتراک ارائه‌دهندگان و تخفیف کمیسیون آن‌ها"
        actions={
          <>
            <Button variant="outline" size="sm" onClick={() => plansQuery.refetch()}>
              <RefreshCcw className="h-4 w-4" />
              به‌روزرسانی
            </Button>
            <Button
              size="sm"
              onClick={() => {
                setForm(emptyForm);
                setShowForm((v) => !v);
              }}
            >
              {showForm ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
              افزودن پلن
            </Button>
          </>
        }
      />

      {showForm && (
        <SectionCard title={form.id ? 'ویرایش پلن' : 'پلن جدید'}>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <OpsField label="نام">
              <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className={opsInputClass} />
            </OpsField>
            <OpsField label="کد">
              <input value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} className={opsInputClass} />
            </OpsField>
            <OpsField label="دورهٔ پرداخت">
              <select
                value={form.billingPeriod}
                onChange={(e) => setForm({ ...form, billingPeriod: Number(e.target.value) as BillingPeriod })}
                className={opsInputClass}
              >
                {toMarketplaceBusinessOptions<BillingPeriod>(BillingPeriodLabels).map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </OpsField>
            <OpsField label="قیمت (تومان)">
              <input
                value={form.price}
                onChange={(e) => setForm({ ...form, price: e.target.value })}
                inputMode="numeric"
                className={opsInputClass}
              />
            </OpsField>
            <OpsField label="درصد تخفیف کمیسیون">
              <input
                value={form.commissionDiscountPercent}
                onChange={(e) => setForm({ ...form, commissionDiscountPercent: e.target.value })}
                inputMode="decimal"
                className={opsInputClass}
              />
            </OpsField>
            <OpsField label="روزهای آزمایشی">
              <input
                value={form.trialDays}
                onChange={(e) => setForm({ ...form, trialDays: e.target.value })}
                inputMode="numeric"
                className={opsInputClass}
              />
            </OpsField>
            <OpsField label="ترتیب نمایش">
              <input
                value={form.sortOrder}
                onChange={(e) => setForm({ ...form, sortOrder: e.target.value })}
                inputMode="numeric"
                className={opsInputClass}
              />
            </OpsField>
            <OpsField label="توضیحات">
              <input
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                className={opsInputClass}
              />
            </OpsField>
            <OpsField label="ویژگی‌های شاخص">
              <input
                value={form.featureHighlights}
                onChange={(e) => setForm({ ...form, featureHighlights: e.target.value })}
                className={opsInputClass}
              />
            </OpsField>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-4">
            <label className="inline-flex items-center gap-2 text-sm text-slate-600">
              <input
                type="checkbox"
                checked={form.isActive}
                onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
                className="h-4 w-4 rounded border-slate-300 text-teal-600 focus:ring-teal-500"
              />
              فعال باشد
            </label>
            <label className="inline-flex items-center gap-2 text-sm text-slate-600">
              <input
                type="checkbox"
                checked={form.isFeatured}
                onChange={(e) => setForm({ ...form, isFeatured: e.target.checked })}
                className="h-4 w-4 rounded border-slate-300 text-teal-600 focus:ring-teal-500"
              />
              پلن شاخص
            </label>
          </div>
          <div className="mt-4 flex justify-end gap-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setForm(emptyForm);
                setShowForm(false);
              }}
            >
              انصراف
            </Button>
            <Button size="sm" onClick={handleSubmit} disabled={saveMutation.isPending}>
              {saveMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
              ذخیره
            </Button>
          </div>
        </SectionCard>
      )}

      <StateBlock
        loading={plansQuery.isLoading}
        error={plansQuery.error ? extractApiError(plansQuery.error) : null}
        onRetry={() => plansQuery.refetch()}
        empty={rows.length === 0}
        emptyText="پلنی یافت نشد."
      >
        <SectionCard>
          <ResponsiveTable<MarketplaceProviderPlanDto>
            rows={rows}
            rowKey={(row) => row.id}
            columns={[
              {
                key: 'name',
                header: 'پلن',
                primary: true,
                cell: (row) => (
                  <div>
                    <p className="font-medium text-slate-800">
                      {row.name}
                      {row.isFeatured ? <span className="mr-1 text-amber-500">★</span> : null}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-400">{row.code}</p>
                  </div>
                ),
              },
              { key: 'price', header: 'قیمت', cell: (row) => <span className="text-slate-600">{money(row.price)}</span> },
              {
                key: 'billingPeriod',
                header: 'دوره',
                cell: (row) => <span className="text-slate-600">{row.billingPeriodTitle}</span>,
              },
              {
                key: 'discount',
                header: 'تخفیف کمیسیون',
                cell: (row) => <span className="text-slate-600">{row.commissionDiscountPercent}%</span>,
              },
              {
                key: 'trial',
                header: 'روزهای آزمایشی',
                cell: (row) => <span className="text-slate-600">{row.trialDays}</span>,
              },
              {
                key: 'isActive',
                header: 'وضعیت',
                cell: (row) => (
                  <Badge tone={row.isActive ? 'success' : 'muted'}>{row.isActive ? 'فعال' : 'غیرفعال'}</Badge>
                ),
              },
              {
                key: 'featured',
                header: 'شاخص',
                cell: (row) => (row.isFeatured ? <Badge tone="warning">شاخص</Badge> : <span className="text-slate-400">—</span>),
              },
              {
                key: 'subs',
                header: 'اشتراک‌های فعال',
                cell: (row) => <span className="text-slate-600">{row.activeSubscriptionsCount}</span>,
              },
            ]}
            renderActions={(row) => (
              <>
                <Button variant="outline" size="sm" onClick={() => startEdit(row)}>
                  ویرایش
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={deleteMutation.isPending}
                  onClick={() => {
                    if (window.confirm(`حذف پلن «${row.name}»؟`)) deleteMutation.mutate(row.id);
                  }}
                >
                  <Trash2 className="h-4 w-4" />
                  حذف
                </Button>
              </>
            )}
          />
        </SectionCard>
      </StateBlock>
    </div>
  );
}
