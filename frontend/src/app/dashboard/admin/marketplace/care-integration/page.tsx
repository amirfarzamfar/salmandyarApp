'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-hot-toast';
import { CheckCircle2, ClipboardCheck, FileCheck2, RefreshCcw, ShieldCheck, Stethoscope, UserCheck } from 'lucide-react';
import { marketplaceCareIntegrationService } from '@/services/marketplace-care-integration.service';
import type {
  CareIntegrationNursingReportDto,
  CareIntegrationSupervisionItemDto,
  CareIntegrationSupervisionQueryParams,
  CareIntegrationTaskDto,
} from '@/types/marketplace-care-integration';
import { Badge, PageHeader, ResponsiveTable, SectionCard, StateBlock, StatCard, extractApiError } from '@/components/multi-tenancy/MtUi';
import { OpsField, Pager, formatDateTime, opsInputClass } from '@/components/marketplace/MarketplaceOpsKit';
import { Button } from '@/components/ui/Button';
import { MarketplaceBookingStatus, MarketplaceBookingStatusLabels } from '@/types/marketplace-operations';
import { CareTaskPriority, CareTaskRecurrenceType } from '@/types/care-plan';

/* برچسب‌های فارسی اولویت/تکرار وظیفه (نقشهٔ مشترک وجود ندارد). */
const CareTaskPriorityLabels: Record<CareTaskPriority, string> = {
  [CareTaskPriority.Low]: 'کم',
  [CareTaskPriority.Normal]: 'عادی',
  [CareTaskPriority.High]: 'زیاد',
  [CareTaskPriority.Urgent]: 'فوری',
};

const CareTaskRecurrenceTypeLabels: Record<CareTaskRecurrenceType, string> = {
  [CareTaskRecurrenceType.Once]: 'یکبار',
  [CareTaskRecurrenceType.Daily]: 'روزانه',
  [CareTaskRecurrenceType.Weekly]: 'هفتگی',
  [CareTaskRecurrenceType.Monthly]: 'ماهانه',
  [CareTaskRecurrenceType.SelectedWeekDays]: 'روزهای انتخابی',
};

function priorityTone(priority: CareTaskPriority) {
  if (priority === CareTaskPriority.Urgent) return 'danger' as const;
  if (priority === CareTaskPriority.High) return 'warning' as const;
  if (priority === CareTaskPriority.Low) return 'muted' as const;
  return 'default' as const;
}

function bookingTone(status: MarketplaceBookingStatus) {
  if (status === MarketplaceBookingStatus.Completed) return 'success' as const;
  if (status === MarketplaceBookingStatus.Cancelled || status === MarketplaceBookingStatus.NoShow) return 'danger' as const;
  if (status === MarketplaceBookingStatus.Disputed) return 'warning' as const;
  if (status === MarketplaceBookingStatus.InProgress) return 'info' as const;
  return 'default' as const;
}

export default function AdminCareIntegrationPage() {
  const queryClient = useQueryClient();
  const [filters, setFilters] = useState<CareIntegrationSupervisionQueryParams>({ pageNumber: 1, pageSize: 20 });
  const [selectedBookingId, setSelectedBookingId] = useState<string | null>(null);

  const queueQuery = useQuery({
    queryKey: ['admin', 'marketplace', 'care-integration', 'supervision', filters],
    queryFn: () => marketplaceCareIntegrationService.adminGetSupervisionQueue(filters),
  });

  const invalidateQueue = () =>
    queryClient.invalidateQueries({ queryKey: ['admin', 'marketplace', 'care-integration', 'supervision'] });

  const data = queueQuery.data;
  const rows = data?.items ?? [];
  const pendingReviewCount = rows.filter((row) => !row.hasSupervisorReview).length;
  const withReportCount = rows.filter((row) => row.hasExecutionReport).length;

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <PageHeader
        icon={ShieldCheck}
        title="بازار خدمات — نظارت مراقبتی"
        description="صف نظارت سوپروایزر بر یکپارچگی مراقبتی رزروها و تأیید/رد گزارش‌ها"
        actions={
          <Button variant="outline" size="sm" onClick={() => queueQuery.refetch()}>
            <RefreshCcw className="h-4 w-4" />
            به‌روزرسانی
          </Button>
        }
      />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <StatCard label="کل موارد صف" value={data?.totalCount ?? 0} icon={ClipboardCheck} tone="info" />
        <StatCard label="در انتظار نظارت" value={pendingReviewCount} icon={ShieldCheck} tone="warning" />
        <StatCard label="دارای گزارش اجرا" value={withReportCount} icon={FileCheck2} tone="success" />
      </div>

      <SectionCard>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <OpsField label="جست‌وجو">
            <input
              value={filters.search ?? ''}
              onChange={(e) => setFilters({ ...filters, search: e.target.value || undefined, pageNumber: 1 })}
              placeholder="عنوان یا کد رزرو"
              className={opsInputClass}
            />
          </OpsField>
          <OpsField label="وضعیت رزرو">
            <select
              value={filters.status ?? ''}
              onChange={(e) =>
                setFilters({
                  ...filters,
                  status: e.target.value ? (Number(e.target.value) as MarketplaceBookingStatus) : undefined,
                  pageNumber: 1,
                })
              }
              className={opsInputClass}
            >
              <option value="">همه</option>
              {Object.entries(MarketplaceBookingStatusLabels).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </OpsField>
          <OpsField label="فیلترها">
            <label className="flex h-[42px] items-center gap-2 rounded-lg border border-slate-200 px-3 text-sm text-slate-600">
              <input
                type="checkbox"
                checked={filters.pendingOnly ?? false}
                onChange={(e) => setFilters({ ...filters, pendingOnly: e.target.checked || undefined, pageNumber: 1 })}
                className="h-4 w-4 rounded border-slate-300 text-teal-600"
              />
              فقط موارد در انتظار نظارت
            </label>
          </OpsField>
        </div>
      </SectionCard>

      <StateBlock
        loading={queueQuery.isLoading}
        error={queueQuery.error ? extractApiError(queueQuery.error) : null}
        onRetry={() => queueQuery.refetch()}
        empty={rows.length === 0}
        emptyText="موردی در صف نظارت یافت نشد."
      >
        <SectionCard>
          <ResponsiveTable<CareIntegrationSupervisionItemDto>
            rows={rows}
            rowKey={(row) => row.bookingId}
            columns={[
              {
                key: 'booking',
                header: 'رزرو',
                primary: true,
                cell: (row) => (
                  <div>
                    <p className="font-medium text-slate-800">{row.bookingTitle}</p>
                    <p className="mt-0.5 text-xs text-slate-400">کد {row.bookingCode}</p>
                  </div>
                ),
              },
              {
                key: 'status',
                header: 'وضعیت',
                cell: (row) => <Badge tone={bookingTone(row.bookingStatus)}>{MarketplaceBookingStatusLabels[row.bookingStatus]}</Badge>,
              },
              {
                key: 'recipient',
                header: 'بیمار',
                cell: (row) => <span className="text-slate-600">{row.careRecipientName || '—'}</span>,
              },
              {
                key: 'nurse',
                header: 'پرستار',
                cell: (row) => <span className="text-slate-600">{row.assignedNurseName || '—'}</span>,
              },
              {
                key: 'report',
                header: 'گزارش اجرا',
                cell: (row) =>
                  row.hasExecutionReport ? <Badge tone="success">ثبت‌شده</Badge> : <Badge tone="muted">ندارد</Badge>,
              },
              {
                key: 'review',
                header: 'نظارت',
                cell: (row) =>
                  row.hasSupervisorReview ? <Badge tone="success">نظارت‌شده</Badge> : <Badge tone="warning">در انتظار</Badge>,
              },
              {
                key: 'createdAt',
                header: 'زمان ثبت',
                cell: (row) => <span className="text-slate-600">{formatDateTime(row.createdAt)}</span>,
              },
            ]}
            renderActions={(row) => (
              <Button
                size="sm"
                variant={selectedBookingId === row.bookingId ? 'ghost' : 'outline'}
                onClick={() => setSelectedBookingId(selectedBookingId === row.bookingId ? null : row.bookingId)}
              >
                {selectedBookingId === row.bookingId ? 'بستن' : 'بررسی'}
              </Button>
            )}
          />
          <Pager
            page={data?.pageNumber ?? 1}
            totalPages={data?.totalPages ?? 1}
            totalCount={data?.totalCount}
            onPage={(page) => setFilters({ ...filters, pageNumber: page })}
          />
        </SectionCard>
      </StateBlock>

      {selectedBookingId ? (
        <SupervisionDetailPanel bookingId={selectedBookingId} onChanged={invalidateQueue} />
      ) : null}
    </div>
  );
}

function SupervisionDetailPanel({ bookingId, onChanged }: { bookingId: string; onChanged: () => void }) {
  const queryClient = useQueryClient();
  const [approve, setApprove] = useState(true);
  const [note, setNote] = useState('');

  const detailQuery = useQuery({
    queryKey: ['admin', 'marketplace', 'care-integration', 'booking', bookingId],
    queryFn: () => marketplaceCareIntegrationService.adminGetBookingIntegration(bookingId),
  });

  const superviseMutation = useMutation({
    mutationFn: () =>
      marketplaceCareIntegrationService.adminSupervise(bookingId, { approve, note: note.trim() ? note : null }),
    onSuccess: async () => {
      toast.success('نتیجهٔ نظارت ثبت شد.');
      setNote('');
      await queryClient.invalidateQueries({
        queryKey: ['admin', 'marketplace', 'care-integration', 'booking', bookingId],
      });
      onChanged();
    },
    onError: (error) => toast.error(extractApiError(error)),
  });

  const data = detailQuery.data;
  const tasks = data?.tasks ?? [];
  const reports = data?.nursingReports ?? [];

  return (
    <SectionCard
      title="پنل بررسی و نظارت"
      description="نمای ۳۶۰ درجهٔ یکپارچگی مراقبتی این رزرو"
      actions={
        <Button
          variant="ghost"
          size="sm"
          onClick={() =>
            queryClient.invalidateQueries({
              queryKey: ['admin', 'marketplace', 'care-integration', 'booking', bookingId],
            })
          }
        >
          <RefreshCcw className="h-4 w-4" />
          بازخوانی
        </Button>
      }
    >
      <StateBlock
        loading={detailQuery.isLoading}
        error={detailQuery.error ? extractApiError(detailQuery.error) : null}
        onRetry={() => detailQuery.refetch()}
        empty={!data}
        emptyText="اطلاعات این رزرو یافت نشد."
      >
        {data ? (
          <div className="space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="text-sm font-semibold text-slate-800">{data.bookingTitle}</p>
                <p className="mt-0.5 text-xs text-slate-400">کد {data.bookingCode}</p>
              </div>
              <Badge tone={bookingTone(data.bookingStatus)}>{MarketplaceBookingStatusLabels[data.bookingStatus]}</Badge>
            </div>

            <dl className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
              <Info label="بیمار" value={data.careRecipientName || '—'} />
              <Info label="پرستار مسئول" value={data.assignedNurseName || '—'} />
              <Info label="برنامهٔ مراقبتی" value={data.linkedCarePlanTitle || '—'} />
              <Info label="زمان شروع" value={formatDateTime(data.scheduledStartAt)} />
            </dl>

            <div className="rounded-xl border border-slate-100 bg-slate-50/60 p-4">
              <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold text-slate-700">
                <ClipboardCheck className="h-4 w-4 text-teal-600" />
                وظایف مراقبتی ({data.taskCount})
              </h3>
              <TaskList tasks={tasks} />
            </div>

            <div className="rounded-xl border border-slate-100 bg-slate-50/60 p-4">
              <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold text-slate-700">
                <Stethoscope className="h-4 w-4 text-teal-600" />
                گزارش‌های پرستاری ({data.nursingReportCount})
              </h3>
              <NursingReportList reports={reports} />
            </div>

            <div className="rounded-xl border border-teal-100 bg-teal-50/40 p-4">
              <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-700">
                <UserCheck className="h-4 w-4 text-teal-600" />
                ثبت نظارت سوپروایزر
              </h3>
              {data.hasSupervisorReview ? (
                <div className="mb-3 space-y-1 rounded-lg bg-white px-3 py-2 text-xs text-slate-600">
                  <p className="flex items-center gap-1">
                    {data.supervisorApproved ? (
                      <Badge tone="success">تأییدشده</Badge>
                    ) : (
                      <Badge tone="danger">ردشده</Badge>
                    )}
                    <span className="text-slate-400">{formatDateTime(data.supervisorReviewedAt)}</span>
                  </p>
                  {data.supervisorNote ? <p>یادداشت قبلی: {data.supervisorNote}</p> : null}
                </div>
              ) : null}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <OpsField label="تصمیم">
                  <label className="flex h-[42px] items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-600">
                    <input
                      type="checkbox"
                      checked={approve}
                      onChange={(e) => setApprove(e.target.checked)}
                      className="h-4 w-4 rounded border-slate-300 text-teal-600"
                    />
                    تأیید گزارش مراقبتی
                  </label>
                </OpsField>
                <OpsField label="یادداشت (اختیاری)">
                  <input value={note} onChange={(e) => setNote(e.target.value)} className={opsInputClass} />
                </OpsField>
              </div>
              <div className="mt-3 flex justify-end">
                <Button size="sm" onClick={() => superviseMutation.mutate()} disabled={superviseMutation.isPending}>
                  <CheckCircle2 className="h-4 w-4" />
                  ثبت نظارت
                </Button>
              </div>
            </div>
          </div>
        ) : null}
      </StateBlock>
    </SectionCard>
  );
}

function TaskList({ tasks }: { tasks: CareIntegrationTaskDto[] }) {
  if (tasks.length === 0) {
    return <p className="text-xs text-slate-400">وظیفه‌ای برای این رزرو ثبت نشده است.</p>;
  }

  return (
    <ul className="space-y-2">
      {tasks.map((task) => (
        <li key={task.id} className="rounded-lg border border-slate-100 bg-white px-3 py-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-sm font-medium text-slate-700">{task.title}</span>
            <div className="flex flex-wrap items-center gap-1.5">
              <Badge tone={priorityTone(task.priority)}>{CareTaskPriorityLabels[task.priority]}</Badge>
              <Badge tone="info">{CareTaskRecurrenceTypeLabels[task.recurrenceType]}</Badge>
              {task.isActive ? <Badge tone="success">فعال</Badge> : <Badge tone="muted">غیرفعال</Badge>}
            </div>
          </div>
          <p className="mt-1 text-xs text-slate-400">
            دسته {task.categoryTitle || '—'} · ساعت {task.scheduledTime || '—'} · از {formatDateTime(task.taskStartDate)}
            {task.taskEndDate ? ` تا ${formatDateTime(task.taskEndDate)}` : ''}
          </p>
          <p className="mt-0.5 text-xs text-slate-400">
            تکمیل‌شده {task.completedOccurrences} · در انتظار {task.pendingOccurrences}
          </p>
        </li>
      ))}
    </ul>
  );
}

function NursingReportList({ reports }: { reports: CareIntegrationNursingReportDto[] }) {
  if (reports.length === 0) {
    return <p className="text-xs text-slate-400">گزارش پرستاری برای این رزرو ثبت نشده است.</p>;
  }

  return (
    <ul className="space-y-2">
      {reports.map((report) => (
        <li key={report.id} className="rounded-lg border border-slate-100 bg-white px-3 py-2">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
            <span>
              شیفت {report.shift || '—'} · {formatDateTime(report.reportDate)}
            </span>
            <span>جزئیات: {report.detailCount}</span>
          </div>
          <p className="mt-1 whitespace-pre-line text-sm text-slate-600">{report.content}</p>
        </li>
      ))}
    </ul>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-slate-100 bg-slate-50/60 px-2.5 py-1.5">
      <dt className="text-[11px] text-slate-400">{label}</dt>
      <dd className="mt-0.5 text-xs text-slate-700">{value}</dd>
    </div>
  );
}
