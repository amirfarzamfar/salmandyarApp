import { useEffect, useMemo, useState } from "react";
import { Check, ChevronDown, ClipboardCheck, Clock, History, RefreshCcw, ShieldAlert, X } from "lucide-react";
import { MedicationAdministrationOutcome, MedicationAdministrationSourceType, MedicationDose, MedicationVerificationStatus } from "@/types/medication";
import { useDoseHistory } from "../../hooks/useKardex";
import { getDoseHistoryActionLabel, getMedicationDoseStatusPresentation, isDoseCompleted, isDosePendingReview } from "../../lib/administration-ui";

const FallbackDialog = ({ open, children }: { open: boolean; children: React.ReactNode }) => {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-3 sm:p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md max-h-[90dvh] flex flex-col overflow-hidden animate-in zoom-in-95 duration-200">
        {children}
      </div>
    </div>
  );
};

const FallbackButton = ({ children, className, onClick, variant = 'primary', ...props }: any) => {
  const base = "px-4 py-2 rounded-lg font-medium transition-all flex items-center justify-center gap-2";
  const variants: any = {
    primary: "bg-teal-600 text-white hover:bg-teal-700 shadow-md hover:shadow-lg",
    destructive: "bg-red-50 text-red-600 hover:bg-red-100 border border-red-200",
    warning: "bg-amber-500 text-white hover:bg-amber-600 shadow-md",
    outline: "border border-gray-300 hover:bg-gray-50 text-gray-700",
    ghost: "hover:bg-gray-100 text-gray-600"
  };
  return <button className={`${base} ${variants[variant]} ${className}`} onClick={onClick} {...props}>{children}</button>;
};

/** دلایل رایج تأخیر در دارودهی (برای پرکردن سریع باکس دلیل). */
const LATE_REASON_OPTIONS = [
  'تأخیر در آماده‌سازی دارو',
  'شلوغی و حجم بالای کار بخش',
  'هماهنگی و دستور جدید پزشک',
];

/** دلایل رایج اصلاح ثبت به «مصرف‌نشده». */
const CORRECT_MISSED_REASON_OPTIONS = [
  'دارو واقعاً مصرف نشده بود',
  'ثبت قبلی به‌اشتباه انجام شده بود',
  'بیمار از مصرف دارو خودداری کرده بود',
];

/**
 * باکس دلیل الزامی: امکان نوشتن آزاد متن و همچنین انتخاب سریع از دلایل رایج.
 * انتخاب هر دلیل رایج، متن را در همان باکس پر می‌کند تا کاربر بتواند آن را ویرایش کند.
 */
const ReasonField = ({
  value,
  onChange,
  options,
  placeholder,
}: {
  value: string;
  onChange: (value: string) => void;
  options: string[];
  placeholder: string;
}) => {
  const [open, setOpen] = useState(false);

  const applyReason = (reason: string) => {
    const trimmed = value.trim();
    if (!trimmed) {
      onChange(reason);
    } else if (!trimmed.includes(reason)) {
      onChange(`${trimmed}، ${reason}`);
    }
    setOpen(false);
  };

  return (
    <div className="relative rounded-xl border border-slate-200 bg-white p-3 transition focus-within:border-teal-300 focus-within:ring-2 focus-within:ring-teal-100">
      <div className="mb-2 flex items-center justify-between gap-2">
        <span className="text-xs font-bold text-slate-600">دلیل (الزامی)</span>
        <div className="relative">
          <button
            type="button"
            onClick={() => setOpen((current) => !current)}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 transition hover:bg-slate-100"
          >
            دلایل رایج
            <ChevronDown className={`h-3.5 w-3.5 transition-transform ${open ? 'rotate-180' : ''}`} />
          </button>
          {open && (
            <>
              <div className="fixed inset-0 z-10" onClick={() => setOpen(false)} />
              <div className="absolute end-0 z-20 mt-1 w-60 overflow-hidden rounded-xl border border-slate-200 bg-white py-1 shadow-lg">
                {options.map((option) => (
                  <button
                    key={option}
                    type="button"
                    onClick={() => applyReason(option)}
                    className="block w-full px-3 py-2 text-start text-xs text-slate-700 transition hover:bg-teal-50 hover:text-teal-800"
                  >
                    {option}
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      </div>
      <textarea
        rows={3}
        className="w-full resize-none border-0 p-0 text-sm text-slate-800 outline-none placeholder:text-slate-400"
        placeholder={placeholder}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </div>
  );
};

interface AdministrationModalProps {
  isOpen: boolean;
  onClose: () => void;
  mode?: 'staff' | 'admin';
  dose: MedicationDose | null;
  onRecord: (payload: {
    outcome: MedicationAdministrationOutcome;
    actualAdministrationAt?: string;
    notes?: string;
    clinicalNotes?: string;
    missedReason?: string;
    delayReason?: string;
  }) => Promise<void> | void;
  onReview: (approve: boolean, reason?: string, clinicalNotes?: string) => Promise<void> | void;
  onCorrect?: (payload: {
    outcome: MedicationAdministrationOutcome;
    actualAdministrationAt?: string;
    correctionReason: string;
    notes?: string;
    clinicalNotes?: string;
    missedReason?: string;
  }) => Promise<void> | void;
  onReset?: () => void;
}

export const AdministrationModal = ({ isOpen, onClose, mode = 'staff', dose, onRecord, onReview, onCorrect, onReset }: AdministrationModalProps) => {
  const [note, setNote] = useState("");
  const [clinicalNotes, setClinicalNotes] = useState("");
  const [correctionReason, setCorrectionReason] = useState("");
  const [delayReason, setDelayReason] = useState("");
  const [action, setAction] = useState<'recordTaken' | 'recordLate' | 'recordMissed' | 'approve' | 'reject' | 'correctTaken' | 'correctMissed' | null>(null);
  const { data: historyItems, isLoading: isLoadingHistory } = useDoseHistory(dose?.id);

  useEffect(() => {
    if (!isOpen) {
      setAction(null);
      setNote("");
      setClinicalNotes("");
      setCorrectionReason("");
      setDelayReason("");
    }
  }, [isOpen]);

  const statusPresentation = dose ? getMedicationDoseStatusPresentation(dose) : null;
  const pendingReview = dose ? isDosePendingReview(dose) : false;
  const recorded = dose ? isDoseCompleted(dose) : false;
  // ثبت دیرهنگام (بیش از یک ساعت پس از زمان مقرر) نیازمند دلیل تأخیر است.
  const isLateDose = dose ? (Date.now() - new Date(dose.scheduledTime).getTime()) / 60000 > 60 : false;
  // «بازگردانی ثبت» فقط در پنل مدیر (admin) در دسترس است؛ پرستار به‌جای آن «ثبت دارودهی با تأخیر» دارد.
  const canReset = Boolean(mode === 'admin' && dose && onReset && (dose.status !== 0 || dose.actualAdministrationAt || dose.notes || dose.missedReason));
  const canCorrect = Boolean(onCorrect && dose && (recorded || dose.verificationStatus === MedicationVerificationStatus.RejectedByNurse));
  // «اصلاح به مصرف‌شده» فقط در پنل مدیر نمایش داده می‌شود (در پنل پرستار پنهان است).
  const canCorrectTaken = Boolean(canCorrect && mode === 'admin');
  // نوبتی که به‌صورت خودکار (سیستمی) «مصرف‌نشده» ثبت شده است.
  const isAutoMissedDose = Boolean(
    dose &&
      dose.administrationOutcome === MedicationAdministrationOutcome.Missed &&
      dose.sourceType === MedicationAdministrationSourceType.System
  );
  // در پنل پرستار، به‌جای بازگردانی ثبت، امکان ثبت دارودهی با تأخیر فراهم می‌شود.
  const showLateRecord = isAutoMissedDose && mode !== 'admin';
  // «تأیید/رد ثبت بیمار» فقط برای نقش‌های مدیریتی (و پنل بیمار) است و در پنل پرستار پنهان می‌شود.
  const showPatientReview = pendingReview && mode === 'admin';
  const showRecordActions = !recorded;
  // اکشنهایی که دلیل در آنها الزامی است و به‌جای چند باکس، تنها یک باکس دلیل نمایش داده می‌شود.
  const isDelayReasonAction = action === 'recordLate' || (action === 'recordTaken' && isLateDose);
  const isSingleReasonAction = isDelayReasonAction || action === 'correctMissed';

  const actionTitle = useMemo(() => {
    switch (action) {
      case 'recordTaken':
        return 'ثبت دارودهی (مصرف‌شده)';
      case 'recordLate':
        return 'ثبت دارودهی با تأخیر';
      case 'recordMissed':
        return 'ثبت مصرف‌نشده';
      case 'approve':
        return 'تأیید ثبت بیمار';
      case 'reject':
        return 'رد ثبت بیمار';
      case 'correctTaken':
        return 'اصلاح به مصرف‌شده';
      case 'correctMissed':
        return 'اصلاح به مصرف‌نشده';
      default:
        return '';
    }
  }, [action]);

  if (!dose || !statusPresentation) return null;

  const handleConfirm = async () => {
    if (action === 'recordTaken' || action === 'recordLate') {
      await onRecord({
        outcome: MedicationAdministrationOutcome.Taken,
        actualAdministrationAt: new Date().toISOString(),
        notes: note,
        clinicalNotes,
        delayReason: delayReason.trim() || undefined,
      });
    } else if (action === 'recordMissed') {
      await onRecord({
        outcome: MedicationAdministrationOutcome.Missed,
        notes: note,
        clinicalNotes,
        missedReason: note,
      });
    } else if (action === 'approve') {
      await onReview(true, note, clinicalNotes);
    } else if (action === 'reject') {
      await onReview(false, note, clinicalNotes);
    } else if (action === 'correctTaken' && onCorrect) {
      await onCorrect({
        outcome: MedicationAdministrationOutcome.Taken,
        actualAdministrationAt: new Date().toISOString(),
        correctionReason,
        notes: note,
        clinicalNotes,
      });
    } else if (action === 'correctMissed' && onCorrect) {
      await onCorrect({
        outcome: MedicationAdministrationOutcome.Missed,
        correctionReason,
        notes: note,
        clinicalNotes,
        missedReason: correctionReason,
      });
    }

    onClose();
  };

  return (
    <FallbackDialog open={isOpen}>
      <div className="p-4 sm:p-6 overflow-y-auto overscroll-contain min-h-0">
        <div className="flex justify-between items-start gap-3 mb-4 sm:mb-6">
          <div className="min-w-0">
            <h3 className="text-lg sm:text-xl font-bold text-gray-900">مدیریت نوبت دارو</h3>
            <p className="text-xs sm:text-sm text-gray-500 mt-1">ثبت، بررسی، اصلاح و مشاهده تاریخچه این نوبت مصرف.</p>
          </div>
          <button onClick={onClose} className="p-1 hover:bg-gray-100 rounded-full transition-colors shrink-0">
            <X className="w-5 h-5 text-gray-400" />
          </button>
        </div>

        <div className="bg-teal-50 border border-teal-100 rounded-xl p-3 sm:p-4 mb-4 sm:mb-6 flex gap-3 sm:gap-4 items-center">
          <div className="bg-white p-2 rounded-lg shadow-sm text-teal-600 shrink-0">
            <ClipboardCheck className="w-6 h-6 sm:w-8 sm:h-8" />
          </div>
          <div className="min-w-0 flex-1">
            <h4 className="font-bold text-teal-900 text-base sm:text-lg break-words">{dose.medicationName}</h4>
            <p className="text-teal-700 font-mono text-sm break-words">{dose.dosage} - {dose.route}</p>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${statusPresentation.className}`}>
                {statusPresentation.label}
              </span>
              <span className="text-xs text-teal-700 break-words">بیمار: {dose.patientName}</span>
            </div>
          </div>
        </div>

        {(dose.missedReason || dose.notes || dose.patientComment || dose.clinicalNotes) && (
          <div className="mb-4 rounded-xl border border-slate-200 bg-slate-50 p-3">
            <div className="text-sm font-bold text-slate-800">ثبت قبلی</div>
            {dose.missedReason && (
              <div className="mt-2 text-sm text-slate-700">
                علت عدم مصرف: {dose.missedReason}
              </div>
            )}
            {dose.notes && (
              <div className="mt-2 text-sm text-slate-700">
                یادداشت: {dose.notes}
              </div>
            )}
            {dose.patientComment && (
              <div className="mt-2 text-sm text-slate-700">
                توضیح بیمار: {dose.patientComment}
              </div>
            )}
            {dose.clinicalNotes && (
              <div className="mt-2 text-sm text-slate-700">
                یادداشت بالینی: {dose.clinicalNotes}
              </div>
            )}
          </div>
        )}

        {canReset && (
          <div className="mb-4 rounded-xl border border-amber-100 bg-amber-50 p-3">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="text-sm text-amber-800">
                این دوز قبلاً ثبت شده است. در صورت لغو یا حذف ثبت، موجودی دارو به حالت قبل بازمی‌گردد.
              </div>
              <FallbackButton
                variant="outline"
                onClick={() => {
                  onReset?.();
                  onClose();
                }}
                className="shrink-0 w-full sm:w-auto"
              >
                <RefreshCcw className="w-4 h-4" />
                بازگردانی ثبت
              </FallbackButton>
            </div>
          </div>
        )}

        {showLateRecord && (
          <div className="mb-4 rounded-xl border border-amber-100 bg-amber-50 p-3">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="text-sm text-amber-800">
                این نوبت به‌صورت خودکار «مصرف‌نشده» ثبت شده است. در صورت دارودهی با تأخیر، می‌توانید ثبت را با درج دلیل تأخیر انجام دهید.
              </div>
              <FallbackButton
                variant="warning"
                onClick={() => setAction('recordLate')}
                className="shrink-0 w-full sm:w-auto"
              >
                <Clock className="w-4 h-4" />
                ثبت دارودهی با تأخیر
              </FallbackButton>
            </div>
          </div>
        )}

        {!action ? (
          <div className="space-y-4">
            {showRecordActions && (
              <div className="grid grid-cols-2 gap-3 sm:gap-4">
                <button
                  onClick={() => setAction('recordTaken')}
                  className="flex flex-col items-center gap-2 sm:gap-3 p-4 sm:p-6 border-2 border-teal-100 bg-teal-50/50 rounded-2xl hover:border-teal-500 hover:bg-teal-50 transition-all group"
                >
                  <div className="p-3 bg-teal-100 text-teal-600 rounded-full group-hover:scale-110 transition-transform">
                    <Check className="w-6 h-6" />
                  </div>
                  <span className="font-bold text-teal-900 text-center text-sm sm:text-base">ثبت دارودهی</span>
                </button>

                <button
                  onClick={() => setAction('recordMissed')}
                  className="flex flex-col items-center gap-2 sm:gap-3 p-4 sm:p-6 border-2 border-red-100 bg-red-50/50 rounded-2xl hover:border-red-500 hover:bg-red-50 transition-all group"
                >
                  <div className="p-3 bg-red-100 text-red-600 rounded-full group-hover:scale-110 transition-transform">
                    <ShieldAlert className="w-6 h-6" />
                  </div>
                  <span className="font-bold text-red-900 text-center text-sm sm:text-base">ثبت مصرف‌نشده</span>
                </button>
              </div>
            )}

            {showPatientReview && (
              <div className="grid grid-cols-2 gap-3 sm:gap-4">
                <button
                  onClick={() => setAction('approve')}
                  className="flex flex-col items-center gap-2 sm:gap-3 p-4 sm:p-6 border-2 border-emerald-100 bg-emerald-50/50 rounded-2xl hover:border-emerald-500 transition-all group"
                >
                  <div className="p-3 bg-emerald-100 text-emerald-600 rounded-full group-hover:scale-110 transition-transform">
                    <Check className="w-6 h-6" />
                  </div>
                  <span className="font-bold text-emerald-900 text-center text-sm sm:text-base">تأیید ثبت بیمار</span>
                </button>

                <button
                  onClick={() => setAction('reject')}
                  className="flex flex-col items-center gap-2 sm:gap-3 p-4 sm:p-6 border-2 border-rose-100 bg-rose-50/50 rounded-2xl hover:border-rose-500 transition-all group"
                >
                  <div className="p-3 bg-rose-100 text-rose-600 rounded-full group-hover:scale-110 transition-transform">
                    <X className="w-6 h-6" />
                  </div>
                  <span className="font-bold text-rose-900 text-center text-sm sm:text-base">رد ثبت بیمار</span>
                </button>
              </div>
            )}

            {pendingReview && mode !== 'admin' && (
              <div className="rounded-xl border border-sky-100 bg-sky-50 p-3 text-sm text-sky-800">
                این نوبت توسط بیمار ثبت شده و در انتظار تأیید سوپروایزر است.
              </div>
            )}

            {canCorrect && (
              <div className={`grid gap-3 sm:gap-4 ${canCorrectTaken ? 'grid-cols-2' : 'grid-cols-1'}`}>
                {canCorrectTaken && (
                  <button
                    onClick={() => setAction('correctTaken')}
                    className="flex flex-col items-center gap-2 sm:gap-3 p-4 border border-violet-200 bg-violet-50 rounded-2xl"
                  >
                    <div className="rounded-full bg-violet-100 p-3 text-violet-600">
                      <ClipboardCheck className="w-5 h-5" />
                    </div>
                    <span className="font-bold text-violet-900 text-center text-sm sm:text-base">اصلاح به مصرف‌شده</span>
                  </button>
                )}
                <button
                  onClick={() => setAction('correctMissed')}
                  className="flex flex-col items-center gap-2 sm:gap-3 p-4 border border-violet-200 bg-violet-50 rounded-2xl"
                >
                  <div className="rounded-full bg-violet-100 p-3 text-violet-600">
                    <ShieldAlert className="w-5 h-5" />
                  </div>
                  <span className="font-bold text-violet-900 text-center text-sm sm:text-base">اصلاح به مصرف‌نشده</span>
                </button>
              </div>
            )}

            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
              <div className="mb-3 flex items-center gap-2 text-sm font-bold text-slate-800">
                <History className="w-4 h-4" />
                تاریخچه نوبت
              </div>
              {isLoadingHistory ? (
                <div className="text-sm text-slate-500">در حال دریافت تاریخچه...</div>
              ) : !historyItems?.length ? (
                <div className="text-sm text-slate-500">تاریخچه‌ای ثبت نشده است.</div>
              ) : (
                <div className="max-h-44 space-y-2 overflow-y-auto">
                  {historyItems.map((item) => (
                    <div key={item.id} className="rounded-xl bg-white p-3 text-sm">
                      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                        <span className="font-bold text-slate-800 break-all">{getDoseHistoryActionLabel(item.action)}</span>
                        <span className="text-xs text-slate-500">{new Date(item.changedAtUtc).toLocaleString('fa-IR')}</span>
                      </div>
                      <div className="mt-1 text-xs text-slate-600 break-words">توسط: {item.changedByName || 'سیستم'}</div>
                      {item.reason && <div className="mt-1 text-xs text-slate-600 break-words">دلیل: {item.reason}</div>}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="space-y-4 animate-in fade-in slide-in-from-bottom-4 duration-300">
            <div className="flex items-center gap-2 text-sm font-medium text-gray-700">
              <ClipboardCheck className="w-4 h-4 text-teal-600" />
              {actionTitle}
            </div>

            {isSingleReasonAction ? (
              <ReasonField
                value={isDelayReasonAction ? delayReason : correctionReason}
                onChange={isDelayReasonAction ? setDelayReason : setCorrectionReason}
                options={isDelayReasonAction ? LATE_REASON_OPTIONS : CORRECT_MISSED_REASON_OPTIONS}
                placeholder={
                  isDelayReasonAction
                    ? 'دلیل تأخیر را بنویسید یا از «دلایل رایج» انتخاب کنید...'
                    : 'دلیل اصلاح را بنویسید یا از «دلایل رایج» انتخاب کنید...'
                }
              />
            ) : (
              <>
                <textarea
                  className="w-full p-3 border rounded-xl focus:ring-2 focus:ring-teal-200 outline-none resize-none"
                  rows={3}
                  placeholder={action === 'recordMissed' || action === 'reject' ? "دلیل یا توضیح موردنیاز را وارد کنید..." : "توضیحات تکمیلی..."}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                />

                <textarea
                  className="w-full p-3 border rounded-xl focus:ring-2 focus:ring-teal-200 outline-none resize-none"
                  rows={3}
                  placeholder="یادداشت بالینی یا توضیح تکمیلی"
                  value={clinicalNotes}
                  onChange={(e) => setClinicalNotes(e.target.value)}
                />

                {action === 'correctTaken' && (
                  <input
                    className="w-full p-3 border rounded-xl focus:ring-2 focus:ring-teal-200 outline-none"
                    placeholder="دلیل اصلاح (الزامی)"
                    value={correctionReason}
                    onChange={(e) => setCorrectionReason(e.target.value)}
                  />
                )}
              </>
            )}

            <div className="flex gap-3 pt-2">
              <FallbackButton variant="ghost" onClick={() => setAction(null)} className="flex-1">
                بازگشت
              </FallbackButton>
              <FallbackButton
                variant={action === 'recordLate' ? 'warning' : action === 'recordMissed' || action === 'reject' || action === 'correctMissed' ? 'destructive' : 'primary'}
                className="flex-1"
                disabled={
                  ((action === 'recordMissed' || action === 'reject') && !note.trim()) ||
                  ((action === 'correctTaken' || action === 'correctMissed') && !correctionReason.trim()) ||
                  (isDelayReasonAction && !delayReason.trim())
                }
                onClick={() => void handleConfirm()}
              >
                ثبت نهایی
              </FallbackButton>
            </div>
          </div>
        )}
      </div>
    </FallbackDialog>
  );
};
