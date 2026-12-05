'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-hot-toast';
import { BadgeCheck, FileText, Loader2, RefreshCcw, ShieldCheck, Store, X } from 'lucide-react';
import { marketplaceAdminService } from '@/services/marketplace-admin.service';
import {
  MarketplaceProviderKindLabels,
  MarketplaceProviderStatus,
  MarketplaceProviderStatusLabels,
  ProviderDocumentStatusLabels,
  ProviderVerificationLevelLabels,
  ProviderVerificationStatus,
  ProviderVerificationStatusLabels,
  toMarketplaceOptions,
  type MarketplaceProviderDetailDto,
  type MarketplaceProviderDto,
  type MarketplaceProviderQueryParams,
  type ProviderVerificationDto,
} from '@/types/marketplace';
import { Badge, EmptyState, PageHeader, ResponsiveTable, SectionCard, StateBlock, extractApiError } from '@/components/multi-tenancy/MtUi';
import { Button } from '@/components/ui/Button';

const statusTone = (status: MarketplaceProviderStatus) => {
  switch (status) {
    case MarketplaceProviderStatus.Verified:
      return 'success' as const;
    case MarketplaceProviderStatus.PendingReview:
      return 'warning' as const;
    case MarketplaceProviderStatus.Rejected:
    case MarketplaceProviderStatus.Suspended:
      return 'danger' as const;
    default:
      return 'muted' as const;
  }
};

export default function AdminMarketplaceProvidersPage() {
  const queryClient = useQueryClient();
  const [filters, setFilters] = useState<MarketplaceProviderQueryParams>({ pageNumber: 1, pageSize: 20 });
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const providersQuery = useQuery({
    queryKey: ['admin', 'marketplace', 'providers', filters],
    queryFn: () => marketplaceAdminService.getProviders(filters),
  });

  const detailQuery = useQuery({
    queryKey: ['admin', 'marketplace', 'provider', selectedId],
    queryFn: () => marketplaceAdminService.getProvider(selectedId as string),
    enabled: !!selectedId,
  });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['admin', 'marketplace', 'providers'] });
    if (selectedId) queryClient.invalidateQueries({ queryKey: ['admin', 'marketplace', 'provider', selectedId] });
  };

  const data = providersQuery.data;
  const rows = (data?.items ?? []) as MarketplaceProviderDto[];

  return (
    <div className="mx-auto max-w-6xl px-4 py-6">
      <PageHeader
        icon={ShieldCheck}
        title="بازار خدمات — ارائه‌دهندگان"
        description="بررسی، تأیید یا رد پروفایل و سطوح اعتبارسنجی ارائه‌دهندگان"
        actions={
          <Button variant="outline" size="sm" onClick={() => providersQuery.refetch()}>
            <RefreshCcw className="h-4 w-4" />
            به‌روزرسانی
          </Button>
        }
      />

      <SectionCard className="mb-6">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-slate-500">جست‌وجو</span>
            <input
              value={filters.search ?? ''}
              onChange={(event) => setFilters({ ...filters, search: event.target.value || undefined, pageNumber: 1 })}
              placeholder="نام، شهر یا تلفن"
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-800 outline-none focus:border-teal-400"
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-slate-500">وضعیت</span>
            <select
              value={filters.status ?? ''}
              onChange={(event) =>
                setFilters({
                  ...filters,
                  status: event.target.value ? (Number(event.target.value) as MarketplaceProviderStatus) : undefined,
                  pageNumber: 1,
                })
              }
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-800 outline-none focus:border-teal-400"
            >
              <option value="">همه</option>
              {toMarketplaceOptions<MarketplaceProviderStatus>(MarketplaceProviderStatusLabels).map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-slate-500">نوع</span>
            <select
              value={filters.kind ?? ''}
              onChange={(event) =>
                setFilters({
                  ...filters,
                  kind: event.target.value ? (Number(event.target.value) as MarketplaceProviderQueryParams['kind']) : undefined,
                  pageNumber: 1,
                })
              }
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-800 outline-none focus:border-teal-400"
            >
              <option value="">همه</option>
              {Object.entries(MarketplaceProviderKindLabels).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
        </div>
      </SectionCard>

      <StateBlock
        loading={providersQuery.isLoading}
        error={providersQuery.error ? extractApiError(providersQuery.error) : null}
        onRetry={() => providersQuery.refetch()}
        empty={rows.length === 0}
        emptyText="ارائه‌دهنده‌ای یافت نشد."
      >
        <SectionCard>
          <ResponsiveTable<MarketplaceProviderDto>
            rows={rows}
            rowKey={(row) => row.id}
            columns={[
              { key: 'name', header: 'نام نمایشی', primary: true, cell: (row) => <span className="font-medium text-slate-800">{row.displayName}</span> },
              { key: 'kind', header: 'نوع', cell: (row) => <span className="text-slate-600">{MarketplaceProviderKindLabels[row.kind]}</span> },
              { key: 'city', header: 'شهر', cell: (row) => <span className="text-slate-600">{row.city || '—'}</span> },
              {
                key: 'status',
                header: 'وضعیت',
                cell: (row) => <Badge tone={statusTone(row.status)}>{MarketplaceProviderStatusLabels[row.status]}</Badge>,
              },
              {
                key: 'verified',
                header: 'اعتبارسنجی',
                cell: (row) => (
                  <div className="flex flex-wrap gap-1">
                    {row.identityVerified ? <Badge tone="success">هویت</Badge> : null}
                    {row.professionalVerified ? <Badge tone="info">حرفه‌ای</Badge> : null}
                    {!row.identityVerified && !row.professionalVerified ? <span className="text-slate-400">—</span> : null}
                  </div>
                ),
              },
            ]}
            renderActions={(row) => (
              <Button variant="outline" size="sm" onClick={() => setSelectedId(row.id)}>
                بررسی
              </Button>
            )}
          />
          <Pagination
            pageNumber={data?.pageNumber ?? 1}
            totalPages={data?.totalPages ?? 1}
            totalCount={data?.totalCount ?? 0}
            onChange={(page) => setFilters({ ...filters, pageNumber: page })}
          />
        </SectionCard>
      </StateBlock>

      {selectedId && (
        <ProviderDetailPanel
          detail={detailQuery.data ?? null}
          loading={detailQuery.isLoading}
          error={detailQuery.error ? extractApiError(detailQuery.error) : null}
          onClose={() => setSelectedId(null)}
          onChanged={invalidate}
        />
      )}
    </div>
  );
}

function ProviderDetailPanel({
  detail,
  loading,
  error,
  onClose,
  onChanged,
}: {
  detail: MarketplaceProviderDetailDto | null;
  loading: boolean;
  error: string | null;
  onClose: () => void;
  onChanged: () => void;
}) {
  const [statusForm, setStatusForm] = useState<{ status: MarketplaceProviderStatus; note: string }>({
    status: MarketplaceProviderStatus.Verified,
    note: '',
  });

  const statusMutation = useMutation({
    mutationFn: () => marketplaceAdminService.updateProviderStatus(detail?.id as string, { status: statusForm.status, note: statusForm.note || null }),
    onSuccess: () => {
      toast.success('وضعیت ارائه‌دهنده ثبت شد.');
      onChanged();
    },
    onError: (err) => toast.error(extractApiError(err)),
  });

  return (
    <div className="fixed inset-0 z-50 flex justify-start bg-slate-950/40 backdrop-blur-sm">
      <button type="button" aria-label="بستن" className="flex-1" onClick={onClose} />
      <div className="h-full w-full max-w-xl overflow-y-auto bg-slate-50 p-5" dir="rtl">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-lg font-bold text-slate-800">
            <Store className="h-5 w-5 text-teal-600" />
            جزئیات ارائه‌دهنده
          </h2>
          <button type="button" onClick={onClose} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-200">
            <X className="h-5 w-5" />
          </button>
        </div>

        <StateBlock loading={loading} error={error} empty={!loading && !detail} emptyText="اطلاعاتی یافت نشد.">
          {detail ? (
            <div className="space-y-5">
              <SectionCard title={detail.displayName} description={MarketplaceProviderKindLabels[detail.kind]}>
                <dl className="grid grid-cols-2 gap-3 text-sm">
                  <Info label="وضعیت" value={MarketplaceProviderStatusLabels[detail.status]} />
                  <Info label="شهر" value={detail.city || '—'} />
                  <Info label="استان" value={detail.province || '—'} />
                  <Info label="تلفن" value={detail.contactPhone || '—'} />
                  <Info label="امتیاز" value={detail.ratingCount > 0 ? `${detail.ratingAverage.toFixed(1)} (${detail.ratingCount})` : '—'} />
                  <Info label="خدمات منتشرشده" value={String(detail.publishedListingCount)} />
                </dl>
                {detail.bio ? <p className="mt-3 text-sm leading-6 text-slate-600">{detail.bio}</p> : null}
                {detail.reviewNote ? (
                  <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">یادداشت بازبینی: {detail.reviewNote}</p>
                ) : null}
              </SectionCard>

              <SectionCard title="تغییر وضعیت پروفایل">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
                  <label className="block flex-1">
                    <span className="mb-1 block text-xs font-medium text-slate-500">وضعیت جدید</span>
                    <select
                      value={statusForm.status}
                      onChange={(event) => setStatusForm({ ...statusForm, status: Number(event.target.value) as MarketplaceProviderStatus })}
                      className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-800 outline-none focus:border-teal-400"
                    >
                      {toMarketplaceOptions<MarketplaceProviderStatus>(MarketplaceProviderStatusLabels).map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="block flex-1">
                    <span className="mb-1 block text-xs font-medium text-slate-500">یادداشت</span>
                    <input
                      value={statusForm.note}
                      onChange={(event) => setStatusForm({ ...statusForm, note: event.target.value })}
                      className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-800 outline-none focus:border-teal-400"
                    />
                  </label>
                  <Button variant="primary" onClick={() => statusMutation.mutate()} disabled={statusMutation.isPending}>
                    {statusMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                    ثبت
                  </Button>
                </div>
              </SectionCard>

              <SectionCard title="سطوح اعتبارسنجی">
                <div className="space-y-3">
                  {detail.verifications.length === 0 ? (
                    <EmptyState text="سطوح اعتبارسنجی ثبت نشده است." icon={BadgeCheck} />
                  ) : (
                    detail.verifications.map((verification) => (
                      <VerificationRow
                        key={verification.id}
                        providerId={detail.id}
                        verification={verification}
                        onChanged={onChanged}
                      />
                    ))
                  )}
                </div>
              </SectionCard>
            </div>
          ) : null}
        </StateBlock>
      </div>
    </div>
  );
}

function VerificationRow({
  providerId,
  verification,
  onChanged,
}: {
  providerId: string;
  verification: ProviderVerificationDto;
  onChanged: () => void;
}) {
  const [status, setStatus] = useState<ProviderVerificationStatus>(verification.status);
  const [note, setNote] = useState('');

  const reviewMutation = useMutation({
    mutationFn: () => marketplaceAdminService.reviewVerification(providerId, verification.level, { status, note: note || null }),
    onSuccess: () => {
      toast.success('بازبینی ثبت شد.');
      setNote('');
      onChanged();
    },
    onError: (err) => toast.error(extractApiError(err)),
  });

  return (
    <div className="rounded-xl border border-slate-200 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-medium text-slate-800">{ProviderVerificationLevelLabels[verification.level]}</span>
        <Badge tone={verification.status === ProviderVerificationStatus.Verified ? 'success' : 'warning'}>
          {ProviderVerificationStatusLabels[verification.status]}
        </Badge>
      </div>

      {verification.documents.length > 0 ? (
        <ul className="mt-2 space-y-1 border-t border-slate-100 pt-2">
          {verification.documents.map((doc) => (
            <li key={doc.id} className="flex items-center justify-between gap-2 text-xs text-slate-600">
              <span className="flex items-center gap-1">
                <FileText className="h-3.5 w-3.5 text-slate-400" />
                {doc.documentType} — {doc.fileName}
              </span>
              <Badge tone="muted">{ProviderDocumentStatusLabels[doc.status]}</Badge>
            </li>
          ))}
        </ul>
      ) : null}

      <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-end">
        <label className="block flex-1">
          <span className="mb-1 block text-xs font-medium text-slate-500">نتیجهٔ بازبینی</span>
          <select
            value={status}
            onChange={(event) => setStatus(Number(event.target.value) as ProviderVerificationStatus)}
            className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-800 outline-none focus:border-teal-400"
          >
            {toMarketplaceOptions<ProviderVerificationStatus>(ProviderVerificationStatusLabels).map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
        <label className="block flex-1">
          <span className="mb-1 block text-xs font-medium text-slate-500">یادداشت</span>
          <input
            value={note}
            onChange={(event) => setNote(event.target.value)}
            className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-800 outline-none focus:border-teal-400"
          />
        </label>
        <Button variant="secondary" onClick={() => reviewMutation.mutate()} disabled={reviewMutation.isPending}>
          {reviewMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
          ثبت بازبینی
        </Button>
      </div>
    </div>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs text-slate-400">{label}</dt>
      <dd className="mt-0.5 text-slate-700">{value}</dd>
    </div>
  );
}

function Pagination({
  pageNumber,
  totalPages,
  totalCount,
  onChange,
}: {
  pageNumber: number;
  totalPages: number;
  totalCount: number;
  onChange: (page: number) => void;
}) {
  if (totalPages <= 1) {
    return <p className="mt-3 text-center text-xs text-slate-400">{totalCount} مورد</p>;
  }
  return (
    <div className="mt-4 flex items-center justify-between gap-2">
      <span className="text-xs text-slate-400">
        صفحهٔ {pageNumber} از {totalPages} — {totalCount} مورد
      </span>
      <div className="flex gap-2">
        <Button variant="ghost" size="sm" onClick={() => onChange(pageNumber - 1)} disabled={pageNumber <= 1}>
          قبلی
        </Button>
        <Button variant="ghost" size="sm" onClick={() => onChange(pageNumber + 1)} disabled={pageNumber >= totalPages}>
          بعدی
        </Button>
      </div>
    </div>
  );
}
