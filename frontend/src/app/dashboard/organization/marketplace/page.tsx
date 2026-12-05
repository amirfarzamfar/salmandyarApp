'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-hot-toast';
import { Building2, ClipboardList, Layers, Loader2, RefreshCcw, Store, Zap } from 'lucide-react';
import { marketplaceOrganizationService } from '@/services/marketplace-organization.service';
import {
  MarketplaceProviderKindLabels,
  MarketplaceProviderStatus,
  MarketplaceProviderStatusLabels,
  MarketplaceRequestStatus,
  MarketplaceRequestStatusLabels,
  ServiceListingStatus,
  ServiceListingStatusLabels,
  toMarketplaceOptions,
  type MarketplaceProviderDto,
  type ServiceListingDto,
  type ServiceListingQueryParams,
  type ServiceRequestDto,
  type ServiceRequestQueryParams,
} from '@/types/marketplace';
import { Badge, PageHeader, ResponsiveTable, SectionCard, StateBlock, extractApiError } from '@/components/multi-tenancy/MtUi';
import { Button } from '@/components/ui/Button';

type Tab = 'provider' | 'listings' | 'requests';

export default function OrganizationMarketplacePage() {
  const [tab, setTab] = useState<Tab>('provider');

  const tabs: { key: Tab; label: string; icon: typeof Store }[] = [
    { key: 'provider', label: 'پروفایل بازار', icon: Building2 },
    { key: 'listings', label: 'خدمات سازمان', icon: Layers },
    { key: 'requests', label: 'درخواست‌ها', icon: ClipboardList },
  ];

  return (
    <div className="mx-auto max-w-6xl px-4 py-6">
      <PageHeader
        icon={Store}
        title="بازار خدمات سازمان"
        description="پروفایل ارائه‌دهندهٔ حقوقی، خدمات منتشرشده و درخواست‌های مرتبط با سازمان شما"
      />

      <div className="mb-6 flex flex-wrap gap-2">
        {tabs.map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => setTab(item.key)}
            className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-medium transition ${
              tab === item.key ? 'bg-teal-600 text-white shadow' : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
            }`}
          >
            <item.icon className="h-4 w-4" />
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

function ProviderTab() {
  const queryClient = useQueryClient();

  const providerQuery = useQuery({
    queryKey: ['organization', 'marketplace', 'provider'],
    queryFn: async () => {
      try {
        return await marketplaceOrganizationService.getProvider();
      } catch {
        return null;
      }
    },
  });

  const syncMutation = useMutation({
    mutationFn: () => marketplaceOrganizationService.syncProvider(),
    onSuccess: async () => {
      toast.success('پروفایل بازار سازمان همگام‌سازی شد.');
      await queryClient.invalidateQueries({ queryKey: ['organization', 'marketplace', 'provider'] });
    },
    onError: (error) => toast.error(extractApiError(error)),
  });

  const provider = (providerQuery.data ?? null) as MarketplaceProviderDto | null;

  return (
    <StateBlock loading={providerQuery.isLoading} error={providerQuery.error ? extractApiError(providerQuery.error) : null} onRetry={() => providerQuery.refetch()}>
      <SectionCard
        title="پروفایل ارائه‌دهندهٔ حقوقی"
        description="اطلاعات بازار سازمان از روی مشخصات سازمان ساخته می‌شود"
        actions={
          <Button variant="primary" size="sm" onClick={() => syncMutation.mutate()} disabled={syncMutation.isPending}>
            {syncMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Zap className="h-4 w-4" />}
            همگام‌سازی از سازمان
          </Button>
        }
      >
        {provider ? (
          <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Info label="نام نمایشی" value={provider.displayName} />
            <Info label="نوع" value={MarketplaceProviderKindLabels[provider.kind]} />
            <Info label="وضعیت" value={MarketplaceProviderStatusLabels[provider.status]} />
            <Info label="شهر" value={provider.city || '—'} />
            <Info label="استان" value={provider.province || '—'} />
            <Info label="تلفن" value={provider.contactPhone || '—'} />
            <Info label="خدمات منتشرشده" value={String(provider.publishedListingCount)} />
            <Info label="امتیاز" value={provider.ratingCount > 0 ? `${provider.ratingAverage.toFixed(1)} (${provider.ratingCount})` : '—'} />
            <div className="sm:col-span-2 flex flex-wrap gap-2">
              {provider.identityVerified ? <Badge tone="success">احراز هویت</Badge> : <Badge tone="muted">در انتظار احراز هویت</Badge>}
              {provider.professionalVerified ? <Badge tone="info">صلاحیت حرفه‌ای</Badge> : null}
            </div>
          </dl>
        ) : (
          <p className="py-6 text-center text-sm text-slate-400">
            هنوز پروفایل بازار برای سازمان ساخته نشده است. برای ساخت آن «همگام‌سازی از سازمان» را بزنید.
          </p>
        )}
      </SectionCard>
    </StateBlock>
  );
}

function ListingsTab() {
  const [filters] = useState<ServiceListingQueryParams>({ pageNumber: 1, pageSize: 20 });

  const listingsQuery = useQuery({
    queryKey: ['organization', 'marketplace', 'listings', filters],
    queryFn: () => marketplaceOrganizationService.getListings(filters),
  });

  const data = listingsQuery.data;
  const rows = (data?.items ?? []) as ServiceListingDto[];

  return (
    <StateBlock
      loading={listingsQuery.isLoading}
      error={listingsQuery.error ? extractApiError(listingsQuery.error) : null}
      onRetry={() => listingsQuery.refetch()}
      empty={rows.length === 0}
      emptyText="خدمتی برای سازمان ثبت نشده است."
    >
      <SectionCard
        title="خدمات سازمان در بازار"
        actions={
          <Button variant="outline" size="sm" onClick={() => listingsQuery.refetch()}>
            <RefreshCcw className="h-4 w-4" />
            به‌روزرسانی
          </Button>
        }
      >
        <ResponsiveTable<ServiceListingDto>
          rows={rows}
          rowKey={(row) => row.id}
          columns={[
            {
              key: 'title',
              header: 'خدمت',
              primary: true,
              cell: (row) => (
                <div>
                  <p className="font-medium text-slate-800">{row.title}</p>
                  <p className="mt-0.5 text-xs text-slate-400">{row.categoryTitle}</p>
                </div>
              ),
            },
            { key: 'code', header: 'کد', cell: (row) => <span className="text-xs text-slate-500" dir="ltr">{row.code}</span> },
            {
              key: 'status',
              header: 'وضعیت',
              cell: (row) => <Badge tone={row.status === ServiceListingStatus.Published ? 'success' : 'warning'}>{ServiceListingStatusLabels[row.status]}</Badge>,
            },
          ]}
        />
      </SectionCard>
    </StateBlock>
  );
}

function RequestsTab() {
  const queryClient = useQueryClient();
  const [filters] = useState<ServiceRequestQueryParams>({ pageNumber: 1, pageSize: 20 });

  const requestsQuery = useQuery({
    queryKey: ['organization', 'marketplace', 'requests', filters],
    queryFn: () => marketplaceOrganizationService.getRequests(filters),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: MarketplaceRequestStatus }) =>
      marketplaceOrganizationService.updateRequestStatus(id, { status }),
    onSuccess: async () => {
      toast.success('وضعیت درخواست به‌روزرسانی شد.');
      await queryClient.invalidateQueries({ queryKey: ['organization', 'marketplace', 'requests'] });
    },
    onError: (error) => toast.error(extractApiError(error)),
  });

  const data = requestsQuery.data;
  const rows = (data?.items ?? []) as ServiceRequestDto[];

  return (
    <StateBlock
      loading={requestsQuery.isLoading}
      error={requestsQuery.error ? extractApiError(requestsQuery.error) : null}
      onRetry={() => requestsQuery.refetch()}
      empty={rows.length === 0}
      emptyText="درخواستی مرتبط با سازمان یافت نشد."
    >
      <SectionCard
        title="درخواست‌های بازار"
        actions={
          <Button variant="outline" size="sm" onClick={() => requestsQuery.refetch()}>
            <RefreshCcw className="h-4 w-4" />
            به‌روزرسانی
          </Button>
        }
      >
        <ResponsiveTable<ServiceRequestDto>
          rows={rows}
          rowKey={(row) => row.id}
          columns={[
            {
              key: 'title',
              header: 'درخواست',
              primary: true,
              cell: (row) => (
                <div>
                  <p className="font-medium text-slate-800">{row.title}</p>
                  <p className="mt-0.5 text-xs text-slate-400">
                    کد {row.code} · {row.categoryTitle}
                  </p>
                </div>
              ),
            },
            { key: 'seeker', header: 'متقاضی', cell: (row) => <span className="text-slate-600">{row.serviceSeekerName || '—'}</span> },
            {
              key: 'status',
              header: 'وضعیت',
              cell: (row) => <Badge tone="info">{MarketplaceRequestStatusLabels[row.status]}</Badge>,
            },
          ]}
          renderActions={(row) => (
            <select
              value={row.status}
              onChange={(event) => updateMutation.mutate({ id: row.id, status: Number(event.target.value) as MarketplaceRequestStatus })}
              disabled={updateMutation.isPending}
              className="rounded-lg border border-slate-200 px-2 py-1 text-xs text-slate-700 outline-none focus:border-teal-400"
            >
              {toMarketplaceOptions<MarketplaceRequestStatus>(MarketplaceRequestStatusLabels).map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          )}
        />
      </SectionCard>
    </StateBlock>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-slate-100 bg-slate-50/60 px-3 py-2">
      <dt className="text-xs text-slate-400">{label}</dt>
      <dd className="mt-0.5 text-sm text-slate-700">{value}</dd>
    </div>
  );
}
