'use client';

import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-hot-toast';
import { AlertCircle, CheckCircle2, ChevronLeft, ChevronRight, ExternalLink, Loader2, Megaphone, Plus, X } from 'lucide-react';
import { myAdService } from '@/services/my-ad.service';
import { buildAdPath } from '@/lib/ads';
import { iranProvinces } from '@/data/iran-locations';
import type { City } from '@/lib/types/content';
import {
  AdStatus,
  AdStatusLabels,
  AdType,
  AdTypeShortLabels,
  type AdCategoryDto,
  type AdMyListingItemDto,
  type CreateMyAdListingPayload,
} from '@/types/ad';

export type MyAdListingsVariant = 'caregiver' | 'requester';

export interface MyAdListingsDefaults {
  advertiserName?: string;
  publicPhone?: string;
  province?: string;
  cityName?: string;
}

interface Props {
  variant: MyAdListingsVariant;
  /** انواع آگهی مجاز بر اساس نقش کاربر (دسته‌بندی‌ها با همین فهرست محدود می‌شوند). */
  allowedTypes: AdType[];
  /** مقادیر تکمیل‌شده از پروفایل کاربر؛ فقط داده‌های عمومی و بدون اطلاعات پزشکی حساس. */
  defaults?: MyAdListingsDefaults;
}

interface FormState {
  step: 1 | 2 | 3;
  title: string;
  categoryId: string;
  subCategoryId: string;
  summary: string;
  description: string;
  province: string;
  cityId: string;
  region: string;
  advertiserName: string;
  publicPhone: string;
  baleUsername: string;
  isContactPhonePublic: boolean;
}

const inputClass =
  'w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm text-gray-800 outline-none transition focus:border-teal-400 disabled:bg-gray-50';

function str(value: string): string | null {
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function faDate(value?: string | null): string {
  if (!value) return '—';
  try {
    return new Date(value).toLocaleDateString('fa-IR');
  } catch {
    return '—';
  }
}

/** رنگ نشان وضعیت آگهی برای نمایش به مالک. */
function statusTone(status: AdStatus): string {
  switch (status) {
    case AdStatus.Published:
      return 'bg-emerald-50 text-emerald-700';
    case AdStatus.PendingApproval:
    case AdStatus.Approved:
      return 'bg-amber-50 text-amber-700';
    case AdStatus.Rejected:
      return 'bg-rose-50 text-rose-700';
    case AdStatus.Expired:
    case AdStatus.Archived:
    case AdStatus.Cancelled:
      return 'bg-gray-100 text-gray-500';
    default:
      return 'bg-teal-50 text-teal-700';
  }
}

/** فلگ‌های آگهی‌های مجاز در سطح دسته‌بندی (دسته‌های ریشه‌ای متناظر با هر نوع). */
function pickTopLevelCategories(categories: AdCategoryDto[], allowedTypes: AdType[]): AdCategoryDto[] {
  return categories.filter(
    (category) => category.parentId == null && category.adType != null && allowedTypes.includes(category.adType),
  );
}

export function MyAdListingsWorkspace({ variant, allowedTypes, defaults }: Props) {
  const queryClient = useQueryClient();
  const [formOpen, setFormOpen] = useState(false);

  const isCaregiver = variant === 'caregiver';

  const listingsQuery = useQuery({
    queryKey: ['my-ads', variant],
    queryFn: () => myAdService.getMyListings({ pageSize: 50 }),
  });

  const categoriesQuery = useQuery({
    queryKey: ['my-ads', 'categories'],
    queryFn: () => myAdService.getCategories(),
    staleTime: 5 * 60 * 1000,
  });

  const citiesQuery = useQuery({
    queryKey: ['my-ads', 'cities'],
    queryFn: () => myAdService.getCities(),
    staleTime: 10 * 60 * 1000,
  });

  const cities: City[] = citiesQuery.data ?? [];

  const categoryOptions = useMemo(
    () => pickTopLevelCategories(categoriesQuery.data ?? [], allowedTypes),
    [categoriesQuery.data, allowedTypes],
  );

  const [form, setForm] = useState<FormState>(() => ({
    step: 1,
    title: '',
    categoryId: '',
    subCategoryId: '',
    summary: '',
    description: '',
    province: defaults?.province ?? '',
    cityId: '',
    region: '',
    advertiserName: defaults?.advertiserName ?? '',
    publicPhone: defaults?.publicPhone ?? '',
    baleUsername: '',
    isContactPhonePublic: true,
  }));

  // تکمیل خودکار شهر بر اساس نام شهر پروفایل، پس از بارگذاری فهرست شهرها.
  useEffect(() => {
    if (!cities.length || !defaults?.cityName || form.cityId) return;
    const match = cities.find(
      (city) => city.name.trim() === defaults.cityName!.trim() && (!form.province || !city.province || city.province.trim() === form.province.trim()),
    );
    if (match) setForm((prev) => ({ ...prev, cityId: String(match.id) }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cities, defaults?.cityName]);

  const selectedCategory = useMemo(
    () => categoryOptions.find((category) => String(category.id) === form.categoryId) ?? null,
    [categoryOptions, form.categoryId],
  );

  const subCategoryOptions = selectedCategory?.children ?? [];

  const provinceOptions = useMemo(() => {
    const set = new Set<string>(iranProvinces.map((province) => province.name));
    cities.forEach((city) => {
      const province = city.province?.trim();
      if (province) set.add(province);
    });
    if (form.province.trim()) set.add(form.province.trim());
    return Array.from(set);
  }, [cities, form.province]);

  const cityOptions = useMemo(() => {
    const province = form.province.trim();
    if (!province) return cities;
    return cities.filter((city) => (city.province ?? '').trim() === province);
  }, [cities, form.province]);

  const createMutation = useMutation({
    mutationFn: (payload: CreateMyAdListingPayload) => myAdService.createMyListing(payload),
    onSuccess: async () => {
      toast.success('آگهی شما ثبت شد و پس از بررسی و تأیید ادمین منتشر می‌شود.');
      setFormOpen(false);
      setForm((prev) => ({
        ...prev,
        step: 1,
        title: '',
        categoryId: '',
        subCategoryId: '',
        summary: '',
        description: '',
        region: '',
        baleUsername: '',
      }));
      await queryClient.invalidateQueries({ queryKey: ['my-ads', variant] });
    },
    onError: (error) => {
      const message =
        (error as { response?: { data?: string } })?.response?.data ?? 'ثبت آگهی ناموفق بود. دوباره تلاش کنید.';
      toast.error(typeof message === 'string' ? message : 'ثبت آگهی ناموفق بود.');
    },
  });

  const items = listingsQuery.data?.items ?? [];

  const submit = () => {
    if (!selectedCategory) {
      toast.error('ابتدا دستهٔ آگهی را انتخاب کنید.');
      return;
    }
    createMutation.mutate({
      title: form.title.trim(),
      categoryId: Number(form.categoryId),
      subCategoryId: form.subCategoryId ? Number(form.subCategoryId) : null,
      type: selectedCategory.adType as AdType,
      summary: str(form.summary),
      description: str(form.description),
      isContactPhonePublic: form.isContactPhonePublic,
      province: str(form.province),
      cityId: form.cityId ? Number(form.cityId) : null,
      region: str(form.region),
      advertiserName: str(form.advertiserName),
      publicPhone: str(form.publicPhone),
      baleUsername: str(form.baleUsername),
    });
  };

  const canGoNext = form.title.trim().length >= 3 && !!form.categoryId;

  return (
    <div className="space-y-6">
      <section className="rounded-[20px] bg-[#173f40] p-5 text-white sm:p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-col gap-2">
            <h1 className="flex items-center gap-2 text-2xl font-black">
              <Megaphone className="h-6 w-6" />
              آگهی‌های من
            </h1>
            <p className="max-w-2xl text-sm leading-7 text-white/85">
              {isCaregiver
                ? 'آگهی خدمات یا همکاری خود را در چند ثانیه ثبت کنید؛ پس از تأیید ادمین در بخش آگهی‌ها منتشر می‌شود.'
                : 'درخواست دریافت خدمات مراقبتی خود را در چند ثانیه ثبت کنید؛ پس از تأیید ادمین در بخش آگهی‌ها منتشر می‌شود.'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setFormOpen((open) => !open)}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-white px-5 py-2.5 text-sm font-bold text-[#173f40] transition hover:bg-white/90"
          >
            {formOpen ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
            {formOpen ? 'بستن فرم' : 'ثبت آگهی جدید'}
          </button>
        </div>
      </section>

      {formOpen && (
        <section className="rounded-3xl border border-gray-100 bg-white p-5 shadow-sm">
          <h2 className="mb-4 text-base font-black text-gray-900">
            {isCaregiver ? 'ثبت آگهی خدمات / همکاری' : 'ثبت درخواست دریافت خدمات'}
          </h2>
          <FormSteps
            form={form}
            setForm={setForm}
            categoryOptions={categoryOptions}
            subCategoryOptions={subCategoryOptions}
            provinceOptions={provinceOptions}
            cityOptions={cityOptions}
            cities={cities}
            isCaregiver={isCaregiver}
            isSubmitting={createMutation.isPending}
            canGoNext={canGoNext}
            onCancel={() => setFormOpen(false)}
            onSubmit={submit}
          />
        </section>
      )}

      <section className="rounded-3xl border border-gray-100 bg-white p-5 shadow-sm sm:p-6">
        <h2 className="mb-5 text-xl font-black text-gray-900">آگهی‌های ثبت‌شدهٔ من</h2>
        {listingsQuery.isLoading ? (
          <div className="py-12 text-center text-gray-500">
            <Loader2 className="mx-auto h-6 w-6 animate-spin" />
          </div>
        ) : items.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-gray-200 bg-gray-50 px-6 py-12 text-center text-gray-500">
            هنوز آگهی‌ای ثبت نکرده‌اید.
          </div>
        ) : (
          <div className="space-y-4">
            {items.map((item) => (
              <MyListingCard key={item.id} item={item} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

function MyListingCard({ item }: { item: AdMyListingItemDto }) {
  return (
    <div className="rounded-3xl border border-gray-100 p-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className={`rounded-full px-3 py-1 text-xs font-bold ${statusTone(item.status)}`}>
              {AdStatusLabels[item.status]}
            </span>
            <span className="rounded-full bg-teal-50 px-3 py-1 text-xs font-bold text-teal-700">
              {AdTypeShortLabels[item.type]}
            </span>
            <span className="rounded-full bg-gray-100 px-3 py-1 text-xs font-medium text-gray-600">
              {item.categoryTitle}
              {item.subCategoryTitle ? ` / ${item.subCategoryTitle}` : ''}
            </span>
          </div>
          <h3 className="text-lg font-black text-gray-900">{item.title}</h3>
          <p className="text-xs text-gray-500">
            کد {item.code} · تاریخ ثبت: {faDate(item.createdAt)}
            {item.publishedAt ? ` · انتشار: ${faDate(item.publishedAt)}` : ''}
          </p>
        </div>

        {item.status === AdStatus.Published && item.slug && (
          <a
            href={buildAdPath(item.slug, item.cityEnglishSlug)}
            target="_blank"
            rel="noreferrer"
            className="inline-flex self-start items-center gap-1.5 rounded-full border border-teal-200 px-4 py-1.5 text-xs font-bold text-teal-700 transition hover:bg-teal-50"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            مشاهدهٔ آگهی منتشرشده
          </a>
        )}
      </div>

      {item.status === AdStatus.Rejected && (
        <div className="mt-3 flex items-start gap-2 rounded-2xl bg-rose-50 px-4 py-3 text-sm text-rose-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            دلیل رد آگهی: {item.rejectionReason?.trim() || 'بدون توضیح'}
          </span>
        </div>
      )}

      {item.status === AdStatus.PendingApproval && (
        <div className="mt-3 flex items-start gap-2 rounded-2xl bg-amber-50 px-4 py-3 text-sm text-amber-700">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          <span>آگهی شما در انتظار بررسی و تأیید ادمین است.</span>
        </div>
      )}
    </div>
  );
}

function FormSteps({
  form,
  setForm,
  categoryOptions,
  subCategoryOptions,
  provinceOptions,
  cityOptions,
  cities,
  isCaregiver,
  isSubmitting,
  canGoNext,
  onCancel,
  onSubmit,
}: {
  form: FormState;
  setForm: React.Dispatch<React.SetStateAction<FormState>>;
  categoryOptions: AdCategoryDto[];
  subCategoryOptions: AdCategoryDto[];
  provinceOptions: string[];
  cityOptions: City[];
  cities: City[];
  isCaregiver: boolean;
  isSubmitting: boolean;
  canGoNext: boolean;
  onCancel: () => void;
  onSubmit: () => void;
}) {
  const patch = (values: Partial<FormState>) => setForm((prev) => ({ ...prev, ...values }));

  return (
    <div className="space-y-5">
      <StepIndicator step={form.step} />

      {form.step === 1 && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <label className="block sm:col-span-2">
            <span className="mb-1 block text-xs font-medium text-gray-500">
              {isCaregiver ? 'عنوان آگهی (خدمت یا همکاری) *' : 'عنوان درخواست *'}
            </span>
            <input
              value={form.title}
              onChange={(event) => patch({ title: event.target.value })}
              placeholder={isCaregiver ? 'مثال: پرستار سالمند در منزل - تهران' : 'مثال: نیاز به مراقب سالمند در منزل'}
              className={inputClass}
            />
          </label>

          <label className="block">
            <span className="mb-1 block text-xs font-medium text-gray-500">دسته‌بندی *</span>
            <select
              value={form.categoryId}
              onChange={(event) => patch({ categoryId: event.target.value, subCategoryId: '' })}
              className={inputClass}
            >
              <option value="">— انتخاب کنید —</option>
              {categoryOptions.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.title}
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="mb-1 block text-xs font-medium text-gray-500">زیردسته (اختیاری)</span>
            <select
              value={form.subCategoryId}
              onChange={(event) => patch({ subCategoryId: event.target.value })}
              disabled={subCategoryOptions.length === 0}
              className={inputClass}
            >
              <option value="">— انتخاب کنید —</option>
              {subCategoryOptions.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.title}
                </option>
              ))}
            </select>
          </label>

          <label className="block sm:col-span-2">
            <span className="mb-1 block text-xs font-medium text-gray-500">خلاصه (اختیاری)</span>
            <input
              value={form.summary}
              onChange={(event) => patch({ summary: event.target.value })}
              placeholder="یک جمله کوتاه دربارهٔ آگهی"
              className={inputClass}
            />
          </label>
        </div>
      )}

      {form.step === 2 && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <label className="block sm:col-span-2">
            <span className="mb-1 block text-xs font-medium text-gray-500">توضیحات</span>
            <textarea
              rows={4}
              value={form.description}
              onChange={(event) => patch({ description: event.target.value })}
              placeholder={isCaregiver ? 'شرح خدمات، تجربه، ساعت کاری و شرایط همکاری' : 'شرح نیاز، شرایط و زمان مورد نیاز'}
              className={inputClass}
            />
          </label>

          <label className="block">
            <span className="mb-1 block text-xs font-medium text-gray-500">استان</span>
            <select
              value={form.province}
              onChange={(event) => patch({ province: event.target.value, cityId: '' })}
              className={inputClass}
            >
              <option value="">— انتخاب کنید —</option>
              {provinceOptions.map((province) => (
                <option key={province} value={province}>
                  {province}
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="mb-1 block text-xs font-medium text-gray-500">شهر</span>
            <select
              value={form.cityId}
              onChange={(event) => patch({ cityId: event.target.value })}
              className={inputClass}
            >
              <option value="">— انتخاب کنید —</option>
              {cityOptions.map((city) => (
                <option key={city.id} value={city.id}>
                  {city.name}
                </option>
              ))}
            </select>
          </label>

          <label className="block sm:col-span-2">
            <span className="mb-1 block text-xs font-medium text-gray-500">منطقه / محله (اختیاری)</span>
            <input
              value={form.region}
              onChange={(event) => patch({ region: event.target.value })}
              className={inputClass}
            />
          </label>
        </div>
      )}

      {form.step === 3 && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-gray-500">نام آگهی‌دهنده</span>
            <input
              value={form.advertiserName}
              onChange={(event) => patch({ advertiserName: event.target.value })}
              className={inputClass}
            />
          </label>

          <label className="block">
            <span className="mb-1 block text-xs font-medium text-gray-500">شمارهٔ تماس</span>
            <input
              value={form.publicPhone}
              onChange={(event) => patch({ publicPhone: event.target.value })}
              inputMode="tel"
              dir="ltr"
              className={inputClass}
            />
          </label>

          <label className="block">
            <span className="mb-1 block text-xs font-medium text-gray-500">نام کاربری بله (اختیاری)</span>
            <input
              value={form.baleUsername}
              onChange={(event) => patch({ baleUsername: event.target.value })}
              dir="ltr"
              placeholder="بدون @"
              className={inputClass}
            />
          </label>

          <label className="flex items-center gap-2 pt-6">
            <input
              type="checkbox"
              checked={form.isContactPhonePublic}
              onChange={(event) => patch({ isContactPhonePublic: event.target.checked })}
              className="h-4 w-4 rounded border-gray-300 text-teal-600"
            />
            <span className="text-sm text-gray-700">نمایش عمومی شمارهٔ تماس در آگهی</span>
          </label>

          <div className="sm:col-span-2 rounded-2xl bg-gray-50 px-4 py-3 text-xs leading-6 text-gray-500">
            {isCaregiver
              ? 'پس از ثبت، آگهی برای بررسی به ادمین ارسال می‌شود و پس از تأیید در بخش آگهی‌ها منتشر خواهد شد.'
              : 'لطفاً از درج اطلاعات پزشکی و مشخصات هویتی حساس بیمار خودداری کنید؛ فقط نیاز مراقبتی را شرح دهید. پس از تأیید ادمین، آگهی منتشر می‌شود.'}
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-gray-100 pt-4">
        <div className="flex gap-2">
          {form.step > 1 && (
            <button
              type="button"
              onClick={() => patch({ step: (form.step - 1) as 1 | 2 | 3 })}
              className="inline-flex items-center gap-1 rounded-xl border border-gray-200 px-4 py-2 text-sm font-bold text-gray-600 transition hover:bg-gray-50"
            >
              <ChevronRight className="h-4 w-4" />
              قبلی
            </button>
          )}
          {form.step < 3 && (
            <button
              type="button"
              onClick={() => patch({ step: (form.step + 1) as 1 | 2 | 3 })}
              disabled={form.step === 1 && !canGoNext}
              className="inline-flex items-center gap-1 rounded-xl bg-teal-600 px-5 py-2 text-sm font-bold text-white transition hover:bg-teal-700 disabled:opacity-50"
            >
              بعدی
              <ChevronLeft className="h-4 w-4" />
            </button>
          )}
          {form.step === 3 && (
            <button
              type="button"
              onClick={onSubmit}
              disabled={isSubmitting || !canGoNext || cities.length === 0}
              className="inline-flex items-center gap-2 rounded-xl bg-teal-600 px-5 py-2 text-sm font-bold text-white transition hover:bg-teal-700 disabled:opacity-50"
            >
              {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
              ثبت آگهی
            </button>
          )}
        </div>
        <button
          type="button"
          onClick={onCancel}
          className="rounded-xl px-3 py-2 text-sm font-medium text-gray-500 transition hover:bg-gray-50"
        >
          انصراف
        </button>
      </div>
    </div>
  );
}

function StepIndicator({ step }: { step: 1 | 2 | 3 }) {
  const steps = ['مشخصات آگهی', 'توضیحات و موقعیت', 'اطلاعات تماس'];
  return (
    <div className="flex items-center gap-2">
      {steps.map((label, index) => {
        const number = (index + 1) as 1 | 2 | 3;
        const active = number === step;
        const done = number < step;
        return (
          <div key={label} className="flex flex-1 items-center gap-2">
            <span
              className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                done ? 'bg-teal-600 text-white' : active ? 'bg-teal-100 text-teal-700' : 'bg-gray-100 text-gray-400'
              }`}
            >
              {number}
            </span>
            <span className={`text-xs font-medium ${active ? 'text-teal-700' : 'text-gray-400'}`}>{label}</span>
            {index < steps.length - 1 && <span className="hidden h-px flex-1 bg-gray-100 sm:block" />}
          </div>
        );
      })}
    </div>
  );
}
