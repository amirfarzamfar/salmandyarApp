"use client";

import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, CheckCircle2, Clock, ListChecks, Users } from "lucide-react";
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

export function NurseCareTasksClient() {
  const { user } = useUser();
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [scope, setScope] = useState<"mine" | "all">("mine");
  const [patientId, setPatientId] = useState("");
  const [selectedId, setSelectedId] = useState<number | null>(null);

  const { patients } = usePatientOptions();

  const occurrences = useQuery({
    queryKey: ["care-occurrences", { date, scope, patientId, userId: user?.id }],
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

  const grouped = useMemo(() => {
    const map = new Map<string, typeof list>();
    for (const item of list) {
      const key = item.careRecipientName || "بدون بیمار";
      map.set(key, [...(map.get(key) ?? []), item]);
    }
    return Array.from(map.entries());
  }, [list]);

  return (
    <div className="space-y-5">
      <header>
        <h1 className="text-xl font-black text-gray-900">وظایف مراقبتی</h1>
        <p className="mt-1 text-xs text-gray-500">اجرای وظایف امروز، ثبت نتیجه و پیگیری موارد عقب‌افتاده</p>
      </header>

      <div className="grid gap-3 rounded-3xl border border-gray-100 bg-white p-4 shadow-sm sm:grid-cols-3">
        <JalaliDateInput value={date} onChange={setDate} />
        <select
          className="min-h-11 w-full rounded-xl border border-gray-200 bg-gray-50 px-3 text-sm outline-none focus:border-medical-400 focus:bg-white"
          value={scope}
          onChange={(e) => setScope(e.target.value as "mine" | "all")}
        >
          <option value="mine">فقط وظایف من</option>
          <option value="all">همه وظایف قابل مشاهده</option>
        </select>
        <select
          className="min-h-11 w-full rounded-xl border border-gray-200 bg-gray-50 px-3 text-sm outline-none focus:border-medical-400 focus:bg-white"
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

      {occurrences.isPending ? (
        <div className="space-y-2">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-20 animate-pulse rounded-3xl bg-white" />
          ))}
        </div>
      ) : list.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-3xl border border-dashed border-gray-200 bg-white p-10 text-center">
          <ListChecks className="h-8 w-8 text-gray-300" />
          <p className="text-sm font-bold text-gray-700">وظیفه‌ای برای این روز ثبت نشده است</p>
          <p className="text-xs text-gray-400">تاریخ یا فیلترها را تغییر دهید.</p>
        </div>
      ) : (
        <div className="space-y-5">
          {grouped.map(([patientName, items]) => (
            <section key={patientName} className="space-y-2">
              <h2 className="flex items-center gap-1.5 text-xs font-black text-gray-600">
                <Users className="h-3.5 w-3.5 text-medical-500" /> {patientName}
                <span className="rounded-full bg-gray-100 px-2 py-0.5 text-[10px] text-gray-500">{items.length}</span>
              </h2>
              {items.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSelectedId(item.id)}
                  className="flex w-full flex-wrap items-center justify-between gap-3 rounded-3xl border border-gray-100 bg-white p-3 text-right shadow-sm transition hover:border-medical-200"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-gray-900">{item.taskTitle}</p>
                    <p className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-gray-500">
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
            </section>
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
