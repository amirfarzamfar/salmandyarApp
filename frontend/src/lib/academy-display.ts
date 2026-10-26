import {
  MandatoryKind,
  TrainingProgressStatus,
  TrainingStatus,
} from '@/types/academy';

export const TrainingStatusLabel: Record<TrainingStatus, string> = {
  [TrainingStatus.Draft]: 'پیش‌نویس',
  [TrainingStatus.Published]: 'منتشرشده',
  [TrainingStatus.Archived]: 'آرشیو',
};

export const TrainingStatusClass: Record<TrainingStatus, string> = {
  [TrainingStatus.Draft]: 'bg-amber-100 text-amber-800 ring-1 ring-amber-200',
  [TrainingStatus.Published]: 'bg-emerald-100 text-emerald-800 ring-1 ring-emerald-200',
  [TrainingStatus.Archived]: 'bg-slate-100 text-slate-700 ring-1 ring-slate-200',
};

export const MandatoryKindLabel: Record<MandatoryKind, string> = {
  [MandatoryKind.None]: 'اختیاری',
  [MandatoryKind.Onboarding]: 'اجباری شروع همکاری',
  [MandatoryKind.ReCertification]: 'اجباری تمدید صلاحیت',
};

export const MandatoryKindClass: Record<MandatoryKind, string> = {
  [MandatoryKind.None]: 'bg-sky-100 text-sky-800 ring-1 ring-sky-200',
  [MandatoryKind.Onboarding]: 'bg-rose-100 text-rose-800 ring-1 ring-rose-200',
  [MandatoryKind.ReCertification]: 'bg-violet-100 text-violet-800 ring-1 ring-violet-200',
};

export const ProgressStatusLabel: Record<TrainingProgressStatus, string> = {
  [TrainingProgressStatus.NotStarted]: 'شروع نشده',
  [TrainingProgressStatus.InProgress]: 'در حال مطالعه',
  [TrainingProgressStatus.StudyCompleted]: 'مطالعه تکمیل شد',
  [TrainingProgressStatus.ExamPassed]: 'آزمون قبول شد',
  [TrainingProgressStatus.ExamFailed]: 'آزمون رد شد',
};

export const ProgressStatusClass: Record<TrainingProgressStatus, string> = {
  [TrainingProgressStatus.NotStarted]:
    'bg-slate-100 text-slate-700 ring-1 ring-slate-200',
  [TrainingProgressStatus.InProgress]:
    'bg-indigo-100 text-indigo-800 ring-1 ring-indigo-200',
  [TrainingProgressStatus.StudyCompleted]:
    'bg-amber-100 text-amber-800 ring-1 ring-amber-200',
  [TrainingProgressStatus.ExamPassed]:
    'bg-emerald-100 text-emerald-800 ring-1 ring-emerald-200',
  [TrainingProgressStatus.ExamFailed]:
    'bg-rose-100 text-rose-800 ring-1 ring-rose-200',
};

export function formatEstimatedDuration(totalMinutes: number): string {
  if (!totalMinutes || totalMinutes <= 0) return '—';
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  const parts: string[] = [];
  if (h > 0) parts.push(`${h} ساعت`);
  if (m > 0) parts.push(`${m} دقیقه`);
  return parts.join(' و ') || 'کمتر از ۱ دقیقه';
}

export function formatShamsi(input?: string | null): string {
  if (!input) return '—';
  try {
    const d = typeof input === 'string' ? new Date(input) : input;
    if (Number.isNaN(d.getTime())) return '—';
    return new Intl.DateTimeFormat('fa-IR', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(d);
  } catch {
    return '—';
  }
}

export function formatPercent(value?: number | null): string {
  if (value == null) return '—';
  const v = typeof value === 'number' ? value : Number(value);
  if (Number.isNaN(v)) return '—';
  return `${Math.round(v)}٪`;
}

export function getProgressStatusKey(status: TrainingProgressStatus): 'new' | 'in-progress' | 'completed' | 'needs-exam' {
  switch (status) {
    case TrainingProgressStatus.NotStarted:
      return 'new';
    case TrainingProgressStatus.InProgress:
      return 'in-progress';
    case TrainingProgressStatus.ExamPassed:
      return 'completed';
    default:
      return 'needs-exam';
  }
}

export function courseRoleLabel(role: string): string {
  switch (role?.toLowerCase()) {
    case 'nurse':
      return 'پرستار';
    case 'assistantnurse':
      return 'کمک‌پرستار';
    case 'elderlycareassistant':
      return 'سالمندیار';
    case 'physiotherapist':
      return 'فیزیوتراپیست';
    case 'superadmin':
      return 'سوپرادمین';
    case 'admin':
      return 'ادمین';
    case 'manager':
      return 'مدیر';
    case 'supervisor':
      return 'سرپرست';
    default:
      return role || '—';
  }
}
