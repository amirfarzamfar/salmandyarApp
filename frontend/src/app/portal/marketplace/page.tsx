'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-hot-toast';
import { BadgeCheck, ClipboardList, Loader2, PackagePlus, Search, Store } from 'lucide-react';
import { marketplaceProviderService } from '@/services/marketplace-provider.service';
import { marketplacePublicService } from '@/services/marketplace-public.service';
import {
  MarketplacePricingModelLabels,
  MarketplaceRequestStatus,
  MarketplaceRequestStatusLabels,
  type CreateServiceRequestDto,
  type ServiceListingPublicDto,
} from '@/types/marketplace';

type Tab = 'browse' | 'requests';

const EMPTY_REQUEST: CreateServiceRequestDto = {
  categoryId: 0,
  title: '',
  description: '',
  city: '',
};

function priceLabel(item: ServiceListingPublicDto) {
  if (item.baseAmount == null) return MarketplacePricingModelLabels[item.pricingModel] ?? 'توافقی';
  const amount = item.baseAmount.toLocaleString('en-US').replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[Number(d)]);
  const unit = item.priceUnit?.trim() || MarketplacePricingModelLabels[item.pricingModel];
  return `${amount} تومان${unit ? ` / ${unit}` : ''}`;
}

export default function PortalMarketplacePage() {
  const [tab, setTab] = useState<Tab>('browse');

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 pb-8 sm:px-6">
      <section className="rounded-[20px] bg-[#173f40] p-5 text-white sm:p-6">
        <div className="flex flex-col gap-2">
          <h1 className="flex items-center gap-2 text-2xl font-black">
            <Store className="h-6 w-6" />
            بازار خدمات سلامت
          </h1>
          <p className="max-w-2xl text-sm leading-7 text-white/85">
            خدمات تأییدشدهٔ پرستاران و مراکز مراقبتی را جست‌وجو کنید و درخواست خدمت خود را ثبت کنید.
          </p>
        </div>
      </section>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setTab('browse')}
          className={`inline-flex items-center gap-2 rounded-2xl px-4 py-2 text-sm font-bold transition ${
            tab === 'browse' ? 'bg-teal-600 text-white shadow' : 'border border-gray-100 bg-white text-gray-600'
          }`}
        >
          <Search className="h-4 w-4" />
          جست‌وجوی خدمات
        </button>
        <button
          type="button"
          onClick={() => setTab('requests')}
          className={`inline-flex items-center gap-2 rounded-2xl px-4 py-2 text-sm font-bold transition ${
            tab === 'requests' ? 'bg-teal-600 text-white shadow' : 'border border-gray-100 bg-white text-gray-600'
          }`}
        >
          <ClipboardList className="h-4 w-4" />
          درخواست‌های من
        </button>
      </div>

      {tab === 'browse' ? <BrowseTab onSubmitted={() => setTab('requests')} /> : <RequestsTab />}
    </div>
  );
}

function BrowseTab({ onSubmitted }: { onSubmitted: () => void }) {
  const [search, setSearch] = useState('');
  const [city, setCity] = useState('');
  const [formOpen, setFormOpen] = useState(false);

  const listingsQuery = useQuery({
    queryKey: ['portal', 'marketplace', 'listings', search, city],
    queryFn: () => marketplacePublicService.searchListings({ search: search || undefined, city: city || undefined, pageSize: 24 }),
  });

  const items = listingsQuery.data?.items ?? [];

  return (
    <div className="space-y-5">
      <section className="rounded-3xl border border-gray-100 bg-white p-5 shadow-sm">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <label className="block flex-1">
            <span className="mb-1 block text-xs font-medium text-gray-500">جست‌وجو</span>
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="عنوان خدمت یا نام ارائه‌دهنده"
              className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm text-gray-800 outline-none focus:border-teal-400"
            />
          </label>
          <label className="block flex-1">
            <span className="mb-1 block text-xs font-medium text-gray-500">شهر</span>
            <input
              value={city}
              onChange={(event) => setCity(event.target.value)}
              className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm text-gray-800 outline-none focus:border-teal-400"
            />
          </label>
          <button
            type="button"
            onClick={() => setFormOpen((open) => !open)}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-teal-600 px-5 py-2.5 text-sm font-bold text-white transition hover:bg-teal-700"
          >
            <PackagePlus className="h-4 w-4" />
            ثبت درخواست جدید
          </button>
        </div>
      </section>

      {formOpen && <CreateRequestForm onSuccess={() => { setFormOpen(false); onSubmitted(); }} />}

      {listingsQuery.isLoading ? (
        <div className="py-16 text-center text-gray-500">
          <Loader2 className="mx-auto h-6 w-6 animate-spin" />
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-gray-200 bg-gray-50 px-6 py-14 text-center text-gray-500">
          خدمتی با این معیارها یافت نشد.
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((item) => (
            <Link
              key={item.id}
              href={`/marketplace/services/${item.slug}`}
              className="flex flex-col gap-3 rounded-3xl border border-gray-100 bg-white p-5 shadow-sm transition hover:border-teal-200 hover:shadow-md"
            >
              <div className="flex items-start justify-between gap-2">
                <span className="rounded-full bg-teal-50 px-3 py-1 text-xs font-bold text-teal-700">{item.categoryTitle}</span>
                {item.providerVerified && (
                  <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-600">
                    <BadgeCheck className="h-3.5 w-3.5" />
                    تأییدشده
                  </span>
                )}
              </div>
              <h3 className="text-base font-black text-gray-900">{item.title}</h3>
              {item.summary && <p className="line-clamp-2 text-sm text-gray-500">{item.summary}</p>}
              <div className="mt-auto flex items-center justify-between text-xs text-gray-500">
                <span>{item.providerDisplayName}</span>
                <span className="font-bold text-gray-800">{priceLabel(item)}</span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

function CreateRequestForm({ onSuccess }: { onSuccess: () => void }) {
  const [form, setForm] = useState<CreateServiceRequestDto>(EMPTY_REQUEST);

  const categoriesQuery = useQuery({
    queryKey: ['portal', 'marketplace', 'category-options'],
    queryFn: () => marketplacePublicService.getCategoryOptions(),
  });

  const categories = useMemo(() => categoriesQuery.data ?? [], [categoriesQuery.data]);

  const createMutation = useMutation({
    mutationFn: () => marketplaceProviderService.createRequest({ ...form, submit: true }),
    onSuccess: () => {
      toast.success('درخواست خدمت ثبت و ارسال شد.');
      setForm(EMPTY_REQUEST);
      onSuccess();
    },
    onError: () => toast.error('ثبت درخواست ناموفق بود.'),
  });

  return (
    <section className="rounded-3xl border border-gray-100 bg-white p-5 shadow-sm">
      <h2 className="mb-4 text-base font-black text-gray-900">ثبت درخواست خدمت</h2>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <label className="block sm:col-span-2">
          <span className="mb-1 block text-xs font-medium text-gray-500">عنوان درخواست *</span>
          <input value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} className={inputClass} />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs font-medium text-gray-500">دستهٔ خدمات *</span>
          <select value={form.categoryId || ''} onChange={(event) => setForm({ ...form, categoryId: Number(event.target.value) })} className={inputClass}>
            <option value="">انتخاب دسته…</option>
            {categories.map((option) => (
              <option key={option.id} value={option.id}>
                {option.title}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="mb-1 block text-xs font-medium text-gray-500">شهر</span>
          <input value={form.city ?? ''} onChange={(event) => setForm({ ...form, city: event.target.value })} className={inputClass} />
        </label>
        <label className="block sm:col-span-2">
          <span className="mb-1 block text-xs font-medium text-gray-500">توضیحات</span>
          <textarea
            rows={3}
            value={form.description ?? ''}
            onChange={(event) => setForm({ ...form, description: event.target.value })}
            className={inputClass}
          />
        </label>
      </div>
      <div className="mt-4 flex gap-2">
        <button
          type="button"
          onClick={() => createMutation.mutate()}
          disabled={createMutation.isPending || !form.title.trim() || !form.categoryId}
          className="inline-flex items-center gap-2 rounded-xl bg-teal-600 px-5 py-2.5 text-sm font-bold text-white transition hover:bg-teal-700 disabled:opacity-50"
        >
          {createMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
          ثبت و ارسال درخواست
        </button>
      </div>
    </section>
  );
}

function RequestsTab() {
  const queryClient = useQueryClient();

  const requestsQuery = useQuery({
    queryKey: ['portal', 'marketplace', 'my-requests'],
    queryFn: () => marketplaceProviderService.getMyRequests(),
  });

  const cancelMutation = useMutation({
    mutationFn: (id: string) => marketplaceProviderService.cancelRequest(id),
    onSuccess: async () => {
      toast.success('درخواست لغو شد.');
      await queryClient.invalidateQueries({ queryKey: ['portal', 'marketplace', 'my-requests'] });
    },
    onError: () => toast.error('لغو درخواست ناموفق بود.'),
  });

  const items = requestsQuery.data ?? [];

  return (
    <section className="rounded-3xl border border-gray-100 bg-white p-6 shadow-sm">
      <h2 className="mb-5 text-xl font-black text-gray-900">درخواست‌های من</h2>
      {requestsQuery.isLoading ? (
        <div className="py-12 text-center text-gray-500">
          <Loader2 className="mx-auto h-6 w-6 animate-spin" />
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-gray-200 bg-gray-50 px-6 py-12 text-center text-gray-500">
          هنوز درخواستی ثبت نکرده‌اید.
        </div>
      ) : (
        <div className="space-y-4">
          {items.map((item) => (
            <div key={item.id} className="flex flex-col gap-3 rounded-3xl border border-gray-100 p-5 md:flex-row md:items-center md:justify-between">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-teal-100 px-3 py-1 text-xs font-bold text-teal-800">{item.categoryTitle}</span>
                  <span className="rounded-full bg-gray-100 px-3 py-1 text-xs font-medium text-gray-600">
                    {MarketplaceRequestStatusLabels[item.status]}
                  </span>
                </div>
                <h3 className="text-lg font-black text-gray-900">{item.title}</h3>
                <p className="text-sm text-gray-500">
                  کد {item.code}
                  {item.city ? ` · ${item.city}` : ''}
                </p>
              </div>
              {item.status !== MarketplaceRequestStatus.Cancelled && (
                <button
                  type="button"
                  onClick={() => cancelMutation.mutate(item.id)}
                  disabled={cancelMutation.isPending}
                  className="self-start rounded-full border border-rose-200 px-4 py-1.5 text-xs font-bold text-rose-600 transition hover:bg-rose-50 disabled:opacity-50"
                >
                  لغو درخواست
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

const inputClass =
  'w-full rounded-xl border border-gray-200 px-3 py-2 text-sm text-gray-800 outline-none focus:border-teal-400';
