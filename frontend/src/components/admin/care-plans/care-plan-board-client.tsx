"use client";

import { useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, CheckCircle2, Clock, LayoutDashboard, ListChecks } from "lucide-react";
import { cn } from "@/lib/utils";
import { carePlanDashboardService } from "@/services/care-plan-dashboard.service";
import { careTaskService } from "@/services/care-task.service";
import { CareTaskStatus } from "@/types/care-plan";
import {
  careApprovalStatusClasses,
  careApprovalStatusLabels,
  careTaskPriorityClasses,
  careTaskPriorityLabels,
  careTaskStatusClasses,
  careTaskStatusLabels,
  formatCareTime,
} from "@/lib/care-plan-format";
import { Card, EmptyState, StatCard, inputClass, usePatientOptions } from "./care-plan-shared";
import JalaliDateInput from "@/components/admin/ads/JalaliDateInput";
import { CareTaskExecuteDrawer } from "./care-task-execute-drawer";

const STATUS_FILTERS: { id: string; label: string }[] = [
  { id: "all", label: "همه" },
  { id: "pending", label: "در انتظار" },
  { id: "inprogress", label: "در حال انجام" },
  { id: "completed", label: "انجام‌شده" },
  { id: "overdue", label: "عقب‌افتاده" },
  { id: "approval", label: "در انتظار تأیید" },
];

export function CarePlanBoardClient() {
  const searchParams = useSearchParams();
  const initialPatient = searchParams.get("patientId") ?? "";
  const [patientId, setPatientId] = useState(initialPatient);
  const [categoryId, setCategoryId] = useState("");
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [filter, setFilter] = useState("all");
  const [selectedId, setSelectedId] = useState<number | null>(null);

  const { patients } = usePatientOptions();

  const summary = useQuery({
    queryKey: ["care-plan-dashboard", { patientId, categoryId, date }],
    queryFn: () =>
      carePlanDashboardService.getSummary({
        patientId: patientId ? Number(patientId) : undefined,
        categoryId: categoryId ? Number(categoryId) : undefined,
        date,
      }),
  });

  const detail = useQuery({
    queryKey: ["care-occurrence", selectedId],
    queryFn: () => careTaskService.getOccurrenceById(selectedId!),
    enabled: selectedId !== null,
  });

  const data = summary.data;
  const timeline = useMemo(() => {
    const items = data?.timeline ?? [];
    switch (filter) {
      case "pending":
        return items.filter((i) => i.status === CareTaskStatus.Pending);
      case "inprogress":
        return items.filter((i) => i.status === CareTaskStatus.InProgress);
      case "completed":
        return items.filter((i) => i.status === CareTaskStatus.Completed);
      case "overdue":
        return items.filter((i) => i.isOverdue);
      case "approval":
        return items.filter((i) => i.approvalStatus === 1);
      default:
        return items;
    }
  }, [data?.timeline, filter]);

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-black text-slate-900">داشبورد اجرای روزانه</h1>
          <p className="mt-1 text-xs text-slate-500">پایش زنده وظایف مراقبتی امروز، تأییدها و موارد عقب‌افتاده</p>
        </div>
      </header>

      <Card>
        <div className="grid gap-3 sm:grid-cols-3">
          <JalaliDateInput value={date} onChange={setDate} />
          <select className={inputClass} value={patientId} onChange={(e) => setPatientId(e.target.value)}>
            <option value="">همه بیماران</option>
            {patients.map((p) => (
              <option key={p.id} value={p.id}>
                {p.firstName} {p.lastName}
              </option>
            ))}
          </select>
          <input className={inputClass} placeholder="شناسه دسته‌بندی (اختیاری)" value={categoryId} onChange={(e) => setCategoryId(e.target.value)} inputMode="numeric" />
        </div>
      </Card>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <StatCard label="کل وظایف" value={data?.totalTasks ?? 0} />
        <StatCard label="انجام‌شده" value={data?.completedTasks ?? 0} tone="text-teal-700" />
        <StatCard label="باقی‌مانده" value={data?.remainingTasks ?? 0} />
        <StatCard label="عقب‌افتاده" value={data?.overdueTasks ?? 0} tone="text-rose-600" />
        <StatCard label="در انتظار تأیید" value={data?.pendingApprovalTasks ?? 0} tone="text-amber-600" />
        <StatCard label="پیشرفت" value={`${data?.progressPercent ?? 0}%`} tone="text-sky-700" />
      </div>

      {data && (
        <Card>
          <div className="mb-2 flex items-center justify-between text-xs font-bold text-slate-600">
            <span>پیشرفت کل روز</span>
            <span>{data.completedTasks} از {data.totalTasks}</span>
          </div>
          <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
            <div className="h-full rounded-full bg-teal-500 transition-all" style={{ width: `${data.progressPercent}%` }} />
          </div>
        </Card>
      )}

      <div className="flex gap-1 overflow-x-auto rounded-2xl border border-slate-100 bg-white p-1">
        {STATUS_FILTERS.map((f) => (
          <button
            key={f.id}
            type="button"
            onClick={() => setFilter(f.id)}
            className={cn("whitespace-nowrap rounded-xl px-3 py-2 text-xs font-bold transition", filter === f.id ? "bg-teal-600 text-white" : "text-slate-500 hover:bg-slate-50")}
          >
            {f.label}
          </button>
        ))}
      </div>

      {summary.isPending ? (
        <div className="space-y-2">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-20 animate-pulse rounded-3xl bg-white" />
          ))}
        </div>
      ) : timeline.length === 0 ? (
        <EmptyState title="وظیفه‌ای برای این فیلتر یافت نشد" description="تاریخ یا فیلترها را تغییر دهید." icon={<LayoutDashboard className="h-8 w-8" />} />
      ) : (
        <div className="space-y-2">
          {timeline.map((item) => (
            <button
              key={item.occurrenceId}
              type="button"
              onClick={() => setSelectedId(item.occurrenceId)}
              className="flex w-full flex-wrap items-center justify-between gap-3 rounded-3xl border border-slate-100 bg-white p-3 text-right shadow-sm transition hover:border-teal-200"
            >
              <div className="min-w-0">
                <p className="truncate text-sm font-bold text-slate-900">{item.taskTitle}</p>
                <p className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                  <span className="inline-flex items-center gap-1"><ListChecks className="h-3 w-3" /> {item.categoryTitle}</span>
                  <span>{item.careRecipientName}</span>
                  <span className="inline-flex items-center gap-1"><Clock className="h-3 w-3" /> {formatCareTime(item.scheduledForUtc)}</span>
                  {item.assignedToName && <span>مسئول: {item.assignedToName}</span>}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {item.isOverdue && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-bold text-rose-700">
                    <AlertTriangle className="h-3 w-3" /> عقب‌افتاده
                  </span>
                )}
                <span className={cn("rounded-full border px-2 py-0.5 text-[10px] font-bold", careTaskPriorityClasses[item.priority])}>{careTaskPriorityLabels[item.priority]}</span>
                <span className={cn("rounded-full border px-2 py-0.5 text-[10px] font-bold", careTaskStatusClasses[item.status])}>
                  {item.status === CareTaskStatus.Completed && <CheckCircle2 className="ml-1 inline h-3 w-3" />}
                  {careTaskStatusLabels[item.status]}
                </span>
                {item.approvalStatus === 1 && (
                  <span className={cn("rounded-full border px-2 py-0.5 text-[10px] font-bold", careApprovalStatusClasses[item.approvalStatus])}>
                    {careApprovalStatusLabels[item.approvalStatus]}
                  </span>
                )}
              </div>
            </button>
          ))}
        </div>
      )}

      <CareTaskExecuteDrawer
        open={selectedId !== null}
        occurrence={detail.data ?? null}
        onClose={() => setSelectedId(null)}
        onChanged={() => summary.refetch()}
      />
    </div>
  );
}
