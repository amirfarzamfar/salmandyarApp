"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { Activity, Save, Trash2 } from "lucide-react";
import { carePlanService } from "@/services/care-plan.service";
import { CareVitalMetric, UpsertCarePlanVitalMonitorDto, vitalMetricLabelValues } from "@/types/care-plan";
import { vitalMetricLabels } from "@/lib/care-plan-format";
import { Card, EmptyState, Field, SectionTitle, inputClass } from "./care-plan-shared";

const empty: UpsertCarePlanVitalMonitorDto = {
  metric: CareVitalMetric.BloodPressure,
  isEnabled: true,
  frequencyPerDay: 1,
  alertLowerBound: null,
  alertUpperBound: null,
  alertInstruction: "",
  orderSourceText: "",
};

export function CareMonitorsPanel({ planId }: { planId: number }) {
  const qc = useQueryClient();
  const [form, setForm] = useState<UpsertCarePlanVitalMonitorDto>(empty);

  const list = useQuery({
    queryKey: ["care-monitors", planId],
    queryFn: () => carePlanService.getMonitors(planId),
  });

  const invalidate = () => qc.invalidateQueries({ queryKey: ["care-monitors", planId] });

  const save = useMutation({
    mutationFn: () => carePlanService.upsertMonitor(planId, form),
    onSuccess: () => {
      toast.success("پایش ذخیره شد");
      setForm(empty);
      invalidate();
    },
    onError: () => toast.error("ذخیره پایش انجام نشد"),
  });

  const remove = useMutation({
    mutationFn: (id: number) => carePlanService.deleteMonitor(id),
    onSuccess: () => {
      toast.success("پایش حذف شد");
      invalidate();
    },
    onError: () => toast.error("حذف پایش انجام نشد"),
  });

  const monitors = list.data ?? [];

  return (
    <Card>
      <SectionTitle title="پایش علائم حیاتی" icon={<Activity className="h-4 w-4 text-teal-600" />} />

      <div className="grid gap-3 rounded-2xl border border-teal-100 bg-teal-50/40 p-3 sm:grid-cols-2 lg:grid-cols-5">
        <Field label="متریک">
          <select className={inputClass} value={form.metric} onChange={(e) => setForm({ ...form, metric: Number(e.target.value) as CareVitalMetric })}>
            {vitalMetricLabelValues.map((m) => (
              <option key={m} value={m}>
                {vitalMetricLabels[m]}
              </option>
            ))}
          </select>
        </Field>
        <Field label="تعداد در روز">
          <input type="number" min={1} className={inputClass} value={form.frequencyPerDay ?? 1} onChange={(e) => setForm({ ...form, frequencyPerDay: Number(e.target.value) })} />
        </Field>
        <Field label="حد پایین هشدار">
          <input type="number" className={inputClass} value={form.alertLowerBound ?? ""} onChange={(e) => setForm({ ...form, alertLowerBound: e.target.value === "" ? null : Number(e.target.value) })} />
        </Field>
        <Field label="حد بالای هشدار">
          <input type="number" className={inputClass} value={form.alertUpperBound ?? ""} onChange={(e) => setForm({ ...form, alertUpperBound: e.target.value === "" ? null : Number(e.target.value) })} />
        </Field>
        <Field label="دستور/توضیح هشدار">
          <input className={inputClass} value={form.alertInstruction ?? ""} onChange={(e) => setForm({ ...form, alertInstruction: e.target.value })} />
        </Field>
        <div className="sm:col-span-2 lg:col-span-5">
          <button
            type="button"
            onClick={() => save.mutate()}
            disabled={save.isPending}
            className="inline-flex items-center gap-2 rounded-xl bg-teal-600 px-4 py-2 text-xs font-bold text-white disabled:opacity-40"
          >
            <Save className="h-4 w-4" /> ذخیره / به‌روزرسانی
          </button>
        </div>
      </div>

      <div className="mt-4 space-y-2">
        {list.isPending ? (
          <div className="h-16 animate-pulse rounded-2xl bg-slate-50" />
        ) : monitors.length === 0 ? (
          <EmptyState title="پایشی تعریف نشده است" description="متریک‌های علائم حیاتی موردنیاز را با حدود هشدار اضافه کنید." />
        ) : (
          monitors.map((m) => (
            <div key={m.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-100 bg-white p-3">
              <div>
                <p className="text-sm font-bold text-slate-800">{vitalMetricLabels[m.metric]}</p>
                <p className="mt-0.5 text-[11px] text-slate-500">
                  {m.isEnabled ? "فعال" : "غیرفعال"} · {m.frequencyPerDay ?? 1} بار در روز
                  {m.alertLowerBound !== null || m.alertUpperBound !== null
                    ? ` · محدوده ${m.alertLowerBound ?? "—"} تا ${m.alertUpperBound ?? "—"}`
                    : ""}
                </p>
              </div>
              <button type="button" onClick={() => remove.mutate(m.id)} className="rounded-xl border border-rose-100 bg-rose-50 p-2 text-rose-600" aria-label="حذف">
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))
        )}
      </div>
    </Card>
  );
}
