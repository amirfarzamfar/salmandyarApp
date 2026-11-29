'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-hot-toast';
import Swal from 'sweetalert2';
import { CheckCircle2, Layers, RefreshCcw, Send, X } from 'lucide-react';
import { tenantSubscriptionService } from '@/services/multi-tenancy';
import {
  SUBSCRIPTION_REQUEST_STATUS_TITLES,
  SubscriptionRequestStatus,
  type SubscriptionPlanDto,
  type SubscriptionRequestDto,
} from '@/types/multi-tenancy';
import {
  Badge,
  PageHeader,
  SectionCard,
  StateBlock,
  extractApiError,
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

const requestStatusTone: Record<number, 'success' | 'warning' | 'danger' | 'muted'> = {
  [SubscriptionRequestStatus.Pending]: 'warning',
  [SubscriptionRequestStatus.Approved]: 'success',
  [SubscriptionRequestStatus.Rejected]: 'danger',
  [SubscriptionRequestStatus.Cancelled]: 'muted',
};

function limitLabel(value: number) {
  return value < 0 ? 'بی‌نهایت' : numberFormat.format(value);
}

export default function OrganizationPlansPage() {
  const queryClient = useQueryClient();
  const [requestPlan, setRequestPlan] = useState<SubscriptionPlanDto | null>(null);
  const [note, setNote] = useState('');

  const plansQuery = useQuery({
    queryKey: ['organization', 'subscription-plans'],
    queryFn: () => tenantSubscriptionService.getRequestablePlans(),
  });

  const requestsQuery = useQuery({
    queryKey: ['organization', 'subscription-requests'],
    queryFn: () => tenantSubscriptionService.getRequests({ pageNumber: 1, pageSize: 50 }),
  });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['organization', 'subscription-requests'] });
    queryClient.invalidateQueries({ queryKey: ['organization', 'subscription-plans'] });
  };

  const createRequestMutation = useMutation({
    mutationFn: async () => {
      if (!requestPlan) throw new Error('پلن انتخاب نشده است.');
      return tenantSubscriptionService.create({ subscriptionPlanId: requestPlan.id, note: note.trim() || null });
    },
    onSuccess: async () => {
      toast.success('درخواست اشتراک ثبت شد. پس از بررسی توسط مدیر پلتفرم، نتیجه اعلام می‌شود.');
      setRequestPlan(null);
      setNote('');
      await invalidate();
    },
    onError: (error) => toast.error(extractApiError(error)),
  });

  const cancelRequestMutation = useMutation({
    mutationFn: (request: SubscriptionRequestDto) => tenantSubscriptionService.cancel(request.id),
    onSuccess: async () => {
      toast.success('درخواست لغو شد.');
      await invalidate();
    },
    onError: (error) => toast.error(extractApiError(error)),
  });

  const confirmCancel = async (request: SubscriptionRequestDto) => {
    const result = await Swal.fire({
      title: 'لغو درخواست',
      text: `آیا از لغو درخواست پلن «${request.planName}» مطمئن هستید؟`,
      icon: 'question',
      showCancelButton: true,
      confirmButtonText: 'لغو درخواست',
      cancelButtonText: 'انصراف',
      confirmButtonColor: '#dc2626',
    });
    if (result.isConfirmed) cancelRequestMutation.mutate(request);
  };

  const plans = plansQuery.data ?? [];
  const requests = requestsQuery.data?.items ?? [];

  return (
    <div className="mx-auto max-w-6xl px-4 py-6">
      <PageHeader
        icon={Layers}
        title="پلن‌های اشتراک"
        description="پلن‌های قابل درخواست را مشاهده کنید و درخواست اشتراک خود را ثبت کنید"
        actions={
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              plansQuery.refetch();
              requestsQuery.refetch();
            }}
          >
            <RefreshCcw className="h-4 w-4" />
            به‌روزرسانی
          </Button>
        }
      />

      <SectionCard
        title="پلن‌های قابل درخواست"
        description="برای تخصیص اشتراک، پلن مورد نظر را انتخاب و درخواست ثبت کنید"
        className="mb-6"
      >
        <StateBlock
          loading={plansQuery.isLoading}
          error={plansQuery.error ? extractApiError(plansQuery.error) : null}
          onRetry={() => plansQuery.refetch()}
          empty={plans.length === 0}
          emptyText="در حال حاضر پلنی برای درخواست در دسترس نیست."
        >
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {plans.map((plan) => (
              <div
                key={plan.id}
                className="flex flex-col rounded-2xl border border-slate-200 p-4 transition-shadow hover:shadow-md"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="font-semibold text-slate-800">{plan.name}</h3>
                    <p className="text-xs text-slate-400">{plan.code}</p>
                  </div>
                  <Badge tone="info">{plan.billingPeriodTitle}</Badge>
                </div>

                {plan.description ? (
                  <p className="mt-2 line-clamp-2 text-xs text-slate-500">{plan.description}</p>
                ) : null}

                <p className="mt-3 text-lg font-bold text-teal-700">
                  {numberFormat.format(plan.price)}
                  <span className="mr-1 text-xs font-normal text-slate-400">/ {plan.billingPeriodTitle}</span>
                </p>

                <ul className="mt-3 space-y-1 text-xs text-slate-600">
                  <li className="flex items-center gap-1.5">
                    <CheckCircle2 className="h-3.5 w-3.5 text-teal-500" />
                    بیماران: {limitLabel(plan.maxPatients)}
                  </li>
                  <li className="flex items-center gap-1.5">
                    <CheckCircle2 className="h-3.5 w-3.5 text-teal-500" />
                    پرسنل: {limitLabel(plan.maxEmployees)}
                  </li>
                  <li className="flex items-center gap-1.5">
                    <CheckCircle2 className="h-3.5 w-3.5 text-teal-500" />
                    مدیران: {limitLabel(plan.maxManagers)}
                  </li>
                  <li className="flex items-center gap-1.5">
                    <CheckCircle2 className="h-3.5 w-3.5 text-teal-500" />
                    فضای ذخیره: {numberFormat.format(plan.maxStorageMb)} مگابایت
                  </li>
                  {plan.trialDays > 0 ? (
                    <li className="flex items-center gap-1.5">
                      <CheckCircle2 className="h-3.5 w-3.5 text-teal-500" />
                      دوره آزمایشی: {numberFormat.format(plan.trialDays)} روز
                    </li>
                  ) : null}
                </ul>

                {plan.featureHighlights ? (
                  <p className="mt-3 rounded-lg bg-slate-50 px-3 py-2 text-[11px] leading-5 text-slate-600">
                    {plan.featureHighlights}
                  </p>
                ) : null}

                <div className="mt-auto pt-4">
                  <Button className="w-full" size="sm" onClick={() => setRequestPlan(plan)}>
                    <Send className="h-4 w-4" />
                    درخواست اشتراک
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </StateBlock>
      </SectionCard>

      <SectionCard title="درخواست‌های من" description={`${numberFormat.format(requestsQuery.data?.totalCount ?? 0)} درخواست`}>
        <StateBlock
          loading={requestsQuery.isLoading}
          error={requestsQuery.error ? extractApiError(requestsQuery.error) : null}
          onRetry={() => requestsQuery.refetch()}
          empty={requests.length === 0}
          emptyText="درخواستی ثبت نکرده‌اید."
        >
          <div className="space-y-2">
            {requests.map((request) => (
              <div
                key={request.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-100 bg-slate-50 px-3.5 py-3"
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium text-slate-800">{request.planName}</p>
                  <p className="mt-0.5 text-[11px] text-slate-400">
                    تاریخ درخواست:{' '}
                    {new Date(request.createdAt).toLocaleDateString('fa-IR')}
                    {request.note ? ` — ${request.note}` : ''}
                  </p>
                  {request.reviewNote ? (
                    <p className="mt-0.5 text-[11px] text-slate-500">یادداشت بررسی: {request.reviewNote}</p>
                  ) : null}
                </div>
                <div className="flex items-center gap-2">
                  <Badge tone={requestStatusTone[request.status] ?? 'muted'}>
                    {request.statusTitle || SUBSCRIPTION_REQUEST_STATUS_TITLES[request.status]}
                  </Badge>
                  {request.status === SubscriptionRequestStatus.Pending ? (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="text-rose-600 hover:bg-rose-50"
                      disabled={cancelRequestMutation.isPending}
                      onClick={() => confirmCancel(request)}
                    >
                      <X className="h-3.5 w-3.5" />
                      لغو
                    </Button>
                  ) : null}
                </div>
              </div>
            ))}
          </div>
        </StateBlock>
      </SectionCard>

      <Dialog open={!!requestPlan} onOpenChange={(open) => !open && setRequestPlan(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-teal-50 text-teal-600">
                <Send className="h-4 w-4" />
              </span>
              درخواست اشتراک
            </DialogTitle>
            <DialogDescription>
              درخواست فعال‌سازی پلن
              {requestPlan ? <span className="font-semibold text-slate-600"> «{requestPlan.name}»</span> : null} برای
              سازمان شما ثبت می‌شود.
            </DialogDescription>
          </DialogHeader>

          <label className="text-sm">
            توضیحات (اختیاری)
            <textarea
              className={inputClass}
              rows={3}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="در صورت نیاز توضیح یا درخواست خاصی را وارد کنید…"
            />
          </label>

          <DialogFooter>
            <Button variant="ghost" onClick={() => setRequestPlan(null)} disabled={createRequestMutation.isPending}>
              انصراف
            </Button>
            <Button onClick={() => createRequestMutation.mutate()} disabled={createRequestMutation.isPending}>
              {createRequestMutation.isPending ? 'در حال ثبت…' : 'ثبت درخواست'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
