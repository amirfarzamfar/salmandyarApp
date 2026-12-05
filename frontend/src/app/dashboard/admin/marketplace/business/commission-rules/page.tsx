'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-hot-toast';
import { Loader2, Percent, Plus, RefreshCcw, Trash2, X } from 'lucide-react';
import { marketplaceBusinessService } from '@/services/marketplace-business.service';
import {
  MarketplaceCommissionScope,
  MarketplaceCommissionScopeLabels,
  toMarketplaceBusinessOptions,
  type MarketplaceCommissionRuleDto,
  type MarketplaceCommissionRuleQueryParams,
  type UpsertMarketplaceCommissionRuleDto,
} from '@/types/marketplace-business';
import { Badge, PageHeader, ResponsiveTable, SectionCard, StateBlock, extractApiError } from '@/components/multi-tenancy/MtUi';
import { Button } from '@/components/ui/Button';
import { OpsField, Pager, opsInputClass } from '@/components/marketplace/MarketplaceOpsKit';

const money = (v?: number | null) => (v == null ? '—' : `${v.toLocaleString('fa-IR')} تومان`);

const scopeTone = (scope: MarketplaceCommissionScope) => {
  if (scope === MarketplaceCommissionScope.Global) return 'info' as const;
  if (scope === MarketplaceCommissionScope.Category) return 'warning' as const;
  return 'success' as const;
};

interface RuleFormState {
  id: number | null;
  title: string;
  scope: MarketplaceCommissionScope;
  categoryId: string;
  providerProfileId: string;
  commissionPercent: string;
  fixedAmount: string;
  priority: string;
  isActive: boolean;
  startDate: string;
  endDate: string;
  notes: string;
}

const emptyForm: RuleFormState = {
  id: null,
  title: '',
  scope: MarketplaceCommissionScope.Global,
  categoryId: '',
  providerProfileId: '',
  commissionPercent: '0',
  fixedAmount: '0',
  priority: '0',
  isActive: true,
  startDate: '',
  endDate: '',
  notes: '',
};

export default function AdminMarketplaceCommissionRulesPage() {
  const queryClient = useQueryClient();
  const [filters, setFilters] = useState<MarketplaceCommissionRuleQueryParams>({
    pageNumber: 1,
    pageSize: 20,
  });
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState<RuleFormState>(emptyForm);

  const rulesQuery = useQuery({
    queryKey: ['admin', 'marketplace', 'business', 'commission-rules', filters],
    queryFn: () => marketplaceBusinessService.adminGetCommissionRules(filters),
  });

  const invalidate = () =>
    queryClient.invalidateQueries({ queryKey: ['admin', 'marketplace', 'business', 'commission-rules'] });

  const saveMutation = useMutation({
    mutationFn: (payload: UpsertMarketplaceCommissionRuleDto) =>
      form.id
        ? marketplaceBusinessService.adminUpdateCommissionRule(form.id, payload)
        : marketplaceBusinessService.adminCreateCommissionRule(payload),
    onSuccess: async () => {
      toast.success(form.id ? 'قاعده به‌روزرسانی شد.' : 'قاعده ایجاد شد.');
      setForm(emptyForm);
      setShowForm(false);
      await invalidate();
    },
    onError: (error) => toast.error(extractApiError(error)),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => marketplaceBusinessService.adminDeleteCommissionRule(id),
    onSuccess: async () => {
      toast.success('قاعده حذف شد.');
      await invalidate();
    },
    onError: (error) => toast.error(extractApiError(error)),
  });

  const startEdit = (rule: MarketplaceCommissionRuleDto) => {
    setForm({
      id: rule.id,
      title: rule.title,
      scope: rule.scope,
      categoryId: rule.categoryId != null ? String(rule.categoryId) : '',
      providerProfileId: rule.providerProfileId ?? '',
      commissionPercent: String(rule.commissionPercent),
      fixedAmount: String(rule.fixedAmount),
      priority: String(rule.priority),
      isActive: rule.isActive,
      startDate: rule.startDate ? rule.startDate.slice(0, 10) : '',
      endDate: rule.endDate ? rule.endDate.slice(0, 10) : '',
      notes: rule.notes ?? '',
    });
    setShowForm(true);
  };

  const handleSubmit = () => {
    if (!form.title.trim()) {
      toast.error('عنوان قاعده الزامی است.');
      return;
    }
    const payload: UpsertMarketplaceCommissionRuleDto = {
      title: form.title.trim(),
      scope: form.scope,
      categoryId:
        form.scope === MarketplaceCommissionScope.Category && form.categoryId ? Number(form.categoryId) : null,
      providerProfileId:
        form.scope === MarketplaceCommissionScope.Provider && form.providerProfileId.trim()
          ? form.providerProfileId.trim()
          : null,
      commissionPercent: Number(form.commissionPercent) || 0,
      fixedAmount: Number(form.fixedAmount) || 0,
      priority: Number(form.priority) || 0,
      isActive: form.isActive,
      startDate: form.startDate || null,
      endDate: form.endDate || null,
      notes: form.notes.trim() ? form.notes.trim() : null,
    };
    saveMutation.mutate(payload);
  };

  const data = rulesQuery.data;
  const rows = data?.items ?? [];

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <PageHeader
        icon={Percent}
        title="کسب‌وکار بازار — قواعد کمیسیون"
        description="تعریف و مدیریت قواعد کمیسیون پلتفرم (سراسری، دستهٔ خدمت یا ارائه‌دهنده)"
        actions={
          <>
            <Button variant="outline" size="sm" onClick={() => rulesQuery.refetch()}>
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
              افزودن قاعده
            </Button>
          </>
        }
      />

      {showForm && (
        <SectionCard title={form.id ? 'ویرایش قاعده' : 'قاعدهٔ جدید'}>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <OpsField label="عنوان">
              <input
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                className={opsInputClass}
              />
            </OpsField>
            <OpsField label="دامنه">
              <select
                value={form.scope}
                onChange={(e) => setForm({ ...form, scope: Number(e.target.value) as MarketplaceCommissionScope })}
                className={opsInputClass}
              >
                {toMarketplaceBusinessOptions<MarketplaceCommissionScope>(MarketplaceCommissionScopeLabels).map(
                  (option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ),
                )}
              </select>
            </OpsField>
            {form.scope === MarketplaceCommissionScope.Category && (
              <OpsField label="شناسه دستهٔ خدمت">
                <input
                  value={form.categoryId}
                  onChange={(e) => setForm({ ...form, categoryId: e.target.value })}
                  inputMode="numeric"
                  className={opsInputClass}
                />
              </OpsField>
            )}
            {form.scope === MarketplaceCommissionScope.Provider && (
              <OpsField label="شناسه پروفایل ارائه‌دهنده">
                <input
                  value={form.providerProfileId}
                  onChange={(e) => setForm({ ...form, providerProfileId: e.target.value })}
                  className={opsInputClass}
                />
              </OpsField>
            )}
            <OpsField label="درصد کمیسیون">
              <input
                value={form.commissionPercent}
                onChange={(e) => setForm({ ...form, commissionPercent: e.target.value })}
                inputMode="decimal"
                className={opsInputClass}
              />
            </OpsField>
            <OpsField label="مبلغ ثابت (تومان)">
              <input
                value={form.fixedAmount}
                onChange={(e) => setForm({ ...form, fixedAmount: e.target.value })}
                inputMode="numeric"
                className={opsInputClass}
              />
            </OpsField>
            <OpsField label="اولویت">
              <input
                value={form.priority}
                onChange={(e) => setForm({ ...form, priority: e.target.value })}
                inputMode="numeric"
                className={opsInputClass}
              />
            </OpsField>
            <OpsField label="تاریخ شروع">
              <input
                type="date"
                value={form.startDate}
                onChange={(e) => setForm({ ...form, startDate: e.target.value })}
                className={opsInputClass}
              />
            </OpsField>
            <OpsField label="تاریخ پایان">
              <input
                type="date"
                value={form.endDate}
                onChange={(e) => setForm({ ...form, endDate: e.target.value })}
                className={opsInputClass}
              />
            </OpsField>
            <OpsField label="یادداشت">
              <input
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
                className={opsInputClass}
              />
            </OpsField>
          </div>
          <label className="mt-3 inline-flex items-center gap-2 text-sm text-slate-600">
            <input
              type="checkbox"
              checked={form.isActive}
              onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
              className="h-4 w-4 rounded border-slate-300 text-teal-600 focus:ring-teal-500"
            />
            فعال باشد
          </label>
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

      <SectionCard>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <OpsField label="دامنه">
            <select
              value={filters.scope ?? ''}
              onChange={(e) =>
                setFilters({
                  ...filters,
                  scope: e.target.value ? (Number(e.target.value) as MarketplaceCommissionScope) : undefined,
                  pageNumber: 1,
                })
              }
              className={opsInputClass}
            >
              <option value="">همه</option>
              {toMarketplaceBusinessOptions<MarketplaceCommissionScope>(MarketplaceCommissionScopeLabels).map(
                (option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ),
              )}
            </select>
          </OpsField>
          <OpsField label="وضعیت">
            <select
              value={filters.isActive === undefined ? '' : String(filters.isActive)}
              onChange={(e) =>
                setFilters({
                  ...filters,
                  isActive: e.target.value === '' ? undefined : e.target.value === 'true',
                  pageNumber: 1,
                })
              }
              className={opsInputClass}
            >
              <option value="">همه</option>
              <option value="true">فعال</option>
              <option value="false">غیرفعال</option>
            </select>
          </OpsField>
        </div>
      </SectionCard>

      <StateBlock
        loading={rulesQuery.isLoading}
        error={rulesQuery.error ? extractApiError(rulesQuery.error) : null}
        onRetry={() => rulesQuery.refetch()}
        empty={rows.length === 0}
        emptyText="قاعده‌ای یافت نشد."
      >
        <SectionCard>
          <ResponsiveTable<MarketplaceCommissionRuleDto>
            rows={rows}
            rowKey={(row) => row.id}
            columns={[
              {
                key: 'title',
                header: 'عنوان',
                primary: true,
                cell: (row) => (
                  <div>
                    <p className="font-medium text-slate-800">{row.title}</p>
                    <p className="mt-0.5 text-xs text-slate-400">{row.scopeTitle}</p>
                  </div>
                ),
              },
              {
                key: 'scope',
                header: 'دامنه',
                cell: (row) => <Badge tone={scopeTone(row.scope)}>{MarketplaceCommissionScopeLabels[row.scope]}</Badge>,
              },
              {
                key: 'target',
                header: 'دسته/ارائه‌دهنده',
                cell: (row) => (
                  <span className="text-slate-600">{row.categoryTitle || row.providerDisplayName || '—'}</span>
                ),
              },
              {
                key: 'commissionPercent',
                header: 'درصد کمیسیون',
                cell: (row) => <span className="text-slate-600">{row.commissionPercent}%</span>,
              },
              {
                key: 'fixedAmount',
                header: 'مبلغ ثابت',
                cell: (row) => <span className="text-slate-600">{money(row.fixedAmount)}</span>,
              },
              {
                key: 'priority',
                header: 'اولویت',
                cell: (row) => <span className="text-slate-600">{row.priority}</span>,
              },
              {
                key: 'isActive',
                header: 'وضعیت',
                cell: (row) => (
                  <Badge tone={row.isActive ? 'success' : 'muted'}>{row.isActive ? 'فعال' : 'غیرفعال'}</Badge>
                ),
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
                    if (window.confirm(`حذف قاعدهٔ «${row.title}»؟`)) deleteMutation.mutate(row.id);
                  }}
                >
                  <Trash2 className="h-4 w-4" />
                  حذف
                </Button>
              </>
            )}
          />
          <Pager
            page={data?.pageNumber ?? 1}
            totalPages={data?.totalPages ?? 1}
            totalCount={data?.totalCount}
            onPage={(page) => setFilters({ ...filters, pageNumber: page })}
          />
        </SectionCard>
      </StateBlock>
    </div>
  );
}
