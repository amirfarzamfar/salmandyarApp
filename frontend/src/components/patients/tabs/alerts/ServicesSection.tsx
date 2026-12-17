'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { BellRing, ClipboardList, Loader2, Settings2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { patientServicesService } from '@/services/patient-services.service';
import { cn, formatJalaliDateTime } from '@/lib/utils';
import ServiceNotificationComposer, {
  toApiNotifications,
  validateServiceNotifications,
  groupServiceNotifications,
  getNotificationChannels,
  getChannelLabel,
  type ComposerNotification,
  type ServiceNotificationValidationIssue,
} from '@/components/admin/patient-services/ServiceNotificationComposer';
import { Card, EmptyState, Pill, SectionTitle, ModalShell } from './ui';
import type {
  PatientServiceListItemDto,
  PatientServiceDetailDto,
} from '@/types/patient-service';
import { ServiceNotificationStatus } from '@/types/patient-service';

/** برچسب وضعیت اعلان خدمت بر اساس وضعیت واقعی سرور. */
const notificationStatusLabels: Record<number, string> = {
  [ServiceNotificationStatus.NotCreated]: 'بدون اعلان',
  [ServiceNotificationStatus.Draft]: 'پیش‌نویس',
  [ServiceNotificationStatus.Scheduled]: 'زمان‌بندی‌شده',
  [ServiceNotificationStatus.Sent]: 'ارسال‌شده',
  [ServiceNotificationStatus.Delivered]: 'تحویل‌شده',
  [ServiceNotificationStatus.Read]: 'خوانده‌شده',
  [ServiceNotificationStatus.Failed]: 'ناموفق',
};

const notificationStatusTone: Record<number, string> = {
  [ServiceNotificationStatus.NotCreated]: 'border-slate-200 bg-slate-50 text-slate-500',
  [ServiceNotificationStatus.Draft]: 'border-slate-200 bg-slate-50 text-slate-600',
  [ServiceNotificationStatus.Scheduled]: 'border-sky-200 bg-sky-50 text-sky-700',
  [ServiceNotificationStatus.Sent]: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  [ServiceNotificationStatus.Delivered]: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  [ServiceNotificationStatus.Read]: 'border-teal-200 bg-teal-50 text-teal-700',
  [ServiceNotificationStatus.Failed]: 'border-red-200 bg-red-50 text-red-700',
};

function normalizeTime(t?: string | null): string {
  if (!t) return '09:00';
  const parts = String(t).split(':');
  if (parts.length < 2) return '09:00';
  const hh = String(parseInt(parts[0], 10)).padStart(2, '0');
  const mm = String(parseInt(parts[1], 10)).padStart(2, '0');
  return `${hh}:${mm}`;
}

function serviceTitle(svc: PatientServiceListItemDto): string {
  return svc.customServiceName?.trim() || svc.serviceDefinitionTitle || svc.serviceTitle || 'خدمت';
}

/**
 * بخش «اعلان خدمات» مرکز هشدار: فهرست خدمت‌های بیمار و مدیریت اعلان هر خدمت
 * با همان قالب، کامپوننت و API «مدیریت خدمات بیماران».
 */
export default function ServicesSection({ patientId }: { patientId: number }) {
  const servicesQuery = useQuery({
    queryKey: ['patient-alerts', patientId, 'services'],
    queryFn: () => patientServicesService.getPaged({ careRecipientId: patientId, pageNumber: 1, pageSize: 100 }),
  });

  const [editingService, setEditingService] = useState<PatientServiceDetailDto | null>(null);
  const [loadingId, setLoadingId] = useState<number | null>(null);
  const [enabled, setEnabled] = useState(false);
  const [notifications, setNotifications] = useState<ComposerNotification[]>([]);
  const [issues, setIssues] = useState<ServiceNotificationValidationIssue[]>([]);
  const [saving, setSaving] = useState(false);

  const services = servicesQuery.data?.items ?? [];

  const openManage = async (svc: PatientServiceListItemDto) => {
    setLoadingId(svc.id);
    try {
      const detail = await patientServicesService.getById(svc.id);
      const existing = detail.notifications ?? [];
      setNotifications(groupServiceNotifications(existing));
      setEnabled(existing.length > 0);
      setIssues([]);
      setEditingService(detail);
    } catch {
      toast.error('بارگذاری اعلان‌های خدمت ناموفق بود');
    } finally {
      setLoadingId(null);
    }
  };

  const closeManage = () => {
    setEditingService(null);
    setNotifications([]);
    setEnabled(false);
    setIssues([]);
  };

  const save = async () => {
    if (!editingService) return;

    const serviceDate = editingService.scheduledDate ?? null;
    const serviceStartTime = normalizeTime(editingService.scheduledStartTime);

    if (enabled) {
      const found = validateServiceNotifications(notifications, { serviceDate, serviceStartTime });
      if (notifications.length === 0) {
        found.unshift({ index: -1, messages: ['حداقل یک اعلان تعریف کنید یا اعلان خدمت را غیرفعال کنید.'] });
      }
      if (found.length > 0) {
        setIssues(found);
        toast.error('لطفاً خطاهای فرم اعلان را برطرف کنید');
        return;
      }
    }

    setSaving(true);
    try {
      await patientServicesService.update(editingService.id, {
        serviceDefinitionId: editingService.serviceDefinitionId,
        customServiceName: editingService.customServiceName ?? null,
        scheduledDate: editingService.scheduledDate,
        scheduledStartTime: editingService.scheduledStartTime ?? null,
        scheduledEndTime: editingService.scheduledEndTime ?? null,
        durationMinutes: editingService.durationMinutes ?? null,
        priority: editingService.priority,
        locationType: editingService.locationType,
        description: editingService.description ?? '',
        notes: editingService.notes ?? '',
        locationAddress: editingService.locationAddress ?? null,
        createNotification: enabled,
        customNotifications: enabled && notifications.length > 0 ? toApiNotifications(notifications) : undefined,
      });
      toast.success('اعلان‌های خدمت ذخیره شد');
      closeManage();
      void servicesQuery.refetch();
    } catch {
      toast.error('ذخیره اعلان‌های خدمت ناموفق بود');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <Card>
        <SectionTitle
          title="اعلان خدمت‌های بیمار"
          icon={<ClipboardList className="h-4 w-4 text-teal-600" />}
        />

        {servicesQuery.isPending ? (
          <div className="space-y-2">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-20 animate-pulse rounded-2xl bg-slate-50" />
            ))}
          </div>
        ) : servicesQuery.isError ? (
          <EmptyState
            title="بارگذاری خدمت‌ها ناموفق بود"
            description="ارتباط با سرویس خدمات بیماران برقرار نشد. دوباره تلاش کنید."
            icon={<ClipboardList className="h-8 w-8" />}
          />
        ) : services.length === 0 ? (
          <EmptyState
            title="خدمتی ثبت نشده"
            description="برای این بیمار خدمتی تعریف نشده است؛ ابتدا از «مدیریت خدمات بیماران» خدمت اضافه کنید."
            icon={<ClipboardList className="h-8 w-8" />}
          />
        ) : (
          <ul className="space-y-3">
            {services.map((svc) => (
              <li key={svc.id} className="rounded-2xl border border-slate-100 bg-white p-3 sm:p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-black text-slate-800">{serviceTitle(svc)}</span>
                      <Pill className={cn('border', notificationStatusTone[svc.notificationStatus] ?? 'border-slate-200 bg-slate-50 text-slate-500')}>
                        {notificationStatusLabels[svc.notificationStatus] ?? 'بدون اعلان'}
                      </Pill>
                    </div>
                    <p className="mt-1 text-[11px] text-slate-500">
                      {svc.scheduledDate ? formatJalaliDateTime(svc.scheduledDate) : '—'}
                      {svc.performerFullName ? ` · ${svc.performerFullName}` : ''}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => openManage(svc)}
                    disabled={loadingId === svc.id}
                    className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 transition hover:border-teal-300 hover:text-teal-700 disabled:opacity-60"
                  >
                    {loadingId === svc.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Settings2 className="h-4 w-4" />}
                    مدیریت اعلان
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>

      {editingService && (
        <ModalShell
          title="مدیریت اعلان خدمت"
          subtitle={serviceTitle(editingService as unknown as PatientServiceListItemDto)}
          onClose={closeManage}
          size="xl"
          footer={
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={closeManage}
                className="rounded-xl px-4 py-2 text-sm font-medium text-gray-600 hover:bg-gray-200"
              >
                انصراف
              </button>
              <button
                type="button"
                onClick={save}
                disabled={saving}
                className="rounded-xl bg-teal-600 px-6 py-2 text-sm font-bold text-white transition hover:bg-teal-700 disabled:opacity-70"
              >
                {saving ? 'در حال ذخیره...' : 'ذخیره اعلان‌ها'}
              </button>
            </div>
          }
        >
          <div className="mb-3 flex items-center gap-2 rounded-xl border border-slate-100 bg-slate-50 px-3 py-2 text-[11px] text-slate-500">
            <BellRing className="h-3.5 w-3.5" />
            همین قالب و تنظیمات اعلان خدمت در «مدیریت خدمات بیماران» نیز قابل ویرایش است.
          </div>
          <ServiceNotificationComposer
            enabled={enabled}
            onEnabledChange={setEnabled}
            value={notifications}
            onChange={setNotifications}
            careRecipientId={editingService.careRecipientId}
            serviceId={editingService.id}
            performerId={editingService.performerId ?? null}
            serviceDate={editingService.scheduledDate ?? null}
            serviceStartTime={normalizeTime(editingService.scheduledStartTime)}
            errors={issues}
          />
          {notifications.length > 0 && (
            <p className="mt-3 text-[11px] text-slate-400">
              {notifications.length} اعلان تعریف‌شده · کانال‌ها:{' '}
              {Array.from(new Set(notifications.flatMap((n) => getNotificationChannels(n))))
                .map((c) => getChannelLabel(c))
                .join('، ')}
            </p>
          )}
        </ModalShell>
      )}
    </div>
  );
}
