'use client';

import { useState, type ReactNode } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-hot-toast';
import {
  ClipboardList,
  FileText,
  Link2,
  RefreshCcw,
  Stethoscope,
  UserRound,
  Users,
} from 'lucide-react';
import { marketplaceCareIntegrationService } from '@/services/marketplace-care-integration.service';
import type {
  CareIntegrationNursingReportDto,
  CareIntegrationTaskDto,
} from '@/types/marketplace-care-integration';
import { Badge, PageHeader, SectionCard, StateBlock, extractApiError } from '@/components/multi-tenancy/MtUi';
import { OpsField, formatDateTime, opsInputClass } from '@/components/marketplace/MarketplaceOpsKit';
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

const toIso = (value: string) => (value.trim() ? new Date(value).toISOString() : null);

function bookingTone(status: MarketplaceBookingStatus) {
  if (status === MarketplaceBookingStatus.Completed) return 'success' as const;
  if (status === MarketplaceBookingStatus.Cancelled || status === MarketplaceBookingStatus.NoShow) return 'danger' as const;
  if (status === MarketplaceBookingStatus.Disputed) return 'warning' as const;
  if (status === MarketplaceBookingStatus.InProgress) return 'info' as const;
  return 'default' as const;
}

function priorityTone(priority: CareTaskPriority) {
  if (priority === CareTaskPriority.Urgent) return 'danger' as const;
  if (priority === CareTaskPriority.High) return 'warning' as const;
  if (priority === CareTaskPriority.Low) return 'muted' as const;
  return 'default' as const;
}

export default function NurseAssignmentsPage() {
  const [selectedBookingId, setSelectedBookingId] = useState<string | null>(null);

  const assignmentsQuery = useQuery({
    queryKey: ['marketplace', 'care-integration', 'my-assigned'],
    queryFn: () => marketplaceCareIntegrationService.getMyAssigned(),
  });

  const bookings = assignmentsQuery.data ?? [];

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <PageHeader
        icon={ClipboardList}
        title="تخصیص‌های مراقبتی"
        description="رزروهای مراقبتی واگذارشده به شما؛ اتصال پروندهٔ بیمار، تخصیص پرستار، مدیریت برنامهٔ مراقبتی و وظایف، و ثبت گزارش پرستاری."
        actions={
          <Button variant="outline" size="sm" onClick={() => assignmentsQuery.refetch()}>
            <RefreshCcw className="h-4 w-4" />
            به‌روزرسانی
          </Button>
        }
      />

      <StateBlock
        loading={assignmentsQuery.isLoading}
        error={assignmentsQuery.error ? extractApiError(assignmentsQuery.error) : null}
        onRetry={() => assignmentsQuery.refetch()}
        empty={bookings.length === 0}
        emptyText="هنوز تخصیص مراقبتی برای شما ثبت نشده است."
      >
        <SectionCard title="رزروهای واگذارشده">
          <ul className="space-y-2">
            {bookings.map((booking) => (
              <li key={booking.bookingId}>
                <button
                  type="button"
                  onClick={() => setSelectedBookingId(booking.bookingId)}
                  className={`w-full rounded-xl border px-4 py-3 text-right transition ${
                    selectedBookingId === booking.bookingId
                      ? 'border-teal-300 bg-teal-50/60'
                      : 'border-slate-200 bg-white hover:border-teal-200 hover:bg-slate-50/70'
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-800">{booking.bookingTitle}</p>
                      <p className="mt-0.5 text-xs text-slate-400">کد {booking.bookingCode}</p>
                    </div>
                    <Badge tone={bookingTone(booking.bookingStatus)}>
                      {MarketplaceBookingStatusLabels[booking.bookingStatus]}
                    </Badge>
                  </div>
                  <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
                    <span>بیمار: {booking.careRecipientName || '—'}</span>
                    <span>برنامهٔ مراقبتی: {booking.linkedCarePlanTitle || '—'}</span>
                    <span>وظایف: {booking.taskCount}</span>
                    <span>گزارش پرستاری: {booking.nursingReportCount}</span>
                  </div>
                </button>
              </li>
            ))}
          </ul>
        </SectionCard>
      </StateBlock>

      {selectedBookingId ? (
        <NurseBookingDetail
          bookingId={selectedBookingId}
          onClose={() => setSelectedBookingId(null)}
        />
      ) : null}
    </div>
  );
}

function NurseBookingDetail({ bookingId, onClose }: { bookingId: string; onClose: () => void }) {
  const queryClient = useQueryClient();

  const detailQuery = useQuery({
    queryKey: ['marketplace', 'care-integration', 'booking', bookingId],
    queryFn: () => marketplaceCareIntegrationService.getBookingIntegration(bookingId),
  });

  const refreshAll = async () => {
    await queryClient.invalidateQueries({ queryKey: ['marketplace', 'care-integration', 'my-assigned'] });
    await queryClient.invalidateQueries({ queryKey: ['marketplace', 'care-integration', 'booking', bookingId] });
  };

  const data = detailQuery.data;

  return (
    <SectionCard
      title="مدیریت یکپارچگی مراقبتی رزرو"
      description={data ? `${data.bookingTitle} — کد ${data.bookingCode}` : bookingId}
      actions={
        <Button variant="ghost" size="sm" onClick={onClose}>
          بستن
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

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <ActionSection icon={UserRound} title="اتصال پروندهٔ بیمار">
                <LinkRecipientForm bookingId={bookingId} onDone={refreshAll} />
              </ActionSection>
              <ActionSection icon={Users} title="تخصیص پرستار">
                <AssignNurseForm bookingId={bookingId} onDone={refreshAll} />
              </ActionSection>
              <ActionSection icon={Link2} title="اتصال برنامهٔ مراقبتی موجود">
                <LinkCarePlanForm bookingId={bookingId} onDone={refreshAll} />
              </ActionSection>
              <ActionSection icon={ClipboardList} title="ساخت برنامهٔ مراقبتی جدید">
                <CreateCarePlanForm bookingId={bookingId} onDone={refreshAll} />
              </ActionSection>
              <ActionSection icon={ClipboardList} title="تولید وظیفهٔ مراقبتی">
                <GenerateTaskForm bookingId={bookingId} onDone={refreshAll} />
              </ActionSection>
              <ActionSection icon={Stethoscope} title="ثبت گزارش پرستاری">
                <RecordNursingReportForm bookingId={bookingId} onDone={refreshAll} />
              </ActionSection>
            </div>

            <div className="rounded-xl border border-slate-100 bg-slate-50/60 p-4">
              <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold text-slate-700">
                <ClipboardList className="h-4 w-4 text-teal-600" />
                وظایف مراقبتی ({data.taskCount})
              </h3>
              <TaskList tasks={data.tasks} />
            </div>

            <div className="rounded-xl border border-slate-100 bg-slate-50/60 p-4">
              <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold text-slate-700">
                <FileText className="h-4 w-4 text-teal-600" />
                گزارش‌های پرستاری ({data.nursingReportCount})
              </h3>
              <NursingReportList reports={data.nursingReports} />
            </div>
          </div>
        ) : null}
      </StateBlock>
    </SectionCard>
  );
}

function ActionSection({
  icon: Icon,
  title,
  children,
}: {
  icon: typeof UserRound;
  title: string;
  children: ReactNode;
}) {
  return (
    <div className="rounded-xl border border-slate-100 bg-white p-4 shadow-sm">
      <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-700">
        <Icon className="h-4 w-4 text-teal-600" />
        {title}
      </h3>
      {children}
    </div>
  );
}

type FormProps = { bookingId: string; onDone: () => void | Promise<void> };

function LinkRecipientForm({ bookingId, onDone }: FormProps) {
  const [careRecipientId, setCareRecipientId] = useState('');
  const [note, setNote] = useState('');

  const mutation = useMutation({
    mutationFn: () =>
      marketplaceCareIntegrationService.linkCareRecipient(bookingId, {
        careRecipientId: Number(careRecipientId),
        note: note.trim() ? note : null,
      }),
    onSuccess: async () => {
      toast.success('پروندهٔ بیمار متصل شد.');
      setCareRecipientId('');
      setNote('');
      await onDone();
    },
    onError: (error) => toast.error(extractApiError(error)),
  });

  const invalid = !careRecipientId.trim() || Number.isNaN(Number(careRecipientId));

  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        mutation.mutate();
      }}
    >
      <OpsField label="شناسهٔ پروندهٔ بیمار (CareRecipientId)">
        <input
          type="number"
          value={careRecipientId}
          onChange={(e) => setCareRecipientId(e.target.value)}
          className={opsInputClass}
        />
      </OpsField>
      <OpsField label="یادداشت (اختیاری)">
        <input value={note} onChange={(e) => setNote(e.target.value)} className={opsInputClass} />
      </OpsField>
      <div className="flex justify-end">
        <Button type="submit" size="sm" disabled={invalid || mutation.isPending}>
          اتصال پرونده
        </Button>
      </div>
    </form>
  );
}

function AssignNurseForm({ bookingId, onDone }: FormProps) {
  const [nurseUserId, setNurseUserId] = useState('');
  const [note, setNote] = useState('');

  const mutation = useMutation({
    mutationFn: () =>
      marketplaceCareIntegrationService.assignNurse(bookingId, {
        nurseUserId: nurseUserId.trim(),
        note: note.trim() ? note : null,
      }),
    onSuccess: async () => {
      toast.success('پرستار تخصیص داده شد.');
      setNurseUserId('');
      setNote('');
      await onDone();
    },
    onError: (error) => toast.error(extractApiError(error)),
  });

  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        mutation.mutate();
      }}
    >
      <OpsField label="شناسهٔ کاربری پرستار">
        <input value={nurseUserId} onChange={(e) => setNurseUserId(e.target.value)} dir="ltr" className={opsInputClass} />
      </OpsField>
      <OpsField label="یادداشت (اختیاری)">
        <input value={note} onChange={(e) => setNote(e.target.value)} className={opsInputClass} />
      </OpsField>
      <div className="flex justify-end">
        <Button type="submit" size="sm" disabled={!nurseUserId.trim() || mutation.isPending}>
          تخصیص پرستار
        </Button>
      </div>
    </form>
  );
}

function LinkCarePlanForm({ bookingId, onDone }: FormProps) {
  const [carePlanId, setCarePlanId] = useState('');
  const [note, setNote] = useState('');

  const mutation = useMutation({
    mutationFn: () =>
      marketplaceCareIntegrationService.linkCarePlan(bookingId, {
        carePlanId: Number(carePlanId),
        note: note.trim() ? note : null,
      }),
    onSuccess: async () => {
      toast.success('برنامهٔ مراقبتی متصل شد.');
      setCarePlanId('');
      setNote('');
      await onDone();
    },
    onError: (error) => toast.error(extractApiError(error)),
  });

  const invalid = !carePlanId.trim() || Number.isNaN(Number(carePlanId));

  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        mutation.mutate();
      }}
    >
      <OpsField label="شناسهٔ برنامهٔ مراقبتی">
        <input type="number" value={carePlanId} onChange={(e) => setCarePlanId(e.target.value)} className={opsInputClass} />
      </OpsField>
      <OpsField label="یادداشت (اختیاری)">
        <input value={note} onChange={(e) => setNote(e.target.value)} className={opsInputClass} />
      </OpsField>
      <div className="flex justify-end">
        <Button type="submit" size="sm" disabled={invalid || mutation.isPending}>
          اتصال برنامه
        </Button>
      </div>
    </form>
  );
}

function CreateCarePlanForm({ bookingId, onDone }: FormProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const mutation = useMutation({
    mutationFn: () =>
      marketplaceCareIntegrationService.createCarePlan(bookingId, {
        title: title.trim(),
        description: description.trim() ? description : null,
        startDate: toIso(startDate),
        endDate: toIso(endDate),
      }),
    onSuccess: async () => {
      toast.success('برنامهٔ مراقبتی ساخته شد.');
      setTitle('');
      setDescription('');
      setStartDate('');
      setEndDate('');
      await onDone();
    },
    onError: (error) => toast.error(extractApiError(error)),
  });

  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        mutation.mutate();
      }}
    >
      <OpsField label="عنوان برنامه">
        <input value={title} onChange={(e) => setTitle(e.target.value)} className={opsInputClass} />
      </OpsField>
      <OpsField label="توضیحات (اختیاری)">
        <textarea
          rows={2}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          className={opsInputClass}
        />
      </OpsField>
      <div className="grid grid-cols-2 gap-3">
        <OpsField label="تاریخ شروع (اختیاری)">
          <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className={opsInputClass} />
        </OpsField>
        <OpsField label="تاریخ پایان (اختیاری)">
          <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className={opsInputClass} />
        </OpsField>
      </div>
      <div className="flex justify-end">
        <Button type="submit" size="sm" disabled={!title.trim() || mutation.isPending}>
          ساخت برنامه
        </Button>
      </div>
    </form>
  );
}

function GenerateTaskForm({ bookingId, onDone }: FormProps) {
  const [title, setTitle] = useState('');
  const [instructions, setInstructions] = useState('');
  const [priority, setPriority] = useState<CareTaskPriority>(CareTaskPriority.Normal);
  const [recurrenceType, setRecurrenceType] = useState<CareTaskRecurrenceType>(CareTaskRecurrenceType.Daily);
  const [scheduledTime, setScheduledTime] = useState('');
  const [taskStartDate, setTaskStartDate] = useState('');
  const [taskEndDate, setTaskEndDate] = useState('');
  const [requiresSupervisorApproval, setRequiresSupervisorApproval] = useState(false);

  const mutation = useMutation({
    mutationFn: () =>
      marketplaceCareIntegrationService.generateTask(bookingId, {
        title: title.trim(),
        instructions: instructions.trim() ? instructions : null,
        priority,
        recurrenceType,
        scheduledTime: scheduledTime.trim() ? scheduledTime : null,
        taskStartDate: toIso(taskStartDate),
        taskEndDate: toIso(taskEndDate),
        requiresSupervisorApproval,
      }),
    onSuccess: async () => {
      toast.success('وظیفهٔ مراقبتی تولید شد.');
      setTitle('');
      setInstructions('');
      setScheduledTime('');
      setTaskStartDate('');
      setTaskEndDate('');
      setRequiresSupervisorApproval(false);
      await onDone();
    },
    onError: (error) => toast.error(extractApiError(error)),
  });

  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        mutation.mutate();
      }}
    >
      <OpsField label="عنوان وظیفه">
        <input value={title} onChange={(e) => setTitle(e.target.value)} className={opsInputClass} />
      </OpsField>
      <OpsField label="دستورالعمل (اختیاری)">
        <textarea rows={2} value={instructions} onChange={(e) => setInstructions(e.target.value)} className={opsInputClass} />
      </OpsField>
      <div className="grid grid-cols-2 gap-3">
        <OpsField label="اولویت">
          <select
            value={priority}
            onChange={(e) => setPriority(Number(e.target.value) as CareTaskPriority)}
            className={opsInputClass}
          >
            {Object.entries(CareTaskPriorityLabels).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </OpsField>
        <OpsField label="نوع تکرار">
          <select
            value={recurrenceType}
            onChange={(e) => setRecurrenceType(Number(e.target.value) as CareTaskRecurrenceType)}
            className={opsInputClass}
          >
            {Object.entries(CareTaskRecurrenceTypeLabels).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </OpsField>
        <OpsField label="ساعت اجرا (اختیاری)">
          <input type="time" value={scheduledTime} onChange={(e) => setScheduledTime(e.target.value)} className={opsInputClass} />
        </OpsField>
        <OpsField label="شروع (اختیاری)">
          <input type="date" value={taskStartDate} onChange={(e) => setTaskStartDate(e.target.value)} className={opsInputClass} />
        </OpsField>
        <OpsField label="پایان (اختیاری)">
          <input type="date" value={taskEndDate} onChange={(e) => setTaskEndDate(e.target.value)} className={opsInputClass} />
        </OpsField>
      </div>
      <label className="flex items-center gap-2 text-xs text-slate-600">
        <input
          type="checkbox"
          checked={requiresSupervisorApproval}
          onChange={(e) => setRequiresSupervisorApproval(e.target.checked)}
          className="h-4 w-4 rounded border-slate-300 text-teal-600"
        />
        نیازمند تأیید سوپروایزر
      </label>
      <div className="flex justify-end">
        <Button type="submit" size="sm" disabled={!title.trim() || mutation.isPending}>
          تولید وظیفه
        </Button>
      </div>
    </form>
  );
}

function RecordNursingReportForm({ bookingId, onDone }: FormProps) {
  const [content, setContent] = useState('');
  const [shift, setShift] = useState('');
  const [useExecutionReport, setUseExecutionReport] = useState(false);

  const mutation = useMutation({
    mutationFn: () =>
      marketplaceCareIntegrationService.recordNursingReport(bookingId, {
        content: content.trim(),
        shift: shift.trim() ? shift : null,
        useExecutionReport,
      }),
    onSuccess: async () => {
      toast.success('گزارش پرستاری ثبت شد.');
      setContent('');
      setShift('');
      setUseExecutionReport(false);
      await onDone();
    },
    onError: (error) => toast.error(extractApiError(error)),
  });

  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        mutation.mutate();
      }}
    >
      <OpsField label="متن گزارش">
        <textarea rows={3} value={content} onChange={(e) => setContent(e.target.value)} className={opsInputClass} />
      </OpsField>
      <OpsField label="شیفت (اختیاری)">
        <input value={shift} onChange={(e) => setShift(e.target.value)} className={opsInputClass} />
      </OpsField>
      <label className="flex items-center gap-2 text-xs text-slate-600">
        <input
          type="checkbox"
          checked={useExecutionReport}
          onChange={(e) => setUseExecutionReport(e.target.checked)}
          className="h-4 w-4 rounded border-slate-300 text-teal-600"
        />
        استفاده از گزارش اجرای خدمت
      </label>
      <div className="flex justify-end">
        <Button type="submit" size="sm" disabled={!content.trim() || mutation.isPending}>
          ثبت گزارش
        </Button>
      </div>
    </form>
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
