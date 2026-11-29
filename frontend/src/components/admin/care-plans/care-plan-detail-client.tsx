"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { Archive, Copy, Loader2, Pause, Pencil, Play, Send, SquareCheck, LayoutDashboard, ClipboardCheck, Target, ListChecks, Pill, Activity, Tags, History } from "lucide-react";
import { cn } from "@/lib/utils";
import { carePlanService } from "@/services/care-plan.service";
import { CarePlanStatus } from "@/types/care-plan";
import { combineDateAndTime, displayOrDash, formatCareDate } from "@/lib/care-plan-format";
import { Card, EmptyState, Field, StatusBadge } from "./care-plan-shared";
import JalaliDateInput from "@/components/admin/ads/JalaliDateInput";
import { CareAssessmentPanel } from "./care-assessment-panel";
import { CareGoalsPanel } from "./care-goals-panel";
import { CareTasksPanel } from "./care-tasks-panel";
import { CareMedicationsPanel } from "./care-medications-panel";
import { CareMonitorsPanel } from "./care-monitors-panel";
import { CareCategoriesPanel } from "./care-categories-panel";
import { CareHistoryPanel } from "./care-history-panel";

const TABS = [
  { id: "overview", label: "مرور کلی", icon: LayoutDashboard },
  { id: "assessment", label: "ارزیابی", icon: ClipboardCheck },
  { id: "goals", label: "اهداف", icon: Target },
  { id: "tasks", label: "وظایف", icon: ListChecks },
  { id: "medications", label: "داروها", icon: Pill },
  { id: "monitors", label: "پایش", icon: Activity },
  { id: "categories", label: "دسته‌بندی", icon: Tags },
  { id: "history", label: "تاریخچه", icon: History },
] as const;

type TabId = (typeof TABS)[number]["id"];

export function CarePlanDetailClient({
  planId,
  basePath = "/dashboard/admin/care-plans",
}: {
  planId: number;
  /** مسیر پایهٔ ناوبری داخلی (پیش‌فرض پنل مدیر). */
  basePath?: string;
}) {
  const qc = useQueryClient();
  const router = useRouter();
  const [tab, setTab] = useState<TabId>("overview");
  const [showCopy, setShowCopy] = useState(false);
  const [copyStart, setCopyStart] = useState(new Date().toISOString().slice(0, 10));

  const plan = useQuery({ queryKey: ["care-plan", planId], queryFn: () => carePlanService.getById(planId) });

  const invalidate = () => qc.invalidateQueries({ queryKey: ["care-plan", planId] });

  const statusAction = useMutation({
    mutationFn: ({ action, reason }: { action: "publish" | "suspend" | "resume" | "complete" | "archive"; reason?: string }) =>
      carePlanService.changeStatus(planId, action, { reason }),
    onSuccess: () => {
      toast.success("وضعیت برنامه به‌روزرسانی شد");
      invalidate();
      qc.invalidateQueries({ queryKey: ["care-plans"] });
    },
    onError: () => toast.error("تغییر وضعیت انجام نشد"),
  });

  const copy = useMutation({
    mutationFn: () =>
      carePlanService.copy(planId, {
        title: `${plan.data?.title ?? ""} (کپی)`,
        startDate: combineDateAndTime(copyStart, "00:00")!,
        endDate: null,
        copyAssessment: true,
        copyGoals: true,
        copyTasks: true,
        copyMedications: true,
        copyMonitoring: true,
      }),
    onSuccess: (created) => {
      toast.success("برنامه کپی شد");
      router.push(`${basePath}/${created.id}`);
    },
    onError: () => toast.error("کپی برنامه انجام نشد"),
  });

  if (plan.isPending) {
    return (
      <div className="flex items-center justify-center p-16 text-slate-400">
        <Loader2 className="h-6 w-6 animate-spin" />
      </div>
    );
  }

  if (plan.isError || !plan.data) {
    return <EmptyState title="برنامه یافت نشد" description="شناسه برنامه نامعتبر است یا دسترسی کافی ندارید." />;
  }

  const p = plan.data;
  const st = p.status;

  return (
    <div className="space-y-4">
      <header className="space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-black text-slate-900">{p.title}</h1>
              <StatusBadge status={st} />
            </div>
            <p className="mt-1 text-xs text-slate-500">
              {p.careRecipientName} · نسخه {p.version} · از {formatCareDate(p.startDate)}
              {p.endDate ? ` تا ${formatCareDate(p.endDate)}` : ""}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-400">
              پرستار مسئول: {displayOrDash(p.primaryCaregiverName)} · سوپروایزر: {displayOrDash(p.supervisorName)}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link href={`${basePath}/${planId}/edit`} className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-600">
              <Pencil className="h-3.5 w-3.5" /> ویرایش
            </Link>
            <button type="button" onClick={() => setShowCopy((s) => !s)} className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-600">
              <Copy className="h-3.5 w-3.5" /> کپی
            </button>
            {st === CarePlanStatus.Draft && (
              <button type="button" disabled={statusAction.isPending} onClick={() => statusAction.mutate({ action: "publish" })} className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-3 py-2 text-xs font-bold text-white disabled:opacity-40">
                <Send className="h-3.5 w-3.5" /> انتشار
              </button>
            )}
            {st === CarePlanStatus.Active && (
              <>
                <button type="button" disabled={statusAction.isPending} onClick={() => statusAction.mutate({ action: "suspend" })} className="inline-flex items-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-bold text-amber-700 disabled:opacity-40">
                  <Pause className="h-3.5 w-3.5" /> توقف
                </button>
                <button type="button" disabled={statusAction.isPending} onClick={() => statusAction.mutate({ action: "complete" })} className="inline-flex items-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50 px-3 py-2 text-xs font-bold text-blue-700 disabled:opacity-40">
                  <SquareCheck className="h-3.5 w-3.5" /> تکمیل
                </button>
              </>
            )}
            {st === CarePlanStatus.Suspended && (
              <button type="button" disabled={statusAction.isPending} onClick={() => statusAction.mutate({ action: "resume" })} className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-3 py-2 text-xs font-bold text-white disabled:opacity-40">
                <Play className="h-3.5 w-3.5" /> ادامه
              </button>
            )}
            {(st === CarePlanStatus.Active || st === CarePlanStatus.Suspended || st === CarePlanStatus.Completed) && (
              <button
                type="button"
                disabled={statusAction.isPending}
                onClick={() => statusAction.mutate({ action: "archive", reason: "آرشیو توسط کاربر" })}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-500 disabled:opacity-40"
              >
                <Archive className="h-3.5 w-3.5" /> آرشیو
              </button>
            )}
          </div>
        </div>

        {showCopy && (
          <Card className="border-teal-100 bg-teal-50/40">
            <div className="flex flex-wrap items-end gap-3">
              <Field label="تاریخ شروع برنامه کپی‌شده">
                <JalaliDateInput value={copyStart} onChange={setCopyStart} />
              </Field>
              <button type="button" disabled={copy.isPending} onClick={() => copy.mutate()} className="rounded-xl bg-teal-600 px-4 py-2 text-xs font-bold text-white disabled:opacity-40">
                {copy.isPending ? "در حال کپی..." : "ایجاد کپی"}
              </button>
            </div>
          </Card>
        )}
      </header>

      <nav
        role="tablist"
        aria-label="بخش‌های برنامه مراقبت"
        className="flex flex-wrap gap-1.5 rounded-2xl border border-slate-100 bg-white p-1.5"
      >
        {TABS.map((t) => {
          const isActive = tab === t.id;
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              role="tab"
              type="button"
              aria-selected={isActive}
              onClick={() => setTab(t.id)}
              className={cn(
                "inline-flex min-h-10 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-3 text-xs font-bold transition-colors",
                isActive
                  ? "bg-teal-600 text-white shadow-sm"
                  : "text-slate-500 hover:bg-slate-50",
              )}
            >
              <Icon className="h-4 w-4" aria-hidden="true" />
              {t.label}
            </button>
          );
        })}
      </nav>

      {tab === "overview" && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Card className="text-center"><p className="text-[11px] font-bold text-slate-500">اهداف</p><p className="mt-1 text-xl font-black text-slate-900">{p.goals.length}</p></Card>
            <Card className="text-center"><p className="text-[11px] font-bold text-slate-500">وظایف فعال</p><p className="mt-1 text-xl font-black text-slate-900">{p.activeTasksCount}</p></Card>
            <Card className="text-center"><p className="text-[11px] font-bold text-slate-500">داروها</p><p className="mt-1 text-xl font-black text-slate-900">{p.medications.length}</p></Card>
            <Card className="text-center"><p className="text-[11px] font-bold text-slate-500">پایش‌ها</p><p className="mt-1 text-xl font-black text-slate-900">{p.vitalMonitors.length}</p></Card>
          </div>
          <Card>
            <p className="text-sm font-bold text-slate-800">توضیحات برنامه</p>
            <p className="mt-2 whitespace-pre-line text-xs leading-6 text-slate-600">{displayOrDash(p.description)}</p>
          </Card>
          {basePath.startsWith("/dashboard") && (
            <Link href={`/dashboard/admin/care-plans/board?patientId=${p.careRecipientId}`} className="inline-flex items-center gap-1.5 rounded-xl border border-teal-200 bg-teal-50 px-4 py-2 text-xs font-bold text-teal-700">
              مشاهده داشبورد اجرای روز این بیمار
            </Link>
          )}
        </div>
      )}

      {tab === "assessment" && <CareAssessmentPanel planId={planId} initial={p.assessment ?? null} />}
      {tab === "goals" && <CareGoalsPanel planId={planId} />}
      {tab === "tasks" && <CareTasksPanel planId={planId} />}
      {tab === "medications" && <CareMedicationsPanel planId={planId} patientId={p.careRecipientId} />}
      {tab === "monitors" && <CareMonitorsPanel planId={planId} />}
      {tab === "categories" && <CareCategoriesPanel planId={planId} />}
      {tab === "history" && <CareHistoryPanel planId={planId} />}
    </div>
  );
}
