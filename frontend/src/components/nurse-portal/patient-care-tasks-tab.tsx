"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, CheckCircle2, ClipboardList, Clock } from "lucide-react";
import { cn } from "@/lib/utils";
import { carePlanDashboardService } from "@/services/care-plan-dashboard.service";
import { careTaskService } from "@/services/care-task.service";
import { CareTaskStatus } from "@/types/care-plan";
import {
  careTaskPriorityClasses,
  careTaskPriorityLabels,
  careTaskStatusClasses,
  careTaskStatusLabels,
  formatCareTime,
} from "@/lib/care-plan-format";
import { CareTaskExecuteDrawer } from "@/components/admin/care-plans/care-task-execute-drawer";
import JalaliDateInput from "@/components/admin/ads/JalaliDateInput";

export function PatientCareTasksTab({ patientId }: { patientId: number }) {
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [selectedId, setSelectedId] = useState<number | null>(null);

  const summary = useQuery({
    queryKey: ["care-plan-dashboard", { patientId, date }],
    queryFn: () => carePlanDashboardService.getSummary({ patientId, date }),
  });

  const detail = useQuery({
    queryKey: ["care-occurrence", selectedId],
    queryFn: () => careTaskService.getOccurrenceById(selectedId!),
    enabled: selectedId !== null,
  });

  const timeline = summary.data?.timeline ?? [];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <JalaliDateInput className="w-48" value={date} onChange={setDate} />
        {summary.data && (
          <div className="flex flex-wrap gap-2 text-[11px] font-bold">
            <span className="rounded-full bg-gray-100 px-3 py-1 text-gray-600">کل {summary.data.totalTasks}</span>
            <span className="rounded-full bg-medical-50 px-3 py-1 text-medical-700">انجام‌شده {summary.data.completedTasks}</span>
            <span className="rounded-full bg-amber-50 px-3 py-1 text-amber-700">باقی‌مانده {summary.data.remainingTasks}</span>
            <span className="rounded-full bg-rose-50 px-3 py-1 text-rose-700">عقب‌افتاده {summary.data.overdueTasks}</span>
          </div>
        )}
      </div>

      {summary.isPending ? (
        <div className="h-24 animate-pulse rounded-3xl bg-white" />
      ) : timeline.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-3xl border border-dashed border-gray-200 bg-white p-10 text-center">
          <ClipboardList className="h-8 w-8 text-gray-300" />
          <p className="text-sm font-bold text-gray-700">برنامه مراقبتی فعالی برای این روز یافت نشد</p>
        </div>
      ) : (
        <div className="space-y-2">
          {timeline.map((item) => (
            <button
              key={item.occurrenceId}
              type="button"
              onClick={() => setSelectedId(item.occurrenceId)}
              className="flex w-full flex-wrap items-center justify-between gap-3 rounded-3xl border border-gray-100 bg-white p-3 text-right shadow-sm transition hover:border-medical-200"
            >
              <div className="min-w-0">
                <p className="truncate text-sm font-bold text-gray-900">{item.taskTitle}</p>
                <p className="mt-0.5 flex items-center gap-2 text-[11px] text-gray-500">
                  <span>{item.categoryTitle}</span>
                  <span className="inline-flex items-center gap-1"><Clock className="h-3 w-3" /> {formatCareTime(item.scheduledForUtc)}</span>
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
