import { cn } from '@/lib/utils';
import {
  AdBaleDeliveryStatus,
  AdBaleStatusLabels,
  AdStatus,
  AdStatusLabels,
  AdType,
  AdTypeShortLabels,
} from '@/types/ad';
import { adBaleStatusBadgeClass, adStatusBadgeClass, adTypeBadgeClass } from '@/lib/ads';

export function AdStatusBadge({ status, className }: { status: AdStatus; className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-bold',
        adStatusBadgeClass(status),
        className,
      )}
    >
      {AdStatusLabels[status]}
    </span>
  );
}

export function AdBaleStatusBadge({
  status,
  className,
}: {
  status: AdBaleDeliveryStatus;
  className?: string;
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-bold',
        adBaleStatusBadgeClass(status),
        className,
      )}
    >
      {AdBaleStatusLabels[status]}
    </span>
  );
}

export function AdTypeBadge({ type, className }: { type: AdType; className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-bold',
        adTypeBadgeClass(type),
        className,
      )}
    >
      {AdTypeShortLabels[type]}
    </span>
  );
}
