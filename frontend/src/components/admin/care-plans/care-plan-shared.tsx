"use client";

import { ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { Inbox } from "lucide-react";
import { cn } from "@/lib/utils";
import { patientService } from "@/services/patient.service";
import { userService } from "@/services/user.service";
import { carePlanStatusClasses, carePlanStatusLabels } from "@/lib/care-plan-format";
import { CarePlanStatus } from "@/types/care-plan";

export function Card({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <div className={cn("rounded-3xl border border-slate-100 bg-white p-4 shadow-sm sm:p-5", className)}>
      {children}
    </div>
  );
}

export function SectionTitle({ title, icon, action }: { title: string; icon?: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-3 flex items-center justify-between gap-3">
      <h2 className="flex items-center gap-2 text-base font-black text-slate-900">
        {icon}
        {title}
      </h2>
      {action}
    </div>
  );
}

export function StatusBadge({ status }: { status: CarePlanStatus }) {
  return (
    <span className={cn("rounded-full border px-2.5 py-1 text-[11px] font-bold", carePlanStatusClasses[status])}>
      {carePlanStatusLabels[status]}
    </span>
  );
}

export function Pill({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <span className={cn("rounded-full border px-2.5 py-1 text-[11px] font-bold", className)}>{children}</span>
  );
}

export function EmptyState({ title, description, icon }: { title: string; description?: string; icon?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 rounded-3xl border border-dashed border-slate-200 bg-white p-8 text-center">
      <span className="text-slate-300">{icon ?? <Inbox className="h-8 w-8" />}</span>
      <p className="text-sm font-bold text-slate-700">{title}</p>
      {description && <p className="max-w-sm text-xs leading-6 text-slate-500">{description}</p>}
    </div>
  );
}

export function StatCard({ label, value, tone }: { label: string; value: ReactNode; tone?: string }) {
  return (
    <div className="rounded-2xl border border-slate-100 bg-white p-3 text-center shadow-sm">
      <p className="text-[11px] font-bold text-slate-500">{label}</p>
      <p className={cn("mt-1 text-xl font-black text-slate-900", tone)}>{value}</p>
    </div>
  );
}

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <label className="block space-y-1">
      <span className="block text-xs font-bold text-slate-700">{label}</span>
      {children}
      {hint && <span className="block text-[11px] text-slate-400">{hint}</span>}
    </label>
  );
}

export const inputClass =
  "min-h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none transition focus:border-teal-400 focus:bg-white";

/** فهرست بیماران برای انتخابگرها. */
export function usePatientOptions() {
  const query = useQuery({ queryKey: ["care-plan-patients"], queryFn: () => patientService.getAll() });
  return { patients: query.data ?? [], isLoading: query.isPending };
}

/** فهرست پرستاران/مسئولان قابل تخصیص. */
export function useCaregiverOptions(role?: string) {
  const query = useQuery({
    queryKey: ["care-plan-users", role ?? "all"],
    queryFn: () => userService.getUsers({ role, pageNumber: 1, pageSize: 300, isActive: true }),
  });
  return { users: query.data?.items ?? [], isLoading: query.isPending };
}

export function userName(u?: { firstName: string; lastName: string } | null): string {
  if (!u) return "—";
  return `${u.firstName ?? ""} ${u.lastName ?? ""}`.trim() || "—";
}
