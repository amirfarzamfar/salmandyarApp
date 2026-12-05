'use client';

import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-hot-toast';
import { Loader2, Pencil, Plus, RefreshCcw, Store, Tag, Trash2 } from 'lucide-react';
import { marketplaceAdminService } from '@/services/marketplace-admin.service';
import { type CreateMarketplaceCategoryDto, type MarketplaceCategoryDto } from '@/types/marketplace';
import { Badge, PageHeader, ResponsiveTable, SectionCard, StateBlock, extractApiError } from '@/components/multi-tenancy/MtUi';
import { Button } from '@/components/ui/Button';

const EMPTY: CreateMarketplaceCategoryDto = {
  title: '',
  slug: '',
  description: '',
  iconName: '',
  parentId: null,
  requiresProfessionalVerification: false,
  isActive: true,
  displayOrder: 0,
  metaTitle: '',
  metaDescription: '',
  serviceDefinitionId: null,
};

/** ردیف تخت‌شدهٔ درخت دسته‌بندی برای نمایش جدولی. */
type FlatCategory = MarketplaceCategoryDto & { depth: number };

function flatten(tree: MarketplaceCategoryDto[], depth = 0): FlatCategory[] {
  return tree.flatMap((node) => [{ ...node, depth }, ...flatten(node.children ?? [], depth + 1)]);
}

export default function AdminMarketplaceCategoriesPage() {
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState<MarketplaceCategoryDto | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState<CreateMarketplaceCategoryDto>(EMPTY);

  const categoriesQuery = useQuery({
    queryKey: ['admin', 'marketplace', 'categories'],
    queryFn: () => marketplaceAdminService.getCategories(true),
  });

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['admin', 'marketplace', 'categories'] });

  const saveMutation = useMutation({
    mutationFn: () =>
      editing ? marketplaceAdminService.updateCategory(editing.id, form) : marketplaceAdminService.createCategory(form),
    onSuccess: async () => {
      toast.success(editing ? 'دسته‌بندی به‌روزرسانی شد.' : 'دسته‌بندی ایجاد شد.');
      setEditing(null);
      setFormOpen(false);
      setForm(EMPTY);
      await invalidate();
    },
    onError: (error) => toast.error(extractApiError(error)),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => marketplaceAdminService.deleteCategory(id),
    onSuccess: async () => {
      toast.success('دسته‌بندی حذف شد.');
      await invalidate();
    },
    onError: (error) => toast.error(extractApiError(error)),
  });

  const rows = useMemo(() => flatten(categoriesQuery.data ?? []), [categoriesQuery.data]);

  // گزینه‌های والد: تمام دسته‌بندی‌ها به‌جز خودِ در حال ویرایش (برای جلوگیری از حلقه).
  const parentOptions = useMemo(
    () => rows.filter((row) => !editing || row.id !== editing.id),
    [rows, editing],
  );

  const startCreate = () => {
    setEditing(null);
    setForm({ ...EMPTY, displayOrder: rows.length });
    setFormOpen(true);
  };

  const startEdit = (category: MarketplaceCategoryDto) => {
    setEditing(category);
    setForm({
      title: category.title,
      slug: category.slug,
      description: category.description ?? '',
      iconName: category.iconName ?? '',
      parentId: category.parentId,
      requiresProfessionalVerification: category.requiresProfessionalVerification,
      isActive: category.isActive,
      displayOrder: category.displayOrder,
      metaTitle: category.metaTitle ?? '',
      metaDescription: category.metaDescription ?? '',
      serviceDefinitionId: category.serviceDefinitionId ?? null,
    });
    setFormOpen(true);
  };

  const cancelForm = () => {
    setEditing(null);
    setFormOpen(false);
    setForm(EMPTY);
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-6">
      <PageHeader
        icon={Store}
        title="بازار خدمات — دسته‌بندی‌ها"
        description="ساختار درخت دسته‌بندی خدمات بازار را مدیریت کنید"
        actions={
          <>
            <Button variant="outline" size="sm" onClick={() => categoriesQuery.refetch()}>
              <RefreshCcw className="h-4 w-4" />
              به‌روزرسانی
            </Button>
            <Button variant="primary" size="sm" onClick={startCreate}>
              <Plus className="h-4 w-4" />
              دسته‌بندی جدید
            </Button>
          </>
        }
      />

      {formOpen && (
        <SectionCard
          className="mb-6"
          title={editing ? `ویرایش دسته‌بندی: ${editing.title}` : 'ایجاد دسته‌بندی جدید'}
          actions={
            <Button variant="ghost" size="sm" onClick={cancelForm}>
              انصراف
            </Button>
          }
        >
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <TextField label="عنوان *" value={form.title} onChange={(v) => setForm({ ...form, title: v })} />
            <TextField
              label="نامک (slug)"
              value={form.slug ?? ''}
              onChange={(v) => setForm({ ...form, slug: v })}
              placeholder="در صورت خالی‌بودن به‌صورت خودکار ساخته می‌شود"
            />
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-slate-500">دستهٔ والد</span>
              <select
                value={form.parentId ?? ''}
                onChange={(event) => setForm({ ...form, parentId: event.target.value ? Number(event.target.value) : null })}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-800 outline-none focus:border-teal-400"
              >
                <option value="">بدون والد (سطح اول)</option>
                {parentOptions.map((option) => (
                  <option key={option.id} value={option.id}>
                    {'—'.repeat(option.depth)} {option.title}
                  </option>
                ))}
              </select>
            </label>
            <TextField
              label="ترتیب نمایش"
              value={String(form.displayOrder)}
              onChange={(v) => setForm({ ...form, displayOrder: Number(v) || 0 })}
              type="number"
            />
            <TextField
              label="نام آیکن"
              value={form.iconName ?? ''}
              onChange={(v) => setForm({ ...form, iconName: v })}
              placeholder="مثلاً HeartPulse"
            />
            <div className="flex items-center gap-6 md:items-end">
              <CheckBox
                label="فعال"
                checked={form.isActive}
                onChange={(checked) => setForm({ ...form, isActive: checked })}
              />
              <CheckBox
                label="نیازمند صلاحیت حرفه‌ای"
                checked={form.requiresProfessionalVerification}
                onChange={(checked) => setForm({ ...form, requiresProfessionalVerification: checked })}
              />
            </div>
            <div className="md:col-span-2">
              <TextArea
                label="توضیحات"
                value={form.description ?? ''}
                onChange={(v) => setForm({ ...form, description: v })}
              />
            </div>
            <TextField label="عنوان متا (SEO)" value={form.metaTitle ?? ''} onChange={(v) => setForm({ ...form, metaTitle: v })} />
            <TextField
              label="توضیح متا (SEO)"
              value={form.metaDescription ?? ''}
              onChange={(v) => setForm({ ...form, metaDescription: v })}
            />
          </div>
          <div className="mt-4 flex justify-end">
            <Button
              variant="primary"
              onClick={() => saveMutation.mutate()}
              disabled={saveMutation.isPending || !form.title.trim()}
            >
              {saveMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
              {editing ? 'ذخیره تغییرات' : 'ایجاد دسته‌بندی'}
            </Button>
          </div>
        </SectionCard>
      )}

      <StateBlock
        loading={categoriesQuery.isLoading}
        error={categoriesQuery.error ? extractApiError(categoriesQuery.error) : null}
        onRetry={() => categoriesQuery.refetch()}
        empty={rows.length === 0}
        emptyText="هنوز دسته‌بندی‌ای ثبت نشده است."
      >
        <SectionCard>
          <ResponsiveTable<FlatCategory>
            rows={rows}
            rowKey={(row) => row.id}
            columns={[
              {
                key: 'title',
                header: 'عنوان',
                primary: true,
                cell: (row) => (
                  <span className="flex items-center gap-2 font-medium text-slate-800">
                    <Tag className="h-3.5 w-3.5 text-slate-400" />
                    <span style={{ paddingRight: row.depth * 16 }}>{row.title}</span>
                  </span>
                ),
              },
              { key: 'slug', header: 'نامک', cell: (row) => <span className="text-xs text-slate-500" dir="ltr">{row.slug}</span> },
              {
                key: 'listings',
                header: 'خدمات منتشرشده',
                cell: (row) => <span className="text-slate-600">{row.publishedListingCount}</span>,
              },
              {
                key: 'state',
                header: 'وضعیت',
                cell: (row) => (
                  <div className="flex flex-wrap gap-1">
                    {row.isActive ? <Badge tone="success">فعال</Badge> : <Badge tone="muted">غیرفعال</Badge>}
                    {row.requiresProfessionalVerification && <Badge tone="info">صلاحیت حرفه‌ای</Badge>}
                  </div>
                ),
              },
              { key: 'order', header: 'ترتیب', cell: (row) => <span className="text-slate-500">{row.displayOrder}</span> },
            ]}
            renderActions={(row) => (
              <>
                <Button variant="ghost" size="sm" onClick={() => startEdit(row)}>
                  <Pencil className="h-4 w-4" />
                  ویرایش
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  className="text-rose-600 hover:bg-rose-50"
                  onClick={() => {
                    if (window.confirm(`حذف دسته‌بندی «${row.title}»؟`)) deleteMutation.mutate(row.id);
                  }}
                  disabled={deleteMutation.isPending}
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

function TextField({
  label,
  value,
  onChange,
  placeholder,
  type = 'text',
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  type?: string;
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-medium text-slate-500">{label}</span>
      <input
        type={type}
        value={value}
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value)}
        className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-800 outline-none focus:border-teal-400"
      />
    </label>
  );
}

function TextArea({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-medium text-slate-500">{label}</span>
      <textarea
        rows={3}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-800 outline-none focus:border-teal-400"
      />
    </label>
  );
}

function CheckBox({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className="flex items-center gap-2 pb-2 text-sm text-slate-700">
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        className="h-4 w-4 rounded border-slate-300 text-teal-600 focus:ring-teal-500"
      />
      {label}
    </label>
  );
}
