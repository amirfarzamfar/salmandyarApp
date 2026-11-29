'use client';

import { useMemo } from 'react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceArea,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { labPointValueText, LabHistoryPoint, labStatusLabel, labStatusTone, normalizeDataType } from './lab-api';
import { labDate, labRange } from './LabShared';

type ChartDatum = LabHistoryPoint & { label: string };

/**
 * Numeric lab trend. Renders a line chart with the reference range as a shaded band,
 * critical thresholds as dashed lines and a compact tooltip. Works with a single point.
 */
export function LabTrendChart({ points, unit, definitionName, referenceMin, referenceMax, criticalMin, criticalMax, className = '' }: {
  points: LabHistoryPoint[];
  unit?: string | null;
  definitionName: string;
  referenceMin?: number | null;
  referenceMax?: number | null;
  criticalMin?: number | null;
  criticalMax?: number | null;
  className?: string;
}) {
  const numeric = useMemo(
    () => points.filter((p) => normalizeDataType(p.dataType) === 'Number' && p.numericValue != null),
    [points],
  );

  const chartData: ChartDatum[] = useMemo(
    () => numeric.map((p) => ({ ...p, label: labDate(p.performedAt) })),
    [numeric],
  );

  const effectiveUnit = unit || numeric.find((p) => p.unit)?.unit || '';
  const bandMin = referenceMin ?? numeric.find((p) => p.referenceMin != null)?.referenceMin ?? null;
  const bandMax = referenceMax ?? numeric.find((p) => p.referenceMax != null)?.referenceMax ?? null;
  const critMin = criticalMin ?? numeric.find((p) => p.criticalMin != null)?.criticalMin ?? null;
  const critMax = criticalMax ?? numeric.find((p) => p.criticalMax != null)?.criticalMax ?? null;

  const { yMin, yMax } = useMemo(() => {
    const values = numeric.map((p) => p.numericValue as number);
    [bandMin, bandMax, critMin, critMax].forEach((v) => { if (v != null) values.push(v); });
    if (values.length === 0) return { yMin: 0, yMax: 1 };
    let lo = Math.min(...values);
    let hi = Math.max(...values);
    if (lo === hi) { lo -= 1; hi += 1; }
    const pad = (hi - lo) * 0.12;
    return { yMin: lo - pad, yMax: hi + pad };
  }, [numeric, bandMin, bandMax, critMin, critMax]);

  function renderTooltip({ active, payload }: { active?: unknown; payload?: unknown }) {
    if (!active || !Array.isArray(payload) || !payload.length) return null;
    const datum = (payload as Array<{ payload: ChartDatum }>)[0]?.payload;
    if (!datum) return null;
    const tone = labStatusTone(datum.status);
    const toneText = tone === 'normal' ? 'text-emerald-700' : tone === 'danger' ? 'text-rose-700' : tone === 'warn' ? 'text-amber-700' : 'text-slate-700';
    return (
      <div dir="rtl" className="rounded-2xl border border-slate-200 bg-white p-3 text-right text-sm shadow-lg">
        <div className="mb-1 font-bold text-slate-800">{datum.label}</div>
        <div className={`font-black ${toneText}`}>
          مقدار: <bdi>{labPointValueText(datum)}</bdi>
        </div>
        {(datum.referenceMin != null || datum.referenceMax != null) && (
          <div className="mt-1 text-xs text-slate-600">
            مرجع: <bdi>{labRange(datum.referenceMin, datum.referenceMax)}</bdi>
          </div>
        )}
        <div className="mt-1 text-xs text-slate-500">{labStatusLabel(datum.status)}</div>
      </div>
    );
  }

  if (chartData.length === 0) {
    return <div className={`rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-6 text-center text-sm text-slate-500 ${className}`}>مقدار عددی برای نمایش نمودار ثبت نشده است.</div>;
  }

  return (
    <div className={className}>
      <div className="w-full min-w-0 overflow-x-auto rounded-[28px] border border-slate-200 bg-white p-3 shadow-sm ring-1 ring-slate-100 sm:p-4">
        <div className="h-72 w-full sm:h-80" style={{ minWidth: Math.max(320, chartData.length * 64) }}>
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={chartData} margin={{ top: 24, right: 16, left: 0, bottom: 20 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
              <XAxis dataKey="label" stroke="#475569" tick={{ fill: '#334155', fontSize: 11 }} angle={-16} textAnchor="end" height={54} interval="preserveStartEnd" />
              <YAxis domain={[yMin, yMax]} stroke="#475569" tick={{ fill: '#334155', fontSize: 11 }} width={62} label={{ value: effectiveUnit || definitionName, angle: -90, position: 'insideLeft', fill: '#0f766e', style: { fontSize: 11, fontWeight: 700 } }} />
              <Tooltip content={renderTooltip} cursor={{ stroke: '#0f766e', strokeWidth: 1 }} />
              {(bandMin != null || bandMax != null) && (
                <ReferenceArea y1={bandMin ?? yMin} y2={bandMax ?? yMax} fill="#10b981" fillOpacity={0.12} ifOverflow="extendDomain" />
              )}
              {critMax != null && <ReferenceLine y={critMax} stroke="#e11d48" strokeDasharray="5 5" label={{ value: 'حد خطر بالا', fill: '#be123c', position: 'insideTopRight', fontSize: 10 }} />}
              {critMin != null && <ReferenceLine y={critMin} stroke="#e11d48" strokeDasharray="5 5" label={{ value: 'حد خطر پایین', fill: '#be123c', position: 'insideBottomRight', fontSize: 10 }} />}
              <Line
                type="monotone"
                dataKey="numericValue"
                stroke="#0f766e"
                strokeWidth={3}
                connectNulls
                dot={{ r: 5, fill: '#0f766e', strokeWidth: 2, stroke: '#ffffff' }}
                activeDot={{ r: 8, fill: '#0d9488', stroke: '#ffffff', strokeWidth: 3 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>
      {chartData.length === 1 && (
        <p className="mt-3 rounded-2xl bg-sky-50 p-3 text-xs leading-6 text-sky-800 ring-1 ring-sky-200">
          تنها یک نتیجه ثبت شده است؛ نمودار به‌صورت تک‌نقطه‌ای نمایش داده می‌شود. با ثبت نتایج بعدی، روند تغییرات به‌صورت خطی نمایش داده خواهد شد.
        </p>
      )}
    </div>
  );
}
