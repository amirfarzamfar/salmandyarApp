'use client';

import { useMemo } from 'react';
import { useFormContext, useWatch } from 'react-hook-form';
import { MedicationFormData } from '../../types';
import { FileText } from 'lucide-react';
import MedicationNotificationComposer, {
  resolveMedicationStartTime,
} from './MedicationNotificationComposer';
import {
  validateServiceNotifications,
  type ComposerNotification,
  type ServiceNotificationValidationIssue,
} from '@/components/admin/patient-services/ServiceNotificationComposer';

interface Step4_NotificationsProps {
  /** Medication id in edit mode — improves recipient candidate resolution. */
  medicationId?: number | null;
}

export const Step4_Notifications = ({ medicationId = null }: Step4_NotificationsProps) => {
  const { register, watch, setValue, control } = useFormContext<MedicationFormData>();

  const careRecipientId = watch('careRecipientId');
  const startDate = watch('startDate');
  const frequencyDetail = watch('frequencyDetail');

  // `createNotification` has no native input, so it must be subscribed with
  // useWatch (like `notifications` below) — plain watch() would render stale.
  const notificationsEnabled = Boolean(
    useWatch<MedicationFormData, 'createNotification'>({ control, name: 'createNotification' })
  );

  const notifications = (useWatch<MedicationFormData, 'notifications'>({
    control,
    name: 'notifications',
  }) ?? []) as ComposerNotification[];

  const medicationStartTime = resolveMedicationStartTime(frequencyDetail);

  // Live validation mirrors the shared composer rules so the admin sees issues
  // inline while editing, and the wizard re-checks on submit as a final guard.
  const notificationIssues = useMemo<ServiceNotificationValidationIssue[]>(() => {
    if (!notificationsEnabled || notifications.length === 0) return [];
    return validateServiceNotifications(notifications, {
      serviceDate: startDate ?? null,
      serviceStartTime: medicationStartTime,
    });
  }, [notificationsEnabled, notifications, startDate, medicationStartTime]);

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-right-4 duration-300">
      {/* Advanced notification composer — same capabilities as patient services */}
      <MedicationNotificationComposer
        enabled={notificationsEnabled}
        onEnabledChange={(value) => setValue('createNotification', value, { shouldDirty: true })}
        value={notifications}
        onChange={(next) => setValue('notifications', next, { shouldDirty: true })}
        careRecipientId={careRecipientId ?? null}
        medicationId={medicationId}
        medicationDate={startDate ?? null}
        medicationStartTime={medicationStartTime}
        gracePeriodMinutes={watch('gracePeriodMinutes') ?? null}
        onGracePeriodChange={(minutes) =>
          setValue('gracePeriodMinutes', minutes, { shouldDirty: true, shouldValidate: true })
        }
        errors={notificationIssues}
      />

      {/* Instructions */}
      <div className="space-y-2">
        <label className="block text-sm font-medium text-gray-700 flex items-center gap-2">
          <FileText className="w-4 h-4 text-teal-600" />
          دستورالعمل‌های خاص
        </label>
        <textarea
          {...register('instructions')}
          rows={4}
          className="w-full px-4 py-3 rounded-xl border border-gray-300 focus:border-teal-500 focus:ring-2 focus:ring-teal-200 transition-all outline-none resize-none"
          placeholder="مثلاً: بعد از غذا مصرف شود..."
        />
      </div>
    </div>
  );
};
