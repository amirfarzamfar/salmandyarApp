"use client";

import { useEffect, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { Save, Stethoscope } from "lucide-react";
import { carePlanService } from "@/services/care-plan.service";
import {
  CarePlanAssessment,
  CognitiveStatus,
  ConsciousnessLevel,
  FallRiskLevel,
  MobilityStatus,
  NutritionStatus,
  SkinRiskLevel,
  UpdateCarePlanAssessmentDto,
} from "@/types/care-plan";
import {
  cognitiveLabels,
  consciousnessLabels,
  fallRiskLabels,
  mobilityLabels,
  nutritionLabels,
  skinRiskLabels,
} from "@/lib/care-plan-format";
import { Card, Field, SectionTitle, inputClass } from "./care-plan-shared";

const empty: UpdateCarePlanAssessmentDto = {
  generalCondition: "",
  consciousness: ConsciousnessLevel.Alert,
  mobility: MobilityStatus.Independent,
  fallRisk: FallRiskLevel.Low,
  nutrition: NutritionStatus.Normal,
  skinAndBedSore: SkinRiskLevel.Low,
  cognitiveAndPsych: CognitiveStatus.Normal,
  specialNeeds: "",
  notes: "",
};

export function CareAssessmentPanel({ planId, initial }: { planId: number; initial?: CarePlanAssessment | null }) {
  const qc = useQueryClient();
  const [form, setForm] = useState<UpdateCarePlanAssessmentDto>(empty);

  useEffect(() => {
    if (initial) {
      setForm({
        generalCondition: initial.generalCondition ?? "",
        consciousness: initial.consciousness,
        mobility: initial.mobility,
        fallRisk: initial.fallRisk,
        nutrition: initial.nutrition,
        skinAndBedSore: initial.skinAndBedSore,
        cognitiveAndPsych: initial.cognitiveAndPsych,
        specialNeeds: initial.specialNeeds ?? "",
        notes: initial.notes ?? "",
      });
    }
  }, [initial]);

  const save = useMutation({
    mutationFn: () => carePlanService.upsertAssessment(planId, form),
    onSuccess: () => {
      toast.success("ارزیابی ذخیره شد");
      qc.invalidateQueries({ queryKey: ["care-plan", planId] });
    },
    onError: () => toast.error("ذخیره ارزیابی انجام نشد"),
  });

  const enumSelect = <T extends number>(
    value: T,
    labels: Record<number, string>,
    onChange: (v: T) => void,
  ) => (
    <select className={inputClass} value={value} onChange={(e) => onChange(Number(e.target.value) as T)}>
      {Object.entries(labels).map(([k, label]) => (
        <option key={k} value={k}>
          {label}
        </option>
      ))}
    </select>
  );

  return (
    <Card>
      <SectionTitle title="ارزیابی بالینی" icon={<Stethoscope className="h-4 w-4 text-teal-600" />} />
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="وضعیت عمومی">
          <textarea
            className={`${inputClass} min-h-20`}
            value={form.generalCondition}
            onChange={(e) => setForm({ ...form, generalCondition: e.target.value })}
            placeholder="خلاصه وضعیت جسمی و روانی بیمار"
          />
        </Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="سطح هوشیاری">{enumSelect(form.consciousness, consciousnessLabels, (v) => setForm({ ...form, consciousness: v }))}</Field>
          <Field label="تحرک">{enumSelect(form.mobility, mobilityLabels, (v) => setForm({ ...form, mobility: v }))}</Field>
          <Field label="خطر سقوط">{enumSelect(form.fallRisk, fallRiskLabels, (v) => setForm({ ...form, fallRisk: v }))}</Field>
          <Field label="وضعیت تغذیه">{enumSelect(form.nutrition, nutritionLabels, (v) => setForm({ ...form, nutrition: v }))}</Field>
          <Field label="پوست و زخم بستر">{enumSelect(form.skinAndBedSore, skinRiskLabels, (v) => setForm({ ...form, skinAndBedSore: v }))}</Field>
          <Field label="وضعیت شناختی/روانی">{enumSelect(form.cognitiveAndPsych, cognitiveLabels, (v) => setForm({ ...form, cognitiveAndPsych: v }))}</Field>
        </div>
        <Field label="نیازهای ویژه">
          <textarea
            className={`${inputClass} min-h-20`}
            value={form.specialNeeds}
            onChange={(e) => setForm({ ...form, specialNeeds: e.target.value })}
          />
        </Field>
        <Field label="یادداشت‌ها">
          <textarea
            className={`${inputClass} min-h-20`}
            value={form.notes}
            onChange={(e) => setForm({ ...form, notes: e.target.value })}
          />
        </Field>
      </div>
      <div className="mt-4 flex items-center justify-between">
        {initial ? (
          <span className="text-[11px] text-slate-400">نسخه ثبت‌شده: {initial.planVersion}</span>
        ) : (
          <span className="text-[11px] text-amber-600">ارزیابی هنوز ثبت نشده است</span>
        )}
        <button
          type="button"
          onClick={() => save.mutate()}
          disabled={save.isPending}
          className="inline-flex items-center gap-2 rounded-xl bg-teal-600 px-4 py-2 text-xs font-bold text-white transition hover:bg-teal-700 disabled:opacity-50"
        >
          <Save className="h-4 w-4" />
          {save.isPending ? "در حال ذخیره..." : "ذخیره ارزیابی"}
        </button>
      </div>
    </Card>
  );
}
