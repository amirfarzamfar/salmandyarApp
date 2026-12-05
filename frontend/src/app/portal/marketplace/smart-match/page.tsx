'use client';

import { useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { toast } from 'react-hot-toast';
import { BadgeCheck, Loader2, MapPin, Search, Sparkles, Star, Users } from 'lucide-react';
import { marketplaceIntelligenceService } from '@/services/marketplace-intelligence.service';
import { marketplaceProviderService } from '@/services/marketplace-provider.service';
import type { RecommendedProviderDto } from '@/types/marketplace-intelligence';
import { Badge, SectionCard, StateBlock, extractApiError } from '@/components/multi-tenancy/MtUi';
import { OpsField, opsInputClass } from '@/components/marketplace/MarketplaceOpsKit';
import { Button } from '@/components/ui/Button';

/** نمایش مبلغ با جداکنندهٔ فارسی و واحد تومان. */
const money = (value: number) => `${value.toLocaleString('fa-IR')} تومان`;

/** نمایش امتیاز با یک رقم اعشار. */
const score = (value: number) => value.toFixed(1);

export default function PortalSmartMatchPage() {
  const [selectedRequestId, setSelectedRequestId] = useState('');
  const [manualRequestId, setManualRequestId] = useState('');

  const requestsQuery = useQuery({
    queryKey: ['portal', 'marketplace', 'smart-match', 'my-requests'],
    queryFn: () => marketplaceProviderService.getMyRequests(),
  });

  const requests = requestsQuery.data ?? [];
  const requestId = manualRequestId.trim() || selectedRequestId;

  const recommendMutation = useMutation({
    mutationFn: () => marketplaceIntelligenceService.recommendProviders({ requestId, max: 10 }),
    onError: (error) => toast.error(extractApiError(error)),
  });

  const results: RecommendedProviderDto[] = recommendMutation.data ?? [];

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 pb-8 sm:px-6">
      {/* سرصفحهٔ تیره مطابق سبک پنل پورتال */}
      <section className="rounded-[20px] bg-[#173f40] p-5 text-white sm:p-6">
        <h1 className="flex items-center gap-2 text-2xl font-black">
          <Sparkles className="h-6 w-6" />
          پیشنهاد هوشمند ارائه‌دهنده
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-7 text-white/85">
          بر اساس درخواست خدمت خود، بهترین ارائه‌دهندگان را بر پایهٔ امتیاز، اعتبار و تناسب پیشنهاد بگیرید.
        </p>
      </section>

      <SectionCard title="انتخاب درخواست خدمت" description="یکی از درخواست‌های خود را انتخاب کنید یا شناسهٔ آن را وارد نمایید.">
        <StateBlock
          loading={requestsQuery.isLoading}
          error={requestsQuery.error ? extractApiError(requestsQuery.error) : null}
          onRetry={() => requestsQuery.refetch()}
        >
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <OpsField label="درخواست‌های من">
              <select
                value={selectedRequestId}
                onChange={(e) => {
                  setSelectedRequestId(e.target.value);
                  setManualRequestId('');
                }}
                className={opsInputClass}
              >
                <option value="">انتخاب درخواست…</option>
                {requests.map((request) => (
                  <option key={request.id} value={request.id}>
                    {request.title} — {request.code}
                    {request.city ? ` (${request.city})` : ''}
                  </option>
                ))}
              </select>
            </OpsField>
            <OpsField label="یا شناسهٔ درخواست">
              <input
                value={manualRequestId}
                onChange={(e) => {
                  setManualRequestId(e.target.value);
                  setSelectedRequestId('');
                }}
                placeholder="request id"
                className={opsInputClass}
              />
            </OpsField>
          </div>
          <div className="mt-4 flex justify-end">
            <Button size="sm" onClick={() => recommendMutation.mutate()} disabled={recommendMutation.isPending || !requestId}>
              {recommendMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
              دریافت پیشنهادها
            </Button>
          </div>
        </StateBlock>
      </SectionCard>

      {recommendMutation.isPending ? (
        <StateBlock loading />
      ) : recommendMutation.isError ? (
        <StateBlock
          error={extractApiError(recommendMutation.error)}
          onRetry={() => recommendMutation.mutate()}
        />
      ) : recommendMutation.isSuccess && results.length === 0 ? (
        <StateBlock empty emptyText="برای این درخواست ارائه‌دهندهٔ مناسبی یافت نشد." />
      ) : results.length > 0 ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {results.map((provider) => (
            <ProviderCard key={provider.providerProfileId} provider={provider} />
          ))}
        </div>
      ) : null}
    </div>
  );
}

function ProviderCard({ provider }: { provider: RecommendedProviderDto }) {
  return (
    <div className="flex flex-col gap-3 rounded-3xl border border-gray-100 bg-white p-5 shadow-sm">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="truncate text-base font-black text-gray-900">{provider.displayName}</span>
            {provider.verified && (
              <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-600">
                <BadgeCheck className="h-3.5 w-3.5" />
                تأییدشده
              </span>
            )}
          </div>
          {provider.city && (
            <span className="mt-1 inline-flex items-center gap-1 text-xs text-gray-500">
              <MapPin className="h-3 w-3" />
              {provider.city}
            </span>
          )}
        </div>
        <Badge tone="info">امتیاز {score(provider.score)}</Badge>
      </div>

      <div className="flex flex-wrap items-center gap-3 text-xs text-gray-500">
        <span className="inline-flex items-center gap-1">
          <Star className="h-3.5 w-3.5 text-amber-400" />
          {score(provider.ratingAverage)} ({provider.ratingCount.toLocaleString('fa-IR')} نظر)
        </span>
        <span className="inline-flex items-center gap-1">
          <Users className="h-3.5 w-3.5" />
          {provider.completedBookings.toLocaleString('fa-IR')} خدمت انجام‌شده
        </span>
      </div>

      {provider.priceEstimate != null && (
        <p className="text-sm font-bold text-gray-800">{money(provider.priceEstimate)}</p>
      )}

      <dl className="grid grid-cols-3 gap-2 text-xs">
        <ScoreBox label="دسترسی" value={provider.availabilityScore} />
        <ScoreBox label="اعتبار" value={provider.reputationScore} />
        <ScoreBox label="تناسب" value={provider.fitScore} />
      </dl>

      {provider.reasons.length > 0 && (
        <ul className="flex flex-wrap gap-1.5">
          {provider.reasons.map((reason, index) => (
            <li
              key={`${provider.providerProfileId}-${index}`}
              className="rounded-full bg-teal-50 px-2.5 py-0.5 text-[11px] font-medium text-teal-700"
            >
              {reason}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function ScoreBox({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-lg border border-slate-100 bg-slate-50/60 px-2.5 py-1.5 text-center">
      <dt className="text-[11px] text-slate-400">{label}</dt>
      <dd className="mt-0.5 text-sm font-bold text-slate-700">{score(value)}</dd>
    </div>
  );
}
