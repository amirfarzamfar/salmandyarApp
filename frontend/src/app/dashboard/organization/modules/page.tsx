'use client';

import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Boxes, RefreshCcw } from 'lucide-react';
import { organizationSidebarService } from '@/services/multi-tenancy';
import { type OrganizationSidebarItemStateDto } from '@/types/multi-tenancy';
import { useUser } from '@/components/auth/UserContext';
import { PageHeader, SectionCard, StateBlock, extractApiError } from '@/components/multi-tenancy/MtUi';
import { Button } from '@/components/ui/Button';

export default function OrganizationModulesPage() {
  const { user } = useUser();
  const orgId = user?.organizationId ?? null;

  const modulesQuery = useQuery({
    queryKey: ['organization', orgId, 'modules'],
    queryFn: () => organizationSidebarService.getMyModules(),
    enabled: !!orgId,
  });

  const grouped = useMemo(() => {
    const map = new Map<string, OrganizationSidebarItemStateDto[]>();
    (modulesQuery.data ?? []).forEach((module) => {
      const list = map.get(module.group) ?? [];
      list.push(module);
      map.set(module.group, list);
    });
    return Array.from(map.entries());
  }, [modulesQuery.data]);

  return (
    <div className="mx-auto max-w-6xl px-4 py-6">
      <PageHeader
        icon={Boxes}
        title="ماژول‌های سازمان"
        description="فهرست ماژول‌های اکوسیستم ادمین که برای سازمان شما فعال شده است"
        actions={
          <Button variant="outline" size="sm" onClick={() => modulesQuery.refetch()}>
            <RefreshCcw className="h-4 w-4" />
            به‌روزرسانی
          </Button>
        }
      />

      <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50/60 px-4 py-3 text-xs text-amber-800">
        فعال یا غیرفعال کردن ماژول‌ها فقط توسط مدیریت پلتفرم سالمندیار انجام می‌شود. این صفحه صرفاً برای مشاهده وضعیت
        دسترسی سازمان شماست.
      </div>

      <StateBlock
        loading={modulesQuery.isLoading}
        error={modulesQuery.error ? extractApiError(modulesQuery.error) : null}
        onRetry={() => modulesQuery.refetch()}
        empty={grouped.length === 0}
        emptyText="ماژولی در دسترس نیست."
      >
        <div className="space-y-6">
          {grouped.map(([group, modules]) => (
            <SectionCard key={group} title={group}>
              <div className="space-y-2">
                {modules.map((module) => (
                  <div key={module.key} className="rounded-xl border border-slate-200 p-4">
                    <div className="flex items-center justify-between gap-3">
                      <h3 className="font-medium text-slate-800">{module.displayName}</h3>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] ${
                          module.isEnabled ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-200 text-slate-600'
                        }`}
                      >
                        {module.isEnabled ? 'فعال' : 'غیرفعال'}
                      </span>
                    </div>

                    {module.subItems.length > 0 ? (
                      <div className="mt-2 space-y-1 border-t border-slate-100 pt-2">
                        {module.subItems.map((sub) => (
                          <div key={sub.key} className="flex items-center justify-between gap-3 pr-4">
                            <span className="text-xs text-slate-600">{sub.displayName}</span>
                            <span
                              className={`rounded-full px-2 py-0.5 text-[11px] ${
                                sub.isEnabled ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-200 text-slate-600'
                              }`}
                            >
                              {sub.isEnabled ? 'فعال' : 'غیرفعال'}
                            </span>
                          </div>
                        ))}
                      </div>
                    ) : null}
                  </div>
                ))}
              </div>
            </SectionCard>
          ))}
        </div>
      </StateBlock>
    </div>
  );
}
