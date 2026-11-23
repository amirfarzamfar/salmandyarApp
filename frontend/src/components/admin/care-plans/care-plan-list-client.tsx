"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Activity, ClipboardList, LayoutDashboard, Plus, Search, User } from "lucide-react";
import { carePlanService } from "@/services/care-plan.service";
import { CarePlanStatus } from "@/types/care-plan";
import { carePlanStatusLabels, formatCareDate } from "@/lib/care-plan-format";
import { Card, EmptyState, StatusBadge, inputClass, usePatientOptions } from "./care-plan-shared";

export function CarePlanListClient({ initialPatientId = "" }: { initialPatientId?: string }) {
  const [patientId, setPatientId] = useState<string>(initialPatientId);
  const [status, setStatus] = useState<string>("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const { patients } = usePatientOptions();

  const query = useQuery({
    queryKey: ["care-plans", { patientId, status, search, page }],
    queryFn: () =>
      carePlanService.getPaged({
        patientId: patientId ? Number(patientId) : undefined,
        status: status === "" ? undefined : (Number(status) as CarePlanStatus),
        search: search.trim() || undefined,
        pageNumber: page,
        pageSize: 12,
      }),
  });

  const items = query.data?.items ?? [];
  const totalPages = query.data?.totalPages ?? 1;

  const statusOptions = useMemo(
    () => Object.entries(carePlanStatusLabels).map(([value, label]) => ({ value: Number(value), label })),
    [],
  );

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-black text-slate-900">برنامه‌های مراقبتی</h1>
          <p className="mt-1 text-xs text-slate-500 sm:text-sm">مدیریت، انتشار و پیگیری برنامه مراقبتی بیماران</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/dashboard/admin/care-plans/board"
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 transition hover:border-teal-300 hover:text-teal-700"
          >
            <LayoutDashboard className="h-4 w-4" />
            داشبورد اجرای روز
          </Link>
          <Link
            href="/dashboard/admin/care-plans/new"
            className="inline-flex items-center gap-2 rounded-xl bg-teal-600 px-3 py-2 text-xs font-bold text-white transition hover:bg-teal-700"
          >
            <Plus className="h-4 w-4" />
            برنامه جدید
          </Link>
        </div>
      </header>

      <Card>
        <div className="grid gap-3 sm:grid-cols-3">
          <label className="relative">
            <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              className={`${inputClass} pr-10`}
              placeholder="جست‌وجوی عنوان برنامه"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
            />
          </label>
          <select
            className={inputClass}
            value={patientId}
            onChange={(e) => {
              setPatientId(e.target.value);
              setPage(1);
            }}
          >
            <option value="">همه بیماران</option>
            {patients.map((p) => (
              <option key={p.id} value={p.id}>
                {p.firstName} {p.lastName}
              </option>
            ))}
          </select>
          <select
            className={inputClass}
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
          >
            <option value="">همه وضعیت‌ها</option>
            {statusOptions.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>
        </div>
      </Card>

      {query.isPending ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-40 animate-pulse rounded-3xl bg-white" />
          ))}
        </div>
      ) : query.isError ? (
        <EmptyState title="دریافت برنامه‌ها انجام نشد" description="اتصال خود را بررسی و دوباره تلاش کنید." />
      ) : items.length === 0 ? (
        <EmptyState
          title="برنامه‌ای یافت نشد"
          description="با تغییر فیلترها جست‌وجو کنید یا برنامه مراقبتی جدیدی ایجاد کنید."
          icon={<ClipboardList className="h-8 w-8" />}
        />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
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
              <p className="mt-2 flex items-center gap-1.5 text-xs text-slate-600">
                <User className="h-3.5 w-3.5 text-slate-400" />
                {plan.careRecipientName}
              </p>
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

      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-2">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-600 disabled:opacity-40"
          >
            قبلی
          </button>
          <span className="text-xs font-bold text-slate-500">
            صفحه {page} از {totalPages}
          </span>
          <button
            type="button"
            disabled={page >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-600 disabled:opacity-40"
          >
            بعدی
          </button>
        </div>
      )}
    </div>
  );
}
