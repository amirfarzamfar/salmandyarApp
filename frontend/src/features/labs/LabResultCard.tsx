'use client';

import { TrendingUp } from 'lucide-react';
import { LabResult, labResultStatus, labTypeLabel, normalizeDataType } from './lab-api';
import { LabStatusBadge } from './LabStatusBadge';
import { LabReferenceRange } from './LabReferenceRange';

/** One recorded result of a report, rendered identically in every panel. */
export function LabResultCard({ result, onTrend, className = '' }: {
  result: LabResult; onTrend?: () => void; className?: string;
}) {
  const type = normalizeDataType(result.dataType);
  const isNumeric = type === 'Number';
  const status = labResultStatus(result);
  const abnormal = status === 'high' || status === 'low' || status === 'critical-high' || status === 'critical-low';

  return (
    <li className={`rounded-2xl border border-slate-200 bg-white p-4 shadow-sm ring-1 ring-slate-100 ${className}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <div className="font-bold text-slate-800">{result.name}</div>
            {!isNumeric && (
              <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-600">{labTypeLabel(type)}</span>
            )}
            <LabStatusBadge status={status} size="sm" />
          </div>

          <div className="mt-2 flex flex-wrap items-baseline gap-3 text-sm text-slate-700">
            {isNumeric ? (
              <span className={`text-lg font-black ${abnormal ? 'text-amber-700' : 'text-teal-700'}`}>
                <bdi>{result.numericValue?.toLocaleString('fa-IR') ?? '—'}</bdi>
                {result.unit ? <span className="ml-1 text-sm font-medium text-slate-500">{result.unit}</span> : null}
              </span>
            ) : type === 'Boolean' || type === 'PositiveNegative' ? (
              <span className={`font-bold ${result.booleanValue ? 'text-amber-700' : 'text-emerald-700'}`}>
                {result.booleanValue == null ? '—' : result.booleanValue ? 'مثبت / بله' : 'منفی / خیر'}
              </span>
            ) : (
              <span className="whitespace-pre-wrap break-words font-medium leading-7 text-slate-800">{result.textValue || '—'}</span>
            )}
          </div>

          {isNumeric && (
            <LabReferenceRange
              className="mt-2"
              min={result.referenceMin}
              max={result.referenceMax}
              unit={result.unit}
              value={result.numericValue ?? null}
            />
          )}

          {result.notes && <div className="mt-2 rounded-xl bg-slate-50 p-2.5 text-xs text-slate-600 ring-1 ring-slate-100">{result.notes}</div>}
        </div>

        {onTrend && (
          <button
            type="button"
            onClick={onTrend}
            className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-slate-50 px-2.5 py-1.5 text-xs font-bold text-teal-700 ring-1 ring-slate-200 transition hover:bg-teal-50 focus:outline-none focus:ring-2 focus:ring-teal-400"
            aria-label={`مشاهده روند و نمودار ${result.name}`}
          >
            <TrendingUp className="h-3.5 w-3.5" /> روند و نمودار
          </button>
        )}
      </div>
    </li>
  );
}
