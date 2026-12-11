"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { Brain, Layers, Lightbulb, BookOpenCheck, RefreshCw, Loader2 } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/utils";
import { careRecommendationService, carePlanTemplateService } from "@/services/care-planning.service";
import {
  CarePlanningSuggestion,
  CareRecommendation,
  CareRecommendationStatus,
} from "@/types/care-planning";
import { PatientSummaryCard, RecommendationsList, SuggestedTemplates } from "./planning-insights";
import { CareActionBank } from "./action-bank";
import { CareTemplateLibrary } from "./template-library";

type Tab = "insights" | "bank" | "templates";

const TABS: { key: Tab; label: string; icon: typeof Brain }[] = [
  { key: "insights", label: "پیشنهاد هوشمند", icon: Lightbulb },
  { key: "bank", label: "بانک اقدامات", icon: Layers },
  { key: "templates", label: "کتابخانه تمپلیت", icon: BookOpenCheck },
];

/**
 * «برنامه‌ریزی هوشمند مراقبت» — محیط یکپارچه پنل پرستار:
 * خلاصه وضعیت بیمار، پیشنهادهای هوشمند (با دلیل و مبنای داده)، بانک اقدامات و کتابخانه تمپلیت‌ها.
 * تمام داده‌ها از API سرور خوانده می‌شوند و اعمال هر تغییری نیازمند تأیید پرستار است.
 */
export function SmartCarePlanner({
  planId,
  careRecipientId,
  existingTitles = [],
  onPlanChanged,
}: {
  planId: number;
  careRecipientId: number;
  existingTitles?: string[];
  onPlanChanged: () => void;
}) {
  const qc = useQueryClient();
  const [tab, setTab] = useState<Tab>("insights");
  const [handlingId, setHandlingId] = useState<number | null>(null);
  const [applyingTemplateId, setApplyingTemplateId] = useState<number | null>(null);

  // ۱) تحلیلی زنده: خلاصه بیمار، تمپلیت‌های پیشنهادی و محدودیت‌های داده (با ثبت برای ممیزی).
  const consultation = useQuery({
    queryKey: ["care-consultation", careRecipientId, planId],
    queryFn: () => careRecommendationService.generate({ careRecipientId, carePlanId: planId, persist: true }),
    enabled: careRecipientId > 0,
  });

  // ۲) پیشنهادهای ذخیره‌شده قابل رسیدگی (دارای شناسه واقعی برای تأیید/رد).
  const stored = useQuery({
    queryKey: ["care-recommendations", careRecipientId, planId],
    queryFn: () => careRecommendationService.list(careRecipientId, planId, CareRecommendationStatus.New),
    enabled: consultation.isSuccess,
  });

  const refresh = async () => {
    await consultation.refetch();
    await stored.refetch();
  };

  const handle = useMutation({
    mutationFn: ({ rec, status }: { rec: CareRecommendation; status: CareRecommendationStatus }) =>
      careRecommendationService.handle(rec.id, { status }),
    onMutate: ({ rec }) => setHandlingId(rec.id),
    onSettled: () => setHandlingId(null),
    onSuccess: (updated) => {
      toast.success(updated.status === CareRecommendationStatus.Accepted ? "پیشنهاد تأیید شد" : "پیشنهاد رد شد");
      qc.invalidateQueries({ queryKey: ["care-recommendations", careRecipientId, planId] });
    },
    onError: () => toast.error("ثبت رسیدگی به پیشنهاد انجام نشد"),
  });

  const applySuggestion = useMutation({
    mutationFn: (suggestion: CarePlanningSuggestion) =>
      carePlanTemplateService.apply(planId, {
        templateId: suggestion.templateId,
        skipDuplicates: true,
        excludedActionCodes: [],
        excludedTitles: [],
      }),
    onMutate: (suggestion) => setApplyingTemplateId(suggestion.templateId),
    onSettled: () => setApplyingTemplateId(null),
    onSuccess: (result) => {
      const parts = [`${result.addedCount} اقدام افزوده شد`];
      if (result.skippedDuplicateCount > 0) parts.push(`${result.skippedDuplicateCount} تکراری نادیده گرفته شد`);
      toast.success(parts.join(" — "));
      qc.invalidateQueries({ queryKey: ["care-tasks", planId] });
      onPlanChanged();
    },
    onError: () => toast.error("اعمال تمپلیت پیشنهادی انجام نشد"),
  });

  const data = consultation.data;
  const recommendations = stored.data ?? [];
  const isRefreshing = consultation.isFetching || stored.isFetching;

  return (
    <section className="rounded-3xl border border-teal-100 bg-white p-3 shadow-sm sm:p-4">
      <header className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-base font-black text-slate-900">
          <Brain className="h-5 w-5 text-teal-600" />
          برنامه‌ریزی هوشمند مراقبت
        </h2>
        <button
          type="button"
          onClick={refresh}
          disabled={isRefreshing}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-bold text-slate-600 disabled:opacity-50"
        >
          <RefreshCw className={cn("h-3.5 w-3.5", isRefreshing && "animate-spin")} />
          به‌روزرسانی تحلیل
        </button>
      </header>

      <nav className="mb-3 flex flex-wrap gap-1.5">
        {TABS.map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-[11px] font-bold transition",
              tab === key ? "border-teal-300 bg-teal-100 text-teal-800" : "border-slate-200 bg-white text-slate-500",
            )}
          >
            <Icon className="h-3.5 w-3.5" />
            {label}
          </button>
        ))}
      </nav>

      {tab === "insights" && (
        <div className="space-y-4">
          {consultation.isPending ? (
            <div className="flex items-center justify-center gap-2 rounded-2xl bg-slate-50 py-8 text-xs text-slate-500">
              <Loader2 className="h-4 w-4 animate-spin" /> در حال تحلیل وضعیت بیمار...
            </div>
          ) : consultation.isError ? (
            <p className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-center text-xs text-amber-800">
              تحلیل هوشمند در دسترس نیست. می‌توانید از بانک اقدامات و کتابخانه تمپلیت استفاده کنید.
            </p>
          ) : data ? (
            <>
              <PatientSummaryCard summary={data.summary} />

              <div>
                <p className="mb-2 text-xs font-black text-slate-700">تمپلیت‌های پیشنهادی بر اساس وضعیت بیمار</p>
                <SuggestedTemplates
                  suggestions={data.suggestedTemplates}
                  applyingTemplateId={applyingTemplateId}
                  onApply={(s) => applySuggestion.mutate(s)}
                />
              </div>

              {data.dataLimitations.length > 0 && (
                <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3">
                  <p className="mb-1 text-[11px] font-black text-slate-600">محدودیت‌های داده در تحلیل</p>
                  <ul className="space-y-0.5 text-[10px] leading-4 text-slate-500">
                    {data.dataLimitations.map((l, i) => (
                      <li key={i}>• {l}</li>
                    ))}
                  </ul>
                </div>
              )}

              <div>
                <p className="mb-2 text-xs font-black text-slate-700">
                  پیشنهادهای هوشمند برای بررسی پرستار
                  {recommendations.length > 0 && (
                    <span className="mr-1 rounded-full bg-teal-100 px-1.5 py-0.5 text-[10px] font-bold text-teal-700">
                      {recommendations.length}
                    </span>
                  )}
                </p>
                {stored.isPending ? (
                  <div className="h-16 animate-pulse rounded-2xl bg-slate-50" />
                ) : (
                  <RecommendationsList
                    recommendations={recommendations}
                    handlingId={handlingId}
                    onHandle={(rec, status) => handle.mutate({ rec, status })}
                  />
                )}
              </div>
            </>
          ) : null}
        </div>
      )}

      {tab === "bank" && <CareActionBank planId={planId} existingTitles={existingTitles} onAdded={onPlanChanged} />}

      {tab === "templates" && (
        <CareTemplateLibrary planId={planId} existingTitles={existingTitles} onApplied={() => onPlanChanged()} />
      )}
    </section>
  );
}
