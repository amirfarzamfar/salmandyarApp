'use client';

import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-hot-toast';
import Swal from 'sweetalert2';
import { Boxes, Lock, RefreshCcw } from 'lucide-react';
import { organizationModuleService } from '@/services/multi-tenancy';
import { type OrganizationModuleStateDto } from '@/types/multi-tenancy';
import { useUser } from '@/components/auth/UserContext';
import { PageHeader, SectionCard, StateBlock, extractApiError } from '@/components/multi-tenancy/MtUi';
import { Button } from '@/components/ui/Button';

export default function OrganizationModulesPage() {
  const { user } = useUser();
  const orgId = user?.organizationId ?? null;
  const queryClient = useQueryClient();
  const [busyKey, setBusyKey] = useState<string | null>(null);

  const modulesQuery = useQuery({
    queryKey: ['organization', orgId, 'modules'],
    queryFn: () => organizationModuleService.getModules(orgId as number),
    enabled: !!orgId,
  });

  const setStateMutation = useMutation({
    mutationFn: ({ key, isEnabled }: { key: string; isEnabled: boolean }) =>
      organizationModuleService.setModuleState(orgId as number, key, { isEnabled, notes: null }),
    onMutate: ({ key }) => setBusyKey(key),
    onSuccess: async () => {
      toast.success('وضعیت ماژول به‌روزرسانی شد.');
      await queryClient.invalidateQueries({ queryKey: ['organization', orgId, 'modules'] });
    },
    onError: (error) => toast.error(extractApiError(error)),
    onSettled: () => setBusyKey(null),
  });

  const grouped = useMemo(() => {
    const map = new Map<string, OrganizationModuleStateDto[]>();
    (modulesQuery.data ?? []).forEach((module) => {
      const list = map.get(module.group) ?? [];
      list.push(module);
      map.set(module.group, list);
    });
    return Array.from(map.entries());
  }, [modulesQuery.data]);

  const toggle = async (module: OrganizationModuleStateDto) => {
    const nextState = !module.enabledForOrganization;
    if (!nextState) {
      const result = await Swal.fire({
        title: 'غیرفعال‌سازی ماژول',
        text: `با غیرفعال‌سازی «${module.displayName}»، دسترسی کاربران سازمان به این ماژول قطع می‌شود. ادامه می‌دهید؟`,
        icon: 'warning',
        showCancelButton: true,
        confirmButtonText: 'غیرفعال کن',
        cancelButtonText: 'انصراف',
        confirmButtonColor: '#e11d48',
      });
      if (!result.isConfirmed) return;
    }
    setStateMutation.mutate({ key: module.key, isEnabled: nextState });
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-6">
      <PageHeader
        icon={Boxes}
        title="ماژول‌های سازمان"
        description="مدیریت فعال/غیرفعال بودن ماژول‌های سازمان بر اساس اشتراک و دسترسی"
        actions={
          <Button variant="outline" size="sm" onClick={() => modulesQuery.refetch()}>
            <RefreshCcw className="h-4 w-4" />
            به‌روزرسانی
          </Button>
        }
      />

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
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {modules.map((module) => {
                  const canToggle = !module.isLocked && !module.isCore;
                  return (
                    <div
                      key={module.key}
                      className="flex items-start justify-between gap-3 rounded-xl border border-slate-200 p-4"
                    >
                      <div className="flex-1">
                        <div className="flex items-center gap-2">
                          <h3 className="font-medium text-slate-800">{module.displayName}</h3>
                          {module.isCore ? (
                            <span className="rounded-full bg-slate-200 px-2 py-0.5 text-[10px] text-slate-600">هسته</span>
                          ) : null}
                          {!module.includedInPlan ? (
                            <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] text-amber-700">
                              خارج از پلن
                            </span>
                          ) : null}
                          {module.isLocked ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2 py-0.5 text-[10px] text-rose-700">
                              <Lock className="h-3 w-3" />
                              قفل‌شده
                            </span>
                          ) : null}
                        </div>
                        <p className="mt-1 text-xs text-slate-500">{module.description}</p>
                        <div className="mt-2 flex flex-wrap gap-2 text-[11px]">
                          <span
                            className={`rounded-full px-2 py-0.5 ${
                              module.enabledForOrganization
                                ? 'bg-emerald-100 text-emerald-700'
                                : 'bg-slate-200 text-slate-600'
                            }`}
                          >
                            {module.enabledForOrganization ? 'فعال برای سازمان' : 'غیرفعال برای سازمان'}
                          </span>
                          <span
                            className={`rounded-full px-2 py-0.5 ${
                              module.isEffective ? 'bg-teal-100 text-teal-700' : 'bg-slate-200 text-slate-600'
                            }`}
                          >
                            {module.isEffective ? 'در دسترس کاربر' : 'در دسترس کاربر نیست'}
                          </span>
                        </div>
                      </div>

                      <Button
                        variant={module.enabledForOrganization ? 'outline' : 'primary'}
                        size="sm"
                        disabled={!canToggle || busyKey === module.key}
                        onClick={() => toggle(module)}
                      >
                        {module.enabledForOrganization ? 'غیرفعال‌سازی' : 'فعال‌سازی'}
                      </Button>
                    </div>
                  );
                })}
              </div>
            </SectionCard>
          ))}
        </div>
      </StateBlock>
    </div>
  );
}
