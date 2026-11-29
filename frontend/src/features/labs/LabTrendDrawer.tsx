'use client';

import { lazy, Suspense, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { BarChart3, CalendarRange, FlaskConical, History, TrendingUp } from 'lucide-react';
import { labApi, labError, LabHistoryPoint, labTypeLabel, normalizeDataType } from './lab-api';
import { LabAnalysisCard } from './LabAnalysisCard';
import { LabHistoryTimeline } from './LabHistoryTimeline';
import { LabDrawer, LabError, LabLoading } from './LabShared';
import { safeParseDate } from '@/lib/assignment-status';

const LabTrendChart = lazy(() =>
  import('./LabTrendChart').then((m) => ({ default: m.LabTrendChart }))
);

type RangeKey = '1m' | '3m' | '6m' | '1y' | 'all';

const RANGE_OPTIONS: { key: RangeKey; label: string }[] = [
  { key: '1m', label: 'یک ماه اخیر' },
  { key: '3m', label: 'سه ماه اخیر' },
  { key: '6m', label: 'شش ماه اخیر' },
  { key: '1y', label: 'یک سال اخیر' },
  { key: 'all', label: 'تمام سوابق' },
];

function rangeCutoff(key: RangeKey): Date | null {
  if (key === 'all') return null;
  const now = new Date();
  const cutoff = new Date(now.getTime());
  const months = key === '1m' ? 1 : key === '3m' ? 3 : key === '6m' ? 6 : 12;
  cutoff.setMonth(cutoff.getMonth() - months);
  return cutoff;
}

function filterByRange(points: LabHistoryPoint[], key: RangeKey): LabHistoryPoint[] {
  const cutoff = rangeCutoff(key);
  if (!cutoff) return points;
  const limit = cutoff.getTime();
  return points.filter((p) => {
    const date = safeParseDate(p.performedAt);
    return date ? date.getTime() >= limit : false;
  });
}

/**
 * Shared «مشاهده روند و نمودار» view used by every panel. It loads the central history
 * and analysis endpoints, lets the user pick a date range and renders either a numeric
 * line chart or a qualitative timeline — never a separate per-panel implementation.
 */
export function LabTrendDrawer({ patientId, definitionId, definitionName, onClose }: {
  patientId: number; definitionId: number; definitionName: string; onClose: () => void;
}) {
  const [range, setRange] = useState<RangeKey>('all');

  const query = useQuery({
    queryKey: ['labs', 'trend-view', patientId, definitionId],
    queryFn: async () => {
      const [history, analysis] = await Promise.all([
        labApi.history(patientId, definitionId),
        labApi.analysis(patientId, definitionId),
      ]);
      return { history, analysis };
    },
  });

  const history = query.data?.history;
  const analysis = query.data?.analysis;
  const dataType = normalizeDataType(history?.definition.dataType ?? analysis?.dataType);
  const isNumeric = dataType === 'Number';

  const allPoints = useMemo(() => history?.points ?? [], [history]);
  const rangedPoints = useMemo(() => filterByRange(allPoints, range), [allPoints, range]);

  return (
    <LabDrawer
      title={`روند آزمایش «${definitionName}»`}
      description="نمودار تغییرات، تاریخچه نتایج و تحلیل خودکار وضعیت این آزمایش"
      onClose={onClose}
    >
      <div className="space-y-5">
        {query.isPending && <LabLoading />}
        {query.isError && <LabError message={labError(query.error)} retry={() => void query.refetch()} />}

        {query.isSuccess && (
          <>
            <section className="flex flex-wrap items-center justify-between gap-3 rounded-[28px] border border-slate-200 bg-white p-4 shadow-sm ring-1 ring-slate-100">
              <div className="flex min-w-0 items-center gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-teal-600 text-white shadow-lg shadow-teal-500/20">
                  <FlaskConical className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <div className="truncate font-black text-slate-900">{definitionName}</div>
                  <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-slate-600">
                    <span className="rounded-lg bg-slate-100 px-2 py-0.5 font-bold text-slate-700">{labTypeLabel(dataType)}</span>
                    <span className="inline-flex items-center gap-1">
                      <History className="h-3.5 w-3.5" />
                      {allPoints.length.toLocaleString('fa-IR')} نتیجه ثبت‌شده
                    </span>
                  </div>
                </div>
              </div>
            </section>

            {allPoints.length === 0 ? (
              <div className="rounded-[28px] border border-dashed border-slate-300 bg-slate-50 p-8 text-center text-sm text-slate-600">
                <BarChart3 className="mx-auto mb-3 h-9 w-9 text-slate-400" />
                برای این آزمایش هنوز نتیجه‌ای ثبت نشده است. پس از ثبت اولین نتیجه، نمودار و تحلیل روند در همین بخش نمایش داده می‌شود.
              </div>
            ) : (
              <>
                <div className="rounded-[28px] border border-slate-200 bg-white p-3 shadow-sm ring-1 ring-slate-100 sm:p-4">
                  <div className="mb-3 flex items-center gap-2 text-sm font-black text-slate-800">
                    <CalendarRange className="h-4 w-4 text-teal-600" /> بازه زمانی نمایش
                  </div>
                  <div role="tablist" aria-label="انتخاب بازه زمانی" className="flex flex-wrap gap-1.5">
                    {RANGE_OPTIONS.map((option) => (
                      <button
                        key={option.key}
                        type="button"
                        role="tab"
                        aria-selected={range === option.key}
                        onClick={() => setRange(option.key)}
                        className={`rounded-xl px-3 py-2 text-xs font-bold transition focus:outline-none focus:ring-2 focus:ring-teal-400 ${
                          range === option.key
                            ? 'bg-teal-600 text-white shadow-md shadow-teal-500/20'
                            : 'bg-slate-50 text-slate-700 ring-1 ring-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        {option.label}
                      </button>
                    ))}
                  </div>
                </div>

                <section className="space-y-3">
                  <h3 className="flex items-center gap-2 text-base font-black text-slate-800">
                    <TrendingUp className="h-5 w-5 text-teal-600" /> نمودار و تاریخچه
                  </h3>
                  {rangedPoints.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-6 text-center text-sm text-slate-600">
                      در بازه زمانی انتخاب‌شده نتیجه‌ای ثبت نشده است. بازه بزرگ‌تری را انتخاب کنید.
                    </div>
                  ) : isNumeric ? (
                    <Suspense fallback={<div role="status" className="h-72 animate-pulse rounded-[28px] bg-slate-200" />}>
                      <LabTrendChart
                        points={rangedPoints}
                        unit={history?.definition.unit}
                        definitionName={definitionName}
                        referenceMin={history?.definition.referenceMin}
                        referenceMax={history?.definition.referenceMax}
                        criticalMin={history?.definition.criticalMin}
                        criticalMax={history?.definition.criticalMax}
                      />
                    </Suspense>
                  ) : (
                    <LabHistoryTimeline points={rangedPoints} />
                  )}
                </section>
              </>
            )}

            {analysis && <LabAnalysisCard analysis={analysis} />}
          </>
        )}
      </div>
    </LabDrawer>
  );
}
