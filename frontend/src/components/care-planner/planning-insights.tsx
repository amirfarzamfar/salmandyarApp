"use client";

import { useState } from "react";
import {
  Activity,
  AlertTriangle,
  BadgeCheck,
  CheckCircle2,
  ChevronDown,
  Clock,
  FileWarning,
  Info,
  Layers,
  Lightbulb,
  Sparkles,
  Stethoscope,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { CareLevel } from "@/types/patient";
import {
  CarePlanningSuggestion,
  CarePatientSummary,
  CareRecommendation,
  CareRecommendationSeverity,
  CareRecommendationStatus,
  recommendationSeverityClasses,
  recommendationSeverityLabels,
  recommendationTypeLabels,
} from "@/types/care-planning";
import { formatCareDateTime } from "@/lib/care-plan-format";

const careLevelLabels: Record<number, string> = {
  [CareLevel.Level1]: "سطح ۱ (مراقبت ویژه)",
  [CareLevel.Level2]: "سطح ۲ (وابسته)",
  [CareLevel.Level3]: "سطح ۳ (نیمه‌وابسته)",
  [CareLevel.Level4]: "سطح ۴ (کم‌تحرک)",
  [CareLevel.Level5]: "سطح ۵ (مستقل)",
};

export function careLevelLabel(level?: CareLevel | null): string {
  if (level === null || level === undefined) return "نامشخص";
  return careLevelLabels[level] ?? "نامشخص";
}

/** کارت خلاصه وضعیت فعلی بیمار (پایه، تشخیص، سطح مراقبت و تگ‌های شناسایی‌شده). */
export function PatientSummaryCard({ summary }: { summary: CarePatientSummary }) {
  return (
    <div className="rounded-3xl border border-teal-100 bg-gradient-to-b from-teal-50/70 to-white p-4 shadow-sm sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-teal-600/10 text-teal-700">
            <Stethoscope className="h-6 w-6" />
          </span>
          <div>
            <p className="text-sm font-black text-slate-900">{summary.name}</p>
            <p className="mt-0.5 text-[11px] font-bold text-teal-700">{careLevelLabel(summary.careLevel)}</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-1.5 text-[11px] font-bold">
          <span className="rounded-full border border-slate-200 bg-white px-2.5 py-1 text-slate-600">
            {summary.age ? `${summary.age} سال` : "سن نامشخص"}
          </span>
          <span className="rounded-full border border-slate-200 bg-white px-2.5 py-1 text-slate-600">
            {summary.activePlanId ? `برنامه فعال: ${summary.activeTasksCount} اقدام` : "بدون برنامه فعال"}
          </span>
        </div>
      </div>

      <div className="mt-4 grid gap-2 text-xs sm:grid-cols-2">
        <InfoRow icon={<Activity className="h-3.5 w-3.5" />} label="وضعیت فعلی" value={summary.currentStatus} />
        <InfoRow icon={<Stethoscope className="h-3.5 w-3.5" />} label="تشخیص اصلی" value={summary.primaryDiagnosis} />
        <InfoRow icon={<Layers className="h-3.5 w-3.5" />} label="سابقه بیماری" value={summary.medicalHistory} />
        <InfoRow icon={<BadgeCheck className="h-3.5 w-3.5" />} label="نیازها" value={summary.needs} />
      </div>

      <div className="mt-3 flex flex-wrap gap-1.5">
        <span
          className={cn(
            "rounded-full border px-2 py-0.5 text-[10px] font-bold",
            summary.hasRecentVitals ? "border-teal-200 bg-teal-50 text-teal-700" : "border-slate-200 bg-slate-50 text-slate-500",
          )}
        >
          علائم حیاتی: {summary.hasRecentVitals ? formatCareDateTime(summary.lastVitalAtUtc) : "ثبت نشده"}
        </span>
        <span
          className={cn(
            "rounded-full border px-2 py-0.5 text-[10px] font-bold",
            summary.hasRecentLabs ? "border-teal-200 bg-teal-50 text-teal-700" : "border-slate-200 bg-slate-50 text-slate-500",
          )}
        >
          آزمایش‌ها: {summary.hasRecentLabs ? formatCareDateTime(summary.lastLabAtUtc) : "ثبت نشده"}
        </span>
      </div>

      {summary.detectedTags.length > 0 && (
        <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-teal-100 pt-3">
          <span className="text-[11px] font-bold text-slate-500">تگ‌های شناسایی‌شده پرونده:</span>
          {summary.detectedTags.map((tag) => (
            <span key={tag} className="rounded-full border border-teal-200 bg-teal-50 px-2 py-0.5 text-[10px] font-bold text-teal-700">
              #{tag}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

function InfoRow({ icon, label, value }: { icon: React.ReactNode; label: string; value?: string | null }) {
  return (
    <div className="flex items-start gap-2 rounded-xl border border-slate-100 bg-white/70 px-2.5 py-2">
      <span className="mt-0.5 text-slate-400">{icon}</span>
      <div className="min-w-0">
        <p className="text-[10px] font-bold text-slate-400">{label}</p>
        <p className="truncate text-[11px] font-semibold text-slate-700">{value?.trim() ? value : "—"}</p>
      </div>
    </div>
  );
}

/** فهرست تمپلیت‌های پیشنهادی بر اساس تطابق با وضعیت بیمار. */
export function SuggestedTemplates({
  suggestions,
  applyingTemplateId,
  onApply,
}: {
  suggestions: CarePlanningSuggestion[];
  applyingTemplateId: number | null;
  onApply: (suggestion: CarePlanningSuggestion) => void;
}) {
  if (suggestions.length === 0) {
    return (
      <p className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 px-4 py-3 text-center text-xs text-slate-500">
        تمپلیت متناسب با وضعیت این بیمار یافت نشد. می‌توانید از کتابخانه کامل یا بانک اقدامات استفاده کنید.
      </p>
    );
  }

  return (
    <ul className="grid gap-2 sm:grid-cols-2">
      {suggestions.map((s) => (
        <li key={s.templateId} className="flex flex-col rounded-2xl border border-teal-100 bg-white p-3 shadow-sm">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="text-xs font-black text-slate-800">{s.title}</p>
              <p className="mt-0.5 line-clamp-2 text-[11px] leading-5 text-slate-500">{s.description}</p>
            </div>
            <span className="shrink-0 rounded-full bg-teal-50 px-2 py-0.5 text-[10px] font-black text-teal-700">
              {s.matchScore}٪
            </span>
          </div>
          {s.matchedTags.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-1">
              {s.matchedTags.slice(0, 4).map((t) => (
                <span key={t} className="rounded-full bg-slate-50 px-1.5 py-0.5 text-[10px] font-bold text-slate-500">
                  {t}
                </span>
              ))}
            </div>
          )}
          <p className="mt-2 rounded-lg bg-amber-50 px-2 py-1.5 text-[10px] leading-4 text-amber-800">{s.reason}</p>
          <button
            type="button"
            disabled={applyingTemplateId === s.templateId}
            onClick={() => onApply(s)}
            className="mt-2.5 inline-flex items-center justify-center gap-1.5 rounded-xl bg-teal-600 px-3 py-2 text-[11px] font-bold text-white transition hover:bg-teal-700 disabled:opacity-50"
          >
            <Sparkles className="h-3.5 w-3.5" />
            {applyingTemplateId === s.templateId ? "در حال اعمال..." : `اعمال تمپلیت (${s.itemsCount} اقدام)`}
          </button>
        </li>
      ))}
    </ul>
  );
}

/** فهرست پیشنهادهای هوشمند همراه با دلیل و مبنای داده (قابل تأیید/رد توسط پرستار). */
export function RecommendationsList({
  recommendations,
  handlingId,
  onHandle,
}: {
  recommendations: CareRecommendation[];
  handlingId: number | null;
  onHandle: (rec: CareRecommendation, status: CareRecommendationStatus) => void;
}) {
  if (recommendations.length === 0) {
    return (
      <p className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 px-4 py-3 text-center text-xs text-slate-500">
        بر اساس اطلاعات فعلی پرونده، پیشنهاد هوشمندی برای بررسی وجود ندارد.
      </p>
    );
  }

  return (
    <ul className="space-y-2">
      {recommendations.map((rec) => (
        <RecommendationItem key={rec.id} rec={rec} handlingId={handlingId} onHandle={onHandle} />
      ))}
    </ul>
  );
}

function RecommendationItem({
  rec,
  handlingId,
  onHandle,
}: {
  rec: CareRecommendation;
  handlingId: number | null;
  onHandle: (rec: CareRecommendation, status: CareRecommendationStatus) => void;
}) {
  const [open, setOpen] = useState(false);
  const handled = rec.status === CareRecommendationStatus.Accepted || rec.status === CareRecommendationStatus.Dismissed;
  const isHigh = rec.severity >= CareRecommendationSeverity.High;

  return (
    <li
      className={cn(
        "rounded-2xl border bg-white p-3 shadow-sm transition",
        isHigh ? "border-orange-200" : "border-slate-100",
        handled && "opacity-70",
      )}
    >
      <div className="flex items-start gap-2.5">
        <span
          className={cn(
            "mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border",
            recommendationSeverityClasses[rec.severity],
          )}
        >
          {isHigh ? <AlertTriangle className="h-4 w-4" /> : <Lightbulb className="h-4 w-4" />}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <p className="text-xs font-black text-slate-800">{rec.title}</p>
            <span className={cn("rounded-full border px-1.5 py-0.5 text-[9px] font-bold", recommendationSeverityClasses[rec.severity])}>
              {recommendationSeverityLabels[rec.severity]}
            </span>
            <span className="rounded-full bg-slate-100 px-1.5 py-0.5 text-[9px] font-bold text-slate-500">
              {recommendationTypeLabels[rec.type]}
            </span>
          </div>
          <p className="mt-1 text-[11px] leading-5 text-slate-600">{rec.reason}</p>

          {rec.suggestedAction && (
            <p className="mt-1.5 rounded-lg bg-teal-50 px-2 py-1 text-[10px] font-semibold leading-4 text-teal-800">
              اقدام پیشنهادی: {rec.suggestedAction}
            </p>
          )}
          {rec.dataLimitation && (
            <p className="mt-1.5 flex items-start gap-1 text-[10px] leading-4 text-slate-400">
              <Info className="mt-0.5 h-3 w-3 shrink-0" />
              محدودیت داده: {rec.dataLimitation}
            </p>
          )}

          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            className="mt-1.5 inline-flex items-center gap-1 text-[10px] font-bold text-slate-500 hover:text-teal-700"
          >
            <ChevronDown className={cn("h-3 w-3 transition", open && "rotate-180")} />
            مبنای پیشنهاد ({rec.evidence.length} مورد)
          </button>
          {open && (
            <ul className="mt-1.5 space-y-1 rounded-xl bg-slate-50 p-2">
              {rec.evidence.map((ev, idx) => (
                <li key={idx} className="flex items-center justify-between gap-2 text-[10px] text-slate-600">
                  <span className="font-bold">{ev.label}:</span>
                  <span className="flex items-center gap-1.5">
                    <span className="font-semibold" dir="auto">{ev.value}</span>
                    {ev.atUtc && (
                      <span className="flex items-center gap-0.5 text-slate-400">
                        <Clock className="h-2.5 w-2.5" />
                        {formatCareDateTime(ev.atUtc)}
                      </span>
                    )}
                    {ev.analysisWindow && <span className="text-slate-400">({ev.analysisWindow})</span>}
                  </span>
                </li>
              ))}
              {rec.evidence.length === 0 && <li className="text-[10px] text-slate-400">مبنای دادهای ثبت نشده است.</li>}
            </ul>
          )}

          {rec.id > 0 && (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {handled ? (
                <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2 py-1 text-[10px] font-bold text-slate-500">
                  <FileWarning className="h-3 w-3" />
                  {rec.status === CareRecommendationStatus.Accepted ? "تأییدشده توسط پرستار" : "ردشده"}
                </span>
              ) : (
                <>
                  <button
                    type="button"
                    disabled={handlingId === rec.id}
                    onClick={() => onHandle(rec, CareRecommendationStatus.Accepted)}
                    className="inline-flex items-center gap-1 rounded-lg bg-teal-600 px-2.5 py-1 text-[10px] font-bold text-white transition hover:bg-teal-700 disabled:opacity-50"
                  >
                    <CheckCircle2 className="h-3 w-3" /> تأیید
                  </button>
                  <button
                    type="button"
                    disabled={handlingId === rec.id}
                    onClick={() => onHandle(rec, CareRecommendationStatus.Dismissed)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[10px] font-bold text-slate-500 transition hover:bg-slate-50 disabled:opacity-50"
                  >
                    <X className="h-3 w-3" /> رد
                  </button>
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </li>
  );
}
