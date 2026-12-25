import {
  DoseStatus,
  MedicationAdministrationOutcome,
  MedicationAdministrationSourceType,
  MedicationDose,
  MedicationTimingStatus,
  MedicationVerificationStatus,
  ShiftSlot,
} from '@/types/medication';

/** آیا این نوبت توسط کارکنان (پرستار/ادمین) دارودهی شده است. */
export function isDoseRecordedByStaff(dose: MedicationDose) {
  return (
    dose.sourceType === MedicationAdministrationSourceType.Nurse ||
    dose.sourceType === MedicationAdministrationSourceType.Admin
  );
}

/** مخاطب نمایش وضعیت: پنل کارکنان/مدیریت یا پنل بیمار. */
export type MedicationDoseAudience = 'staff' | 'patient';

export function getMedicationDoseStatusPresentation(
  dose: MedicationDose,
  options?: { audience?: MedicationDoseAudience }
) {
  const audience = options?.audience ?? 'staff';

  if (dose.administrationOutcome === MedicationAdministrationOutcome.Missed) {
    return { label: 'مصرف‌نشده', className: 'bg-rose-100 text-rose-700' };
  }

  if (dose.administrationOutcome === MedicationAdministrationOutcome.SkippedByPatient) {
    return { label: 'عدم مصرف توسط بیمار', className: 'bg-orange-100 text-orange-700' };
  }

  if (dose.administrationOutcome === MedicationAdministrationOutcome.Taken) {
    if (dose.verificationStatus === MedicationVerificationStatus.CorrectedByAdmin) {
      return { label: 'اصلاح‌شده توسط مدیریت', className: 'bg-violet-100 text-violet-700' };
    }

    if (dose.verificationStatus === MedicationVerificationStatus.CorrectedByNurse) {
      return { label: 'اصلاح‌شده توسط پرستار', className: 'bg-violet-100 text-violet-700' };
    }

    // در پنل بیمار، ثبت دارودهی توسط پرستار حتی در صورت تأخیر با رنگ سبز نمایش داده می‌شود
    // (تمایز با تأخیر زرد فقط در پنل کارکنان معنا دارد).
    if (audience === 'patient' && isDoseRecordedByStaff(dose)) {
      return { label: 'دارودهی‌شده توسط پرستار', className: 'bg-emerald-100 text-emerald-700' };
    }

    if (dose.timingStatus === MedicationTimingStatus.Late || dose.status === DoseStatus.Late) {
      return { label: 'ثبت با تأخیر', className: 'bg-amber-100 text-amber-800' };
    }

    // تمایز منبع ثبت: دارودهی توسط پرستار در مقابل مصرف ثبت‌شده توسط بیمار.
    if (isDoseRecordedByStaff(dose)) {
      return { label: 'دارودهی‌شده توسط پرستار', className: 'bg-emerald-100 text-emerald-700' };
    }

    if (dose.sourceType === MedicationAdministrationSourceType.Patient) {
      return { label: 'مصرف ثبت‌شده توسط بیمار', className: 'bg-sky-100 text-sky-700' };
    }

    return { label: 'مصرف‌شده', className: 'bg-teal-100 text-teal-700' };
  }

  if (dose.verificationStatus === MedicationVerificationStatus.RejectedByNurse) {
    return { label: 'رد شده و منتظر ثبت مجدد', className: 'bg-rose-100 text-rose-700' };
  }

  if (dose.status === DoseStatus.Cancelled) {
    return { label: 'لغوشده', className: 'bg-slate-200 text-slate-600' };
  }

  if (dose.status === DoseStatus.Due) {
    return { label: 'موعد رسیده', className: 'bg-amber-100 text-amber-700' };
  }

  return { label: 'در انتظار دارودهی', className: 'bg-sky-100 text-sky-700' };
}

export function getShiftSlotLabel(shiftSlot: ShiftSlot) {
  switch (shiftSlot) {
    case ShiftSlot.Morning:
      return 'صبح';
    case ShiftSlot.Evening:
      return 'عصر';
    case ShiftSlot.Night:
      return 'شب';
    case ShiftSlot.Long:
      return 'لانگ';
    case ShiftSlot.TwentyFourHour:
      return '۲۴ ساعته';
    default:
      return 'نامشخص';
  }
}

export function isDoseCompleted(dose: MedicationDose) {
  return (
    dose.administrationOutcome === MedicationAdministrationOutcome.Taken ||
    dose.administrationOutcome === MedicationAdministrationOutcome.Missed ||
    dose.administrationOutcome === MedicationAdministrationOutcome.SkippedByPatient
  );
}

/** حد آستانهٔ پنجرهٔ مجاز ثبت دارودهی توسط پرستار (دقیقه): یک ساعت پیش از زمان مقرر کاردکس. */
export const NURSE_RECORDING_WINDOW_MINUTES = 60;

/**
 * آیا این نوبت برای ثبت مصرف «زودهنگام» است؟ یعنی بیش از یک ساعت پیش از زمان مقرر کاردکس.
 * فقط نوبت‌های ثبت‌نشده مشمول‌اند و این با محدودیت بک‌اند (EnsureNurseNotBeforeAdministrationWindow) هم‌سو است.
 */
export function isDoseTooEarlyForRecord(dose: MedicationDose, now: Date = new Date()) {
  if (isDoseCompleted(dose)) return false;
  const scheduled = new Date(dose.scheduledTime);
  if (Number.isNaN(scheduled.getTime())) return false;
  const earliest = scheduled.getTime() - NURSE_RECORDING_WINDOW_MINUTES * 60 * 1000;
  return now.getTime() < earliest;
}

/** زمان محلی شروع بازهٔ مجاز ثبت مصرف (یک ساعت پیش از زمان مقرر) برای نمایش راهنما به پرستار. */
export function getDoseEarliestRecordingTime(dose: MedicationDose) {
  const scheduled = new Date(dose.scheduledTime);
  if (Number.isNaN(scheduled.getTime())) return null;
  return new Date(scheduled.getTime() - NURSE_RECORDING_WINDOW_MINUTES * 60 * 1000);
}

export function isDosePendingReview(dose: MedicationDose) {
  return (
    dose.verificationStatus === MedicationVerificationStatus.Pending &&
    (dose.administrationOutcome === MedicationAdministrationOutcome.Taken ||
      dose.administrationOutcome === MedicationAdministrationOutcome.SkippedByPatient ||
      dose.administrationOutcome === MedicationAdministrationOutcome.Missed)
  );
}

/**
 * Semantic severity of a dose, mirroring `getMedicationDoseStatusPresentation`.
 * Used by the clinical status badge so colour, icon and label always agree and
 * colour is never the only signal.
 */
export type MedicationDoseTone = 'normal' | 'warning' | 'critical' | 'info' | 'pending';

export function getMedicationDoseStatusTone(dose: MedicationDose): MedicationDoseTone {
  if (dose.administrationOutcome === MedicationAdministrationOutcome.Missed) {
    return 'critical';
  }

  if (dose.administrationOutcome === MedicationAdministrationOutcome.SkippedByPatient) {
    return 'warning';
  }

  if (dose.administrationOutcome === MedicationAdministrationOutcome.Taken) {
    if (
      dose.verificationStatus === MedicationVerificationStatus.CorrectedByAdmin ||
      dose.verificationStatus === MedicationVerificationStatus.CorrectedByNurse
    ) {
      return 'info';
    }

    if (dose.timingStatus === MedicationTimingStatus.Late || dose.status === DoseStatus.Late) {
      return 'warning';
    }

    return 'normal';
  }

  if (dose.verificationStatus === MedicationVerificationStatus.RejectedByNurse) {
    return 'critical';
  }

  if (dose.status === DoseStatus.Due) {
    return 'warning';
  }

  return 'pending';
}

/** برچسب فارسی رویدادهای تاریخچهٔ نوبت دارو (بر پایهٔ مقدار Action در بک‌اند). */
const DOSE_HISTORY_ACTION_LABELS: Record<string, string> = {
  PatientConfirmed: 'ثبت مصرف توسط بیمار',
  PatientSkipped: 'ثبت عدم مصرف توسط بیمار',
  NurseRecorded: 'ثبت دارودهی توسط پرستار',
  AdminRecorded: 'ثبت دارودهی توسط مدیر',
  NurseApproved: 'تأیید ثبت بیمار توسط پرستار',
  AdminApproved: 'تأیید ثبت بیمار توسط مدیر',
  PatientReportRejected: 'رد ثبت بیمار',
  NurseCorrected: 'اصلاح ثبت توسط پرستار',
  AdminCorrected: 'اصلاح ثبت توسط مدیر',
  MedicationReset: 'بازگردانی ثبت نوبت',
  AutoMarkedMissed: 'ثبت خودکار به‌عنوان مصرف‌نشده',
  'Escalation:Nurse': 'اطلاع‌رسانی به پرستار',
  'Escalation:Supervisor': 'اطلاع‌رسانی به سوپروایزر',
  'Escalation:Family': 'اطلاع‌رسانی به خانواده',
};

/** تبدیل کد رویداد تاریخچه به متن فارسی؛ در صورت نبود نگاشت، همان مقدار اولیه برگردانده می‌شود. */
export function getDoseHistoryActionLabel(action?: string | null) {
  if (!action) return '';
  return DOSE_HISTORY_ACTION_LABELS[action] ?? action;
}
