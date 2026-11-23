"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Activity, ChevronLeft, ClipboardList, Plus, User } from "lucide-react";
import { cn } from "@/lib/utils";
import { carePlanService } from "@/services/care-plan.service";
import { carePlanStatusClasses, carePlanStatusLabels, formatCareDate } from "@/lib/care-plan-format";

/** فهرست و ایجاد برنامه‌های مراقبتی بیمار از پنل پرستار. */
export function PatientCarePlanTab({ patientId }: { patientId: number }) {
  const query = useQuery({
    queryKey: ["care-plans", { patientId }],
    queryFn: () => carePlanService.getPaged({ patientId, pageNumber: 1, pageSize: 50 }),
  });

  const items = query.data?.items ?? [];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-black text-gray-900 dark:text-gray-100">برنامه‌های مراقبتی بیمار</h2>
          <p className="mt-0.5 text-xs text-gray-500 dark:text-gray-400">مشاهده، ایجاد و پیگیری برنامه‌های مراقبتی این بیمار</p>
        </div>
        <Link
          href={`/nurse-portal/care-plans/new?patientId=${patientId}`}
          className="inline-flex items-center gap-2 rounded-2xl bg-medical-600 px-4 py-2.5 text-xs font-black text-white shadow-soft-md transition active:scale-95"
        >
          <Plus className="h-4 w-4" />
          برنامه مراقبتی جدید
        </Link>
      </div>

      {query.isPending ? (
        <div className="h-24 animate-pulse rounded-3xl bg-white" />
      ) : query.isError ? (
        <div className="rounded-3xl border border-amber-100 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          دریافت برنامه‌های مراقبتی با مشکل روبه‌رو شد. کمی بعد دوباره تلاش کنید.
        </div>
      ) : items.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-3xl border border-dashed border-gray-200 bg-white p-10 text-center">
          <ClipboardList className="h-8 w-8 text-gray-300" />
          <p className="text-sm font-bold text-gray-700">هنوز برنامه مراقبتی برای این بیمار ثبت نشده است</p>
          <p className="text-xs text-gray-400">برای شروع، یک برنامه مراقبتی جدید ایجاد کنید.</p>
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {items.map((plan) => (
            <Link
              key={plan.id}
              href={`/nurse-portal/care-plans/${plan.id}`}
              className="group rounded-3xl border border-gray-100 bg-white p-4 shadow-sm transition hover:border-medical-200"
            >
              <div className="flex items-start justify-between gap-2">
                <h3 className="text-sm font-black text-gray-900 group-hover:text-medical-700">{plan.title}</h3>
                <span className={cn("rounded-full border px-2.5 py-1 text-[11px] font-bold", carePlanStatusClasses[plan.status])}>
                  {carePlanStatusLabels[plan.status]}
                </span>
              </div>
              <p className="mt-2 flex items-center gap-1.5 text-xs text-gray-600">
                <User className="h-3.5 w-3.5 text-gray-400" />
                {plan.careRecipientName}
              </p>
              <p className="mt-1 text-[11px] text-gray-400">
                نسخه {plan.version} · از {formatCareDate(plan.startDate)}
                {plan.primaryCaregiverName ? ` · مسئول: ${plan.primaryCaregiverName}` : ""}
              </p>
              <div className="mt-3 flex flex-wrap items-center gap-2 text-[11px]">
                <span className="inline-flex items-center gap-1 rounded-full bg-gray-100 px-2 py-0.5 font-bold text-gray-600">
                  <ClipboardList className="h-3 w-3" /> {plan.activeTasksCount} وظیفه فعال
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 font-bold text-amber-700">
                  <Activity className="h-3 w-3" /> {plan.pendingOccurrencesToday} در انتظار امروز
                </span>
                <ChevronLeft className="ml-auto h-4 w-4 text-gray-300 transition group-hover:text-medical-500" />
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
