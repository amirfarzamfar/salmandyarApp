'use client';

import { AlertTriangle, CheckCircle2, Info, Minus, ShieldAlert, TrendingDown, TrendingUp } from 'lucide-react';
import { labStatusLabel, labStatusTone, LabStatusTone } from './lab-api';

const TONE_CLASS: Record<LabStatusTone, string> = {
  normal: 'bg-emerald-50 text-emerald-800 ring-emerald-200',
  warn: 'bg-amber-50 text-amber-900 ring-amber-200',
  danger: 'bg-rose-50 text-rose-800 ring-rose-200',
  info: 'bg-slate-100 text-slate-700 ring-slate-200',
};

function StatusIcon({ status, className }: { status: string; className: string }) {
  switch (status) {
    case 'normal':
    case 'negative':
      return <CheckCircle2 className={className} />;
    case 'high':
      return <TrendingUp className={className} />;
    case 'low':
      return <TrendingDown className={className} />;
    case 'critical-high':
    case 'critical-low':
      return <ShieldAlert className={className} />;
    case 'positive':
      return <AlertTriangle className={className} />;
    case 'info':
      return <Info className={className} />;
    default:
      return <Minus className={className} />;
  }
}

/** Shared, colour-coded pill that renders any lab status in the same way in every panel. */
export function LabStatusBadge({ status, label, size = 'md', className = '' }: {
  status: string; label?: string; size?: 'sm' | 'md'; className?: string;
}) {
  const tone = labStatusTone(status);
  const sizing = size === 'sm' ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-1 text-xs';
  const icon = size === 'sm' ? 'h-3.5 w-3.5 shrink-0' : 'h-4 w-4 shrink-0';
  return (
    <span className={`inline-flex items-center gap-1 rounded-xl font-bold ring-1 ${TONE_CLASS[tone]} ${sizing} ${className}`}>
      <StatusIcon status={status} className={icon} />
      {label ?? labStatusLabel(status)}
    </span>
  );
}
