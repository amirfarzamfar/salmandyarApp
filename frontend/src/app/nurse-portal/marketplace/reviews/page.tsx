'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-hot-toast';
import { Loader2, MessageSquareReply, RefreshCcw, Star } from 'lucide-react';
import { marketplaceOperationsService } from '@/services/marketplace-operations.service';
import { marketplaceProviderService } from '@/services/marketplace-provider.service';
import {
  MarketplaceReviewStatusLabels,
  type ProviderRatingSummaryDto,
  type ServiceReviewDto,
} from '@/types/marketplace-operations';
import { Badge, PageHeader, SectionCard, StateBlock, extractApiError } from '@/components/multi-tenancy/MtUi';
import { Button } from '@/components/ui/Button';
import { OpsField, Stars, formatDateTime, opsInputClass } from '@/components/marketplace/MarketplaceOpsKit';

export default function NurseReviewsPage() {
  const providerQuery = useQuery({
    queryKey: ['marketplace', 'ops', 'my-provider'],
    queryFn: async () => {
      try {
        return await marketplaceProviderService.getMyProvider();
      } catch {
        return null;
      }
    },
  });
  const providerId = providerQuery.data?.id;

  const reviewsQuery = useQuery({
    queryKey: ['marketplace', 'ops', 'provider-reviews', providerId],
    queryFn: () => marketplaceOperationsService.getProviderReviews(providerId as string),
    enabled: Boolean(providerId),
  });

  const summaryQuery = useQuery({
    queryKey: ['marketplace', 'ops', 'provider-review-summary', providerId],
    queryFn: () => marketplaceOperationsService.getProviderReviewSummary(providerId as string),
    enabled: Boolean(providerId),
  });

  const reviews = reviewsQuery.data ?? [];

  return (
    <div className="space-y-5">
      <PageHeader
        icon={Star}
        title="نظرات و امتیازهای من"
        description="نظرات ثبت‌شده برای خدمات شما، خلاصهٔ امتیاز و امکان پاسخ به نظرات."
        actions={
          <Button variant="outline" size="sm" onClick={() => reviewsQuery.refetch()} disabled={!providerId}>
            <RefreshCcw className="h-4 w-4" />
            به‌روزرسانی
          </Button>
        }
      />

      {!providerId && !providerQuery.isLoading && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-700">
          ابتدا پروفایل بازار ارائه‌دهنده را تکمیل کنید تا نظرات نمایش داده شوند.
        </div>
      )}

      {providerId && (
        <SummaryCard loading={summaryQuery.isLoading} summary={summaryQuery.data} />
      )}

      {providerId && (
        <StateBlock
          loading={reviewsQuery.isLoading}
          error={reviewsQuery.error ? extractApiError(reviewsQuery.error) : null}
          onRetry={() => reviewsQuery.refetch()}
          empty={reviews.length === 0}
          emptyText="هنوز نظری برای خدمات شما ثبت نشده است."
        >
          <div className="space-y-3">
            {reviews.map((review) => (
              <ReviewCard key={review.id} review={review} />
            ))}
          </div>
        </StateBlock>
      )}
    </div>
  );
}

function SummaryCard({ loading, summary }: { loading: boolean; summary?: ProviderRatingSummaryDto }) {
  if (loading) {
    return (
      <SectionCard title="خلاصهٔ امتیاز">
        <div className="flex items-center gap-2 text-sm text-slate-400">
          <Loader2 className="h-4 w-4 animate-spin" /> در حال بارگذاری…
        </div>
      </SectionCard>
    );
  }
  if (!summary) return null;

  const rows: { label: string; value: number }[] = [
    { label: 'امتیاز کلی', value: summary.overallAverage },
    { label: 'وقت‌شناسی', value: summary.punctualityAverage },
    { label: 'حرفه‌ای‌بودن', value: summary.professionalismAverage },
    { label: 'کیفیت', value: summary.qualityAverage },
    { label: 'تعهد', value: summary.commitmentAverage },
    { label: 'ارتباط', value: summary.communicationAverage },
  ];

  return (
    <SectionCard title="خلاصهٔ امتیاز" description={`بر اساس ${summary.reviewCount} نظر`}>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {rows.map((row) => (
          <div key={row.label} className="rounded-lg border border-slate-100 bg-slate-50/60 px-3 py-2">
            <p className="text-xs text-slate-400">{row.label}</p>
            <div className="mt-1 flex items-center gap-2">
              <span className="text-sm font-semibold text-slate-700">{row.value}</span>
              <Stars value={Math.round(row.value)} readOnly size={12} />
            </div>
          </div>
        ))}
      </div>
    </SectionCard>
  );
}

function ReviewCard({ review }: { review: ServiceReviewDto }) {
  const queryClient = useQueryClient();
  const [reply, setReply] = useState('');

  const replyMutation = useMutation({
    mutationFn: () => marketplaceOperationsService.replyToReview(review.id, reply.trim()),
    onSuccess: async () => {
      toast.success('پاسخ ثبت شد.');
      setReply('');
      await queryClient.invalidateQueries({ queryKey: ['marketplace', 'ops', 'provider-reviews'] });
    },
    onError: (error) => toast.error(extractApiError(error)),
  });

  return (
    <SectionCard>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-slate-800">{review.reviewerName || 'کاربر'}</p>
          <p className="mt-0.5 text-xs text-slate-400">
            کد رزرو {review.bookingCode} · {formatDateTime(review.createdAt)}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Stars value={review.overallRating} readOnly size={16} />
          <Badge tone="info">{MarketplaceReviewStatusLabels[review.status]}</Badge>
        </div>
      </div>

      {review.comment && <p className="mt-3 text-sm text-slate-600">{review.comment}</p>}

      {review.providerReply ? (
        <p className="mt-3 rounded-lg bg-teal-50 px-3 py-2 text-xs text-teal-700">
          پاسخ شما: {review.providerReply}
        </p>
      ) : (
        <div className="mt-3 space-y-2">
          <OpsField label="پاسخ شما">
            <textarea
              rows={2}
              value={reply}
              onChange={(e) => setReply(e.target.value)}
              className={opsInputClass}
            />
          </OpsField>
          <div className="flex justify-end">
            <Button
              size="sm"
              onClick={() => replyMutation.mutate()}
              disabled={replyMutation.isPending || !reply.trim()}
            >
              {replyMutation.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <MessageSquareReply className="h-4 w-4" />
              )}
              ثبت پاسخ
            </Button>
          </div>
        </div>
      )}
    </SectionCard>
  );
}
