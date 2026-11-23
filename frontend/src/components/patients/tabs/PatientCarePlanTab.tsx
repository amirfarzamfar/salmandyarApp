"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Activity, ClipboardList, LayoutDashboard, Plus } from "lucide-react";
import { carePlanService } from "@/services/care-plan.service";
import { formatCareDate } from "@/lib/care-plan-format";
import { Card, EmptyState, StatusBadge } from "@/components/admin/care-plans/care-plan-shared";

export default function PatientCarePlanTab({ patientId }: { patientId: number }) {
  const query = useQuery({
    queryKey: ["care-plans", "patient-tab", patientId],
    queryFn: () => carePlanService.getPaged({ patientId, pageNumber: 1, pageSize: 50 }),
    enabled: Number.isFinite(patientId),
  });

  const items = query.data?.items ?? [];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-black text-slate-900">برنامه‌های مراقبتی بیمار</h2>
          <p className="mt-1 text-xs text-slate-500">برنامه‌های ثبت‌شده، وضعیت و پیشرفت اجرا</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href={`/dashboard/admin/care-plans/board?patientId=${patientId}`}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 transition hover:border-teal-300 hover:text-teal-700"
          >
            <LayoutDashboard className="h-4 w-4" />
            داشبورد اجرا
          </Link>
          <Link
            href={`/dashboard/admin/care-plans/new?patientId=${patientId}`}
            className="inline-flex items-center gap-2 rounded-xl bg-teal-600 px-3 py-2 text-xs font-bold text-white transition hover:bg-teal-700"
          >
            <Plus className="h-4 w-4" />
            برنامه جدید
          </Link>
        </div>
      </div>

      {query.isPending ? (
        <div className="grid gap-3 sm:grid-cols-2">
          {[0, 1].map((i) => (
            <div key={i} className="h-32 animate-pulse rounded-3xl bg-slate-50" />
          ))}
        </div>
      ) : query.isError ? (
        <EmptyState title="دریافت برنامه‌ها انجام نشد" description="اتصال خود را بررسی و دوباره تلاش کنید." />
      ) : items.length === 0 ? (
        <EmptyState
          title="برنامه مراقبتی ثبت نشده است"
          description="برای این بیمار هنوز برنامه مراقبتی ایجاد نشده است."
          icon={<ClipboardList className="h-8 w-8" />}
        />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {items.map((plan) => (
            <Link
              key={plan.id}
              href={`/dashboard/admin/care-plans/${plan.id}`}
              className="group rounded-3xl border border-slate-100 bg-white p-4 shadow-sm transition hover:border-teal-200 hover:shadow-md"
            >
              <div className="flex items-start justify-between gap-2">
                <h3 className="text-sm font-black text-slate-900 group-hover:text-teal-700">{plan.title}</h3>
                <StatusBadge status={plan.status} />
              </div>
              <p className="mt-1 text-[11px] text-slate-400">
                نسخه {plan.version} · از {formatCareDate(plan.startDate)}
              </p>
              <div className="mt-3 flex flex-wrap gap-2 text-[11px]">
                <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 font-bold text-slate-600">
                  <ClipboardList className="h-3 w-3" /> {plan.activeTasksCount} وظیفه فعال
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 font-bold text-amber-700">
                  <Activity className="h-3 w-3" /> {plan.pendingOccurrencesToday} در انتظار امروز
                </span>
              </div>
              {plan.primaryCaregiverName && (
                <p className="mt-2 text-[11px] text-slate-400">مسئول: {plan.primaryCaregiverName}</p>
              )}
            </Link>
          ))}
        </div>
      )}

      {items.length > 0 && (
        <div className="pt-1 text-center">
          <Link
            href={`/dashboard/admin/care-plans?patientId=${patientId}`}
            className="text-xs font-bold text-teal-700 underline-offset-2 hover:underline"
          >
            مشاهده همه برنامه‌های این بیمار
          </Link>
        </div>
      )}

      <Card className="border-dashed">
        <p className="text-[11px] leading-6 text-slate-500">
          برنامه مراقبتی شامل ارزیابی بالینی، اهداف، وظایف دوره‌ای، دارو و پایش علائم حیاتی است و اجرای آن در
          داشبورد اجرای روز و پنل پرستار پیگیری می‌شود.
        </p>
      </Card>
    </div>
  );
}
