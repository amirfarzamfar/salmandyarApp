'use client';

import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  BadgeCheck,
  ClipboardList,
  Layers,
  Loader2,
  Plus,
  Send,
  ShieldCheck,
  Store,
  Trash2,
  UserRound,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { marketplaceProviderService } from '@/services/marketplace-provider.service';
import { marketplacePublicService } from '@/services/marketplace-public.service';
import {
  MarketplacePricingModel,
  MarketplacePricingModelLabels,
  MarketplaceProviderStatusLabels,
  ServiceListingStatus,
  ServiceListingStatusLabels,
  MarketplaceRequestStatusLabels,
  toMarketplaceOptions,
  type CreateServiceListingDto,
  type CreateServiceRequestDto,
  type ServiceListingDto,
  type UpsertMarketplaceProviderDto,
} from '@/types/marketplace';

type Tab = 'provider' | 'listings' | 'requests';

const emptyProvider: UpsertMarketplaceProviderDto = {
  displayName: '',
  bio: '',
  province: '',
  city: '',
  serviceRadiusKm: null,
  serviceAreas: [],
  contactPhone: '',
  avatarUrl: '',
};

const emptyListing: CreateServiceListingDto = {
  title: '',
  summary: '',
  description: '',
  categoryId: 0,
  pricingModel: MarketplacePricingModel.Negotiable,
  baseAmount: null,
  priceUnit: '',
  coverageAreas: [],
  requiredQualifications: [],
};

export default function NurseMarketplacePage() {
  const [tab, setTab] = useState<Tab>('provider');

  const tabs: { key: Tab; label: string; icon: typeof Store }[] = [
    { key: 'provider', label: 'پروفایل بازار', icon: UserRound },
    { key: 'listings', label: 'خدمات من', icon: Layers },
    { key: 'requests', label: 'درخواست‌های من', icon: ClipboardList },
  ];

  return (
    <div dir="rtl" className="space-y-5">
      <div className="rounded-3xl border border-clinical-line bg-white p-5">
        <h1 className="flex items-center gap-2 text-xl font-black text-clinical-ink">
          <Store size={20} className="text-medical-600" />
          بازار خدمات سلامت
        </h1>
        <p className="mt-2 text-sm text-clinical-muted">
          پروفایل ارائه‌دهنده، خدمات و درخواست‌های خود را در بازار سالمندیار مدیریت کنید.
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {tabs.map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => setTab(item.key)}
            className={`inline-flex items-center gap-2 rounded-2xl px-4 py-2 text-sm font-bold transition ${
              tab === item.key
                ? 'bg-medical-600 text-white shadow'
                : 'bg-white text-clinical-muted hover:bg-clinical-surface-muted'
            }`}
          >
            <item.icon size={16} />
            {item.label}
          </button>
        ))}
      </div>

      {tab === 'provider' && <ProviderTab />}
      {tab === 'listings' && <ListingsTab />}
      {tab === 'requests' && <RequestsTab />}
    </div>
  );
}

/* ============================== Provider ============================== */

function ProviderTab() {
  const queryClient = useQueryClient();
  const [form, setForm] = useState<UpsertMarketplaceProviderDto>(emptyProvider);
  const [initialized, setInitialized] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const providerQuery = useQuery({
    queryKey: ['marketplace', 'my-provider'],
    queryFn: async () => {
      try {
        return await marketplaceProviderService.getMyProvider();
      } catch {
        return null;
      }
    },
  });

  const provider = providerQuery.data ?? null;

  // مقداردهی اولیهٔ فرم تنها یک بار از دادهٔ سرور.
  if (provider && !initialized) {
    setForm({
      displayName: provider.displayName ?? '',
      bio: provider.bio ?? '',
      province: provider.province ?? '',
      city: provider.city ?? '',
      serviceRadiusKm: provider.serviceRadiusKm ?? null,
      serviceAreas: provider.serviceAreas ?? [],
      contactPhone: provider.contactPhone ?? '',
      avatarUrl: provider.avatarUrl ?? '',
    });
    setInitialized(true);
  }

  const saveMutation = useMutation({
    mutationFn: () => marketplaceProviderService.upsertMyProvider(form),
    onSuccess: () => {
      setMessage('پروفایل ذخیره شد.');
      queryClient.invalidateQueries({ queryKey: ['marketplace', 'my-provider'] });
    },
    onError: () => setMessage('ذخیرهٔ پروفایل ناموفق بود.'),
  });

  const submitMutation = useMutation({
    mutationFn: () => marketplaceProviderService.submitMyProvider(),
    onSuccess: () => {
      setMessage('پروفایل برای بررسی ارسال شد.');
      queryClient.invalidateQueries({ queryKey: ['marketplace', 'my-provider'] });
    },
    onError: () => setMessage('ارسال برای بررسی ناموفق بود.'),
  });

  if (providerQuery.isLoading) {
    return <LoadingCard />;
  }

  return (
    <div className="space-y-4">
      {provider && (
        <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-clinical-line bg-white p-4">
          <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-3 py-1 text-xs font-black text-slate-700">
            {MarketplaceProviderStatusLabels[provider.status]}
          </span>
          {provider.identityVerified && (
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-1 text-xs font-black text-emerald-700">
              <BadgeCheck size={12} /> احراز هویت
            </span>
          )}
          {provider.professionalVerified && (
            <span className="inline-flex items-center gap-1 rounded-full bg-teal-50 px-3 py-1 text-xs font-black text-teal-700">
              <ShieldCheck size={12} /> صلاحیت حرفه‌ای
            </span>
          )}
          {provider.reviewNote && (
            <span className="text-xs text-rose-600">یادداشت بازبینی: {provider.reviewNote}</span>
          )}
        </div>
      )}

      <div className="rounded-3xl border border-clinical-line bg-white p-5">
        <h2 className="mb-4 text-base font-black text-clinical-ink">اطلاعات ارائه‌دهنده</h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="نام نمایشی *">
            <input
              value={form.displayName}
              onChange={(e) => setForm({ ...form, displayName: e.target.value })}
              className={inputClass}
            />
          </Field>
          <Field label="شمارهٔ تماس">
            <input
              dir="ltr"
              value={form.contactPhone ?? ''}
              onChange={(e) => setForm({ ...form, contactPhone: e.target.value })}
              className={inputClass}
            />
          </Field>
          <Field label="استان">
            <input
              value={form.province ?? ''}
              onChange={(e) => setForm({ ...form, province: e.target.value })}
              className={inputClass}
            />
          </Field>
          <Field label="شهر">
            <input
              value={form.city ?? ''}
              onChange={(e) => setForm({ ...form, city: e.target.value })}
              className={inputClass}
            />
          </Field>
          <Field label="شعاع خدمات (کیلومتر)">
            <input
              type="number"
              value={form.serviceRadiusKm ?? ''}
              onChange={(e) =>
                setForm({ ...form, serviceRadiusKm: e.target.value ? Number(e.target.value) : null })
              }
              className={inputClass}
            />
          </Field>
          <Field label="حوزه‌های خدمات (با کاما جدا کنید)">
            <input
              value={form.serviceAreas.join('، ')}
              onChange={(e) =>
                setForm({
                  ...form,
                  serviceAreas: e.target.value
                    .split(/[،,]/)
                    .map((value) => value.trim())
                    .filter(Boolean),
                })
              }
              className={inputClass}
            />
          </Field>
          <div className="sm:col-span-2">
            <Field label="معرفی کوتاه">
              <textarea
                rows={3}
                value={form.bio ?? ''}
                onChange={(e) => setForm({ ...form, bio: e.target.value })}
                className={inputClass}
              />
            </Field>
          </div>
        </div>

        {message && <p className="mt-3 text-sm font-bold text-teal-700">{message}</p>}

        <div className="mt-4 flex flex-wrap gap-2">
          <Button onClick={() => saveMutation.mutate()} disabled={saveMutation.isPending || !form.displayName.trim()}>
            {saveMutation.isPending && <Loader2 size={16} className="animate-spin" />}
            ذخیرهٔ پروفایل
          </Button>
          {provider && provider.status !== 2 && (
            <Button
              variant="outline"
              onClick={() => submitMutation.mutate()}
              disabled={submitMutation.isPending}
            >
              <Send size={16} />
              ارسال برای بررسی
            </Button>
          )}
        </div>
      </div>

      <DocumentsCard />
    </div>
  );
}

function DocumentsCard() {
  const queryClient = useQueryClient();
  const [documentType, setDocumentType] = useState('');
  const [level, setLevel] = useState(1);
  const [file, setFile] = useState<File | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const uploadMutation = useMutation({
    mutationFn: () =>
      marketplaceProviderService.uploadVerificationDocument(level, documentType, null, file as File),
    onSuccess: () => {
      setMessage('مدرک بارگذاری شد.');
      setDocumentType('');
      setFile(null);
      queryClient.invalidateQueries({ queryKey: ['marketplace', 'my-provider'] });
    },
    onError: () => setMessage('بارگذاری مدرک ناموفق بود.'),
  });

  return (
    <div className="rounded-3xl border border-clinical-line bg-white p-5">
      <h2 className="mb-4 text-base font-black text-clinical-ink">بارگذاری مدرک اعتبارسنجی</h2>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Field label="سطح">
          <select value={level} onChange={(e) => setLevel(Number(e.target.value))} className={inputClass}>
            <option value={1}>احراز هویت</option>
            <option value={2}>صلاحیت حرفه‌ای</option>
            <option value={3}>صلاحیت خدمت</option>
          </select>
        </Field>
        <Field label="نوع مدرک">
          <input
            value={documentType}
            onChange={(e) => setDocumentType(e.target.value)}
            placeholder="مثلاً کارت ملی / پروانه"
            className={inputClass}
          />
        </Field>
        <Field label="فایل">
          <input
            type="file"
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            className="block w-full text-xs text-clinical-muted"
          />
        </Field>
      </div>
      {message && <p className="mt-3 text-sm font-bold text-teal-700">{message}</p>}
      <div className="mt-4">
        <Button
          onClick={() => uploadMutation.mutate()}
          disabled={uploadMutation.isPending || !file || !documentType.trim()}
        >
          {uploadMutation.isPending && <Loader2 size={16} className="animate-spin" />}
          بارگذاری مدرک
        </Button>
      </div>
    </div>
  );
}

/* ============================== Listings ============================== */

function ListingsTab() {
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState<ServiceListingDto | null>(null);
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState<CreateServiceListingDto>(emptyListing);
  const [message, setMessage] = useState<string | null>(null);

  const listingsQuery = useQuery({
    queryKey: ['marketplace', 'my-listings'],
    queryFn: () => marketplaceProviderService.getMyListings(),
  });

  const categoriesQuery = useQuery({
    queryKey: ['marketplace', 'category-options'],
    queryFn: () => marketplacePublicService.getCategoryOptions(),
  });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['marketplace', 'my-listings'] });
  };

  const saveMutation = useMutation({
    mutationFn: () =>
      editing
        ? marketplaceProviderService.updateListing(editing.id, form)
        : marketplaceProviderService.createListing(form),
    onSuccess: () => {
      setMessage('خدمت ذخیره شد.');
      setCreating(false);
      setEditing(null);
      setForm(emptyListing);
      invalidate();
    },
    onError: () => setMessage('ذخیرهٔ خدمت ناموفق بود.'),
  });

  const submitMutation = useMutation({
    mutationFn: (id: string) => marketplaceProviderService.submitListing(id),
    onSuccess: () => {
      setMessage('خدمت برای بررسی ارسال شد.');
      invalidate();
    },
    onError: () => setMessage('ارسال خدمت ناموفق بود.'),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => marketplaceProviderService.deleteListing(id),
    onSuccess: () => {
      setMessage('خدمت حذف شد.');
      invalidate();
    },
    onError: () => setMessage('حذف خدمت ناموفق بود.'),
  });

  const startCreate = () => {
    setForm(emptyListing);
    setEditing(null);
    setCreating(true);
  };

  const startEdit = (item: ServiceListingDto) => {
    setForm({
      title: item.title,
      summary: item.summary ?? '',
      description: item.description,
      categoryId: item.categoryId,
      pricingModel: item.pricingModel,
      baseAmount: item.baseAmount ?? null,
      priceUnit: item.priceUnit ?? '',
      coverageAreas: item.coverageAreas ?? [],
      requiredQualifications: item.requiredQualifications ?? [],
      standardDurationMinutes: item.standardDurationMinutes ?? null,
      cancellationPolicy: item.cancellationPolicy ?? '',
    });
    setEditing(item);
    setCreating(true);
  };

  const categoryOptions = useMemo(() => categoriesQuery.data ?? [], [categoriesQuery.data]);
  const pricingOptions = useMemo(() => toMarketplaceOptions(MarketplacePricingModelLabels), []);

  return (
    <div className="space-y-4">
      {message && <p className="text-sm font-bold text-teal-700">{message}</p>}

      <div className="flex items-center justify-between">
        <h2 className="text-base font-black text-clinical-ink">خدمات منتشرشده</h2>
        <Button size="sm" onClick={startCreate}>
          <Plus size={15} /> خدمت جدید
        </Button>
      </div>

      {creating && (
        <div className="rounded-3xl border border-clinical-line bg-white p-5">
          <h3 className="mb-4 text-sm font-black text-clinical-ink">
            {editing ? 'ویرایش خدمت' : 'ثبت خدمت جدید'}
          </h3>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="عنوان خدمت *">
              <input
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                className={inputClass}
              />
            </Field>
            <Field label="دستهٔ خدمات *">
              <select
                value={form.categoryId || ''}
                onChange={(e) => setForm({ ...form, categoryId: Number(e.target.value) })}
                className={inputClass}
              >
                <option value="">انتخاب دسته…</option>
                {categoryOptions.map((option) => (
                  <option key={option.id} value={option.id}>
                    {option.title}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="مدل قیمت‌گذاری *">
              <select
                value={form.pricingModel}
                onChange={(e) =>
                  setForm({ ...form, pricingModel: Number(e.target.value) as MarketplacePricingModel })
                }
                className={inputClass}
              >
                {pricingOptions.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="مبلغ پایه (تومان)">
              <input
                type="number"
                value={form.baseAmount ?? ''}
                onChange={(e) => setForm({ ...form, baseAmount: e.target.value ? Number(e.target.value) : null })}
                className={inputClass}
              />
            </Field>
            <Field label="واحد قیمت (مثلاً ساعت)">
              <input
                value={form.priceUnit ?? ''}
                onChange={(e) => setForm({ ...form, priceUnit: e.target.value })}
                className={inputClass}
              />
            </Field>
            <Field label="حوزه‌های پوشش (با کاما)">
              <input
                value={form.coverageAreas.join('، ')}
                onChange={(e) =>
                  setForm({
                    ...form,
                    coverageAreas: e.target.value.split(/[،,]/).map((v) => v.trim()).filter(Boolean),
                  })
                }
                className={inputClass}
              />
            </Field>
            <div className="sm:col-span-2">
              <Field label="خلاصه">
                <input
                  value={form.summary ?? ''}
                  onChange={(e) => setForm({ ...form, summary: e.target.value })}
                  className={inputClass}
                />
              </Field>
            </div>
            <div className="sm:col-span-2">
              <Field label="توضیحات *">
                <textarea
                  rows={4}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  className={inputClass}
                />
              </Field>
            </div>
          </div>
          <div className="mt-4 flex gap-2">
            <Button
              onClick={() => saveMutation.mutate()}
              disabled={saveMutation.isPending || !form.title.trim() || !form.categoryId || !form.description.trim()}
            >
              {saveMutation.isPending && <Loader2 size={16} className="animate-spin" />}
              ذخیره
            </Button>
            <Button variant="ghost" onClick={() => { setCreating(false); setEditing(null); }}>
              انصراف
            </Button>
          </div>
        </div>
      )}

      {listingsQuery.isLoading ? (
        <LoadingCard />
      ) : (listingsQuery.data?.length ?? 0) === 0 ? (
        <EmptyCard text="هنوز خدمتی ثبت نکرده‌اید." />
      ) : (
        <div className="space-y-3">
          {listingsQuery.data?.map((item) => (
            <div key={item.id} className="rounded-2xl border border-clinical-line bg-white p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-black text-clinical-ink">{item.title}</p>
                  <p className="mt-1 text-xs text-clinical-muted">
                    {item.categoryTitle} · {priceLabel(item)}
                  </p>
                </div>
                <span className="rounded-full bg-slate-100 px-3 py-1 text-[11px] font-black text-slate-700">
                  {ServiceListingStatusLabels[item.status]}
                </span>
              </div>
              {item.rejectionReason && (
                <p className="mt-2 text-xs text-rose-600">دلیل رد: {item.rejectionReason}</p>
              )}
              <div className="mt-3 flex flex-wrap gap-2">
                <Button size="sm" variant="outline" onClick={() => startEdit(item)}>
                  ویرایش
                </Button>
                {item.status !== ServiceListingStatus.Published && item.status !== ServiceListingStatus.PendingReview && (
                  <Button size="sm" variant="secondary" onClick={() => submitMutation.mutate(item.id)}>
                    <Send size={14} /> ارسال برای بررسی
                  </Button>
                )}
                <Button size="sm" variant="danger" onClick={() => deleteMutation.mutate(item.id)}>
                  <Trash2 size={14} /> حذف
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* ============================== Requests ============================== */

function RequestsTab() {
  const queryClient = useQueryClient();
  const [form, setForm] = useState<CreateServiceRequestDto>({
    categoryId: 0,
    title: '',
    description: '',
    city: '',
  });
  const [message, setMessage] = useState<string | null>(null);

  const requestsQuery = useQuery({
    queryKey: ['marketplace', 'my-requests'],
    queryFn: () => marketplaceProviderService.getMyRequests(),
  });

  const categoriesQuery = useQuery({
    queryKey: ['marketplace', 'category-options'],
    queryFn: () => marketplacePublicService.getCategoryOptions(),
  });

  const createMutation = useMutation({
    mutationFn: () => marketplaceProviderService.createRequest({ ...form, submit: true }),
    onSuccess: () => {
      setMessage('درخواست ثبت و ارسال شد.');
      setForm({ categoryId: 0, title: '', description: '', city: '' });
      queryClient.invalidateQueries({ queryKey: ['marketplace', 'my-requests'] });
    },
    onError: () => setMessage('ثبت درخواست ناموفق بود.'),
  });

  const cancelMutation = useMutation({
    mutationFn: (id: string) => marketplaceProviderService.cancelRequest(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['marketplace', 'my-requests'] }),
  });

  return (
    <div className="space-y-4">
      <div className="rounded-3xl border border-clinical-line bg-white p-5">
        <h2 className="mb-4 text-base font-black text-clinical-ink">ثبت درخواست خدمت</h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="عنوان درخواست *">
            <input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className={inputClass} />
          </Field>
          <Field label="دستهٔ خدمات *">
            <select
              value={form.categoryId || ''}
              onChange={(e) => setForm({ ...form, categoryId: Number(e.target.value) })}
              className={inputClass}
            >
              <option value="">انتخاب دسته…</option>
              {(categoriesQuery.data ?? []).map((option) => (
                <option key={option.id} value={option.id}>
                  {option.title}
                </option>
              ))}
            </select>
          </Field>
          <Field label="شهر">
            <input value={form.city ?? ''} onChange={(e) => setForm({ ...form, city: e.target.value })} className={inputClass} />
          </Field>
          <div className="sm:col-span-2">
            <Field label="توضیحات">
              <textarea
                rows={3}
                value={form.description ?? ''}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                className={inputClass}
              />
            </Field>
          </div>
        </div>
        {message && <p className="mt-3 text-sm font-bold text-teal-700">{message}</p>}
        <div className="mt-4">
          <Button
            onClick={() => createMutation.mutate()}
            disabled={createMutation.isPending || !form.title.trim() || !form.categoryId}
          >
            {createMutation.isPending && <Loader2 size={16} className="animate-spin" />}
            ثبت و ارسال درخواست
          </Button>
        </div>
      </div>

      <h2 className="text-base font-black text-clinical-ink">درخواست‌های من</h2>
      {requestsQuery.isLoading ? (
        <LoadingCard />
      ) : (requestsQuery.data?.length ?? 0) === 0 ? (
        <EmptyCard text="هنوز درخواستی ثبت نکرده‌اید." />
      ) : (
        <div className="space-y-3">
          {requestsQuery.data?.map((item) => (
            <div key={item.id} className="rounded-2xl border border-clinical-line bg-white p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-sm font-black text-clinical-ink">{item.title}</p>
                  <p className="mt-1 text-xs text-clinical-muted">
                    کد {item.code} · {item.categoryTitle}
                    {item.city ? ` · ${item.city}` : ''}
                  </p>
                </div>
                <span className="rounded-full bg-slate-100 px-3 py-1 text-[11px] font-black text-slate-700">
                  {MarketplaceRequestStatusLabels[item.status]}
                </span>
              </div>
              {item.status === 8 ? null : (
                <div className="mt-3">
                  <Button size="sm" variant="ghost" onClick={() => cancelMutation.mutate(item.id)}>
                    لغو درخواست
                  </Button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* ============================== Shared bits ============================== */

const inputClass =
  'h-10 w-full rounded-xl border border-clinical-line bg-white px-3 text-sm text-clinical-ink outline-none focus:border-medical-400';

/** برچسب قیمت فارسی برای خدمت (بر پایهٔ مدل قیمت‌گذاری، مبلغ و واحد). */
function priceLabel(item: ServiceListingDto): string {
  if (item.baseAmount == null) return MarketplacePricingModelLabels[item.pricingModel] ?? 'توافقی';
  const amount = item.baseAmount.toLocaleString('en-US').replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[Number(d)]);
  const unit = item.priceUnit?.trim() || MarketplacePricingModelLabels[item.pricingModel];
  return `${amount} تومان${unit ? ` / ${unit}` : ''}`;
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs font-bold text-clinical-muted">{label}</span>
      {children}
    </label>
  );
}

function LoadingCard() {
  return (
    <div className="flex items-center justify-center rounded-3xl border border-clinical-line bg-white py-16 text-clinical-muted">
      <Loader2 size={22} className="animate-spin" />
    </div>
  );
}

function EmptyCard({ text }: { text: string }) {
  return (
    <div className="rounded-3xl border border-dashed border-clinical-line bg-white py-14 text-center text-sm font-bold text-clinical-muted">
      {text}
    </div>
  );
}
