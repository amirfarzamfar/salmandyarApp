'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-hot-toast';
import { CheckCircle2, ClipboardList, RefreshCcw, XCircle } from 'lucide-react';
import { organizationService, subscriptionRequestService } from '@/services/multi-tenancy';
import {
  SUBSCRIPTION_REQUEST_STATUS_TITLES,
  SubscriptionRequestStatus,
  type SubscriptionRequestDto,
} from '@/types/multi-tenancy';
import {
  Badge,
  PageHeader,
  ResponsiveTable,
  SectionCard,
  StateBlock,
  extractApiError,
  type DataColumn,
} from '@/components/multi-tenancy/MtUi';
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

const statusTone: Record<number, 'success' | 'warning' | 'danger' | 'muted'> = {
  [SubscriptionRequestStatus.Pending]: 'warning',
  [SubscriptionRequestStatus.Approved]: 'success',
  [SubscriptionRequestStatus.Rejected]: 'danger',
  [SubscriptionRequestStatus.Cancelled]: 'muted',
};

export default function PlatformSubscriptionRequestsPage() {
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState('');
  const [organizationId, setOrganizationId] = useState('');
  const [review, setReview] = useState<{ request: SubscriptionRequestDto; mode: 'approve' | 'reject' } | null>(null);
  const [reviewNote, setReviewNote] = useState('');
  const [startWithTrial, setStartWithTrial] = useState(false);

  const orgsQuery = useQuery({
    queryKey: ['platform', 'organizations', 'lookup'],
    queryFn: () => organizationService.getLookup(),
  });

  const requestsQuery = useQuery({
    queryKey: ['platform', 'subscription-requests', page, status, organizationId],
    queryFn: () =>
      subscriptionRequestService.getAll({
        pageNumber: page,
        pageSize: 20,
        status: status ? (Number(status) as SubscriptionRequestStatus) : undefined,
        organizationId: organizationId ? Number(organizationId) : undefined,
      }),
  });

  const reviewMutation = useMutation({
    mutationFn: async () => {
      if (!review) throw new Error('درخواست انتخاب نشده است.');
      const dto = {
        reviewNote: reviewNote.trim() || null,
        activateSubscription: review.mode === 'approve',
        startWithTrial,
      };
      return review.mode === 'approve'
        ? subscriptionRequestService.approve(review.request.id, dto)
        : subscriptionRequestService.reject(review.request.id, dto);
    },
    onSuccess: async (_result, _vars) => {
      toast.success(review?.mode === 'approve' ? 'درخواست تأیید شد.' : 'درخواست رد شد.');
      setReview(null);
      setReviewNote('');
      setStartWithTrial(false);
      await queryClient.invalidateQueries({ queryKey: ['platform', 'subscription-requests'] });
      await queryClient.invalidateQueries({ queryKey: ['platform', 'organizations'] });
    },
    onError: (error) => toast.error(extractApiError(error)),
  });

  const openReview = (request: SubscriptionRequestDto, mode: 'approve' | 'reject') => {
    setReviewNote('');
    setStartWithTrial(false);
    setReview({ request, mode });
  };

  const items = requestsQuery.data?.items ?? [];

  const columns: DataColumn<SubscriptionRequestDto>[] = [
    {
      key: 'organization',
      header: 'سازمان',
      primary: true,
      cell: (request) => (
        <div>
          <span className="font-semibold text-slate-800">{request.organizationName}</span>
          <div className="mt-0.5 text-[11px] text-slate-400">{request.requestedByName ?? '—'}</div>
        </div>
      ),
    },
    {
      key: 'plan',
      header: 'پلن درخواستی',
      cell: (request) => <span className="text-slate-600">{request.planName}</span>,
    },
    {
      key: 'note',
      header: 'توضیحات',
      mobileHidden: true,
      cell: (request) => <span className="text-xs text-slate-500">{request.note ?? '—'}</span>,
    },
    {
      key: 'status',
      header: 'وضعیت',
      cell: (request) => (
        <Badge tone={statusTone[request.status] ?? 'muted'}>
          {request.statusTitle || SUBSCRIPTION_REQUEST_STATUS_TITLES[request.status]}
        </Badge>
      ),
    },
    {
      key: 'createdAt',
      header: 'تاریخ درخواست',
      mobileHidden: true,
      cell: (request) => (
        <span className="text-xs text-slate-500">
          {new Date(request.createdAt).toLocaleDateString('fa-IR')}
        </span>
      ),
    },
  ];

  return (
    <div className="mx-auto max-w-6xl px-4 py-6">
      <PageHeader
        icon={ClipboardList}
        title="درخواست‌های اشتراک"
        description="بررسی و تأیید/رد درخواست‌های اشتراک ثبت‌شده توسط سازمان‌ها"
        actions={
          <Button variant="outline" size="sm" onClick={() => requestsQuery.refetch()}>
            <RefreshCcw className="h-4 w-4" />
            به‌روزرسانی
          </Button>
        }
      />

      <SectionCard className="mb-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <select
            className={inputClass}
            value={organizationId}
            onChange={(e) => {
              setOrganizationId(e.target.value);
              setPage(1);
            }}
          >
            <option value="">همه سازمان‌ها</option>
            {(orgsQuery.data ?? []).map((org) => (
              <option key={org.id} value={org.id}>
                {org.name}
              </option>
            ))}
          </select>
          <select
            className={inputClass}
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
          >
            <option value="">همه وضعیت‌ها</option>
            {Object.entries(SUBSCRIPTION_REQUEST_STATUS_TITLES).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </div>
      </SectionCard>

      <SectionCard
        title="فهرست درخواست‌ها"
        description={`${numberFormat.format(requestsQuery.data?.totalCount ?? 0)} درخواست`}
      >
        <StateBlock
          loading={requestsQuery.isLoading}
          error={requestsQuery.error ? extractApiError(requestsQuery.error) : null}
          onRetry={() => requestsQuery.refetch()}
          empty={items.length === 0}
          emptyText="درخواستی یافت نشد."
        >
          <ResponsiveTable
            columns={columns}
            rows={items}
            rowKey={(request) => request.id}
            emptyText="درخواستی یافت نشد."
            renderActions={(request) =>
              request.status === SubscriptionRequestStatus.Pending ? (
                <>
                  <Button variant="primary" size="sm" onClick={() => openReview(request, 'approve')}>
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    تأیید
                  </Button>
                  <Button variant="ghost" size="sm" className="text-rose-600 hover:bg-rose-50" onClick={() => openReview(request, 'reject')}>
                    <XCircle className="h-3.5 w-3.5" />
                    رد
                  </Button>
                </>
              ) : (
                <span className="text-xs text-slate-400">بررسی‌شده</span>
              )
            }
          />

          {requestsQuery.data && requestsQuery.data.totalPages > 1 ? (
            <div className="mt-4 flex items-center justify-center gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={!requestsQuery.data.hasPreviousPage}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                قبلی
              </Button>
              <span className="text-xs text-slate-500">
                صفحه {numberFormat.format(requestsQuery.data.pageNumber)} از{' '}
                {numberFormat.format(requestsQuery.data.totalPages)}
              </span>
              <Button
                variant="outline"
                size="sm"
                disabled={!requestsQuery.data.hasNextPage}
                onClick={() => setPage((p) => p + 1)}
              >
                بعدی
              </Button>
            </div>
          ) : null}
        </StateBlock>
      </SectionCard>

      <Dialog open={!!review} onOpenChange={(open) => !open && setReview(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <span
                className={`inline-flex h-8 w-8 items-center justify-center rounded-lg ${
                  review?.mode === 'approve' ? 'bg-emerald-50 text-emerald-600' : 'bg-rose-50 text-rose-600'
                }`}
              >
                {review?.mode === 'approve' ? (
                  <CheckCircle2 className="h-4 w-4" />
                ) : (
                  <XCircle className="h-4 w-4" />
                )}
              </span>
              {review?.mode === 'approve' ? 'تأیید درخواست اشتراک' : 'رد درخواست اشتراک'}
            </DialogTitle>
            <DialogDescription>
              {review ? (
                <>
                  درخواست پلن <span className="font-semibold text-slate-600">«{review.request.planName}»</span> برای
                  سازمان <span className="font-semibold text-slate-600">«{review.request.organizationName}»</span>
                </>
              ) : null}
            </DialogDescription>
          </DialogHeader>

          {review?.mode === 'approve' ? (
            <label className="flex items-center gap-2 rounded-xl border border-teal-100 bg-teal-50/50 p-3 text-sm text-teal-800">
              <input
                type="checkbox"
                checked={startWithTrial}
                onChange={(e) => setStartWithTrial(e.target.checked)}
              />
              فعال‌سازی اشتراک به‌صورت دوره آزمایشی
            </label>
          ) : null}

          <label className="text-sm">
            یادداشت بررسی (اختیاری)
            <textarea
              className={inputClass}
              rows={3}
              value={reviewNote}
              onChange={(e) => setReviewNote(e.target.value)}
              placeholder="در صورت نیاز دلیل یا توضیحی برای سازمان ثبت کنید…"
            />
          </label>

          <DialogFooter>
            <Button variant="ghost" onClick={() => setReview(null)} disabled={reviewMutation.isPending}>
              انصراف
            </Button>
            <Button
              variant={review?.mode === 'approve' ? 'primary' : 'danger'}
              onClick={() => reviewMutation.mutate()}
              disabled={reviewMutation.isPending}
            >
              {reviewMutation.isPending
                ? 'در حال ثبت…'
                : review?.mode === 'approve'
                  ? 'تأیید و فعال‌سازی'
                  : 'رد درخواست'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
