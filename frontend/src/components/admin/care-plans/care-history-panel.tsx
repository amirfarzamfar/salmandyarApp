"use client";

import { useQuery } from "@tanstack/react-query";
import { History, ScrollText } from "lucide-react";
import { carePlanService } from "@/services/care-plan.service";
import { formatCareDateTime } from "@/lib/care-plan-format";
import { Card, EmptyState, SectionTitle } from "./care-plan-shared";

export function CareHistoryPanel({ planId }: { planId: number }) {
  const versions = useQuery({ queryKey: ["care-plan-versions", planId], queryFn: () => carePlanService.getVersions(planId) });
  const history = useQuery({ queryKey: ["care-plan-history", planId], queryFn: () => carePlanService.getHistory(planId) });

  return (
    <div className="space-y-4">
      <Card>
        <SectionTitle title="نسخه‌ها" icon={<History className="h-4 w-4 text-teal-600" />} />
        {versions.isPending ? (
          <div className="h-16 animate-pulse rounded-2xl bg-slate-50" />
        ) : (versions.data?.length ?? 0) === 0 ? (
          <EmptyState title="نسخه‌ای ثبت نشده است" description="با انتشار برنامه، نسخه اول ثبت می‌شود." />
        ) : (
          <ol className="relative space-y-3 border-r border-slate-100 pr-4">
            {versions.data!.map((v) => (
              <li key={v.id} className="relative">
                <span className="absolute -right-[21px] top-1.5 h-2.5 w-2.5 rounded-full bg-teal-500" />
                <p className="text-sm font-bold text-slate-800">نسخه {v.versionNumber}</p>
                <p className="text-[11px] text-slate-500">
                  {v.changedByName} · {formatCareDateTime(v.changedAtUtc)}
                </p>
                {v.changeSummary && <p className="mt-0.5 text-[11px] text-slate-600">{v.changeSummary}</p>}
              </li>
            ))}
          </ol>
        )}
      </Card>

      <Card>
        <SectionTitle title="تاریخچه تغییرات" icon={<ScrollText className="h-4 w-4 text-teal-600" />} />
        {history.isPending ? (
          <div className="h-16 animate-pulse rounded-2xl bg-slate-50" />
        ) : (history.data?.length ?? 0) === 0 ? (
          <EmptyState title="تغییری ثبت نشده است" />
        ) : (
          <div className="divide-y divide-slate-100">
            {history.data!.map((log) => (
              <div key={log.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs">
                <div>
                  <p className="font-bold text-slate-800">
                    {log.action} · <span className="text-slate-500">{log.entityName}</span>
                  </p>
                  {log.reason && <p className="text-[11px] text-slate-500">علت: {log.reason}</p>}
                </div>
                <div className="text-left text-[11px] text-slate-400">
                  <p>{log.actorName} ({log.actorRole})</p>
                  <p>{formatCareDateTime(log.createdAtUtc)}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
