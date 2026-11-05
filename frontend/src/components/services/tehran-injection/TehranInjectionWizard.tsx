'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Activity,
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Droplet,
  Droplets,
  Loader2,
  Lock,
  MapPin,
  Pill,
  PhoneCall,
  Plus,
  ShieldCheck,
  Sparkles,
  Syringe,
  User,
  XCircle,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { toast } from 'react-hot-toast';
import { Button } from '@/components/ui/Button';
import { publicFormsService } from '@/services/public-forms.service';
import { guestRequestsService } from '@/services/guest-requests.service';
import { AssessmentAnswerDto, AssessmentForm, Question, QuestionType } from '@/types/assessment';
import {
  INJECTION_TYPES,
  TEHRAN_INJECTION_FALLBACK_FORM,
  TEHRAN_INJECTION_FORM_CODE,
  TEHRAN_INJECTION_LANDING_SOURCE,
  TEHRAN_REGIONS,
  type TehranRegionKey,
} from '@/lib/data/tehran-injection-areas';
import { SUPPORT_PHONE_DISPLAY, SUPPORT_PHONE_TEL } from './constants';
import { cn } from '@/lib/utils';
import { track } from '@/lib/analytics';

type AnswersMap = Record<number, AssessmentAnswerDto>;
type FieldErrors = Record<number, string | null>;
type Mode = 'question' | 'review' | 'success' | 'error';

const DRAFT_KEY = 'salmandyar_tehran_injection_draft_v1';
const DUPLICATE_KEY = 'salmandyar_tehran_injection_last_submit';
const DUPLICATE_WINDOW_MS = 90_000;

const ICON_BY_INJECTION_ICON: Record<string, LucideIcon> = {
  syringe: Syringe,
  droplet: Droplet,
  shield: ShieldCheck,
  pill: Pill,
  activity: Activity,
  drip: Droplets,
  plus: Plus,
};

const STEP_META: Record<string, { title: string; hint: string; icon: LucideIcon }> = {
  region: { title: 'انتخاب منطقه تهران', hint: 'در کدام محدوده به پرستار تزریقات نیاز دارید؟', icon: MapPin },
  neighborhood: { title: 'انتخاب محله', hint: 'محله خود را انتخاب کنید یا نام آن را بنویسید.', icon: MapPin },
  service: { title: 'نوع تزریق', hint: 'کدام نوع تزریق تجویز شده است؟', icon: Syringe },
  details: { title: 'مشخصات درخواست', hint: 'زمان و شرایط تزریق را مشخص کنید.', icon: Clock3 },
  contact: { title: 'اطلاعات تماس', hint: 'برای هماهنگی اعزام، راه ارتباطی خود را وارد کنید.', icon: User },
};

function normalizeDigits(value: string): string {
  const fa = '۰۱۲۳۴۵۶۷۸۹';
  const ar = '٠١٢٣٤٥٦٧٨٩';
  return value
    .split('')
    .map((ch) => {
      const fIdx = fa.indexOf(ch);
      if (fIdx > -1) return String(fIdx);
      const aIdx = ar.indexOf(ch);
      if (aIdx > -1) return String(aIdx);
      return ch;
    })
    .join('')
    .replace(/[\s\-()]/g, '');
}

function normalizeType(raw: unknown): number | null {
  if (typeof raw === 'number' && !Number.isNaN(raw)) return raw;
  if (typeof raw === 'string') {
    const n = Number(raw);
    if (!Number.isNaN(n)) return n;
  }
  return null;
}

function hasValue(answer?: AssessmentAnswerDto): boolean {
  if (!answer) return false;
  if (answer.selectedOptionId !== undefined) return true;
  if (answer.booleanResponse !== undefined) return true;
  if (answer.numberResponse !== undefined) return true;
  if (answer.dateResponse) return true;
  if (answer.textResponse?.trim()) return true;
  if (answer.jsonResponse?.trim()) return true;
  return false;
}

function renderAnswerLabel(question: Question, answer?: AssessmentAnswerDto): string {
  if (!answer) return '—';
  if (answer.selectedOptionId !== undefined) {
    return question.options?.find((o) => o.id === answer.selectedOptionId)?.text ?? '—';
  }
  if (answer.booleanResponse !== undefined) return answer.booleanResponse ? 'بله' : 'خیر';
  if (answer.numberResponse !== undefined) return String(answer.numberResponse);
  if (answer.dateResponse) return answer.dateResponse;
  if (answer.textResponse?.trim()) return answer.textResponse.trim();
  return '—';
}

function validateQuestion(question: Question, answer?: AssessmentAnswerDto): string | null {
  if (question.isRequired && !hasValue(answer)) {
    if (question.questionKey === 'region') return 'لطفاً منطقه تهران را انتخاب کنید.';
    if (question.questionKey === 'neighborhood') return 'لطفاً محله خود را انتخاب یا وارد کنید.';
    if (question.questionKey === 'injection_type') return 'لطفاً نوع تزریق را انتخاب کنید.';
    return 'این فیلد الزامی است.';
  }
  if (!hasValue(answer)) return null;
  if (question.questionKey === 'contact_mobile') {
    const normalized = normalizeDigits(answer?.textResponse ?? '');
    if (!/^09\d{9}$/.test(normalized)) {
      return 'شماره موبایل معتبر نیست؛ نمونه صحیح: 09123456789';
    }
  }
  return null;
}

export interface TehranInjectionWizardProps {
  preselectedRegion?: TehranRegionKey | null;
  preselectedNeighborhood?: string | null;
  preselectedInjectionType?: string | null;
  onRegionSelected?: (regionKey: TehranRegionKey) => void;
  onCompleted?: () => void;
  className?: string;
}

export default function TehranInjectionWizard({
  preselectedRegion,
  preselectedNeighborhood,
  preselectedInjectionType,
  onRegionSelected,
  onCompleted,
  className,
}: TehranInjectionWizardProps) {
  const [form, setForm] = useState<AssessmentForm | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [answers, setAnswers] = useState<AnswersMap>({});
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [stepIndex, setStepIndex] = useState(0);
  const [mode, setMode] = useState<Mode>('question');
  const [trackingCode, setTrackingCode] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [neighborhoodInput, setNeighborhoodInput] = useState('');

  const startedRef = useRef(false);
  const formRef = useRef<AssessmentForm | null>(null);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const data = await publicFormsService.getGuestServiceRequestForm({
          code: TEHRAN_INJECTION_FORM_CODE,
          fallback: TEHRAN_INJECTION_FALLBACK_FORM,
        });
        if (!active) return;
        setForm(data);
        formRef.current = data;

        // بازیابی پیش‌نویس ذخیره‌شده (فقط اگر مربوط به همین فرم باشد)
        try {
          const raw = typeof window !== 'undefined' ? localStorage.getItem(DRAFT_KEY) : null;
          if (raw) {
            const saved = JSON.parse(raw) as {
              formId: number;
              answers: AssessmentAnswerDto[];
              stepIndex?: number;
            };
            if (saved.formId === data.id && Array.isArray(saved.answers)) {
              const restored: AnswersMap = {};
              saved.answers.forEach((a) => {
                restored[a.questionId] = a;
              });
              if (Object.keys(restored).length > 0) {
                setAnswers(restored);
                if (typeof saved.stepIndex === 'number') setStepIndex(saved.stepIndex);
                const neighborhoodQ = data.questions?.find((q) => q.questionKey === 'neighborhood');
                const restoredText = neighborhoodQ ? restored[neighborhoodQ.questionId]?.textResponse : undefined;
                if (restoredText) setNeighborhoodInput(restoredText);
              }
            }
          }
        } catch {
          /* ignore */
        }
      } finally {
        if (active) setLoading(false);
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, []);

  const sortedQuestions = useMemo(() => {
    if (!form?.questions?.length) return [];
    return [...form.questions].sort((a, b) => a.order - b.order);
  }, [form]);

  const questionByKey = useMemo(() => {
    const map = new Map<string, Question>();
    sortedQuestions.forEach((q) => {
      if (q.questionKey) map.set(q.questionKey, q);
    });
    return map;
  }, [sortedQuestions]);

  /** مراحل ویزارد بر اساس pageKey سؤالات فرم مدیریت‌شده ساخته می‌شوند. */
  const steps = useMemo(() => {
    const order: string[] = [];
    const grouped = new Map<string, Question[]>();
    sortedQuestions.forEach((q) => {
      const key = q.pageKey || 'default';
      if (!grouped.has(key)) {
        grouped.set(key, []);
        order.push(key);
      }
      grouped.get(key)!.push(q);
    });
    return order.map((key, index) => {
      const meta = STEP_META[key];
      return {
        key,
        index,
        title: meta?.title ?? grouped.get(key)![0].pageTitle ?? `مرحله ${index + 1}`,
        hint: meta?.hint ?? '',
        icon: meta?.icon ?? Sparkles,
        questions: grouped.get(key)!,
      };
    });
  }, [sortedQuestions]);

  const totalSteps = steps.length;
  const currentStep = steps[Math.min(stepIndex, Math.max(0, totalSteps - 1))] ?? null;

  // ذخیره پیش‌نویس
  useEffect(() => {
    if (!form || typeof window === 'undefined') return;
    try {
      localStorage.setItem(
        DRAFT_KEY,
        JSON.stringify({ formId: form.id, answers: Object.values(answers), stepIndex }),
      );
    } catch {
      /* ignore */
    }
  }, [answers, form, stepIndex]);

  // رویداد شروع فرم
  useEffect(() => {
    if (!form || startedRef.current) return;
    startedRef.current = true;
    try {
      track('tehran_injection_form_started', { formId: form.id });
    } catch {
      /* noop */
    }
  }, [form]);

  const setAnswer = useCallback((questionId: number, next: Omit<AssessmentAnswerDto, 'questionId'>) => {
    setAnswers((prev) => ({ ...prev, [questionId]: { questionId, ...next } }));
    setFieldErrors((prev) => ({ ...prev, [questionId]: null }));
  }, []);

  // همگام‌سازی انتخاب‌های بیرونی (نقشه/کارت/نوع تزریق) با پاسخ فرم.
  // این افکت وضعیت داخلی فرم را با انتخاب‌های کاربر در سایر بخش‌های لندینگ
  // هماهنگ می‌کند؛ بنابراین setState درون افکت در اینجا هدفمند است.
  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    if (!form) return;

    if (preselectedRegion) {
      const q = questionByKey.get('region');
      if (q) {
        const region = TEHRAN_REGIONS.find((r) => r.key === preselectedRegion);
        const option = region ? q.options?.find((o) => o.text.trim() === region.label.trim()) : undefined;
        if (option && answers[q.questionId]?.selectedOptionId !== option.id) {
          setAnswer(q.questionId, { selectedOptionId: option.id });
          const nq = questionByKey.get('neighborhood');
          if (nq) {
            const current = answers[nq.questionId]?.textResponse;
            if (current && !region?.neighborhoods.includes(current)) {
              setAnswer(nq.questionId, { textResponse: '' });
              setNeighborhoodInput('');
            }
          }
        }
      }
    }

    if (preselectedNeighborhood) {
      const q = questionByKey.get('neighborhood');
      if (q && answers[q.questionId]?.textResponse !== preselectedNeighborhood) {
        setAnswer(q.questionId, { textResponse: preselectedNeighborhood });
        setNeighborhoodInput(preselectedNeighborhood);
      }
    }

    if (preselectedInjectionType) {
      const q = questionByKey.get('injection_type');
      const type = INJECTION_TYPES.find((t) => t.key === preselectedInjectionType);
      const option = type ? q?.options?.find((o) => o.text.trim() === type.label.trim()) : undefined;
      if (q && option && answers[q.questionId]?.selectedOptionId !== option.id) {
        setAnswer(q.questionId, { selectedOptionId: option.id });
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [preselectedRegion, preselectedNeighborhood, preselectedInjectionType, form, questionByKey]);
  /* eslint-enable react-hooks/set-state-in-effect */

  const selectedRegion = useMemo(() => {
    const q = questionByKey.get('region');
    const label = q ? renderAnswerLabel(q, answers[q.questionId]) : '';
    return TEHRAN_REGIONS.find((r) => r.label === label) ?? null;
  }, [answers, questionByKey]);

  const neighborhoodQuestion = questionByKey.get('neighborhood');

  const currentErrors = useMemo(() => {
    if (!currentStep) return {} as FieldErrors;
    const errs: FieldErrors = {};
    currentStep.questions.forEach((q) => {
      const err = validateQuestion(q, answers[q.questionId]);
      if (err) errs[q.questionId] = err;
    });
    return errs;
  }, [answers, currentStep]);

  const canGoNext = useMemo(
    () => Object.keys(currentErrors).length === 0,
    [currentErrors],
  );

  const progress = useMemo(() => {
    if (mode === 'success') return 100;
    if (mode === 'review') return 100;
    const denom = Math.max(1, totalSteps);
    return Math.max(8, Math.min(96, Math.round((stepIndex / denom) * 100)));
  }, [mode, stepIndex, totalSteps]);

  const handleRegionPick = (regionKey: TehranRegionKey) => {
    const q = questionByKey.get('region');
    if (!q) return;
    const region = TEHRAN_REGIONS.find((r) => r.key === regionKey);
    const option = region ? q.options?.find((o) => o.text.trim() === region.label.trim()) : undefined;
    if (!option || !region) return;
    setAnswer(q.questionId, { selectedOptionId: option.id });
    const nq = questionByKey.get('neighborhood');
    if (nq) {
      const current = answers[nq.questionId]?.textResponse;
      if (current && !region.neighborhoods.includes(current)) {
        setAnswer(nq.questionId, { textResponse: '' });
        setNeighborhoodInput('');
      }
    }
    onRegionSelected?.(regionKey);
    try {
      track('tehran_region_selected', { regionKey, regionLabel: region.label, via: 'form' });
    } catch {
      /* noop */
    }
  };

  const handleNeighborhoodPick = (value: string) => {
    if (!neighborhoodQuestion) return;
    setAnswer(neighborhoodQuestion.questionId, { textResponse: value });
    setNeighborhoodInput(value);
    if (value.trim()) {
      try {
        track('tehran_neighborhood_selected', {
          regionKey: selectedRegion?.key ?? 'unknown',
          neighborhood: value.trim(),
        });
      } catch {
        /* noop */
      }
    }
  };

  const handleInjectionTypePick = (typeKey: string) => {
    const q = questionByKey.get('injection_type');
    const type = INJECTION_TYPES.find((t) => t.key === typeKey);
    const option = type ? q?.options?.find((o) => o.text.trim() === type.label.trim()) : undefined;
    if (!q || !option || !type) return;
    setAnswer(q.questionId, { selectedOptionId: option.id });
    try {
      track('injection_type_selected', { typeKey, typeLabel: type.label, via: 'form' });
    } catch {
      /* noop */
    }
  };

  const goNext = () => {
    if (!currentStep) return;
    const errs = currentErrors;
    if (Object.keys(errs).length > 0) {
      setFieldErrors((prev) => ({ ...prev, ...errs }));
      toast.error(Object.values(errs)[0] as string);
      return;
    }
    setFieldErrors({});
    if (stepIndex >= totalSteps - 1) {
      setMode('review');
      return;
    }
    setStepIndex((i) => Math.min(i + 1, totalSteps - 1));
  };

  const goBack = () => {
    if (mode === 'review') {
      setMode('question');
      setStepIndex(Math.max(0, totalSteps - 1));
      return;
    }
    setFieldErrors({});
    setStepIndex((i) => Math.max(0, i - 1));
  };

  const handleSubmit = async () => {
    if (!form || submitting) return;
    setSubmitting(true);
    setErrorMessage('');

    try {
      const answersValues = Object.values(answers).map((a) => {
        const q = sortedQuestions.find((item) => item.questionId === a.questionId);
        if (q?.questionKey === 'contact_mobile' && a.textResponse) {
          return { ...a, textResponse: normalizeDigits(a.textResponse) };
        }
        return a;
      });

      const signature = [
        selectedRegion?.key ?? '',
        neighborhoodQuestion ? answers[neighborhoodQuestion.questionId]?.textResponse ?? '' : '',
        questionByKey.get('injection_type') ? renderAnswerLabel(questionByKey.get('injection_type')!, answers[questionByKey.get('injection_type')!.questionId]) : '',
        (() => {
          const q = questionByKey.get('contact_mobile');
          return q ? normalizeDigits(answers[q.questionId]?.textResponse ?? '') : '';
        })(),
      ].join('|');

      if (typeof window !== 'undefined') {
        try {
          const raw = sessionStorage.getItem(DUPLICATE_KEY);
          if (raw) {
            const parsed = JSON.parse(raw) as { sig: string; at: number };
            if (parsed.sig === signature && Date.now() - parsed.at < DUPLICATE_WINDOW_MS) {
              toast.error('همین درخواست چند لحظه پیش ثبت شده است. برای ثبت درخواست جدید کمی بعد تلاش کنید.');
              setSubmitting(false);
              return;
            }
          }
        } catch {
          /* ignore */
        }
      }

      const sourceMetadata = {
        submittedAt: new Date().toISOString(),
        referrer: typeof document !== 'undefined' ? document.referrer : '',
        userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : '',
        timezone: typeof Intl !== 'undefined' ? Intl.DateTimeFormat().resolvedOptions().timeZone : undefined,
        landingPage: TEHRAN_INJECTION_LANDING_SOURCE,
      };

      try {
        track('tehran_injection_form_submitted', {
          formId: form.id,
          regionKey: selectedRegion?.key,
        });
      } catch {
        /* noop */
      }

      const result = await guestRequestsService.submit({
        formId: form.id,
        landingPage: TEHRAN_INJECTION_LANDING_SOURCE,
        sourceMetadataJson: JSON.stringify(sourceMetadata),
        summaryJson: JSON.stringify({
          formCode: form.code,
          landingPage: TEHRAN_INJECTION_LANDING_SOURCE,
          region: selectedRegion?.label,
          regionKey: selectedRegion?.key,
          neighborhood: neighborhoodQuestion ? answers[neighborhoodQuestion.questionId]?.textResponse : undefined,
        }),
        answers: answersValues,
      });

      try {
        track('tehran_injection_form_success', {
          formId: form.id,
          trackingCode: result.trackingCode,
          regionKey: selectedRegion?.key,
        });
      } catch {
        /* noop */
      }

      if (typeof window !== 'undefined') {
        try {
          sessionStorage.setItem(DUPLICATE_KEY, JSON.stringify({ sig: signature, at: Date.now() }));
        } catch {
          /* ignore */
        }
        localStorage.removeItem(DRAFT_KEY);
      }

      setTrackingCode(result.trackingCode);
      setMode('success');
    } catch (error: unknown) {
      const err = error as {
        response?: { data?: unknown; status?: number };
      };
      const serverData = err.response?.data;
      const serverObject =
        serverData && typeof serverData === 'object' ? (serverData as Record<string, unknown>) : null;
      const message =
        typeof serverData === 'string'
          ? serverData
          : typeof serverObject?.error === 'string'
            ? serverObject.error
            : typeof serverObject?.message === 'string'
              ? serverObject.message
              : 'ثبت درخواست انجام نشد. لطفاً دوباره تلاش کنید یا با پشتیبانی تماس بگیرید.';
      try {
        track('tehran_injection_form_error', {
          formId: form.id,
          errorMessage: message,
          statusCode: err.response?.status,
        });
      } catch {
        /* noop */
      }
      setErrorMessage(message);
      setMode('error');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className={cn('flex items-center justify-center gap-3 rounded-3xl border border-slate-100 bg-white py-14 shadow-sm', className)}>
        <Loader2 className="h-6 w-6 animate-spin text-teal-600" />
        <span className="text-sm font-bold text-slate-600">در حال آماده‌سازی فرم درخواست...</span>
      </div>
    );
  }

  if (!form) return null;

  const regionQuestion = questionByKey.get('region');
  const injectionQuestion = questionByKey.get('injection_type');

  return (
    <div className={cn('w-full max-w-2xl mx-auto', className)} dir="rtl">
      <div className="overflow-hidden rounded-[28px] border border-slate-200/70 bg-white shadow-[0_24px_70px_-25px_rgba(15,118,110,0.35)]">
        {/* Header + Progress */}
        <div className="relative overflow-hidden bg-gradient-to-br from-teal-700 via-teal-600 to-emerald-600 px-4 py-4 text-white sm:px-7 sm:py-5">
          <div className="pointer-events-none absolute -right-8 -top-10 h-36 w-36 rounded-full bg-white/10 blur-2xl" />
          <div className="pointer-events-none absolute -bottom-14 -left-8 h-44 w-44 rounded-full bg-emerald-300/20 blur-3xl" />
          <div className="relative">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2 text-[11px] font-black text-white/90">
                  <Syringe className="h-3.5 w-3.5" />
                  درخواست تزریقات در منزل تهران
                </div>
                <h3 className="mt-1 text-lg font-black leading-tight sm:text-xl">
                  {mode === 'question'
                    ? currentStep?.title
                    : mode === 'review'
                      ? 'بازبینی و ارسال درخواست'
                      : mode === 'success'
                        ? 'درخواست شما ثبت شد'
                        : 'مشکل در ثبت درخواست'}
                </h3>
                {mode === 'question' && currentStep?.hint && (
                  <p className="mt-1 text-[12px] leading-6 text-white/85">{currentStep.hint}</p>
                )}
              </div>
              <span className="hidden shrink-0 items-center gap-1 rounded-full border border-white/25 bg-white/15 px-2.5 py-1 text-[10.5px] font-black backdrop-blur sm:inline-flex">
                <Lock className="h-3 w-3" />
                بدون ثبت‌نام
              </span>
            </div>

            <div className="mt-3.5">
              <div className="mb-1.5 flex items-center justify-between text-[10.5px] font-bold">
                <span className="text-white/90">
                  {mode === 'question'
                    ? `مرحله ${stepIndex + 1} از ${Math.max(1, totalSteps)}`
                    : mode === 'review'
                      ? 'مرور نهایی'
                      : mode === 'success'
                        ? 'ثبت موفق'
                        : 'خطا'}
                </span>
                <span className="tabular-nums text-white/90">{progress}٪</span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/20">
                <motion.div
                  className="h-full rounded-full bg-gradient-to-l from-white via-amber-200 to-white"
                  initial={{ width: 0 }}
                  animate={{ width: `${progress}%` }}
                  transition={{ duration: 0.4, ease: 'easeOut' }}
                />
              </div>
            </div>
          </div>
        </div>

        <div className="px-4 pt-4 pb-4 sm:px-7 sm:pt-6 sm:pb-6">
          <AnimatePresence mode="wait">
            {mode === 'question' && currentStep && (
              <motion.div
                key={currentStep.key}
                initial={{ opacity: 0, x: 22 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -22 }}
                transition={{ duration: 0.22, ease: 'easeOut' }}
                className="space-y-4"
              >
                {currentStep.key === 'region' && regionQuestion && (
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    {TEHRAN_REGIONS.map((region) => {
                      const option = regionQuestion.options?.find((o) => o.text.trim() === region.label.trim());
                      const active = option ? answers[regionQuestion.questionId]?.selectedOptionId === option.id : false;
                      return (
                        <button
                          key={region.key}
                          type="button"
                          onClick={() => handleRegionPick(region.key)}
                          aria-pressed={active}
                          className={cn(
                            'flex items-center justify-between gap-3 rounded-2xl border-2 px-4 py-3.5 text-right transition-all min-h-[62px]',
                            active
                              ? 'border-teal-500 bg-gradient-to-br from-teal-50 to-emerald-50 shadow-[0_10px_30px_-14px_rgba(13,148,136,0.5)]'
                              : 'border-slate-200 bg-white hover:border-teal-300 hover:bg-teal-50/40',
                          )}
                        >
                          <span className="min-w-0">
                            <span className="block text-[15px] font-black text-slate-900">{region.label}</span>
                            <span className="mt-0.5 block truncate text-[11px] font-bold text-slate-500">{region.tagline}</span>
                          </span>
                          <span
                            className={cn(
                              'flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2',
                              active ? 'border-teal-500 bg-teal-500' : 'border-slate-300',
                            )}
                          >
                            {active && <CheckCircle2 className="h-4 w-4 text-white" strokeWidth={3} />}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}

                {currentStep.key === 'neighborhood' && neighborhoodQuestion && (
                  <div className="space-y-3">
                    <div className="flex flex-wrap gap-2">
                      {(selectedRegion?.neighborhoods ?? []).map((n) => {
                        const active = answers[neighborhoodQuestion.questionId]?.textResponse === n;
                        return (
                          <button
                            key={n}
                            type="button"
                            onClick={() => handleNeighborhoodPick(n)}
                            aria-pressed={active}
                            className={cn(
                              'rounded-full border px-3.5 py-2 text-[13px] font-black transition-all',
                              active
                                ? 'border-teal-500 bg-teal-600 text-white shadow-md shadow-teal-600/25'
                                : 'border-slate-200 bg-white text-slate-700 hover:border-teal-300 hover:bg-teal-50/50',
                            )}
                          >
                            {n}
                          </button>
                        );
                      })}
                    </div>
                    <div>
                      <label className="mb-1.5 block text-[12px] font-bold text-slate-600">
                        محله شما در فهرست نیست؟ نام آن را بنویسید
                      </label>
                      <input
                        type="text"
                        value={neighborhoodInput}
                        onChange={(event) => {
                          setNeighborhoodInput(event.target.value);
                          setAnswer(neighborhoodQuestion.questionId, { textResponse: event.target.value });
                        }}
                        onBlur={(event) => {
                          if (event.target.value.trim()) handleNeighborhoodPick(event.target.value.trim());
                        }}
                        placeholder="مثال: شهرک غرب"
                        className={cn(
                          'w-full rounded-2xl border px-4 py-3.5 text-[14px] font-bold text-slate-900 outline-none transition min-h-[50px]',
                          'focus:border-teal-500 focus:ring-2 focus:ring-teal-500/25',
                          fieldErrors[neighborhoodQuestion.questionId]
                            ? 'border-rose-400 bg-rose-50/40'
                            : 'border-slate-200 bg-white',
                        )}
                      />
                    </div>
                    {!selectedRegion && (
                      <p className="rounded-xl bg-amber-50 px-3 py-2 text-[11.5px] font-bold text-amber-700">
                        ابتدا در مرحله قبل منطقه تهران را انتخاب کنید تا محله‌های پیشنهادی نمایش داده شود.
                      </p>
                    )}
                  </div>
                )}

                {currentStep.key === 'service' && injectionQuestion && (
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    {INJECTION_TYPES.map((type) => {
                      const option = injectionQuestion.options?.find((o) => o.text.trim() === type.label.trim());
                      const active = option ? answers[injectionQuestion.questionId]?.selectedOptionId === option.id : false;
                      const Icon = ICON_BY_INJECTION_ICON[type.icon] ?? Syringe;
                      return (
                        <button
                          key={type.key}
                          type="button"
                          onClick={() => handleInjectionTypePick(type.key)}
                          aria-pressed={active}
                          className={cn(
                            'flex items-start gap-3 rounded-2xl border-2 px-3.5 py-3.5 text-right transition-all min-h-[70px]',
                            active
                              ? 'border-teal-500 bg-gradient-to-br from-teal-50 to-emerald-50 shadow-[0_10px_30px_-14px_rgba(13,148,136,0.5)]'
                              : 'border-slate-200 bg-white hover:border-teal-300 hover:bg-teal-50/40',
                          )}
                        >
                          <span
                            className={cn(
                              'flex h-9 w-9 shrink-0 items-center justify-center rounded-xl',
                              active ? 'bg-teal-600 text-white' : 'bg-teal-50 text-teal-600',
                            )}
                          >
                            <Icon className="h-4.5 w-4.5" />
                          </span>
                          <span className="min-w-0">
                            <span className="block text-[14px] font-black text-slate-900">{type.label}</span>
                            <span className="mt-0.5 block text-[11px] leading-5 text-slate-500">{type.description}</span>
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}

                {!['region', 'neighborhood', 'service'].includes(currentStep.key) &&
                  currentStep.questions.map((question) => (
                    <GenericField
                      key={question.questionId}
                      question={question}
                      answer={answers[question.questionId]}
                      error={fieldErrors[question.questionId] ?? null}
                      onChange={(next) => setAnswer(question.questionId, next)}
                    />
                  ))}
              </motion.div>
            )}

            {mode === 'review' && (
              <motion.div
                key="review"
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -14 }}
                transition={{ duration: 0.24 }}
                className="space-y-3.5"
              >
                <div className="flex items-start gap-3 rounded-2xl border border-emerald-100 bg-gradient-to-br from-emerald-50 to-teal-50 p-3.5">
                  <BadgeCheck className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
                  <div>
                    <div className="text-[14px] font-black text-slate-900">یک نگاه سریع به اطلاعات درخواست</div>
                    <div className="mt-1 text-[12px] leading-6 text-slate-600">
                      پس از ارسال، کارشناسان سالمندیار برای هماهنگی و بررسی شرایط با شما تماس می‌گیرند.
                    </div>
                  </div>
                </div>

                {steps.map((step) => (
                  <div key={step.key} className="overflow-hidden rounded-2xl border border-slate-100">
                    <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/70 px-4 py-2.5">
                      <div className="flex items-center gap-2">
                        <step.icon className="h-4 w-4 text-teal-600" />
                        <span className="text-[12.5px] font-black text-slate-700">{step.title}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setMode('question');
                          setStepIndex(step.index);
                        }}
                        className="text-[11px] font-black text-teal-600 hover:text-teal-700"
                      >
                        ویرایش
                      </button>
                    </div>
                    <div className="divide-y divide-slate-50">
                      {step.questions.map((q) => (
                        <div key={q.questionId} className="flex items-center justify-between gap-4 px-4 py-2.5">
                          <span className="text-[11.5px] font-bold text-slate-500">{q.question}</span>
                          <span className="text-[13px] font-black text-slate-900">{renderAnswerLabel(q, answers[q.questionId])}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}

                <p className="rounded-2xl bg-slate-50 px-3.5 py-2.5 text-[11.5px] leading-6 text-slate-500">
                  ثبت درخواست بدون نسخه به‌معنای تأیید انجام خدمت نیست؛ انجام تزریق تنها پس از بررسی شرایط و دستور پزشک امکان‌پذیر است.
                </p>
              </motion.div>
            )}

            {mode === 'success' && (
              <motion.div
                key="success"
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3 }}
                className="space-y-4 text-center"
              >
                <motion.div
                  initial={{ scale: 0.75 }}
                  animate={{ scale: 1 }}
                  transition={{ type: 'spring', stiffness: 190, damping: 14 }}
                  className="mx-auto flex h-16 w-16 items-center justify-center rounded-3xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-[0_16px_40px_-12px_rgba(16,185,129,0.6)]"
                >
                  <CheckCircle2 className="h-9 w-9" />
                </motion.div>
                <div className="space-y-1.5">
                  <div className="text-lg font-black text-slate-900">درخواست شما با موفقیت ثبت شد</div>
                  <p className="mx-auto max-w-md text-[13px] leading-7 text-slate-600">
                    کارشناسان سالمندیار برای بررسی محدوده، زمان و شرایط تزریق با شما تماس می‌گیرند.
                  </p>
                </div>
                <div className="mx-auto max-w-sm rounded-3xl border border-emerald-100 bg-gradient-to-br from-emerald-50 via-white to-teal-50 px-5 py-4">
                  <div className="text-[10.5px] font-black tracking-wider text-emerald-700">کد پیگیری</div>
                  <div className="mt-1.5 break-all text-2xl font-black tracking-[0.25em] text-slate-900 select-all">
                    {trackingCode || '—'}
                  </div>
                </div>
                <div className="flex flex-col-reverse items-stretch justify-center gap-2.5 sm:flex-row">
                  <Button
                    variant="outline"
                    size="lg"
                    className="rounded-2xl px-6 py-3.5 text-sm font-black"
                    onClick={() => onCompleted?.()}
                  >
                    بستن
                  </Button>
                  <a
                    href={`tel:${SUPPORT_PHONE_TEL}`}
                    onClick={() => {
                      try {
                        track('tehran_injection_call_clicked', { source: 'sticky_bar' });
                      } catch {
                        /* noop */
                      }
                    }}
                    className="inline-flex min-h-[50px] items-center justify-center gap-2 rounded-2xl bg-gradient-to-br from-teal-600 to-teal-500 px-6 py-3.5 text-sm font-black text-white shadow-lg shadow-teal-600/25"
                  >
                    <PhoneCall className="h-4 w-4" />
                    تماس با پشتیبانی
                  </a>
                </div>
              </motion.div>
            )}

            {mode === 'error' && (
              <motion.div key="error" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="space-y-4">
                <div className="rounded-2xl border border-rose-100 bg-rose-50/70 p-4">
                  <div className="flex items-center gap-2 text-[15px] font-black text-slate-900">
                    <XCircle className="h-5 w-5 text-rose-600" />
                    ثبت درخواست انجام نشد
                  </div>
                  <p className="mt-2 text-[13px] leading-7 text-slate-700">{errorMessage}</p>
                  <p className="mt-2 text-[12px] leading-6 text-slate-500">
                    می‌توانید دوباره تلاش کنید یا با شماره {SUPPORT_PHONE_DISPLAY} تماس بگیرید.
                  </p>
                </div>
                <div className="flex flex-col-reverse items-stretch justify-between gap-2.5 sm:flex-row">
                  <Button
                    variant="outline"
                    size="lg"
                    className="rounded-2xl px-5 py-3.5 text-sm font-black"
                    onClick={() => setMode('review')}
                  >
                    بازگشت و ویرایش
                  </Button>
                  <Button
                    size="lg"
                    onClick={handleSubmit}
                    disabled={submitting}
                    className="rounded-2xl px-6 py-3.5 text-sm font-black"
                  >
                    {submitting ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        در حال تلاش مجدد...
                      </>
                    ) : (
                      'تلاش مجدد برای ثبت'
                    )}
                  </Button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Action bar */}
        {mode === 'question' && (
          <div className="flex items-center justify-between gap-2.5 border-t border-slate-100 bg-slate-50/70 px-4 py-3 pb-[calc(env(safe-area-inset-bottom)+12px)] sm:px-7">
            <Button
              variant="outline"
              onClick={goBack}
              disabled={stepIndex === 0}
              className="flex-1 rounded-2xl px-3 py-3 text-sm font-black min-h-[48px] sm:flex-none sm:px-6"
            >
              <ChevronRight className="h-5 w-5" />
              قبل
            </Button>
            <Button
              onClick={goNext}
              disabled={!canGoNext}
              className="flex-[1.4] rounded-2xl bg-gradient-to-br from-teal-600 to-teal-500 px-4 py-3 text-sm font-black shadow-lg shadow-teal-600/25 hover:from-teal-700 hover:to-teal-600 min-h-[48px] sm:flex-none sm:px-8"
            >
              {stepIndex >= totalSteps - 1 ? 'مرور و ارسال' : 'ادامه'}
              <ChevronLeft className="h-5 w-5" />
            </Button>
          </div>
        )}

        {mode === 'review' && (
          <div className="flex flex-col-reverse items-stretch justify-between gap-2.5 border-t border-slate-100 bg-slate-50/70 px-4 py-3 pb-[calc(env(safe-area-inset-bottom)+12px)] sm:flex-row sm:items-center sm:px-7">
            <Button
              variant="ghost"
              size="lg"
              onClick={goBack}
              className="rounded-2xl px-5 py-3.5 text-sm font-black min-h-[48px]"
            >
              <ArrowRight className="h-5 w-5" />
              بازگشت به مراحل
            </Button>
            <Button
              size="lg"
              onClick={handleSubmit}
              disabled={submitting}
              className="rounded-2xl bg-gradient-to-br from-teal-600 via-teal-500 to-emerald-500 px-8 py-3.5 text-sm font-black shadow-xl shadow-teal-600/25 min-h-[50px]"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-5 w-5 animate-spin" />
                  در حال ثبت...
                </>
              ) : (
                <>
                  ثبت نهایی درخواست
                  <ArrowLeft className="h-5 w-5" />
                </>
              )}
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}

function GenericField({
  question,
  answer,
  error,
  onChange,
}: {
  question: Question;
  answer?: AssessmentAnswerDto;
  error: string | null;
  onChange: (value: Omit<AssessmentAnswerDto, 'questionId'>) => void;
}) {
  const type = normalizeType(question.type);
  const isMcq = type === QuestionType.MultipleChoice || (type === null && (question.options?.length ?? 0) > 0);
  const isLong = type === QuestionType.LongAnswer;
  const isMobile = question.questionKey === 'contact_mobile' || question.questionKey === 'contact_phone';

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2">
        <span className="text-[13.5px] font-black text-slate-800">{question.question}</span>
        {question.isRequired && <span className="text-[11px] font-black text-rose-500">* الزامی</span>}
      </div>

      {isMcq ? (
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {question.options.map((option) => {
            const active = answer?.selectedOptionId === option.id;
            return (
              <button
                key={option.id}
                type="button"
                onClick={() => onChange({ selectedOptionId: option.id })}
                aria-pressed={active}
                className={cn(
                  'rounded-2xl border-2 px-4 py-3 text-right text-[13.5px] font-black transition-all min-h-[50px]',
                  active
                    ? 'border-teal-500 bg-gradient-to-br from-teal-50 to-emerald-50 text-teal-800'
                    : 'border-slate-200 bg-white text-slate-700 hover:border-teal-300 hover:bg-teal-50/40',
                )}
              >
                {option.text}
              </button>
            );
          })}
        </div>
      ) : isLong ? (
        <textarea
          rows={3}
          value={answer?.textResponse ?? ''}
          placeholder={question.placeholder || 'توضیحات (اختیاری)'}
          onChange={(event) => onChange({ textResponse: event.target.value })}
          className={cn(
            'w-full resize-none rounded-2xl border px-4 py-3.5 text-[14px] font-bold text-slate-900 outline-none transition min-h-[96px]',
            'focus:border-teal-500 focus:ring-2 focus:ring-teal-500/25',
            error ? 'border-rose-400 bg-rose-50/40' : 'border-slate-200 bg-white',
          )}
        />
      ) : (
        <input
          type={isMobile ? 'tel' : 'text'}
          dir={isMobile ? 'ltr' : 'rtl'}
          inputMode={isMobile ? 'tel' : 'text'}
          value={answer?.textResponse ?? ''}
          placeholder={question.placeholder || ''}
          onChange={(event) => onChange({ textResponse: event.target.value })}
          className={cn(
            'w-full rounded-2xl border px-4 py-3.5 text-[14px] font-bold text-slate-900 outline-none transition min-h-[50px]',
            'focus:border-teal-500 focus:ring-2 focus:ring-teal-500/25',
            isMobile && 'text-left font-mono tracking-wider',
            error ? 'border-rose-400 bg-rose-50/40' : 'border-slate-200 bg-white',
          )}
        />
      )}

      {error && (
        <div className="flex items-start gap-2 rounded-xl bg-rose-50 px-3 py-2 text-[11.5px] font-bold text-rose-700">
          <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span className="leading-6">{error}</span>
        </div>
      )}
    </div>
  );
}
