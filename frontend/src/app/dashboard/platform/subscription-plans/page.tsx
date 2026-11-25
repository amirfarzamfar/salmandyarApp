'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-hot-toast';
import Swal from 'sweetalert2';
import { Layers, Pencil, Plus, RefreshCcw, Trash2 } from 'lucide-react';
import { organizationModuleService, subscriptionPlanService } from '@/services/multi-tenancy';
import {
  BILLING_PERIOD_TITLES,
  BillingPeriod,
  type SubscriptionPlanDto,
  type UpsertSubscriptionPlanDto,
} from '@/types/multi-tenancy';
import { PageHeader, SectionCard, StateBlock, extractApiError } from '@/components/multi-tenancy/MtUi';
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

const emptyPlan: UpsertSubscriptionPlanDto = {
  name: '',
  code: '',
  description: '',
  price: 0,
  billingPeriod: BillingPeriod.Monthly,
  maxPatients: 50,
  maxEmployees: 20,
  maxManagers: 3,
  maxStorageMb: 1024,
  trialDays: 14,
  renewalGraceDays: 7,
  isCustom: false,
  isActive: true,
  supportTier: '',
  featureHighlights: '',
  sortOrder: 0,
  includedModules: [],
};

export default function SubscriptionPlansPage() {
  const queryClient = useQueryClient();
  const [includeInactive, setIncludeInactive] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState<UpsertSubscriptionPlanDto>(emptyPlan);

  const plansQuery = useQuery({
    queryKey: ['platform', 'subscription-plans', includeInactive],
    queryFn: () => subscriptionPlanService.getAll(includeInactive),
  });

  const catalogQuery = useQuery({
    queryKey: ['platform', 'module-catalog'],
    queryFn: () => organizationModuleService.getModuleCatalog(),
    staleTime: 10 * 60 * 1000,
  });

  const saveMutation = useMutation({
    mutationFn: () => {
      const payload: UpsertSubscriptionPlanDto = {
        ...form,
        featureHighlights: form.featureHighlights || null,
        supportTier: form.supportTier || null,
        description: form.description || null,
        includedModules: form.includedModules ?? [],
      };
      return editingId
        ? subscriptionPlanService.update(editingId, payload)
        : subscriptionPlanService.create(payload);
    },
    onSuccess: async () => {
      toast.success(editingId ? 'پلن به‌روزرسانی شد.' : 'پلن ایجاد شد.');
      setDialogOpen(false);
      setEditingId(null);
      setForm(emptyPlan);
      await queryClient.invalidateQueries({ queryKey: ['platform', 'subscription-plans'] });
    },
    onError: (error) => toast.error(extractApiError(error)),
  });

  const removeMutation = useMutation({
    mutationFn: (id: number) => subscriptionPlanService.remove(id),
    onSuccess: async () => {
      toast.success('پلن حذف شد.');
      await queryClient.invalidateQueries({ queryKey: ['platform', 'subscription-plans'] });
    },
    onError: (error) => toast.error(extractApiError(error)),
  });

  const openCreate = () => {
    setEditingId(null);
    setForm(emptyPlan);
    setDialogOpen(true);
  };

  const openEdit = (plan: SubscriptionPlanDto) => {
    setEditingId(plan.id);
    setForm({
      name: plan.name,
      code: plan.code,
      description: plan.description ?? '',
      price: plan.price,
      billingPeriod: plan.billingPeriod,
      maxPatients: plan.maxPatients,
      maxEmployees: plan.maxEmployees,
      maxManagers: plan.maxManagers,
      maxStorageMb: plan.maxStorageMb,
      trialDays: plan.trialDays,
      renewalGraceDays: plan.renewalGraceDays,
      isCustom: plan.isCustom,
      isActive: plan.isActive,
      supportTier: plan.supportTier ?? '',
      featureHighlights: plan.featureHighlights ?? '',
      sortOrder: plan.sortOrder,
      includedModules: plan.modules.filter((m) => m.isIncluded).map((m) => m.moduleKey),
    });
    setDialogOpen(true);
  };

  const confirmDelete = async (plan: SubscriptionPlanDto) => {
    const result = await Swal.fire({
      title: 'حذف پلن',
      text: `آیا از حذف «${plan.name}» مطمئن هستید؟`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'حذف',
      cancelButtonText: 'انصراف',
      confirmButtonColor: '#e11d48',
    });
    if (result.isConfirmed) removeMutation.mutate(plan.id);
  };

  const toggleModule = (key: string) => {
    const current = form.includedModules ?? [];
    setForm({
      ...form,
      includedModules: current.includes(key) ? current.filter((k) => k !== key) : [...current, key],
    });
  };

  const items = plansQuery.data ?? [];
  const catalog = catalogQuery.data ?? [];

  return (
    <div className="mx-auto max-w-6xl px-4 py-6">
      <PageHeader
        icon={Layers}
        title="پلن‌های اشتراک"
        description="تعریف پلن‌ها، ظرفیت‌ها و ماژول‌های قابل ارائه"
        actions={
          <>
            <Button variant="outline" size="sm" onClick={() => plansQuery.refetch()}>
              <RefreshCcw className="h-4 w-4" />
              به‌روزرسانی
            </Button>
            <Button size="sm" onClick={openCreate}>
              <Plus className="h-4 w-4" />
              پلن جدید
            </Button>
          </>
        }
      />

      <SectionCard
        title="فهرست پلن‌ها"
        description={`${numberFormat.format(items.length)} پلن`}
        actions={
          <label className="flex items-center gap-2 text-xs text-slate-500">
            <input
              type="checkbox"
              checked={includeInactive}
              onChange={(e) => setIncludeInactive(e.target.checked)}
            />
            نمایش پلن‌های غیرفعال
          </label>
        }
      >
        <StateBlock
          loading={plansQuery.isLoading}
          error={plansQuery.error ? extractApiError(plansQuery.error) : null}
          onRetry={() => plansQuery.refetch()}
          empty={items.length === 0}
          emptyText="پلنی ثبت نشده است."
        >
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {items.map((plan) => (
              <div key={plan.id} className="rounded-xl border border-slate-200 p-4">
                <div className="flex items-start justify-between">
                  <div>
                    <h3 className="font-semibold text-slate-800">{plan.name}</h3>
                    <p className="text-xs text-slate-400">{plan.code}</p>
                  </div>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[11px] ${
                      plan.isActive ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-200 text-slate-600'
                    }`}
                  >
                    {plan.isActive ? 'فعال' : 'غیرفعال'}
                  </span>
                </div>

                <p className="mt-2 text-lg font-bold text-teal-700">
                  {numberFormat.format(plan.price)}
                  <span className="mr-1 text-xs font-normal text-slate-400">
                    / {BILLING_PERIOD_TITLES[plan.billingPeriod]}
                  </span>
                </p>

                <ul className="mt-3 space-y-1 text-xs text-slate-600">
                  <li>بیماران: {numberFormat.format(plan.maxPatients)}</li>
                  <li>پرسنل: {numberFormat.format(plan.maxEmployees)}</li>
                  <li>مدیران: {numberFormat.format(plan.maxManagers)}</li>
                  <li>فضای ذخیره: {numberFormat.format(plan.maxStorageMb)} مگابایت</li>
                  <li>دوره آزمایشی: {numberFormat.format(plan.trialDays)} روز</li>
                  <li>مشترکان: {numberFormat.format(plan.subscriberCount)}</li>
                </ul>

                <div className="mt-3 flex gap-2">
                  <Button variant="outline" size="sm" onClick={() => openEdit(plan)}>
                    <Pencil className="h-4 w-4" />
                    ویرایش
                  </Button>
                  <Button variant="danger" size="sm" onClick={() => confirmDelete(plan)}>
                    <Trash2 className="h-4 w-4" />
                    حذف
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </StateBlock>
      </SectionCard>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle>{editingId ? 'ویرایش پلن' : 'پلن اشتراک جدید'}</DialogTitle>
            <DialogDescription>مشخصات پلن و ماژول‌های قابل استفاده را تعیین کنید.</DialogDescription>
          </DialogHeader>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <label className="text-sm">
              نام پلن *
              <input className={inputClass} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </label>
            <label className="text-sm">
              کد پلن *
              <input
                className={inputClass}
                value={form.code}
                onChange={(e) => setForm({ ...form, code: e.target.value })}
              />
            </label>
            <label className="text-sm">
              دوره پرداخت
              <select
                className={inputClass}
                value={form.billingPeriod}
                onChange={(e) => setForm({ ...form, billingPeriod: Number(e.target.value) as BillingPeriod })}
              >
                {Object.entries(BILLING_PERIOD_TITLES)
                  .filter(([value]) => Number(value) !== BillingPeriod.Custom)
                  .map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
              </select>
            </label>
            <label className="text-sm">
              قیمت (ریال)
              <input
                type="number"
                className={inputClass}
                value={form.price}
                onChange={(e) => setForm({ ...form, price: Number(e.target.value) })}
              />
            </label>
            <label className="text-sm">
              حداکثر بیماران
              <input
                type="number"
                className={inputClass}
                value={form.maxPatients}
                onChange={(e) => setForm({ ...form, maxPatients: Number(e.target.value) })}
              />
            </label>
            <label className="text-sm">
              حداکثر پرسنل
              <input
                type="number"
                className={inputClass}
                value={form.maxEmployees}
                onChange={(e) => setForm({ ...form, maxEmployees: Number(e.target.value) })}
              />
            </label>
            <label className="text-sm">
              حداکثر مدیران
              <input
                type="number"
                className={inputClass}
                value={form.maxManagers}
                onChange={(e) => setForm({ ...form, maxManagers: Number(e.target.value) })}
              />
            </label>
            <label className="text-sm">
              فضای ذخیره (مگابایت)
              <input
                type="number"
                className={inputClass}
                value={form.maxStorageMb}
                onChange={(e) => setForm({ ...form, maxStorageMb: Number(e.target.value) })}
              />
            </label>
            <label className="text-sm">
              روزهای دوره آزمایشی
              <input
                type="number"
                className={inputClass}
                value={form.trialDays}
                onChange={(e) => setForm({ ...form, trialDays: Number(e.target.value) })}
              />
            </label>
            <label className="text-sm">
              روزهای مهلت تمدید
              <input
                type="number"
                className={inputClass}
                value={form.renewalGraceDays}
                onChange={(e) => setForm({ ...form, renewalGraceDays: Number(e.target.value) })}
              />
            </label>
            <label className="text-sm">
              سطح پشتیبانی
              <input
                className={inputClass}
                value={form.supportTier ?? ''}
                onChange={(e) => setForm({ ...form, supportTier: e.target.value })}
              />
            </label>
            <label className="text-sm">
              ترتیب نمایش
              <input
                type="number"
                className={inputClass}
                value={form.sortOrder}
                onChange={(e) => setForm({ ...form, sortOrder: Number(e.target.value) })}
              />
            </label>
            <label className="text-sm sm:col-span-3">
              توضیحات
              <textarea
                className={inputClass}
                rows={2}
                value={form.description ?? ''}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
              />
            </label>
            <label className="text-sm sm:col-span-3">
              ویژگی‌های شاخص
              <textarea
                className={inputClass}
                rows={2}
                value={form.featureHighlights ?? ''}
                onChange={(e) => setForm({ ...form, featureHighlights: e.target.value })}
              />
            </label>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={form.isActive}
                onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
              />
              پلن فعال
            </label>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={form.isCustom}
                onChange={(e) => setForm({ ...form, isCustom: e.target.checked })}
              />
              پلن سفارشی
            </label>
          </div>

          <div className="mt-2">
            <p className="mb-2 text-sm font-medium text-slate-700">ماژول‌های شامل‌شده در پلن</p>
            {catalog.length === 0 ? (
              <input
                className={inputClass}
                placeholder="کلید ماژول‌ها را با کاما جدا کنید"
                value={(form.includedModules ?? []).join(',')}
                onChange={(e) =>
                  setForm({
                    ...form,
                    includedModules: e.target.value
                      .split(',')
                      .map((v) => v.trim())
                      .filter(Boolean),
                  })
                }
              />
            ) : (
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {catalog.map((module) => (
                  <label
                    key={module.key}
                    className="flex items-center gap-2 rounded-lg border border-slate-100 px-3 py-2 text-xs text-slate-600"
                  >
                    <input
                      type="checkbox"
                      checked={(form.includedModules ?? []).includes(module.key)}
                      onChange={() => toggleModule(module.key)}
                    />
                    {module.displayName}
                  </label>
                ))}
              </div>
            )}
          </div>

          <DialogFooter>
            <Button variant="ghost" onClick={() => setDialogOpen(false)}>
              انصراف
            </Button>
            <Button
              onClick={() => saveMutation.mutate()}
              disabled={saveMutation.isPending || !form.name.trim() || !form.code.trim()}
            >
              {saveMutation.isPending ? 'در حال ذخیره…' : 'ذخیره'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
