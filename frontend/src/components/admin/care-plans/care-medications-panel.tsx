"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { CheckCircle2, ExternalLink, Pill, Plus, ShieldCheck, Trash2 } from "lucide-react";
import { carePlanService } from "@/services/care-plan.service";
import { medicationService } from "@/services/medication.service";
import {
  CareMedicationSourceType,
  CarePlanMedication,
  CreateCarePlanMedicationItemDto,
  MedicationFrequencyType,
} from "@/types/care-plan";
import { formatCareDate, medicationFrequencyLabels, medicationStatusLabels } from "@/lib/care-plan-format";
import JalaliDateInput from "@/components/admin/ads/JalaliDateInput";
import { Card, EmptyState, Field, SectionTitle, inputClass } from "./care-plan-shared";

/** استخراج ساعات مصرف از جزئیات تناوب کاردکس (مثال: «08:00,20:00» یا «0,1|08:00,20:00»). */
function parseTimesFromFrequency(frequencyDetail?: string | null): string[] {
  if (!frequencyDetail) return [];
  const part = frequencyDetail.includes("|") ? frequencyDetail.split("|")[1] ?? "" : frequencyDetail;
  return part
    .split(",")
    .map((t) => t.trim())
    .filter((t) => /^\d{1,2}:\d{2}$/.test(t));
}

const today = () => new Date().toISOString().slice(0, 10);

const emptyForm = (planId: number): CreateCarePlanMedicationItemDto => ({
  carePlanId: planId,
  patientMedicationId: null,
  name: "",
  dosage: "",
  unit: "",
  route: "خوراکی",
  frequencyType: MedicationFrequencyType.Daily,
  frequencyDetail: null,
  timesPerDay: [],
  startDate: today(),
  endDate: null,
  instructions: "",
  source: CareMedicationSourceType.DoctorOrder,
  orderSourceText: "کاردکس دارویی بیمار",
});

export function CareMedicationsPanel({ planId, patientId }: { planId: number; patientId?: number | null }) {
  const qc = useQueryClient();
  const [form, setForm] = useState<CreateCarePlanMedicationItemDto>(emptyForm(planId));
  const [selectedId, setSelectedId] = useState<string>("");
  const [showForm, setShowForm] = useState(false);

  const list = useQuery({
    queryKey: ["care-medications", planId],
    queryFn: () => carePlanService.getMedications(planId),
  });

  const cardex = useQuery({
    queryKey: ["cardex-medications", patientId],
    queryFn: () => medicationService.getPatientMedications(patientId!),
    enabled: Boolean(patientId),
  });

  const invalidate = () => qc.invalidateQueries({ queryKey: ["care-medications", planId] });

  const create = useMutation({
    mutationFn: () => carePlanService.createMedication({ ...form, carePlanId: planId }),
    onSuccess: () => {
      toast.success("داروی کاردکس به برنامه افزوده شد");
      setForm(emptyForm(planId));
      setSelectedId("");
      setShowForm(false);
      invalidate();
    },
    onError: () => toast.error("افزودن دارو انجام نشد"),
  });

  const confirm = useMutation({
    mutationFn: ({ med, source }: { med: CarePlanMedication; source: string }) =>
      carePlanService.confirmMedication(med.id, { orderSourceText: source || med.orderSourceText || "کاردکس دارویی بیمار" }),
    onSuccess: () => {
      toast.success("دارو تأیید شد");
      invalidate();
    },
    onError: () => toast.error("تأیید دارو انجام نشد"),
  });

  const deactivate = useMutation({
    mutationFn: (id: number) => carePlanService.deactivateMedication(id),
    onSuccess: () => {
      toast.success("دارو غیرفعال شد");
      invalidate();
    },
    onError: () => toast.error("غیرفعال‌سازی دارو انجام نشد"),
  });

  const meds = list.data ?? [];

  const usedCardexIds = useMemo(
    () => new Set(meds.map((m) => m.patientMedicationId).filter((id): id is number => typeof id === "number")),
    [meds],
  );
  const availableCardex = useMemo(
    () => (cardex.data ?? []).filter((m) => !usedCardexIds.has(m.id)),
    [cardex.data, usedCardexIds],
  );

  const selectCardex = (value: string) => {
    setSelectedId(value);
    if (!value) {
      setForm(emptyForm(planId));
      return;
    }
    const med = (cardex.data ?? []).find((m) => m.id === Number(value));
    if (!med) {
      setForm(emptyForm(planId));
      return;
    }
    setForm({
      carePlanId: planId,
      patientMedicationId: med.id,
      name: med.name ?? "",
      dosage: med.dosage ?? "",
      unit: med.form ?? "",
      route: med.route ?? "",
      frequencyType: Number(med.frequencyType) as MedicationFrequencyType,
      frequencyDetail: med.frequencyDetail ?? null,
      timesPerDay: parseTimesFromFrequency(med.frequencyDetail),
      startDate: med.startDate ? med.startDate.slice(0, 10) : today(),
      endDate: med.endDate ? med.endDate.slice(0, 10) : null,
      instructions: med.instructions ?? "",
      source: CareMedicationSourceType.DoctorOrder,
      orderSourceText: "کاردکس دارویی بیمار",
    });
  };

  const canSubmit = form.patientMedicationId != null && form.name.trim().length >= 2 && form.dosage.trim().length > 0;

  return (
    <Card>
      <SectionTitle
        title="داروهای برنامه"
        icon={<Pill className="h-4 w-4 text-teal-600" />}
        action={
          <button
            type="button"
            onClick={() => setShowForm((s) => !s)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3 py-1.5 text-[11px] font-bold text-white"
          >
            <Plus className="h-3.5 w-3.5" /> افزودن از کاردکس
          </button>
        }
      />

      {showForm && (
        <div className="mb-4 space-y-3 rounded-2xl border border-teal-100 bg-teal-50/40 p-3">
          {!patientId ? (
            <p className="text-xs text-amber-700">برای انتخاب دارو از کاردکس، ابتدا بیمار برنامه را مشخص کنید.</p>
          ) : cardex.isPending ? (
            <p className="text-xs text-slate-500">در حال دریافت کاردکس دارویی بیمار...</p>
          ) : (cardex.data ?? []).length === 0 ? (
            <p className="text-xs text-amber-700">
              کاردکس دارویی این بیمار خالی است. ابتدا دارو را در{" "}
              <Link href={`/dashboard/patients/${patientId}?tab=medications`} className="font-bold text-teal-700 underline">
                کاردکس دارویی بیمار
              </Link>{" "}
              ثبت کنید.
            </p>
          ) : availableCardex.length === 0 ? (
            <p className="text-xs text-slate-500">همه اقلام کاردکس این بیمار به برنامه افزوده شده‌اند.</p>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="انتخاب دارو از کاردکس بیمار">
                <select className={inputClass} value={selectedId} onChange={(e) => selectCardex(e.target.value)}>
                  <option value="">انتخاب کنید...</option>
                  {availableCardex.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name} {m.dosage ? `— ${m.dosage}` : ""}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="تاریخ شروع در برنامه">
                <JalaliDateInput value={form.startDate} onChange={(v) => setForm({ ...form, startDate: v })} />
              </Field>
            </div>
          )}

          {form.patientMedicationId != null && (
            <div className="space-y-2 rounded-2xl border border-teal-100 bg-white p-3">
              <p className="flex flex-wrap items-center gap-2 text-sm font-bold text-slate-800">
                {form.name}
                <span className="text-xs font-normal text-slate-500">{form.dosage} {form.unit}</span>
                <span className="inline-flex items-center gap-1 rounded-full bg-teal-100 px-2 py-0.5 text-[10px] font-bold text-teal-800">
                  <ShieldCheck className="h-3 w-3" /> از کاردکس دارویی
                </span>
              </p>
              <p className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                <span>{form.route}</span>
                <span>· {medicationFrequencyLabels[form.frequencyType]}</span>
                {form.timesPerDay.length > 0 ? (
                  <span>· ساعات مصرف: {form.timesPerDay.join(" / ")}</span>
                ) : form.frequencyType === MedicationFrequencyType.Interval ? (
                  <span>· هر {form.frequencyDetail ?? "—"} ساعت</span>
                ) : (
                  <span>· بدون ساعت مشخص</span>
                )}
              </p>
              {form.instructions && <p className="text-[11px] text-slate-500">دستورالعمل: {form.instructions}</p>}
              <p className="text-[10px] text-slate-400">مشخصات و ساعات مصرف از کاردکس دارویی بیمار خوانده شده و دستی وارد نمی‌شود.</p>
            </div>
          )}

          {form.patientMedicationId != null && (
            <button
              type="button"
              onClick={() => create.mutate()}
              disabled={!canSubmit || create.isPending}
              className="rounded-xl bg-teal-600 px-4 py-2 text-xs font-bold text-white disabled:opacity-40"
            >
              {create.isPending ? "در حال ذخیره..." : "افزودن به برنامه"}
            </button>
          )}
        </div>
      )}

      <div className="space-y-2">
        {list.isPending ? (
          <div className="h-16 animate-pulse rounded-2xl bg-slate-50" />
        ) : meds.length === 0 ? (
          <EmptyState title="دارویی ثبت نشده است" description="اقلام دارویی را از کاردکس دارویی بیمار انتخاب و اضافه کنید." />
        ) : (
          meds.map((med) => (
            <div key={med.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-100 bg-white p-3">
              <div className="min-w-0">
                <p className="flex items-center gap-2 text-sm font-bold text-slate-800">
                  {med.name} <span className="text-xs font-normal text-slate-500">{med.dosage} {med.unit}</span>
                  {med.isConfirmed ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-teal-100 px-2 py-0.5 text-[10px] font-bold text-teal-800">
                      <ShieldCheck className="h-3 w-3" /> تأیید‌شده
                    </span>
                  ) : (
                    <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">تأییدنشده</span>
                  )}
                  {med.patientMedicationId != null && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-600">
                      <ExternalLink className="h-3 w-3" /> متصل به کاردکس
                    </span>
                  )}
                </p>
                <p className="mt-0.5 text-[11px] text-slate-500">
                  {med.route} · {medicationFrequencyLabels[med.frequencyType]}
                  {med.timesPerDay?.length ? ` · ${med.timesPerDay.join(" / ")}` : ""}
                  {" · "}از {formatCareDate(med.startDate)}
                  {med.endDate ? ` تا ${formatCareDate(med.endDate)}` : ""}
                  {" · "}{medicationStatusLabels[med.status]}
                </p>
              </div>
              <div className="flex items-center gap-2">
                {!med.isConfirmed && (
                  <button
                    type="button"
                    onClick={() => confirm.mutate({ med, source: med.orderSourceText ?? "" })}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-teal-200 bg-teal-50 px-3 py-1.5 text-[11px] font-bold text-teal-700"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" /> تأیید
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => deactivate.mutate(med.id)}
                  className="rounded-xl border border-rose-100 bg-rose-50 p-2 text-rose-600"
                  aria-label="غیرفعال‌سازی"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </Card>
  );
}
