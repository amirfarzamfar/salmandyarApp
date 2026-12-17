import { useEffect, useMemo, useState } from 'react';
import {
  useBulkRecordDoses,
  useCorrectDose,
  useKardex,
  useMedicationProgram,
  useRecordDoseByNurse,
  useResetDoseLog,
  useReviewDose,
  useSetMedicationPaused,
} from '../../hooks/useKardex';
import { useMedications, useUpdateMedication } from '../../hooks/useMedications';
import { useUser } from '@/components/auth/UserContext';
import { AdministrationModal } from './AdministrationModal';
import {
  DoseStatus,
  MedicationAdministrationOutcome,
  MedicationDose,
  MedicationFrequencyType,
  MedicationProgramItem,
  MedicationProgramStatus,
  type Medication,
} from '@/types/medication';
import type { MedicationFormData } from '../../types';
import { format } from 'date-fns';
import {
  AlertTriangle,
  Calendar as CalendarIcon,
  Check,
  CheckCheck,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Clock,
  Loader2,
  Pause,
  Pencil,
  Pill,
  Play,
  Save,
  Search,
  Stethoscope,
  Timer,
} from 'lucide-react';
import DatePicker from 'react-multi-date-picker';
import persian from 'react-date-object/calendars/persian';
import persian_fa from 'react-date-object/locales/persian_fa';
import { useQueryClient } from '@tanstack/react-query';
import { StockStatusBadge } from '../shared/StockStatusBadge';
import { TimeListSelector } from '../shared/TimeListSelector';
import {
  getMedicationDoseStatusPresentation,
  getMedicationDoseStatusTone,
  isDoseCompleted,
  type MedicationDoseTone,
} from '../../lib/administration-ui';
import {
  DOSE_UNIT_OPTIONS,
  ROUTE_DISPLAY_OPTIONS,
  buildScheduleSlots,
  composeDosage,
  describeTimeDose,
  extractScheduledTimes,
  extractWeeklyDaysPart,
  formatPersianDate,
  getRouteLabel,
  parseDosageParts,
  toLatinDigits,
  toPersianDigits,
  toPersianTime,
} from '../../lib/medication-labels';
import { toast } from 'react-hot-toast';
import Swal from 'sweetalert2';
import { cn } from '@/lib/utils';
import { formatTehranTimeValue } from '@/lib/tehran-date';

interface KardexTimelineProps {
  patientId: number;
  highlightedDoseId?: number | null;
  mode?: 'staff' | 'admin';
  /** اجازه ویرایش دوز؛ در صورت نبود مقدار، از روی نقش کاربر محاسبه می‌شود. */
  allowEdit?: boolean;
}

/** نقش‌هایی که مجاز به ویرایش برنامه/دوز دارو هستند (هم‌راستا با مجوزهای فعلی سیستم). */
const MEDICATION_EDIT_ROLES = new Set([
  'SuperAdmin',
  'Admin',
  'Manager',
  'Supervisor',
  'OrganizationOwner',
  'OrganizationAdmin',
  'Nurse',
  'AssistantNurse',
  'Physiotherapist',
  'ElderlyCareAssistant',
]);

const PROGRAM_STATUS_LABELS: Record<MedicationProgramStatus, string> = {
  active: 'فعال',
  paused: 'متوقف موقت',
  ended: 'پایان‌یافته',
  future: 'برنامه‌ریزی‌شده',
  prn: 'در صورت نیاز',
};

const PROGRAM_STATUS_BADGES: Record<MedicationProgramStatus, string> = {
  active: 'bg-teal-50 text-teal-700 border-teal-200',
  paused: 'bg-amber-50 text-amber-700 border-amber-200',
  ended: 'bg-slate-100 text-slate-600 border-slate-200',
  future: 'bg-sky-50 text-sky-700 border-sky-200',
  prn: 'bg-violet-50 text-violet-700 border-violet-200',
};

const FREQUENCY_LABELS: Record<MedicationFrequencyType, string> = {
  [MedicationFrequencyType.Daily]: 'روزانه',
  [MedicationFrequencyType.Weekly]: 'هفتگی',
  [MedicationFrequencyType.PRN]: 'در صورت نیاز',
  [MedicationFrequencyType.Interval]: 'با فاصله زمانی',
  [MedicationFrequencyType.SpecificDays]: 'روزهای مشخص',
};

/** رنگ‌بندی وضعیت هر نوبت برای خوانایی سریع در تخته ساعات. */
const TONE_STYLES: Record<MedicationDoseTone, { border: string; icon: string; dot: string }> = {
  normal: { border: 'border-emerald-200 hover:border-emerald-300', icon: 'bg-emerald-50 text-emerald-600', dot: 'bg-emerald-500' },
  warning: { border: 'border-amber-200 hover:border-amber-300', icon: 'bg-amber-50 text-amber-600', dot: 'bg-amber-500' },
  critical: { border: 'border-rose-200 hover:border-rose-300', icon: 'bg-rose-50 text-rose-600', dot: 'bg-rose-500' },
  info: { border: 'border-violet-200 hover:border-violet-300', icon: 'bg-violet-50 text-violet-600', dot: 'bg-violet-500' },
  pending: { border: 'border-slate-200 hover:border-teal-300', icon: 'bg-slate-50 text-slate-500', dot: 'bg-sky-500' },
};

/** آیا این قلم زمان‌بندی ثابت دارد (در مقابل PRN/در صورت نیاز). */
function isTimeBasedItem(item: MedicationProgramItem) {
  return !(item.isPRN || item.status === 'prn' || item.frequencyType === MedicationFrequencyType.PRN);
}

function matchesSearch(item: MedicationProgramItem, term: string) {
  if (!term) return true;
  return (
    item.name.toLowerCase().includes(term) ||
    item.dosage.toLowerCase().includes(term) ||
    item.route.toLowerCase().includes(term) ||
    getRouteLabel(item.route).toLowerCase().includes(term) ||
    item.scheduledTimes.some((time) => time.includes(term))
  );
}

function toMinutes(time: string) {
  const [hours, minutes] = time.split(':').map(Number);
  return (hours || 0) * 60 + (minutes || 0);
}

interface BoardEntry {
  item: MedicationProgramItem;
  dose: MedicationDose | null;
}

export const KardexTimeline = ({ patientId, highlightedDoseId, mode = 'admin', allowEdit }: KardexTimelineProps) => {
  const [selectedDate, setSelectedDate] = useState(new Date());
  const dateString = format(selectedDate, 'yyyy-MM-dd');

  const { data: program, isLoading: isProgramLoading } = useMedicationProgram(patientId);
  const { data: doses, isLoading: isDosesLoading } = useKardex(patientId, dateString);
  const { data: fullMedications } = useMedications(patientId);
  const { mutateAsync: recordDose } = useRecordDoseByNurse();
  const { mutateAsync: bulkRecordDoses } = useBulkRecordDoses();
  const { mutateAsync: reviewDose } = useReviewDose();
  const { mutateAsync: correctDose } = useCorrectDose();
  const { mutateAsync: resetDoseLog } = useResetDoseLog();
  const { mutateAsync: setPaused } = useSetMedicationPaused();
  const { user } = useUser();

  const canEdit = allowEdit ?? MEDICATION_EDIT_ROLES.has(user?.role ?? '');

  const [selectedDose, setSelectedDose] = useState<MedicationDose | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [highlightHandled, setHighlightHandled] = useState(false);
  const [search, setSearch] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);

  useEffect(() => {
    if (!highlightedDoseId || highlightHandled) return;
    const target = doses?.find((d: MedicationDose) => d.id === highlightedDoseId);
    if (!target) return;
    setSelectedDose(target);
    setIsModalOpen(true);
    setHighlightHandled(true);
  }, [doses, highlightHandled, highlightedDoseId]);

  const dosesByMedication = useMemo(() => {
    const map: Record<number, MedicationDose[]> = {};
    (doses ?? []).forEach((dose) => {
      if (!map[dose.medicationId]) map[dose.medicationId] = [];
      map[dose.medicationId].push(dose);
    });
    return map;
  }, [doses]);

  /** رکورد کامل دارو (برای ساخت DTO ویرایش) بر اساس شناسه دارو. */
  const medicationById = useMemo(() => {
    const map: Record<number, Medication> = {};
    ((fullMedications ?? []) as Medication[]).forEach((medication) => {
      map[medication.id] = medication;
    });
    return map;
  }, [fullMedications]);

  const items = useMemo(() => (program ?? []) as MedicationProgramItem[], [program]);

  const prnItems = useMemo(() => items.filter((item) => !isTimeBasedItem(item)), [items]);

  /** داروهای فعالی که ساعت‌بندی ثابت دارند و در تخته ساعات نمایش داده می‌شوند. */
  const boardItems = useMemo(
    () => items.filter((item) => isTimeBasedItem(item) && item.status === 'active' && item.scheduledTimes.length > 0),
    [items]
  );

  /** سایر داروها (متوقف/پایان‌یافته/آینده یا فعال بدون ساعت ثابت) که در تخته ساعات جایی ندارند. */
  const otherItems = useMemo(
    () =>
      items.filter(
        (item) =>
          isTimeBasedItem(item) && !(item.status === 'active' && item.scheduledTimes.length > 0)
      ),
    [items]
  );

  const term = search.trim().toLowerCase();

  /**
   * تخته ساعات مصرف: همه ساعات برنامه‌ریزی‌شده داروهای فعال را یکتا کرده و
   * به ترتیب ساعت مرتب می‌کند تا پرستار در هر ساعت ببیند کدام داروها باید داده شوند.
   */
  const board = useMemo(() => {
    const times = new Set<string>();
    boardItems.forEach((item) => item.scheduledTimes.forEach((time) => times.add(time)));

    return Array.from(times)
      .sort((a, b) => toMinutes(a) - toMinutes(b))
      .map((time) => {
        const entries: BoardEntry[] = boardItems
          .filter((item) => item.scheduledTimes.includes(time) && matchesSearch(item, term))
          .map((item) => {
            const dose =
              (dosesByMedication[item.medicationId] ?? []).find(
                // ساعت نوبت (UTC) باید با ساعت برنامه (ایران) مقایسه شود؛
                // تبدیل به منطقهٔ زمانی ایران تا در هر تایم‌زون مرورگر تطبیق درست باشد.
                (d) => formatTehranTimeValue(d.scheduledTime) === time
              ) ?? null;
            return { item, dose };
          });
        return { time, entries };
      })
      .filter((slot) => slot.entries.length > 0);
  }, [boardItems, dosesByMedication, term]);

  const daySummary = useMemo(() => {
    const list = (doses ?? []) as MedicationDose[];
    const done = list.filter(isDoseCompleted).length;
    const problem = list.filter(
      (dose) =>
        dose.administrationOutcome === MedicationAdministrationOutcome.Missed ||
        dose.administrationOutcome === MedicationAdministrationOutcome.SkippedByPatient
    ).length;
    return { total: list.length, done, pending: list.length - done, problem };
  }, [doses]);

  const toggleExpand = (key: string) => {
    setExpandedId((current) => (current === key ? null : key));
  };

  const handleDoseClick = (dose: MedicationDose) => {
    setSelectedDose(dose);
    setIsModalOpen(true);
  };

  const handleRecord = async (payload: {
    outcome: MedicationAdministrationOutcome;
    actualAdministrationAt?: string;
    notes?: string;
    clinicalNotes?: string;
    missedReason?: string;
    delayReason?: string;
  }) => {
    if (!selectedDose) return;
    try {
      await recordDose({ doseId: selectedDose.id, ...payload });
      toast.success('وضعیت نوبت دارو ثبت شد');
    } catch (error: any) {
      toast.error(error?.response?.data?.error || 'ثبت وضعیت دارو انجام نشد.');
    }
  };

  const handleReview = async (approve: boolean, reason?: string, clinicalNotes?: string) => {
    if (!selectedDose) return;
    try {
      await reviewDose({ doseId: selectedDose.id, approve, reason, clinicalNotes });
      toast.success(approve ? 'ثبت بیمار تأیید شد' : 'ثبت بیمار رد شد');
    } catch (error: any) {
      toast.error(error?.response?.data?.error || 'بازبینی نوبت دارو انجام نشد.');
    }
  };

  const handleCorrect = async (payload: {
    outcome: MedicationAdministrationOutcome;
    actualAdministrationAt?: string;
    correctionReason: string;
    notes?: string;
    clinicalNotes?: string;
    missedReason?: string;
  }) => {
    if (!selectedDose) return;
    try {
      await correctDose({ doseId: selectedDose.id, ...payload });
      toast.success('وضعیت نوبت دارو اصلاح شد');
    } catch (error: any) {
      toast.error(error?.response?.data?.error || 'اصلاح وضعیت انجام نشد.');
    }
  };

  const handleReset = async () => {
    if (!selectedDose) return;
    try {
      await resetDoseLog(selectedDose.id);
      toast.success('ثبت نوبت بازگردانی شد');
    } catch (error: any) {
      toast.error(error?.response?.data?.error || 'بازگردانی ثبت انجام نشد.');
    }
  };

  /** آیا ثبت این نوبت بیش از یک ساعت از زمان مقرر گذشته است (نیازمند دلیل تأخیر). */
  const isDoseLateForRecording = (dose: MedicationDose) =>
    (Date.now() - new Date(dose.scheduledTime).getTime()) / 60000 > 60;

  /** ثبت سریع دارودهی یک نوبت مشخص توسط پرستار. */
  const handleQuickRecord = async (dose: MedicationDose) => {
    let delayReason: string | undefined;

    if (isDoseLateForRecording(dose)) {
      const { value, isConfirmed } = await Swal.fire({
        title: 'ثبت دارودهی با تأخیر',
        html: `زمان مقرر: <b>${toPersianTime(formatTehranTimeValue(dose.scheduledTime))}</b><br/>بیش از یک ساعت از زمان مقرر گذشته است؛ ثبت فقط با دلیل تأخیر مجاز است.`,
        input: 'text',
        inputPlaceholder: 'دلیل تأخیر',
        showCancelButton: true,
        confirmButtonText: 'ثبت دارودهی',
        cancelButtonText: 'انصراف',
        confirmButtonColor: '#0d9488',
        cancelButtonColor: '#64748b',
        inputValidator: (v) => (!v || !v.trim() ? 'دلیل تأخیر را وارد کنید.' : undefined),
      });
      if (!isConfirmed) return;
      delayReason = (value as string)?.trim();
    }

    try {
      await recordDose({
        doseId: dose.id,
        outcome: MedicationAdministrationOutcome.Taken,
        actualAdministrationAt: new Date().toISOString(),
        delayReason,
      });
      toast.success('دارودهی ثبت شد');
    } catch (error: any) {
      toast.error(error?.response?.data?.error || 'ثبت دارودهی انجام نشد.');
    }
  };

  /** ثبت گروهی دارودهی همه داروهای یک ساعت مشخص. */
  const handleBulkRecord = async (time: string, entries: BoardEntry[]) => {
    const pending = entries.filter((entry) => entry.dose && !isDoseCompleted(entry.dose));
    if (pending.length === 0) {
      toast('همه داروهای این ساعت قبلاً ثبت شده‌اند.');
      return;
    }

    const lateItems = pending.filter((entry) => isDoseLateForRecording(entry.dose!));
    let delayReason: string | undefined;

    if (lateItems.length > 0) {
      const { value, isConfirmed } = await Swal.fire({
        title: 'ثبت گروهی دارودهی',
        html: `ساعت <b>${toPersianTime(time)}</b><br/>قابل ثبت: <b>${toPersianDigits(pending.length)}</b> دارو<br/>نیازمند دلیل تأخیر: <b>${toPersianDigits(lateItems.length)}</b> دارو`,
        input: 'text',
        inputPlaceholder: 'دلیل تأخیر (برای موارد دیرهنگام)',
        showCancelButton: true,
        confirmButtonText: 'ثبت همه',
        cancelButtonText: 'انصراف',
        confirmButtonColor: '#0d9488',
        cancelButtonColor: '#64748b',
        inputValidator: (v) => (!v || !v.trim() ? 'دلیل تأخیر را وارد کنید.' : undefined),
      });
      if (!isConfirmed) return;
      delayReason = (value as string)?.trim();
    } else {
      const { isConfirmed } = await Swal.fire({
        title: 'ثبت گروهی دارودهی',
        html: `ساعت <b>${toPersianTime(time)}</b><br/>تعداد قابل ثبت: <b>${toPersianDigits(pending.length)}</b> دارو`,
        showCancelButton: true,
        confirmButtonText: 'ثبت همه',
        cancelButtonText: 'انصراف',
        confirmButtonColor: '#0d9488',
        cancelButtonColor: '#64748b',
      });
      if (!isConfirmed) return;
    }

    try {
      const result = await bulkRecordDoses({
        items: pending.map((entry) => ({
          doseId: entry.dose!.id,
          outcome: MedicationAdministrationOutcome.Taken,
          actualAdministrationAt: new Date().toISOString(),
          delayReason: isDoseLateForRecording(entry.dose!) ? delayReason : undefined,
        })),
      });

      const failed = result.results.filter((item) => !item.success && !item.skipped);

      if (failed.length === 0 && result.skippedCount === 0) {
        toast.success(`${toPersianDigits(result.recordedCount)} دارو ثبت شد`);
      } else {
        const summary = [
          `ثبت‌شده: ${toPersianDigits(result.recordedCount)}`,
          result.skippedCount ? `قبلاً ثبت‌شده: ${toPersianDigits(result.skippedCount)}` : null,
          result.failedCount ? `ناموفق: ${toPersianDigits(result.failedCount)}` : null,
        ]
          .filter(Boolean)
          .join(' — ');
        const details = failed
          .map((item) => `<li>نوبت ${toPersianDigits(item.doseId)}: ${item.message || 'خطا'}</li>`)
          .join('');
        await Swal.fire({
          title: 'نتیجه ثبت گروهی',
          html: `<div>${summary}</div>${details ? `<ul style="text-align:right;margin-top:8px">${details}</ul>` : ''}`,
          icon: failed.length ? 'warning' : 'success',
          confirmButtonText: 'باشه',
          confirmButtonColor: '#0d9488',
        });
      }
    } catch (error: any) {
      toast.error(error?.response?.data?.error || 'ثبت گروهی دارودهی انجام نشد.');
    }
  };

  const handleTogglePause = async (item: MedicationProgramItem) => {
    const paused = !item.isPaused;
    const { value } = await Swal.fire({
      title: paused ? 'توقف موقت مصرف' : 'شروع مجدد مصرف',
      text: paused
        ? `برنامه مصرف «${item.name}» به‌صورت موقت متوقف می‌شود. دارو در کاردکس باقی می‌ماند.`
        : `مصرف «${item.name}» مجدداً فعال می‌شود.`,
      input: 'text',
      inputPlaceholder: 'علت تغییر (اختیاری)',
      showCancelButton: true,
      confirmButtonText: paused ? 'توقف موقت' : 'شروع مجدد',
      cancelButtonText: 'انصراف',
      confirmButtonColor: paused ? '#f59e0b' : '#0d9488',
      cancelButtonColor: '#64748b',
    });

    if (!value && value !== '') return;
    try {
      await setPaused({ id: item.medicationId, paused, reason: value || undefined });
      toast.success(paused ? 'برنامه مصرف به‌صورت موقت متوقف شد' : 'مصرف دارو مجدداً فعال شد');
    } catch (error: any) {
      toast.error(error?.response?.data?.error || 'تغییر وضعیت دارو انجام نشد.');
    }
  };

  const changeDate = (days: number) => {
    const newDate = new Date(selectedDate);
    newDate.setDate(newDate.getDate() + days);
    setSelectedDate(newDate);
  };

  const isLoading = isProgramLoading || isDosesLoading;
  const hasAnyMedication = items.length > 0;

  return (
    <div className="bg-white rounded-3xl shadow-sm border border-slate-200 overflow-hidden">
      {/* Header */}
      <div className="border-b border-slate-100 bg-gradient-to-l from-teal-50/60 to-white">
        <div className="flex flex-col gap-4 p-4 md:p-5">
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-teal-600 text-white shadow-lg shadow-teal-200">
                <Pill className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-lg font-black text-slate-800">کاردکس زمان‌بندی دارو</h2>
                <p className="text-sm text-slate-500">در هر ساعت، کدام داروها باید مصرف شوند</p>
              </div>
            </div>

            <div className="flex items-center gap-2 self-start rounded-xl border border-slate-200 bg-white px-2 py-1 shadow-sm md:self-auto">
              <button onClick={() => changeDate(-1)} className="rounded-lg p-1.5 hover:bg-slate-100">
                <ChevronRight className="h-4 w-4 text-slate-600" />
              </button>
              <div className="flex items-center gap-2 px-1 text-sm font-medium">
                <CalendarIcon className="h-4 w-4 text-teal-600" />
                <DatePicker
                  value={selectedDate}
                  onChange={(date: any) => setSelectedDate(date ? date.toDate() : new Date())}
                  calendar={persian}
                  locale={persian_fa}
                  format="dddd DD MMMM YYYY"
                  inputClass="outline-none bg-transparent text-center w-36 cursor-pointer font-bold text-slate-700 text-xs md:text-sm"
                />
              </div>
              <button onClick={() => changeDate(1)} className="rounded-lg p-1.5 hover:bg-slate-100">
                <ChevronLeft className="h-4 w-4 text-slate-600" />
              </button>
            </div>
          </div>

          {/* Summary + search */}
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="grid grid-cols-4 gap-2 lg:flex lg:items-center">
              <StatChip label="کل نوبت" value={daySummary.total} tone="slate" />
              <StatChip label="انجام‌شده" value={daySummary.done} tone="teal" />
              <StatChip label="در انتظار" value={daySummary.pending} tone="sky" />
              <StatChip label="مسئله‌دار" value={daySummary.problem} tone="rose" />
            </div>

            <div className="relative w-full lg:max-w-xs">
              <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="جستجوی نام، دوز یا روش مصرف"
                className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pr-9 pl-3 text-sm outline-none focus:border-teal-400"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="space-y-5 p-3 md:p-4">
        {isLoading ? (
          <div className="flex justify-center p-12 text-teal-600">
            <Loader2 className="h-8 w-8 animate-spin" />
          </div>
        ) : !hasAnyMedication ? (
          <div className="rounded-3xl border border-dashed border-slate-200 p-12 text-center text-slate-400">
            هنوز دارویی برای بیمار ثبت نشده است.
          </div>
        ) : (
          <>
            {/* Schedule board */}
            <section className="space-y-2.5">
              <SectionHeading
                icon={<Clock className="h-4 w-4" />}
                title="برنامه ساعات مصرف"
                subtitle="با یک نگاه ببینید در هر ساعت کدام داروها باید داده شوند."
              />

              {board.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/60 p-6 text-center text-sm text-slate-400">
                  {term
                    ? 'دارویی با این جستجو پیدا نشد.'
                    : 'برای این روز نوبت زمان‌بندی‌شده‌ای وجود ندارد.'}
                </div>
              ) : (
                <div className="space-y-2.5">
                  {board.map((slot) => (
                    <TimeSlotRow
                      key={slot.time}
                      time={slot.time}
                      entries={slot.entries}
                      highlightedDoseId={highlightedDoseId ?? null}
                      expandedId={expandedId}
                      medicationById={medicationById}
                      canEdit={canEdit}
                      patientId={patientId}
                      onToggleExpand={toggleExpand}
                      onDoseClick={handleDoseClick}
                      onQuickRecord={handleQuickRecord}
                      onBulkRecord={handleBulkRecord}
                      onTogglePause={handleTogglePause}
                    />
                  ))}
                </div>
              )}
            </section>

            {/* PRN */}
            {prnItems.length > 0 && (
              <section className="space-y-2.5">
                <SectionHeading
                  icon={<Pill className="h-4 w-4" />}
                  tone="violet"
                  title="داروهای در صورت نیاز (PRN)"
                  subtitle="بدون ساعت ثابت؛ بر اساس نیاز بیمار تجویز می‌شوند."
                />
                <div className="grid items-start gap-2.5 sm:grid-cols-2">
                  {prnItems.map((item) => (
                    <CompactMedicationRow
                      key={item.medicationId}
                      item={item}
                      expanded={expandedId === `prn:${item.medicationId}`}
                      medication={medicationById[item.medicationId] ?? null}
                      canEdit={canEdit}
                      patientId={patientId}
                      onToggleExpand={() => toggleExpand(`prn:${item.medicationId}`)}
                      onTogglePause={() => void handleTogglePause(item)}
                    />
                  ))}
                </div>
              </section>
            )}

            {/* Other medications (paused / ended / future / without fixed times) */}
            {otherItems.length > 0 && (
              <section className="space-y-2.5">
                <SectionHeading
                  icon={<Pause className="h-4 w-4" />}
                  tone="slate"
                  title="سایر داروها"
                  subtitle="داروهایی که اکنون در برنامه مصرف زمان‌بندی‌شده قرار ندارند."
                />
                <div className="grid items-start gap-2.5 sm:grid-cols-2">
                  {otherItems.map((item) => (
                    <CompactMedicationRow
                      key={item.medicationId}
                      item={item}
                      expanded={expandedId === `other:${item.medicationId}`}
                      medication={medicationById[item.medicationId] ?? null}
                      canEdit={canEdit}
                      patientId={patientId}
                      onToggleExpand={() => toggleExpand(`other:${item.medicationId}`)}
                      onTogglePause={() => void handleTogglePause(item)}
                    />
                  ))}
                </div>
              </section>
            )}
          </>
        )}
      </div>

      <AdministrationModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        dose={selectedDose}
        mode={mode}
        onRecord={handleRecord}
        onReview={handleReview}
        onCorrect={handleCorrect}
        onReset={handleReset}
      />
    </div>
  );
};

function SectionHeading({
  icon,
  title,
  subtitle,
  tone = 'teal',
}: {
  icon: React.ReactNode;
  title: string;
  subtitle?: string;
  tone?: 'teal' | 'violet' | 'slate';
}) {
  const toneClass = {
    teal: 'bg-teal-50 text-teal-600',
    violet: 'bg-violet-50 text-violet-600',
    slate: 'bg-slate-100 text-slate-500',
  }[tone];

  return (
    <div className="flex items-center gap-2.5">
      <span className={cn('flex h-8 w-8 shrink-0 items-center justify-center rounded-lg', toneClass)}>
        {icon}
      </span>
      <div className="min-w-0">
        <h3 className="text-base font-black text-slate-800">{title}</h3>
        {subtitle && <p className="text-sm text-slate-500">{subtitle}</p>}
      </div>
    </div>
  );
}

function StatChip({
  label,
  value,
  tone,
}: {
  label: string;
  value: number;
  tone: 'slate' | 'teal' | 'sky' | 'rose';
}) {
  const classes = {
    slate: 'bg-slate-50 text-slate-700 border-slate-200',
    teal: 'bg-teal-50 text-teal-700 border-teal-200',
    sky: 'bg-sky-50 text-sky-700 border-sky-200',
    rose: 'bg-rose-50 text-rose-700 border-rose-200',
  }[tone];

  return (
    <div className={cn('flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 lg:px-4', classes)}>
      <span className="text-base font-black tabular-nums">{toPersianDigits(value)}</span>
      <span className="text-[11px] font-bold opacity-80">{label}</span>
    </div>
  );
}

interface TimeSlotRowProps {
  time: string;
  entries: BoardEntry[];
  highlightedDoseId: number | null;
  expandedId: string | null;
  medicationById: Record<number, Medication>;
  canEdit: boolean;
  patientId: number;
  onToggleExpand: (key: string) => void;
  onDoseClick: (dose: MedicationDose) => void;
  onQuickRecord: (dose: MedicationDose) => void;
  onBulkRecord: (time: string, entries: BoardEntry[]) => void;
  onTogglePause: (item: MedicationProgramItem) => void;
}

function TimeSlotRow({
  time,
  entries,
  highlightedDoseId,
  expandedId,
  medicationById,
  canEdit,
  patientId,
  onToggleExpand,
  onDoseClick,
  onQuickRecord,
  onBulkRecord,
  onTogglePause,
}: TimeSlotRowProps) {
  /** داروهای این ساعت که هنوز دارودهی نشده‌اند و قابل ثبت هستند. */
  const pendingEntries = entries.filter(
    (entry) => entry.dose && !isDoseCompleted(entry.dose) && entry.dose.status !== DoseStatus.Cancelled
  );

  return (
    <div className="flex flex-col gap-2 rounded-2xl border border-slate-100 bg-white p-2.5 shadow-[0_1px_3px_rgba(15,23,42,0.05)] sm:flex-row sm:items-stretch">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5 rounded-xl border border-teal-100 bg-gradient-to-l from-teal-50 to-white px-3 py-2 sm:w-[7rem] sm:flex-col sm:justify-center sm:gap-0 sm:px-2 sm:py-3">
        <Clock className="h-4 w-4 text-teal-600" />
        <span className="text-lg font-black tabular-nums text-slate-800 sm:mt-1">{toPersianTime(time)}</span>
        <span className="text-[11px] font-bold text-slate-400 sm:mt-0.5">{toPersianDigits(entries.length)} دارو</span>
        {canEdit && pendingEntries.length > 0 && (
          <button
            type="button"
            onClick={() => onBulkRecord(time, entries)}
            title="ثبت دارودهی همه داروهای این ساعت"
            className="ms-auto inline-flex items-center gap-1 rounded-lg bg-teal-600 px-2 py-1 text-[10px] font-bold text-white shadow-sm transition hover:bg-teal-700 sm:ms-0 sm:mt-2 sm:w-full sm:justify-center"
          >
            <CheckCheck className="h-3 w-3" />
            ثبت گروهی
          </button>
        )}
      </div>

      <div className="grid flex-1 items-start gap-2 sm:grid-cols-2 xl:grid-cols-3">
        {entries.map(({ item, dose }) => {
          const expandKey = `${item.medicationId}:${time}`;
          return (
            <DoseCard
              key={item.medicationId}
              item={item}
              dose={dose}
              medication={medicationById[item.medicationId] ?? null}
              canEdit={canEdit}
              patientId={patientId}
              highlighted={!!dose && dose.id === highlightedDoseId}
              expanded={expandedId === expandKey}
              onToggleExpand={() => onToggleExpand(expandKey)}
              onRecordDose={() => dose && onDoseClick(dose)}
              onQuickRecord={() => dose && onQuickRecord(dose)}
              onTogglePause={() => onTogglePause(item)}
            />
          );
        })}
      </div>
    </div>
  );
}

interface DoseCardProps {
  item: MedicationProgramItem;
  dose: MedicationDose | null;
  medication: Medication | null;
  canEdit: boolean;
  patientId: number;
  highlighted: boolean;
  expanded: boolean;
  onToggleExpand: () => void;
  onRecordDose: () => void;
  onQuickRecord: () => void;
  onTogglePause: () => void;
}

function DoseCard({
  item,
  dose,
  medication,
  canEdit,
  patientId,
  highlighted,
  expanded,
  onToggleExpand,
  onRecordDose,
  onQuickRecord,
  onTogglePause,
}: DoseCardProps) {
  const tone: MedicationDoseTone = dose ? getMedicationDoseStatusTone(dose) : 'pending';
  const styles = TONE_STYLES[tone];
  const presentation = dose
    ? getMedicationDoseStatusPresentation(dose)
    : { label: 'برنامه‌ریزی‌شده', className: 'bg-slate-100 text-slate-500' };
  /** امکان ثبت سریع دارودهی: نوبت موجود، ثبت‌نشده، غیرلغوشده و کاربر مجاز. */
  const canQuickRecord = Boolean(
    dose && canEdit && !isDoseCompleted(dose) && dose.status !== DoseStatus.Cancelled
  );

  return (
    <div
      className={cn(
        'self-start overflow-hidden rounded-2xl border bg-white transition',
        dose ? styles.border : 'border-dashed border-slate-200',
        expanded && 'shadow-md',
        highlighted && 'ring-2 ring-rose-400 ring-offset-2'
      )}
    >
      <button type="button" onClick={onToggleExpand} className="flex w-full items-center gap-3 p-3 text-right">
        <span className={cn('flex h-10 w-10 shrink-0 items-center justify-center rounded-xl', styles.icon)}>
          <Pill className="h-5 w-5" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-1.5">
            <span className="truncate text-base font-black text-slate-800" title={item.name}>
              {item.name}
            </span>
            {item.highAlert && <AlertTriangle className="h-4 w-4 shrink-0 text-rose-500" />}
          </span>
          <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm text-slate-500">
            <span className="font-bold text-slate-700">{item.dosage}</span>
            <span className="text-slate-300">·</span>
            <span className="truncate">{getRouteLabel(item.route)}</span>
          </span>
        </span>
        <span className="flex shrink-0 flex-col items-end gap-1.5">
          <span className={cn('whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-bold', presentation.className)}>
            {presentation.label}
          </span>
          <span className="flex items-center gap-1 text-slate-400">
            {expanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </span>
        </span>
      </button>

      {canQuickRecord && (
        <div className="px-3 pb-3">
          <button
            type="button"
            onClick={onQuickRecord}
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-teal-600 px-3 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-teal-700"
          >
            <Check className="h-3.5 w-3.5" />
            ثبت دارودهی
          </button>
        </div>
      )}

      <Expandable expanded={expanded}>
        <div className="border-t border-slate-100 p-3">
          <MedicationDetailBody
            item={item}
            medication={medication}
            canEdit={canEdit}
            patientId={patientId}
            expanded={expanded}
            onRecordDose={dose ? onRecordDose : undefined}
            onTogglePause={onTogglePause}
          />
        </div>
      </Expandable>
    </div>
  );
}

interface CompactMedicationRowProps {
  item: MedicationProgramItem;
  expanded: boolean;
  medication: Medication | null;
  canEdit: boolean;
  patientId: number;
  onToggleExpand: () => void;
  onTogglePause: () => void;
}

function CompactMedicationRow({
  item,
  expanded,
  medication,
  canEdit,
  patientId,
  onToggleExpand,
  onTogglePause,
}: CompactMedicationRowProps) {
  const badge = PROGRAM_STATUS_BADGES[item.status] ?? PROGRAM_STATUS_BADGES.active;

  return (
    <div className={cn('self-start overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-[0_1px_3px_rgba(15,23,42,0.05)]', expanded && 'shadow-md')}>
      <div className="flex items-start justify-between gap-2 p-3">
        <button type="button" onClick={onToggleExpand} className="flex min-w-0 flex-1 items-start gap-3 text-right">
          <span className="min-w-0 flex-1">
            <span className="flex flex-wrap items-center gap-2">
              <span className="truncate text-base font-black text-slate-800" title={item.name}>
                {item.name}
              </span>
              <span className={cn('rounded-full border px-2 py-0.5 text-[11px] font-bold', badge)}>
                {item.statusLabel || PROGRAM_STATUS_LABELS[item.status]}
              </span>
              {item.highAlert && (
                <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2 py-0.5 text-[11px] font-bold text-rose-600">
                  <AlertTriangle className="h-3 w-3" /> پرخطر
                </span>
              )}
            </span>

            <span className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-slate-500">
              <span className="font-bold text-slate-700">{item.dosage}</span>
              <span>{item.form}</span>
              <span className="inline-flex items-center gap-1">
                <Stethoscope className="h-4 w-4" />
                {getRouteLabel(item.route)}
              </span>
              <span className="inline-flex items-center gap-1">
                <Timer className="h-4 w-4" />
                {FREQUENCY_LABELS[item.frequencyType] ?? '—'}
              </span>
            </span>

            {isTimeBasedItem(item) && item.scheduledTimes.length > 0 && (
              <span className="mt-2 flex flex-wrap items-center gap-1.5">
                {item.scheduledTimes.map((time) => (
                  <span
                    key={time}
                    className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-bold tabular-nums text-slate-600"
                  >
                    {toPersianTime(time)}
                    <span className="font-medium text-slate-400">
                      {describeTimeDose(item.scheduleSlots, time, item.doseQuantity, item.unit)}
                    </span>
                  </span>
                ))}
              </span>
            )}
          </span>
          <span className="mt-1 shrink-0 text-slate-400">
            {expanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </span>
        </button>

        <div className="flex shrink-0 items-center gap-1.5">
          {item.status !== 'ended' && (
            <button
              type="button"
              onClick={onTogglePause}
              title={item.isPaused ? 'شروع مجدد' : 'توقف موقت'}
              className={cn(
                'inline-flex h-9 w-9 items-center justify-center rounded-xl border transition',
                item.isPaused
                  ? 'border-teal-200 bg-teal-50 text-teal-700 hover:bg-teal-100'
                  : 'border-amber-200 bg-amber-50 text-amber-700 hover:bg-amber-100'
              )}
            >
              {item.isPaused ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}
            </button>
          )}
        </div>
      </div>

      <Expandable expanded={expanded}>
        <div className="border-t border-slate-100 p-3">
          <MedicationDetailBody
            item={item}
            medication={medication}
            canEdit={canEdit}
            patientId={patientId}
            expanded={expanded}
            onTogglePause={onTogglePause}
          />
        </div>
      </Expandable>
    </div>
  );
}

/** پوشش انیمیشن باز/بسته شدن نرم و سریع بدون اسکرول افقی. */
function Expandable({ expanded, children }: { expanded: boolean; children: React.ReactNode }) {
  return (
    <div
      className={cn(
        'grid transition-all duration-200 ease-out',
        expanded ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
      )}
    >
      <div className="min-h-0 overflow-hidden">{children}</div>
    </div>
  );
}

interface MedicationDetailBodyProps {
  item: MedicationProgramItem;
  medication: Medication | null;
  canEdit: boolean;
  patientId: number;
  expanded: boolean;
  onRecordDose?: () => void;
  onTogglePause: () => void;
}

function MedicationDetailBody({
  item,
  medication,
  canEdit,
  patientId,
  expanded,
  onRecordDose,
  onTogglePause,
}: MedicationDetailBodyProps) {
  const [isEditing, setIsEditing] = useState(false);

  const canEditThis = canEdit && !!medication;

  return (
    <div className="space-y-3">
      <div className="space-y-2 rounded-xl border border-slate-100 bg-slate-50/60 p-3 text-sm">
        <DetailRow label="شکل دارویی" value={item.form || '—'} />
        <DetailRow label="روش مصرف" value={getRouteLabel(item.route)} />
        <DetailRow label="الگوی تکرار" value={FREQUENCY_LABELS[item.frequencyType] ?? '—'} />
        <DetailRow label="تاریخ شروع" value={formatPersianDate(item.startDate)} />
        {item.endDate && <DetailRow label="تاریخ پایان" value={formatPersianDate(item.endDate)} />}
        <DetailRow label="مقدار هر نوبت" value={toPersianDigits(item.doseQuantity)} />
        <DetailRow label="موجودی فعلی" value={toPersianDigits(item.totalQuantity)} />
        <DetailRow label="دستور و توضیحات" value={item.instructions || 'دستور خاصی ثبت نشده است.'} />
      </div>

      {item.scheduledTimes.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-xs font-bold text-slate-500">زمان‌های مصرف:</span>
          {item.scheduledTimes.map((time) => (
            <span
              key={time}
              className="inline-flex items-center gap-1 rounded-full bg-teal-50 px-2.5 py-1 text-xs font-bold tabular-nums text-teal-700"
            >
              {toPersianTime(time)}
              <span className="font-medium text-teal-600/70">
                {describeTimeDose(item.scheduleSlots, time, item.doseQuantity, item.unit)}
              </span>
            </span>
          ))}
        </div>
      )}

      {/* کنترل‌ها فقط در حالت باز رندر می‌شوند تا محتوای پنهانِ قابل فوکوس باقی نماند. */}
      {expanded && (
        <>
          <div className="flex items-center justify-between gap-2">
            <StockStatusBadge
              medication={{
                totalQuantity: item.totalQuantity,
                alertLimit: item.alertLimit,
                stockStatus: item.stockStatus,
                stockStatusLabel: item.stockStatusLabel,
              }}
              compact
            />

            <div className="flex flex-wrap items-center justify-end gap-2">
              {onRecordDose && (
                <button
                  type="button"
                  onClick={onRecordDose}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-3 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-teal-700"
                >
                  <Clock className="h-3.5 w-3.5" />
                  ثبت / بازبینی نوبت
                </button>
              )}
              {item.status !== 'ended' && (
                <button
                  type="button"
                  onClick={onTogglePause}
                  className={cn(
                    'inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition',
                    item.isPaused
                      ? 'border-teal-200 bg-teal-50 text-teal-700 hover:bg-teal-100'
                      : 'border-amber-200 bg-amber-50 text-amber-700 hover:bg-amber-100'
                  )}
                >
                  {item.isPaused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
                  {item.isPaused ? 'شروع مجدد' : 'توقف موقت'}
                </button>
              )}
              {canEditThis && !isEditing && (
                <button
                  type="button"
                  onClick={() => setIsEditing(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold text-slate-600 transition hover:bg-slate-50"
                >
                  <Pencil className="h-3.5 w-3.5" />
                  ویرایش دوز
                </button>
              )}
            </div>
          </div>

          {canEditThis && isEditing && medication && (
            <DoseEditForm
              medication={medication}
              item={item}
              patientId={patientId}
              onCancel={() => setIsEditing(false)}
              onSaved={() => setIsEditing(false)}
            />
          )}
        </>
      )}
    </div>
  );
}

interface DoseEditFormProps {
  medication: Medication;
  item: MedicationProgramItem;
  patientId: number;
  onCancel: () => void;
  onSaved: () => void;
}

const NUMERIC_PATTERN = /^[0-9]+(?:[.,][0-9]+)?$/;

function DoseEditForm({ medication, item, patientId, onCancel, onSaved }: DoseEditFormProps) {
  const { mutateAsync: updateMedication } = useUpdateMedication();
  const queryClient = useQueryClient();

  const parsedInitial = useMemo(() => parseDosageParts(medication.dosage), [medication.dosage]);
  const [amount, setAmount] = useState(parsedInitial.amount);
  const [unit, setUnit] = useState(medication.unit || parsedInitial.unit);
  const [route, setRoute] = useState(medication.route ?? '');
  const [times, setTimes] = useState<string[]>(() => {
    const extracted = extractScheduledTimes(medication.frequencyType, medication.frequencyDetail);
    return extracted.length > 0 ? extracted : item.scheduledTimes ?? [];
  });
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const supportsTimes =
    medication.frequencyType === MedicationFrequencyType.Daily ||
    medication.frequencyType === MedicationFrequencyType.Weekly;

  const routeOptions = useMemo(() => {
    const options = [...ROUTE_DISPLAY_OPTIONS];
    if (route && !options.some((option) => option.value === route)) {
      options.unshift({ value: route, label: getRouteLabel(route) });
    }
    return options;
  }, [route]);

  const unitOptions = useMemo(() => {
    const options = [...DOSE_UNIT_OPTIONS];
    if (unit && !options.includes(unit)) options.unshift(unit);
    return options;
  }, [unit]);

  const handleSave = async () => {
    const normalizedAmount = toLatinDigits(amount).trim();
    if (!normalizedAmount) {
      setError('مقدار دوز را وارد کنید.');
      return;
    }
    if (!NUMERIC_PATTERN.test(normalizedAmount)) {
      setError('مقدار دوز باید یک عدد معتبر باشد.');
      return;
    }
    const cleanedTimes = times.map((time) => time.trim()).filter(Boolean);
    if (supportsTimes && cleanedTimes.length === 0) {
      setError('حداقل یک زمان مصرف انتخاب کنید.');
      return;
    }

    setError(null);
    setSaving(true);
    try {
      const dosage = composeDosage(normalizedAmount, unit);

      let frequencyDetail = medication.frequencyDetail ?? null;
      if (medication.frequencyType === MedicationFrequencyType.Daily) {
        frequencyDetail = cleanedTimes.join(',');
      } else if (medication.frequencyType === MedicationFrequencyType.Weekly) {
        frequencyDetail = `${extractWeeklyDaysPart(medication.frequencyDetail)}|${cleanedTimes.join(',')}`;
      }

      // UpdateMedication یک «جایگزینی کامل» است؛ بنابراین کل DTO با مقادیر فعلی ارسال می‌شود
      // تا هیچ داده‌ای از دست نرود و فقط فیلدهای ویرایش‌شده تغییر کنند.
      const payload: MedicationFormData = {
        careRecipientId: medication.careRecipientId,
        name: medication.name,
        form: medication.form,
        dosage,
        unit: unit || null,
        route,
        frequencyType: medication.frequencyType,
        frequencyDetail,
        startDate: medication.startDate,
        endDate: medication.endDate ?? null,
        criticality: medication.criticality,
        highAlert: medication.highAlert,
        isPRN: medication.isPRN,
        gracePeriodMinutes: medication.gracePeriodMinutes,
        escalationEnabled: medication.escalationEnabled,
        notifyPatient: medication.notifyPatient,
        notifyNurse: medication.notifyNurse,
        notifySupervisor: medication.notifySupervisor,
        notifyFamily: medication.notifyFamily,
        totalQuantity: medication.totalQuantity,
        alertLimit: medication.alertLimit,
        doseQuantity: medication.doseQuantity,
        scheduleSlots: buildScheduleSlots(
          medication.frequencyType,
          frequencyDetail,
          medication.doseQuantity,
          medication.scheduleSlots
        ),
        alertLowStockInAppEnabled: medication.alertLowStockInAppEnabled,
        alertLowStockSmsEnabled: medication.alertLowStockSmsEnabled,
        alertLowStockEmailEnabled: medication.alertLowStockEmailEnabled,
        alertLowStockPatient: medication.alertLowStockPatient,
        alertLowStockNurse: medication.alertLowStockNurse,
        alertLowStockFamily: medication.alertLowStockFamily,
        alertLowStockAdmin: medication.alertLowStockAdmin,
        alertLowStockCustomPhone: medication.alertLowStockCustomPhone ?? null,
        alertLowStockCustomEmail: medication.alertLowStockCustomEmail ?? null,
        notifications: medication.notifications ?? [],
        instructions: medication.instructions ?? null,
      };

      await updateMedication({ id: medication.id, data: payload });

      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['medication-program', patientId] }),
        queryClient.invalidateQueries({ queryKey: ['medication-change-history', patientId] }),
      ]);

      toast.success('دوز مصرفی دارو به‌روزرسانی شد');
      onSaved();
    } catch (err: unknown) {
      const responseData = (err as { response?: { data?: { error?: string; message?: string } } })?.response?.data;
      toast.error(responseData?.error || responseData?.message || 'ذخیره تغییرات انجام نشد.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-3 rounded-xl border border-teal-100 bg-teal-50/40 p-3">
      <div className="grid gap-3 sm:grid-cols-3">
        <label className="space-y-1.5">
          <span className="block text-sm font-bold text-slate-600">مقدار دوز</span>
          <input
            value={amount}
            onChange={(event) => setAmount(event.target.value)}
            inputMode="decimal"
            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-base font-bold text-slate-800 outline-none focus:border-teal-400"
            placeholder="مثلاً ۵۰۰"
          />
        </label>

        <label className="space-y-1.5">
          <span className="block text-sm font-bold text-slate-600">واحد دوز</span>
          <select
            value={unit}
            onChange={(event) => setUnit(event.target.value)}
            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-base font-bold text-slate-800 outline-none focus:border-teal-400"
          >
            <option value="">— بدون واحد —</option>
            {unitOptions.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
        </label>

        <label className="space-y-1.5">
          <span className="block text-sm font-bold text-slate-600">روش مصرف</span>
          <select
            value={route}
            onChange={(event) => setRoute(event.target.value)}
            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-base font-bold text-slate-800 outline-none focus:border-teal-400"
          >
            {routeOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      {supportsTimes && (
        <div className="space-y-1.5">
          <span className="block text-sm font-bold text-slate-600">زمان‌های مصرف</span>
          <TimeListSelector value={times} onChange={setTimes} />
        </div>
      )}

      {error && <p className="text-sm font-bold text-rose-600">{error}</p>}

      <div className="flex flex-wrap items-center justify-end gap-2 border-t border-teal-100 pt-3">
        <button
          type="button"
          onClick={onCancel}
          disabled={saving}
          className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-bold text-slate-600 transition hover:bg-slate-50 disabled:opacity-60"
        >
          انصراف
        </button>
        <button
          type="button"
          onClick={handleSave}
          disabled={saving}
          className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-4 py-2 text-sm font-bold text-white shadow-sm transition hover:bg-teal-700 disabled:opacity-60"
        >
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          ذخیره تغییرات
        </button>
      </div>
    </div>
  );
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-3">
      <span className="shrink-0 text-sm font-bold text-slate-500">{label}</span>
      <span className="text-left text-sm leading-6 text-slate-700">{value}</span>
    </div>
  );
}
