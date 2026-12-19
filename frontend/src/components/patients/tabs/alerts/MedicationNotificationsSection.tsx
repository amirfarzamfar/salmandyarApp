'use client';

import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Info, Layers, Loader2, Pill, Save, Settings2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { medicationService } from '@/services/medication.service';
import { patientAlertsService } from '@/services/patient-alerts.service';
import MedicationNotificationComposer, {
  resolveMedicationStartTime,
} from '@/features/medications/components/wizard/MedicationNotificationComposer';
import {
  toApiNotifications,
  validateServiceNotifications,
  getNotificationChannels,
  getChannelLabel,
  type ComposerNotification,
  type ServiceNotificationValidationIssue,
} from '@/components/admin/patient-services/ServiceNotificationComposer';
import { Card, EmptyState, Pill as PillChip, SectionTitle, ModalShell, Toggle, useAlertQuery } from './ui';
import type { Medication } from '@/types/medication';
import type { MedicationNotificationDto } from '@/types/medication';
import type { GlobalMedicationNotificationRule } from '@/types/patient-alerts';

/** پیش‌فرض وقتی قاعده‌ی عمومی هنوز تعریف نشده است. */
const emptyGlobal = (patientId: number): GlobalMedicationNotificationRule => ({
  careRecipientId: patientId,
  isEnabled: false,
  notifications: [],
  gracePeriodMinutes: null,
  batchingEnabled: false,
  batchingWindowMinutes: null,
  batchingDelayMinutes: null,
  batchingTemplate: null,
});

function toComposer(notifications: MedicationNotificationDto[] | undefined): ComposerNotification[] {
  return (notifications ?? []).map((n) => ({
    channel: n.channel,
    channels: n.channels ?? [n.channel],
    title: n.title ?? undefined,
    emailSubject: n.emailSubject ?? undefined,
    message: n.message ?? undefined,
    recipients: n.recipients ?? [],
    scheduledSendAt: n.scheduledSendAt ?? undefined,
    eventKey: n.eventKey ?? undefined,
    templateId: n.templateId ?? undefined,
    reminderOffsetMinutes: n.reminderOffsetMinutes ?? undefined,
    idempotencyKey: n.idempotencyKey ?? undefined,
    note: n.note ?? undefined,
  }));
}

/**
 * بخش «اعلان داروها»ی مرکز هشدار: قاعده‌ی عمومی برای همه‌ی داروهای بیمار به‌علاوه
 * قواعد اختصاصی هر دارو. از همان قالب و منطق «ایجاد اعلان دارو (پیشرفته)» استفاده می‌کند.
 */
export default function MedicationNotificationsSection({ patientId }: { patientId: number }) {
  const globalQ = useAlertQuery<GlobalMedicationNotificationRule>(
    ['patient-alerts', patientId, 'medication-notifications'],
    () => patientAlertsService.getGlobalMedicationNotifications(patientId),
    emptyGlobal(patientId)
  );

  const medicationsQuery = useQuery({
    queryKey: ['patient-alerts', patientId, 'medications'],
    queryFn: () => medicationService.getPatientMedications(patientId),
  });

  // فرم قاعده‌ی عمومی
  const [globalEnabled, setGlobalEnabled] = useState(false);
  const [globalCards, setGlobalCards] = useState<ComposerNotification[]>([]);
  const [globalGracePeriod, setGlobalGracePeriod] = useState<number | null>(null);
  const [globalIssues, setGlobalIssues] = useState<ServiceNotificationValidationIssue[]>([]);
  const [globalLoaded, setGlobalLoaded] = useState(false);
  const [savingGlobal, setSavingGlobal] = useState(false);

  // تنظیمات تجمیع پیامک هشدار دارو (Medication Notification Batching)
  const [batchingEnabled, setBatchingEnabled] = useState(false);
  const [batchingWindow, setBatchingWindow] = useState<number | null>(null);
  const [batchingDelay, setBatchingDelay] = useState<number | null>(null);
  const [batchingTemplate, setBatchingTemplate] = useState<string>('');

  // فرم قاعده‌ی اختصاصی دارو
  const [editingMedication, setEditingMedication] = useState<Medication | null>(null);
  const [medCards, setMedCards] = useState<ComposerNotification[]>([]);
  const [medIssues, setMedIssues] = useState<ServiceNotificationValidationIssue[]>([]);
  const [savingMed, setSavingMed] = useState(false);

  // مقدار اولیه‌ی فرم عمومی را یک‌بار از سرور پر می‌کنیم.
  useEffect(() => {
    if (!globalLoaded && !globalQ.isPending) {
      setGlobalEnabled(globalQ.data.isEnabled);
      setGlobalCards(toComposer(globalQ.data.notifications));
      setGlobalGracePeriod(globalQ.data.gracePeriodMinutes ?? null);
      setBatchingEnabled(globalQ.data.batchingEnabled ?? false);
      setBatchingWindow(globalQ.data.batchingWindowMinutes ?? null);
      setBatchingDelay(globalQ.data.batchingDelayMinutes ?? null);
      setBatchingTemplate(globalQ.data.batchingTemplate ?? '');
      setGlobalLoaded(true);
    }
  }, [globalLoaded, globalQ.isPending, globalQ.data]);

  const medications = medicationsQuery.data ?? [];

  const saveGlobal = async () => {
    if (globalEnabled) {
      const found = validateServiceNotifications(globalCards, { serviceDate: null, serviceStartTime: '09:00' });
      if (globalCards.length === 0) {
        found.unshift({ index: -1, messages: ['حداقل یک کارت اعلان تعریف کنید یا قاعده‌ی عمومی را غیرفعال کنید.'] });
      }
      if (found.length > 0) {
        setGlobalIssues(found);
        toast.error('لطفاً خطاهای فرم اعلان عمومی را برطرف کنید');
        return;
      }
    }
    setSavingGlobal(true);
    try {
      const saved = await patientAlertsService.updateGlobalMedicationNotifications(patientId, {
        careRecipientId: patientId,
        isEnabled: globalEnabled,
        notifications: globalEnabled ? (toApiNotifications(globalCards) as MedicationNotificationDto[]) : [],
        gracePeriodMinutes: globalGracePeriod,
        batchingEnabled,
        batchingWindowMinutes: batchingWindow,
        batchingDelayMinutes: batchingDelay,
        batchingTemplate: batchingTemplate.trim() === '' ? null : batchingTemplate.trim(),
      });
      setGlobalEnabled(saved.isEnabled);
      setGlobalCards(toComposer(saved.notifications));
      setGlobalGracePeriod(saved.gracePeriodMinutes ?? null);
      setBatchingEnabled(saved.batchingEnabled ?? false);
      setBatchingWindow(saved.batchingWindowMinutes ?? null);
      setBatchingDelay(saved.batchingDelayMinutes ?? null);
      setBatchingTemplate(saved.batchingTemplate ?? '');
      toast.success('قاعده‌ی عمومی اعلان دارو ذخیره شد');
    } catch {
      toast.error('ذخیره قاعده‌ی عمومی ناموفق بود');
    } finally {
      setSavingGlobal(false);
    }
  };

  const openMedication = (med: Medication) => {
    setMedCards(toComposer(med.notifications));
    setMedIssues([]);
    setEditingMedication(med);
  };

  const closeMedication = () => {
    setEditingMedication(null);
    setMedCards([]);
    setMedIssues([]);
  };

  const saveMedication = async () => {
    if (!editingMedication) return;
    if (medCards.length > 0) {
      const found = validateServiceNotifications(medCards, {
        serviceDate: editingMedication.startDate ?? null,
        serviceStartTime: resolveMedicationStartTime(editingMedication.frequencyDetail),
      });
      if (found.length > 0) {
        setMedIssues(found);
        toast.error('لطفاً خطاهای فرم اعلان دارو را برطرف کنید');
        return;
      }
    }
    setSavingMed(true);
    try {
      const m = editingMedication;
      await medicationService.updateMedication(m.id, {
        name: m.name,
        form: m.form,
        dosage: m.dosage,
        route: m.route,
        frequencyType: m.frequencyType,
        frequencyDetail: m.frequencyDetail ?? null,
        startDate: m.startDate,
        endDate: m.endDate ?? null,
        isPRN: m.isPRN,
        highAlert: m.highAlert,
        criticality: m.criticality,
        instructions: m.instructions ?? null,
        gracePeriodMinutes: m.gracePeriodMinutes,
        notifyPatient: m.notifyPatient,
        notifyNurse: m.notifyNurse,
        notifySupervisor: m.notifySupervisor,
        notifyFamily: m.notifyFamily,
        escalationEnabled: m.escalationEnabled,
        totalQuantity: m.totalQuantity,
        alertLimit: m.alertLimit,
        doseQuantity: m.doseQuantity,
        alertLowStockInAppEnabled: m.alertLowStockInAppEnabled,
        alertLowStockSmsEnabled: m.alertLowStockSmsEnabled,
        alertLowStockEmailEnabled: m.alertLowStockEmailEnabled,
        alertLowStockPatient: m.alertLowStockPatient,
        alertLowStockNurse: m.alertLowStockNurse,
        alertLowStockFamily: m.alertLowStockFamily,
        alertLowStockAdmin: m.alertLowStockAdmin,
        alertLowStockCustomPhone: m.alertLowStockCustomPhone ?? null,
        alertLowStockCustomEmail: m.alertLowStockCustomEmail ?? null,
        notifications: toApiNotifications(medCards) as MedicationNotificationDto[],
      });
      toast.success('اعلان اختصاصی دارو ذخیره شد');
      closeMedication();
      void medicationsQuery.refetch();
    } catch {
      toast.error('ذخیره اعلان دارو ناموفق بود');
    } finally {
      setSavingMed(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-start gap-2 rounded-2xl border border-sky-100 bg-sky-50 px-3 py-2 text-[11px] leading-6 text-sky-700">
        <Info className="mt-0.5 h-3.5 w-3.5 flex-shrink-0" />
        <span>
          قاعده‌ی عمومی برای همه‌ی داروهای بیمار اعمال می‌شود، اما هرگز روی داروهایی که قاعده‌ی اختصاصی
          دارند بازنویسی نمی‌کند؛ اولویت همیشه با قاعده‌ی اختصاصی همان دارو است و اعلان تکراری تولید نمی‌شود.
        </span>
      </div>

      {/* قاعده‌ی عمومی */}
      <Card>
        <SectionTitle
          title="قاعده‌ی عمومی اعلان دارو (همه‌ی داروها)"
          icon={<Pill className="h-4 w-4 text-teal-600" />}
          action={
            <button
              type="button"
              onClick={saveGlobal}
              disabled={savingGlobal}
              className="flex items-center gap-1.5 rounded-xl bg-teal-600 px-3 py-2 text-xs font-bold text-white transition hover:bg-teal-700 disabled:opacity-70"
            >
              {savingGlobal ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              ذخیره
            </button>
          }
        />
        <div className="mb-4 space-y-2 rounded-2xl border border-amber-200 bg-amber-50 p-3">
          <label className="block space-y-1">
            <span className="text-xs font-bold text-amber-800">
              مهلت تاخیر مجاز پیش‌فرض (دقیقه)
            </span>
            <input
              type="number"
              min={0}
              inputMode="numeric"
              value={globalGracePeriod ?? ''}
              onChange={(e) => {
                const raw = e.target.value;
                setGlobalGracePeriod(raw === '' ? null : Math.max(0, Number(raw) || 0));
              }}
              placeholder="پیش‌فرض دارو (۳۰)"
              className="w-full rounded-xl border border-amber-300 bg-white px-3 py-2 text-sm outline-none transition focus:border-amber-500 focus:ring-2 focus:ring-amber-200"
            />
          </label>
          <p className="text-[10px] leading-5 text-amber-600">
            برای داروهایی که کارت اختصاصی «هشدار فراموشی دوز» ندارند اعمال می‌شود؛ خالی بودن یعنی
            استفاده از مقدار خود دارو (پیش‌فرض ۳۰ دقیقه).
          </p>
        </div>
        <MedicationNotificationComposer
          enabled={globalEnabled}
          onEnabledChange={setGlobalEnabled}
          value={globalCards}
          onChange={setGlobalCards}
          careRecipientId={patientId}
          medicationId={null}
          medicationDate={null}
          medicationStartTime="09:00"
          errors={globalIssues}
        />

        {/* تجمیع پیامک‌های هشدار دارو */}
        <div className="mt-4 space-y-3 rounded-2xl border border-teal-200 bg-teal-50/60 p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Layers className="h-4 w-4 text-teal-600" />
              <span className="text-xs font-bold text-teal-800">تجمیع پیامک‌های هشدار دارو</span>
            </div>
            <Toggle checked={batchingEnabled} onChange={setBatchingEnabled} label={batchingEnabled ? 'فعال' : 'غیرفعال'} />
          </div>
          <p className="text-[10px] leading-5 text-teal-700">
            با فعال بودن این گزینه، همهٔ پیامک‌های هشدار دارویی بیمار (یادآور مصرف، هشدار «عدم مصرف»
            بیمار، هشدار «عدم ثبت دارودهی» پرستار و هر هشدار دارویی دیگر) که ساعت ارسال آن‌ها در یک
            بازه‌ی زمانی مشترک قرار می‌گیرد، برای هر بیمار و هر گیرنده و هر نوع هشدار در یک پیامک
            واحد ارسال می‌شوند (به‌جای یک پیامک مستقل برای هر دارو). انواع هشدار مختلف با هم ادغام
            نمی‌شوند و هر نوع، پیامک تجمیعی خود را دارد.
          </p>
          {batchingEnabled && (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <label className="block space-y-1">
                <span className="text-[11px] font-bold text-teal-800">بازه‌ی تجمیع (دقیقه)</span>
                <input
                  type="number"
                  min={0}
                  inputMode="numeric"
                  value={batchingWindow ?? ''}
                  onChange={(e) => {
                    const raw = e.target.value;
                    setBatchingWindow(raw === '' ? null : Math.max(0, Number(raw) || 0));
                  }}
                  placeholder="پیش‌فرض ۶۰"
                  className="w-full rounded-xl border border-teal-300 bg-white px-3 py-2 text-sm outline-none transition focus:border-teal-500 focus:ring-2 focus:ring-teal-200"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-[11px] font-bold text-teal-800">تأخیر ارسال پس از بازه (دقیقه)</span>
                <input
                  type="number"
                  min={0}
                  inputMode="numeric"
                  value={batchingDelay ?? ''}
                  onChange={(e) => {
                    const raw = e.target.value;
                    setBatchingDelay(raw === '' ? null : Math.max(0, Number(raw) || 0));
                  }}
                  placeholder="بدون تأخیر"
                  className="w-full rounded-xl border border-teal-300 bg-white px-3 py-2 text-sm outline-none transition focus:border-teal-500 focus:ring-2 focus:ring-teal-200"
                />
              </label>
              <label className="block space-y-1 sm:col-span-2">
                <span className="text-[11px] font-bold text-teal-800">قالب پیامک تجمیعی</span>
                <textarea
                  rows={3}
                  value={batchingTemplate}
                  onChange={(e) => setBatchingTemplate(e.target.value)}
                  placeholder={`{PatientName} عزیز، زمان مصرف داروهای زیر فرا رسیده است (ساعت {Time}):\n{MedicationList}`}
                  className="w-full rounded-xl border border-teal-300 bg-white px-3 py-2 text-sm leading-6 outline-none transition focus:border-teal-500 focus:ring-2 focus:ring-teal-200"
                />
                <span className="block text-[10px] leading-5 text-teal-600">
                  جایگزین‌ها: <code>{'{PatientName}'}</code>، <code>{'{MedicationList}'}</code>،{' '}
                  <code>{'{Count}'}</code>، <code>{'{Time}'}</code>، <code>{'{Date}'}</code>. خالی بودن یعنی قالب پیش‌فرض.
                </span>
              </label>
            </div>
          )}
        </div>
      </Card>

      {/* قواعد اختصاصی هر دارو */}
      <Card>
        <SectionTitle
          title="قواعد اختصاصی داروها"
          icon={<Settings2 className="h-4 w-4 text-teal-600" />}
        />
        {medicationsQuery.isPending ? (
          <div className="space-y-2">
            {[0, 1].map((i) => (
              <div key={i} className="h-16 animate-pulse rounded-2xl bg-slate-50" />
            ))}
          </div>
        ) : medications.length === 0 ? (
          <EmptyState
            title="دارویی ثبت نشده"
            description="برای این بیمار دارویی تعریف نشده است."
            icon={<Pill className="h-8 w-8" />}
          />
        ) : (
          <ul className="space-y-2">
            {medications.map((med) => {
              const count = med.notifications?.length ?? 0;
              return (
                <li key={med.id} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-100 bg-white p-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold text-slate-800">{med.name}</span>
                      <span className="text-[11px] text-slate-500">{med.dosage} · {med.form}</span>
                      {count > 0 ? (
                        <PillChip className="border-teal-200 bg-teal-50 text-teal-700">قاعده اختصاصی ({count})</PillChip>
                      ) : (
                        <PillChip className="border-slate-200 bg-slate-50 text-slate-500">شامل قاعده عمومی</PillChip>
                      )}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => openMedication(med)}
                    className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-[11px] font-bold text-slate-700 transition hover:border-teal-300 hover:text-teal-700"
                  >
                    <Settings2 className="h-3.5 w-3.5" /> مدیریت اعلان اختصاصی
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </Card>

      {editingMedication && (
        <ModalShell
          title="اعلان اختصاصی دارو"
          subtitle={`${editingMedication.name} — ${editingMedication.dosage}`}
          onClose={closeMedication}
          size="xl"
          footer={
            <div className="flex justify-end gap-2">
              <button type="button" onClick={closeMedication} className="rounded-xl px-4 py-2 text-sm font-medium text-gray-600 hover:bg-gray-200">
                انصراف
              </button>
              <button
                type="button"
                onClick={saveMedication}
                disabled={savingMed}
                className="rounded-xl bg-teal-600 px-6 py-2 text-sm font-bold text-white transition hover:bg-teal-700 disabled:opacity-70"
              >
                {savingMed ? 'در حال ذخیره...' : 'ذخیره اعلان دارو'}
              </button>
            </div>
          }
        >
          <MedicationNotificationComposer
            enabled={medCards.length > 0}
            onEnabledChange={(v) => {
              if (!v) setMedCards([]);
            }}
            value={medCards}
            onChange={setMedCards}
            careRecipientId={patientId}
            medicationId={editingMedication.id}
            medicationDate={editingMedication.startDate ?? null}
            medicationStartTime={resolveMedicationStartTime(editingMedication.frequencyDetail)}
            gracePeriodMinutes={editingMedication.gracePeriodMinutes}
            onGracePeriodChange={(minutes) =>
              setEditingMedication((prev) => (prev ? { ...prev, gracePeriodMinutes: minutes } : prev))
            }
            errors={medIssues}
          />
          {medCards.length > 0 && (
            <p className="mt-3 text-[11px] text-slate-400">
              {medCards.length} اعلان اختصاصی · کانال‌ها:{' '}
              {Array.from(new Set(medCards.flatMap((n) => getNotificationChannels(n))))
                .map((c) => getChannelLabel(c))
                .join('، ')}
            </p>
          )}
        </ModalShell>
      )}
    </div>
  );
}
