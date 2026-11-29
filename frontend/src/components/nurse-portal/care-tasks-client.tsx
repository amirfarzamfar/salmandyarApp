"use client";

import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Filter,
  ListChecks,
  Users,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useUser } from "@/components/auth/UserContext";
import { careTaskService } from "@/services/care-task.service";
import { CareTaskStatus } from "@/types/care-plan";
import {
  careTaskPriorityClasses,
  careTaskPriorityLabels,
  careTaskStatusClasses,
  careTaskStatusLabels,
  formatCareTime,
} from "@/lib/care-plan-format";
import { usePatientOptions } from "@/components/admin/care-plans/care-plan-shared";
import { CareTaskExecuteDrawer } from "@/components/admin/care-plans/care-task-execute-drawer";
import JalaliDateInput from "@/components/admin/ads/JalaliDateInput";
import { ClinicalPanel } from "@/components/nurse-portal/ui/clinical-panel";
import { ClinicalStatTile } from "@/components/nurse-portal/ui/clinical-stat-tile";
import { ClinicalStatusBadge } from "@/components/nurse-portal/ui/clinical-status-badge";
import {
  ClinicalEmptyState,
  ClinicalErrorState,
  ClinicalListSkeleton,
} from "@/components/nurse-portal/ui/clinical-states";

type TaskQuickFilter = "all" | "remaining" | "done" | "overdue";

const QUICK_FILTERS: { id: TaskQuickFilter; label: string }[] = [
  { id: "all", label: "همه" },
  { id: "remaining", label: "باقی‌مانده" },
  { id: "done", label: "انجام‌شده" },
  { id: "overdue", label: "عقب‌افتاده" },
];

export function NurseCareTasksClient() {
  const { user } = useUser();
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [scope, setScope] = useState<"mine" | "all">("mine");
  const [patientId, setPatientId] = useState("");
  const [quickFilter, setQuickFilter] = useState<TaskQuickFilter>("all");
  const [selectedId, setSelectedId] = useState<number | null>(null);

  const { patients } = usePatientOptions();

  const occurrences = useQuery({
    queryKey: ["care-occurrences", { date, scope, userId: user?.id }],
    queryFn: () =>
      careTaskService.getOccurrences({
        date,
        assignedTo: scope === "mine" ? (user?.id ?? undefined) : undefined,
      }),
  });

  const detail = useQuery({
    queryKey: ["care-occurrence", selectedId],
    queryFn: () => careTaskService.getOccurrenceById(selectedId!),
    enabled: selectedId !== null,
  });

  const list = useMemo(() => {
    const items = occurrences.data ?? [];
    return patientId ? items.filter((i) => i.careRecipientId === Number(patientId)) : items;
  }, [occurrences.data, patientId]);

  const summary = useMemo(() => {
    const total = list.length;
    const done = list.filter(
      (i) => i.status === CareTaskStatus.Completed || i.status === CareTaskStatus.Skipped
    ).length;
    const remaining = list.filter(
      (i) => i.status === CareTaskStatus.Pending || i.status === CareTaskStatus.InProgress
    ).length;
    const overdue = list.filter(
      (i) => i.isOverdue && i.status !== CareTaskStatus.Completed && i.status !== CareTaskStatus.Cancelled
    ).length;
    return { total, done, remaining, overdue };
  }, [list]);

  const filtered = useMemo(() => {
    return list.filter((item) => {
      if (quickFilter === "remaining") {
        return item.status === CareTaskStatus.Pending || item.status === CareTaskStatus.InProgress;
      }
      if (quickFilter === "done") {
        return item.status === CareTaskStatus.Completed || item.status === CareTaskStatus.Skipped;
      }
      if (quickFilter === "overdue") {
        return (
          item.isOverdue &&
          item.status !== CareTaskStatus.Completed &&
          item.status !== CareTaskStatus.Cancelled
        );
      }
      return true;
    });
  }, [list, quickFilter]);

  const grouped = useMemo(() => {
    const map = new Map<string, typeof filtered>();
    for (const item of filtered) {
      const key = item.careRecipientName || "بدون بیمار";
      map.set(key, [...(map.get(key) ?? []), item]);
    }
    return Array.from(map.entries());
  }, [filtered]);

  return (
    <div className="space-y-5">
      <header className="clinical-panel p-4">
        <h1 className="text-lg font-black text-clinical-ink">وظایف مراقبتی</h1>
        <p className="mt-1 text-xs font-medium text-clinical-muted">
          اجرای وظایف شیفت، ثبت نتیجه و پیگیری موارد عقب‌افتاده
        </p>
      </header>

      <ClinicalPanel title="فیلترها" icon={Filter} noPadding>
        <div className="grid gap-3 p-4 sm:grid-cols-3">
          <JalaliDateInput value={date} onChange={setDate} />
          <select
            aria-label="محدوده وظایف"
            className="min-h-11 w-full rounded-xl border border-clinical-line bg-clinical-surface-muted px-3 text-sm font-bold text-clinical-ink outline-none focus:border-medical-300 focus:bg-white"
            value={scope}
            onChange={(e) => setScope(e.target.value as "mine" | "all")}
          >
            <option value="mine">فقط وظایف من</option>
            <option value="all">همه وظایف قابل مشاهده</option>
          </select>
          <select
            aria-label="فیلتر بر اساس بیمار"
            className="min-h-11 w-full rounded-xl border border-clinical-line bg-clinical-surface-muted px-3 text-sm font-bold text-clinical-ink outline-none focus:border-medical-300 focus:bg-white"
            value={patientId}
            onChange={(e) => setPatientId(e.target.value)}
          >
            <option value="">همه بیماران</option>
            {patients.map((p) => (
              <option key={p.id} value={p.id}>
                {p.firstName} {p.lastName}
              </option>
            ))}
          </select>
        </div>
      </ClinicalPanel>

      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <ClinicalStatTile icon={ListChecks} label="کل وظایف" value={summary.total} tone="neutral" />
        <ClinicalStatTile icon={CheckCircle2} label="انجام‌شده" value={summary.done} tone="normal" />
        <ClinicalStatTile
          icon={Clock}
          label="باقی‌مانده"
          value={summary.remaining}
          tone={summary.remaining > 0 ? "pending" : "normal"}
        />
        <ClinicalStatTile
          icon={AlertTriangle}
          label="عقب‌افتاده"
          value={summary.overdue}
          tone={summary.overdue > 0 ? "critical" : "normal"}
        />
      </section>

      <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-hide">
        {QUICK_FILTERS.map((filter) => (
          <button
            key={filter.id}
            type="button"
            onClick={() => setQuickFilter(filter.id)}
            aria-pressed={quickFilter === filter.id}
            className={cn(
              "min-h-9 shrink-0 rounded-xl px-4 text-xs font-black whitespace-nowrap transition-colors",
              quickFilter === filter.id
                ? "bg-medical-500 text-white shadow-glow-medical"
                : "border border-clinical-line bg-white text-clinical-muted"
            )}
          >
            {filter.label}
          </button>
        ))}
      </div>

      {occurrences.isPending ? (
        <ClinicalListSkeleton rows={4} />
      ) : occurrences.isError ? (
        <ClinicalErrorState onRetry={() => occurrences.refetch()} />
      ) : filtered.length === 0 ? (
        <div className="clinical-panel">
          <ClinicalEmptyState
            icon={ListChecks}
            title="وظیفه‌ای یافت نشد"
            description="برای این تاریخ یا فیلترها وظیفه‌ای ثبت نشده است."
          />
        </div>
      ) : (
        <div className="space-y-4">
          {grouped.map(([patientName, items]) => (
            <ClinicalPanel
              key={patientName}
              title={patientName}
              icon={Users}
              count={items.length}
              bodyClassName="divide-y divide-clinical-line"
            >
              {items.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSelectedId(item.id)}
                  className="flex w-full flex-col gap-2 p-4 text-right transition-colors hover:bg-clinical-surface-muted"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-clinical-ink">{item.taskTitle}</p>
                      <p className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] font-medium text-clinical-muted">
                        {item.categoryTitle ? <span>{item.categoryTitle}</span> : null}
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3 w-3" aria-hidden="true" />
                          {formatCareTime(item.scheduledForUtc)}
                        </span>
                      </p>
                    </div>
                    {item.isOverdue &&
                    item.status !== CareTaskStatus.Completed &&
                    item.status !== CareTaskStatus.Cancelled ? (
                      <ClinicalStatusBadge tone="critical" size="sm" icon={AlertTriangle}>
                        عقب‌افتاده
                      </ClinicalStatusBadge>
                    ) : null}
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className={cn(
                        "rounded-full border px-2 py-0.5 text-[10px] font-bold",
                        careTaskPriorityClasses[item.priority]
                      )}
                    >
                      {careTaskPriorityLabels[item.priority]}
                    </span>
                    <span
                      className={cn(
                        "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-bold",
                        careTaskStatusClasses[item.status]
                      )}
                    >
                      {item.status === CareTaskStatus.Completed ? (
                        <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                      ) : null}
                      {careTaskStatusLabels[item.status]}
                    </span>
                    {item.assignedToName ? (
                      <span className="inline-flex items-center gap-1 rounded-full border border-clinical-line bg-clinical-surface-muted px-2 py-0.5 text-[10px] font-bold text-clinical-muted">
                        <Users className="h-3 w-3" aria-hidden="true" />
                        {item.assignedToName}
                      </span>
                    ) : null}
                  </div>

                  {item.instructions ? (
                    <p className="line-clamp-2 text-[11px] font-medium leading-5 text-clinical-muted">
                      {item.instructions}
                    </p>
                  ) : null}
                </button>
              ))}
            </ClinicalPanel>
          ))}
        </div>
      )}

      <CareTaskExecuteDrawer
        open={selectedId !== null}
        occurrence={detail.data ?? null}
        onClose={() => setSelectedId(null)}
        canApprove
        onChanged={() => occurrences.refetch()}
      />
    </div>
  );
}
