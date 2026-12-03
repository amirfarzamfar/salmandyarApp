"use client";

import Link from "next/link";
import { ClipboardPenLine, HeartPulse } from "lucide-react";
import { PatientSelfServiceAccessSummary } from "@/types/patient-self-service";
import { cn } from "@/lib/utils";

interface PatientSelfServiceShortcutProps {
  accessSummary: PatientSelfServiceAccessSummary;
}

export function PatientSelfServiceShortcut({ accessSummary }: PatientSelfServiceShortcutProps) {
  const vitalsEnabled = Boolean(
    accessSummary.features.find((feature) => feature.featureKey === "VitalSigns")?.canSubmitNow
  );
  const medicationEnabled = Boolean(
    accessSummary.features.find((feature) => feature.featureKey === "MedicationKardex")?.canSubmitNow
  );

  const shortcuts = [
    { label: "ثبت علائم", href: "/portal/vitals", enabled: vitalsEnabled, icon: HeartPulse },
    { label: "ثبت دارو", href: "/portal/medications", enabled: medicationEnabled, icon: ClipboardPenLine },
  ];

  return (
    <section className="relative overflow-hidden rounded-3xl border border-slate-200 bg-white p-4 shadow-soft-sm">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-teal-500 to-emerald-500 text-white shadow-lg shadow-teal-500/20">
            <HeartPulse className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h2 className="text-sm font-black text-slate-900">ثبت علائم و داروها توسط شما</h2>
            <p className="mt-0.5 text-xs leading-5 text-slate-500">
              برای فعال‌سازی این قابلیت با کارشناسان سالمندیار درخواست دهید.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {shortcuts.map(({ label, href, enabled, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              className={cn(
                "inline-flex min-h-10 items-center justify-center gap-2 rounded-2xl border px-4 text-sm font-bold transition",
                enabled
                  ? "border-teal-200 bg-teal-50 text-teal-800 hover:border-teal-300 hover:bg-teal-100"
                  : "border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100"
              )}
            >
              <Icon className="h-4 w-4" aria-hidden="true" />
              {label}
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
