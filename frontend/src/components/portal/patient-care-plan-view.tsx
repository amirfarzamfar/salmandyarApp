"use client";

import { useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Activity, CalendarDays, CheckCircle2, Circle, HeartPulse, Lightbulb, Target } from "lucide-react";
import { cn } from "@/lib/utils";
import { portalCarePlanService } from "@/services/portal-care-plan.service";
import { CareTaskStatus } from "@/types/care-plan";
import {
  formatCareDateTime,
  formatCareTime,
  goalStatusLabels,
  goalTypeLabels,
} from "@/lib/care-plan-format";
import {
  createHubConnection,
  isRealtimeEnabled,
  reportSignalRError,
  stopHubConnectionSafely,
} from "@/lib/network";
import { PortalCard } from "@/components/portal/ui/portal-card";

export function PatientCarePlanView({ patientId }: { patientId?: number }) {
  const qc = useQueryClient();

  const planQuery = useQuery({
    queryKey: ["portal-care-plan"],
    queryFn: () => portalCarePlanService.getActive(),
  });

  const adviceQuery = useQuery({
    queryKey: ["portal-care-plan-advice"],
    queryFn: () => portalCarePlanService.getAdvice(),
  });

  // اتصال Realtime به هاب خدمات برای دریافت به‌روزرسانی وظایف/برنامه بیمار.
  useEffect(() => {
    if (!patientId || !isRealtimeEnabled()) return;
    const connection = createHubConnection({ hubPath: "/serviceHub" });
    let isActive = true;
    let startPromise: Promise<void> | null = null;
    let retryTimer: ReturnType<typeof setTimeout> | null = null;

    const refresh = () => {
      qc.invalidateQueries({ queryKey: ["portal-care-plan"] });
      qc.invalidateQueries({ queryKey: ["portal-care-plan-advice"] });
    };

    const startConnection = async () => {
      try {
        startPromise = connection.start();
        await startPromise;
        if (!isActive) {
          await stopHubConnectionSafely(connection);
          return;
        }
        await connection.invoke("JoinPatientGroup", patientId.toString());
        connection.on("ReceiveCareTaskUpdate", refresh);
        connection.on("ReceiveCarePlanUpdate", refresh);
      } catch (err) {
        if (!isActive) return;
        reportSignalRError("SignalR care plan connection error", err);
        retryTimer = setTimeout(() => void startConnection(), 5000);
      } finally {
        startPromise = null;
      }
    };

    void startConnection();

    return () => {
      isActive = false;
      if (retryTimer) clearTimeout(retryTimer);
      connection.off("ReceiveCareTaskUpdate");
      connection.off("ReceiveCarePlanUpdate");
      void stopHubConnectionSafely(connection, startPromise);
    };
  }, [patientId, qc]);

  if (planQuery.isPending) {
    return <div className="h-40 animate-pulse rounded-3xl bg-white" />;
  }

  const plan = planQuery.data;

  if (!plan) {
    return (
      <PortalCard className="border border-dashed border-slate-200 bg-white p-6 text-center">
        <HeartPulse className="mx-auto mb-2 h-7 w-7 text-slate-300" />
        <p className="text-sm font-black text-slate-800">هنوز برنامه مراقبتی فعالی برای شما تنظیم نشده است</p>
        <p className="mt-1 text-xs leading-6 text-slate-500">
          پس از تنظیم برنامه توسط تیم مراقبت، اهداف، وظایف روزانه و توصیه‌ها در همین بخش نمایش داده می‌شود.
        </p>
      </PortalCard>
    );
  }

  const completed = plan.todayTasks.filter((t) => t.status === CareTaskStatus.Completed).length;

  return (
    <div className="space-y-5">
      <PortalCard className="border border-slate-100 bg-white p-4 shadow-sm sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="flex items-center gap-2 text-base font-black text-slate-900">
              <HeartPulse className="h-5 w-5 text-teal-600" />
              {plan.title}
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              از {new Date(plan.startDate).toLocaleDateString("fa-IR")}
              {plan.primaryCaregiverName ? ` · مسئول: ${plan.primaryCaregiverName}` : ""}
            </p>
          </div>
          <span className="rounded-full bg-teal-50 px-3 py-1 text-[11px] font-bold text-teal-800">نسخه {plan.version}</span>
        </div>
        {plan.description && <p className="mt-3 text-sm leading-6 text-slate-600">{plan.description}</p>}

        <div className="mt-4">
          <div className="mb-1.5 flex items-center justify-between text-xs font-bold text-slate-600">
            <span>پیشرفت امروز</span>
            <span>{completed} از {plan.todayTasks.length}</span>
          </div>
          <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
            <div className="h-full rounded-full bg-teal-500 transition-all" style={{ width: `${plan.progressPercent}%` }} />
          </div>
        </div>
      </PortalCard>

      <section>
        <h3 className="mb-3 flex items-center gap-2 text-sm font-black text-slate-800">
          <CalendarDays className="h-4 w-4 text-teal-600" /> وظایف امروز
        </h3>
        {plan.todayTasks.length === 0 ? (
          <PortalCard className="border border-dashed border-slate-200 bg-white p-5 text-center text-xs text-slate-500">
            برای امروز وظیفه‌ای ثبت نشده است.
          </PortalCard>
        ) : (
          <div className="space-y-3">
            {plan.todayTasks.map((task) => {
              const isDone = task.status === CareTaskStatus.Completed;
              return (
                <PortalCard key={task.occurrenceId} className="flex items-center gap-3 border border-slate-100 bg-white p-4 shadow-sm">
                  <span className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl", isDone ? "bg-teal-50 text-teal-600" : "bg-slate-50 text-slate-400")}>
                    {isDone ? <CheckCircle2 className="h-5 w-5" /> : <Circle className="h-5 w-5" />}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-bold text-slate-800">{task.title}</p>
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      {task.categoryTitle} · {formatCareTime(task.scheduledForUtc)}
                      {isDone && task.completedAtUtc ? ` · انجام‌شده در ${formatCareTime(task.completedAtUtc)}` : ""}
                    </p>
                    {task.advice && <p className="mt-1 rounded-lg bg-amber-50 px-2 py-1 text-[11px] leading-5 text-amber-800">{task.advice}</p>}
                  </div>
                </PortalCard>
              );
            })}
          </div>
        )}
      </section>

      {plan.goals.length > 0 && (
        <section>
          <h3 className="mb-3 flex items-center gap-2 text-sm font-black text-slate-800">
            <Target className="h-4 w-4 text-teal-600" /> اهداف مراقبتی
          </h3>
          <div className="grid gap-3 sm:grid-cols-2">
            {plan.goals.map((goal) => (
              <PortalCard key={goal.id} className="border border-slate-100 bg-white p-4 shadow-sm">
                <p className="text-sm font-bold text-slate-800">{goal.title}</p>
                <p className="mt-1 text-[11px] text-slate-500">
                  {goalTypeLabels[goal.type]} · {goalStatusLabels[goal.status]}
                  {goal.targetValue ? ` · هدف: ${goal.targetValue}` : ""}
                </p>
                {goal.description && <p className="mt-1.5 text-xs leading-5 text-slate-600">{goal.description}</p>}
              </PortalCard>
            ))}
          </div>
        </section>
      )}

      {(adviceQuery.data?.length ?? 0) > 0 && (
        <section>
          <h3 className="mb-3 flex items-center gap-2 text-sm font-black text-slate-800">
            <Lightbulb className="h-4 w-4 text-amber-500" /> توصیه‌های مراقبتی
          </h3>
          <div className="space-y-3">
            {adviceQuery.data!.map((item, index) => (
              <PortalCard key={`${item.title}-${index}`} className="border-r-4 border-amber-200 bg-white p-4 shadow-sm">
                <p className="flex items-center gap-1.5 text-sm font-bold text-slate-800">
                  <Activity className="h-3.5 w-3.5 text-amber-500" /> {item.title}
                </p>
                <p className="mt-1 text-xs leading-6 text-slate-600">{item.advice}</p>
                <p className="mt-1 text-[10px] text-slate-400">{formatCareDateTime(item.recordedAtUtc)}</p>
              </PortalCard>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
