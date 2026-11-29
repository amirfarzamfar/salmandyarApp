'use client';

import { Activity, ArrowDownRight, ArrowUpRight, Info, Lightbulb, Minus, ShieldAlert, Stethoscope } from 'lucide-react';
import { LabAnalysis } from './lab-api';
import { LabStatusBadge } from './LabStatusBadge';

function TrendIcon({ trend, className }: { trend: string; className: string }) {
  if (trend === 'up') return <ArrowUpRight className={className} />;
  if (trend === 'down') return <ArrowDownRight className={className} />;
  return <Minus className={className} />;
}

function Metric({ label, value, hint }: { label: string; value: React.ReactNode; hint?: string }) {
  return (
    <div className="rounded-2xl bg-white p-3 ring-1 ring-slate-100">
      <div className="text-[11px] font-bold text-slate-500">{label}</div>
      <div className="mt-1 text-sm font-black text-slate-800">{value}</div>
      {hint && <div className="mt-0.5 text-[11px] text-slate-500">{hint}</div>}
    </div>
  );
}

/** Shared «تحلیل وضعیت آزمایش» block. All wording is produced by the central backend service. */
export function LabAnalysisCard({ analysis, className = '' }: { analysis: LabAnalysis; className?: string }) {
  return (
    <section className={`rounded-[32px] border border-slate-200 bg-slate-50/60 p-5 shadow-sm ring-1 ring-slate-100 sm:p-6 ${className}`} aria-label="تحلیل وضعیت آزمایش">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 text-base font-black text-slate-800">
          <Activity className="h-5 w-5 text-teal-600" /> تحلیل وضعیت آزمایش
        </h3>
        <LabStatusBadge status={analysis.status} label={analysis.statusLabel} />
      </div>

      {analysis.isCritical && (
        <div role="alert" className="mb-4 flex items-start gap-2 rounded-2xl bg-rose-50 p-3 text-sm font-bold text-rose-800 ring-1 ring-rose-200">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
          این نتیجه در محدوده بحرانی قرار دارد. لطفاً فوراً با کادر درمان تماس بگیرید.
        </div>
      )}

      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <Metric label="آخرین مقدار" value={<bdi>{analysis.latestValueText ?? '—'}</bdi>} />
        <Metric label="نتیجه قبلی" value={<bdi>{analysis.previousValueText ?? '—'}</bdi>} />
        <Metric
          label="روند"
          value={
            <span className="inline-flex items-center gap-1">
              <TrendIcon trend={analysis.trend} className="h-4 w-4 text-slate-500" />
              {analysis.trendLabel}
            </span>
          }
        />
        <Metric label="نوع داده" value={analysis.dataTypeLabel} />
      </div>

      {(analysis.changeText || analysis.referenceText) && (
        <div className="mt-2.5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {analysis.changeText && <Metric label="تغییر نسبت به آزمایش قبلی" value={analysis.changeText} />}
          {analysis.referenceText && <Metric label="محدوده مرجع" value={<bdi>{analysis.referenceText}</bdi>} hint={analysis.criticalText ? `حد خطر: ${analysis.criticalText}` : undefined} />}
        </div>
      )}

      <div className="mt-4 space-y-3 text-sm leading-7 text-slate-700">
        <p className="rounded-2xl bg-white p-3.5 ring-1 ring-slate-100">{analysis.summary}</p>

        <div className="flex items-start gap-2">
          <Stethoscope className="mt-1 h-4 w-4 shrink-0 text-teal-600" />
          <p>{analysis.interpretation}</p>
        </div>

        <div className="flex items-start gap-2">
          <Lightbulb className="mt-1 h-4 w-4 shrink-0 text-amber-500" />
          <p>{analysis.followUp}</p>
        </div>
      </div>

      <p className="mt-4 flex items-start gap-2 rounded-2xl bg-white p-3 text-[11px] leading-6 text-slate-500 ring-1 ring-slate-100">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
        {analysis.disclaimer}
      </p>
    </section>
  );
}
