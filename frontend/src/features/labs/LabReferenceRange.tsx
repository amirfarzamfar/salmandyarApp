'use client';

/** Human readable reference range such as «۷۰ تا ۱۰۰ mg/dL». */
export function labRangeText(min?: number | null, max?: number | null, unit?: string | null): string {
  if (min == null && max == null) return 'محدوده مرجع تعریف نشده';
  const lo = min == null ? '…' : min.toLocaleString('fa-IR');
  const hi = max == null ? '…' : max.toLocaleString('fa-IR');
  return `${lo} تا ${hi}${unit ? ` ${unit}` : ''}`;
}

/** Places the reference band and the current value on a compact horizontal scale. */
function RangeBar({ min, max, value }: { min?: number | null; max?: number | null; value: number }) {
  const points = [value];
  if (min != null) points.push(min);
  if (max != null) points.push(max);
  let lo = Math.min(...points);
  let hi = Math.max(...points);
  if (lo === hi) { lo -= 1; hi += 1; }
  const span = hi - lo;
  const at = (v: number) => Math.max(0, Math.min(100, ((v - lo) / span) * 100));
  const left = min != null ? at(min) : 0;
  const right = max != null ? at(max) : 100;
  const inside = (min == null || value >= min) && (max == null || value <= max);
  return (
    <div dir="ltr" className="relative mt-2 h-3.5">
      <div className="absolute inset-x-0 top-1 h-1.5 rounded-full bg-slate-100 ring-1 ring-slate-200" />
      <div className="absolute top-1 h-1.5 rounded-full bg-emerald-300/80" style={{ left: `${left}%`, width: `${Math.max(0, right - left)}%` }} />
      <span
        className={`absolute -top-0.5 h-3.5 w-3.5 -translate-x-1/2 rounded-full border-2 border-white shadow ${inside ? 'bg-teal-600' : 'bg-amber-500'}`}
        style={{ left: `${at(value)}%` }}
        aria-hidden
      />
    </div>
  );
}

/** Shared reference-range display: text label plus an optional scale showing the recorded value. */
export function LabReferenceRange({ min, max, unit, value, className = '', showBar = true }: {
  min?: number | null; max?: number | null; unit?: string | null; value?: number | null; className?: string; showBar?: boolean;
}) {
  const hasRange = min != null || max != null;
  if (!hasRange && value == null) {
    return <span className={`text-xs text-slate-500 ${className}`}>محدوده مرجع تعریف نشده</span>;
  }
  return (
    <div className={`space-y-0.5 ${className}`}>
      <div className="text-xs text-slate-600">
        محدوده مرجع: <bdi className="font-bold text-slate-700">{labRangeText(min, max, unit)}</bdi>
      </div>
      {showBar && hasRange && value != null && <RangeBar min={min} max={max} value={value} />}
    </div>
  );
}
