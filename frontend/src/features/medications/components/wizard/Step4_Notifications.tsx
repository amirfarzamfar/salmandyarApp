'use client';

import { useMemo } from 'react';
import { useFormContext, useWatch } from 'react-hook-form';
import { MedicationFormData } from '../../types';
import { Bell, FileText, Clock, TrendingUp, Sparkles, AlertTriangle } from 'lucide-react';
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

  const escalationEnabled = watch('escalationEnabled');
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

  // Stock-alert settings below only apply while the advanced composer has no
  // dedicated "low stock" card — the card then owns channels and recipients.
  const hasLowStockCard = notifications.some((n) => (n.eventKey ?? '') === 'medication_low_stock');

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
        errors={notificationIssues}
      />

      {/* Grace Period & Escalation */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        <div className="space-y-2">
          <label className="block text-sm font-medium text-gray-700 flex items-center gap-2">
            <Clock className="w-4 h-4 text-teal-600" />
            مهلت تاخیر مجاز (دقیقه)
          </label>
          <input
            type="number"
            {...register('gracePeriodMinutes', { valueAsNumber: true })}
            className="w-full px-4 py-2.5 rounded-xl border border-gray-300 focus:border-teal-500 focus:ring-2 focus:ring-teal-200 transition-all outline-none"
            placeholder="30"
            min="0"
          />
          <p className="text-xs text-gray-500">زمان مجاز پس از ساعت مقرر برای ثبت بدون تاخیر.</p>
        </div>

        <div className="space-y-2">
          <label className={`flex items-start gap-3 p-3 rounded-xl border transition-all cursor-pointer ${escalationEnabled ? 'border-amber-400 bg-amber-50' : 'border-gray-200 hover:border-amber-200'}`}>
            <input
              type="checkbox"
              {...register('escalationEnabled')}
              className="mt-1 w-4 h-4 text-amber-600 rounded focus:ring-amber-500 border-gray-300"
            />
            <div className="flex-1">
              <span className="font-medium text-gray-900 flex items-center gap-2">
                <TrendingUp className="w-4 h-4" />
                Escalation (ارتقاء هشدار)
              </span>
              <p className="text-xs text-gray-500 mt-1">
                در صورت عدم اقدام پرستار، به سوپروایزر اطلاع داده شود.
              </p>
            </div>
          </label>
        </div>
      </div>

      {/* Simple reminder recipients (legacy per-role flags still drive dose reminders) */}
      <div className="space-y-4">
        <h4 className="font-semibold text-gray-800 flex items-center gap-2">
          <Bell className="w-5 h-5 text-teal-600" />
          گیرندگان یادآوری مصرف
        </h4>
        <p className="text-xs text-gray-500">
          یادآوری ساده مصرف دارو بر اساس نقش‌ها — مستقل از اعلان سفارشی بالای صفحه.
        </p>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[
            { id: 'notifyPatient', label: 'بیمار' },
            { id: 'notifyNurse', label: 'پرستار' },
            { id: 'notifySupervisor', label: 'سوپروایزر' },
            { id: 'notifyFamily', label: 'خانواده' },
          ].map((item) => (
            <label key={item.id} className="flex items-center gap-3 p-3 border rounded-xl hover:bg-gray-50 cursor-pointer transition-colors">
              <input
                type="checkbox"
                {...register(item.id as any)}
                className="w-4 h-4 text-teal-600 rounded focus:ring-teal-500 border-gray-300"
              />
              <span className="text-sm font-medium text-gray-700">{item.label}</span>
            </label>
          ))}
        </div>
      </div>

      {/* Stock Alerts */}
      <div className="space-y-4">
        <h4 className="font-semibold text-gray-800 flex items-center gap-2">
          <Sparkles className="w-5 h-5 text-teal-600" />
          موجودی و هشدار اتمام دارو
        </h4>
        <p className="text-xs text-gray-500">کانال‌ها و گیرندگان هشدار اتمام دارو را به‌صورت مستقل تنظیم کنید.</p>

        {hasLowStockCard && (
          <div className="flex items-start gap-2 text-xs text-teal-700 bg-teal-50 border border-teal-200 rounded-xl px-3 py-2">
            <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
            <span>
              کارت «هشدار اتمام موجودی» در اعلان پیشرفته فعال است؛ کانال‌ها و گیرندگان آن جایگزین
              تنظیمات زیر می‌شوند و هنگام رسیدن موجودی به آستانه هشدار ارسال می‌شود.
            </span>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {[
            { id: 'alertLowStockInAppEnabled', label: 'نوتیفیکیشن داخل سیستم' },
            { id: 'alertLowStockSmsEnabled', label: 'ارسال پیامک' },
            { id: 'alertLowStockEmailEnabled', label: 'ارسال ایمیل' },
          ].map((item) => (
            <label key={item.id} className="flex items-center gap-3 p-3 border rounded-xl hover:bg-gray-50 cursor-pointer transition-colors">
              <input
                type="checkbox"
                {...register(item.id as any)}
                className="w-4 h-4 text-teal-600 rounded focus:ring-teal-500 border-gray-300"
              />
              <span className="text-sm font-medium text-gray-700">{item.label}</span>
            </label>
          ))}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[
            { id: 'alertLowStockPatient', label: 'ارسال هشدار اتمام به بیمار' },
            { id: 'alertLowStockNurse', label: 'ارسال هشدار اتمام به پرستار' },
            { id: 'alertLowStockAdmin', label: 'ارسال هشدار اتمام به ادمین' },
            { id: 'alertLowStockFamily', label: 'ارسال هشدار اتمام به خانواده' },
          ].map((item) => (
            <label key={item.id} className="flex items-center gap-3 p-3 border rounded-xl hover:bg-gray-50 cursor-pointer transition-colors">
              <input
                type="checkbox"
                {...register(item.id as any)}
                className="w-4 h-4 text-teal-600 rounded focus:ring-teal-500 border-gray-300"
              />
              <span className="text-sm font-medium text-gray-700">{item.label}</span>
            </label>
          ))}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-2">
            <label className="block text-sm font-medium text-gray-700">شماره موبایل دلخواه</label>
            <input
              {...register('alertLowStockCustomPhone')}
              className="w-full px-4 py-2.5 rounded-xl border border-gray-300 focus:border-teal-500 focus:ring-2 focus:ring-teal-200 transition-all outline-none ltr text-left"
              placeholder="09xxxxxxxxx"
            />
          </div>

          <div className="space-y-2">
            <label className="block text-sm font-medium text-gray-700">ایمیل دلخواه</label>
            <input
              {...register('alertLowStockCustomEmail')}
              className="w-full px-4 py-2.5 rounded-xl border border-gray-300 focus:border-teal-500 focus:ring-2 focus:ring-teal-200 transition-all outline-none ltr text-left"
              placeholder="mail@example.com"
            />
          </div>
        </div>
      </div>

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
