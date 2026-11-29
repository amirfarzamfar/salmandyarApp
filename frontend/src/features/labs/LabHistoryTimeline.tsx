'use client';

import { useMemo } from 'react';
import { labPointValueText, LabHistoryPoint, labStatusTone, normalizeDataType } from './lab-api';
import { labRangeText } from './LabReferenceRange';
import { LabStatusBadge } from './LabStatusBadge';
import { labDate } from './LabShared';
import { safeParseDate } from '@/lib/assignment-status';

const DOT_CLASS: Record<string, string> = {
  normal: 'bg-emerald-500',
  warn: 'bg-amber-500',
  danger: 'bg-rose-500',
  info: 'bg-slate-400',
};

/** Vertical timeline used for text/qualitative tests where a numeric chart is not meaningful. */
export function LabHistoryTimeline({ points, className = '' }: { points: LabHistoryPoint[]; className?: string }) {
  const ordered = useMemo(
    () => points.slice().sort((a, b) => (safeParseDate(b.performedAt)?.getTime() ?? 0) - (safeParseDate(a.performedAt)?.getTime() ?? 0)),
    [points],
  );

  if (ordered.length === 0) return null;

  return (
    <ol className={`relative space-y-3 border-r-2 border-slate-100 pr-5 ${className}`}>
      {ordered.map((point, index) => {
        const type = normalizeDataType(point.dataType);
        const unit = point.unit ?? null;
        return (
          <li key={`${point.reportId}-${index}`} className="relative">
            <span
              className={`absolute -right-[1.65rem] top-2 h-3 w-3 rounded-full ring-4 ring-white ${DOT_CLASS[labStatusTone(point.status)]}`}
              aria-hidden
            />
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm ring-1 ring-slate-100">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-500">{labDate(point.performedAt)}</span>
                <LabStatusBadge status={point.status} size="sm" />
              </div>
              <div className="mt-2 whitespace-pre-wrap break-words text-base font-black text-slate-800">
                {labPointValueText(point)}
              </div>
              {type === 'Number' && (point.referenceMin != null || point.referenceMax != null) && (
                <div className="mt-1 text-xs text-slate-600">
                  محدوده مرجع: <bdi>{labRangeText(point.referenceMin, point.referenceMax, unit)}</bdi>
                </div>
              )}
              {point.notes && (
                <div className="mt-2 rounded-xl bg-slate-50 p-2.5 text-xs text-slate-600 ring-1 ring-slate-100">{point.notes}</div>
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
