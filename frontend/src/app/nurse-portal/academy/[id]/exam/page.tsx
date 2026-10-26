"use client";

import { useEffect, useMemo, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { academyService } from "@/services/academy.service";
import { assessmentService } from "@/services/assessment.service";
import {
  ExamEligibilityDto,
  TrainingDetail,
  TrainingExamAttemptDto,
  TrainingProgressStatus,
} from "@/types/academy";
import { AssessmentForm, SubmitAssessmentDto } from "@/types/assessment";
import AssessmentTaker from "@/components/assessments/AssessmentTaker";
import {
  AlertCircle,
  ArrowLeft,
  Award,
  CheckCircle2,
  Clock3,
  GraduationCap,
  Loader2,
  ShieldAlert,
  Trophy,
  XCircle,
} from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/Button";
import { toast } from "react-hot-toast";
import { getPanelNavigation } from "@/components/navigation/panel-navigation";
import { PageHeader } from "@/components/navigation/PageHeader";
import {
  ProgressStatusClass,
  ProgressStatusLabel,
  formatPercent,
  formatShamsi,
} from "@/lib/academy-display";
import { cn } from "@/lib/utils";

type Phase =
  | "loading-training"
  | "loading-eligibility"
  | "loading-form"
  | "ineligible"
  | "ready"
  | "submitting"
  | "result";

export default function AcademyExamPage() {
  const params = useParams();
  const router = useRouter();
  const nav = useMemo(
    () => getPanelNavigation("nurse", `/nurse-portal/academy/${params.id}`),
    [params.id],
  );
  const trainingId = Number(params.id);

  const [phase, setPhase] = useState<Phase>("loading-training");
  const [error, setError] = useState<string | null>(null);
  const [training, setTraining] = useState<TrainingDetail | null>(null);
  const [eligibility, setEligibility] = useState<ExamEligibilityDto | null>(null);
  const [form, setForm] = useState<AssessmentForm | null>(null);
  const [attemptResult, setAttemptResult] = useState<TrainingExamAttemptDto | null>(null);

  useEffect(() => {
    if (!trainingId || Number.isNaN(trainingId)) return;
    loadTraining();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trainingId]);

  const loadTraining = async () => {
    setPhase("loading-training");
    setError(null);
    try {
      const data = await academyService.getMyTrainingDetail(trainingId);
      setTraining(data);
      await loadEligibility();
    } catch (e: any) {
      console.error(e);
      setError(e?.response?.data?.message || "خطا در بارگذاری آموزش");
    }
  };

  const loadEligibility = async () => {
    setPhase("loading-eligibility");
    try {
      const elig = await academyService.getExamEligibility(trainingId);
      setEligibility(elig);
      if (!elig.isEligible) {
        setPhase("ineligible");
        return;
      }
      if (elig.assessmentFormId) {
        await loadAssessmentForm(elig.assessmentFormId);
      } else {
        setError("این آموزش آزمون مرتبط ندارد.");
        setPhase("ineligible");
      }
    } catch (e: any) {
      console.error(e);
      setError(e?.response?.data?.message || "خطا در بررسی واجد شرایط بودن");
      setPhase("ineligible");
    }
  };

  const loadAssessmentForm = async (formId: number) => {
    setPhase("loading-form");
    try {
      const frm = await assessmentService.getFormById(formId);
      setForm(frm);
      setPhase("ready");
    } catch (e: any) {
      console.error(e);
      setError(e?.response?.data?.message || "خطا در بارگذاری فرم آزمون");
      setPhase("ineligible");
    }
  };

  const handleSubmit = async (dto: SubmitAssessmentDto) => {
    setPhase("submitting");
    try {
      const result = await academyService.submitExamForTraining(trainingId, dto);
      setAttemptResult(result);
      setPhase("result");
      if (result.isPassed) {
        toast.success("تبریک شما قبول شدید");
      } else {
        toast.error("متاسفانه مردود شدید");
      }
    } catch (e: any) {
      console.error(e);
      const msg = e?.response?.data?.message || "خطا در ثبت آزمون";
      toast.error(msg);
      setError(msg);
      setPhase("ready");
    }
  };

  const trainingTitle = training?.title || "آموزش";
  const passed = attemptResult?.isPassed;

  return (
    <div className="container mx-auto p-4 md:p-8 space-y-6 max-w-4xl">
      <PageHeader
        title={`آزمون: ${trainingTitle}`}
        description={
          phase === "result"
            ? "نتیجه آزمون ثبت شد"
            : "پاسخ‌های شما به‌صورت امن در سرور ارزیابی می‌شود."
        }
        backHref={`/nurse-portal/academy/${params.id}`}
        backLabel="بازگشت به آموزش"
        breadcrumbs={nav.breadcrumbs}
      />

      {/* Loading */}
      {(phase === "loading-training" ||
        phase === "loading-eligibility" ||
        phase === "loading-form") && (
        <div className="flex flex-col items-center justify-center py-24 gap-4 bg-white dark:bg-gray-900 rounded-3xl border border-gray-100 dark:border-gray-800">
          <Loader2 className="animate-spin h-10 w-10 text-teal-600" />
          <p className="text-gray-500 font-medium">
            {phase === "loading-training" && "در حال بارگذاری اطلاعات آموزش..."}
            {phase === "loading-eligibility" && "در حال بررسی واجد شرایط بودن..."}
            {phase === "loading-form" && "در حال بارگذاری فرم آزمون..."}
          </p>
        </div>
      )}

      {/* Ineligible / Error */}
      {(phase === "ineligible" || error) && (
        <div className="bg-white dark:bg-gray-900 rounded-3xl border border-gray-100 dark:border-gray-800 p-8 md:p-10">
          <div className="max-w-xl mx-auto text-center space-y-6">
            <div className="mx-auto w-20 h-20 rounded-full bg-rose-50 dark:bg-rose-950/30 text-rose-600 flex items-center justify-center">
              <ShieldAlert size={40} strokeWidth={1.6} />
            </div>
            <div className="space-y-2">
              <h2 className="text-2xl font-black text-gray-900 dark:text-white">
                {error ? "خطا" : "مجاز به شرکت نیستید"}
              </h2>
              <p className="text-gray-500 leading-8">
                {eligibility?.reason ||
                  error ||
                  "لطفاً ابتدا مطالعه آموزش را تکمیل کنید و سپس برای آزمون اقدام فرمایید."}
              </p>
            </div>

            {/* Eligibility Info */}
            {eligibility && (
              <div className="grid grid-cols-2 gap-3 text-right">
                <InfoChip
                  icon={<GraduationCap size={16} />}
                  label="آزمون مرتبط"
                  value={eligibility.hasExam ? "دارد" : "ندارد"}
                />
                <InfoChip
                  icon={<BookOpenCustom />}
                  label="وضعیت مطالعه"
                  value={eligibility.studyCompleted ? "تکمیل شده" : "تکمیل نشده"}
                />
                <InfoChip
                  icon={<Clock3 size={16} />}
                  label="دفعات استفاده شده"
                  value={String(eligibility.attemptsUsed ?? 0)}
                />
                <InfoChip
                  icon={<Award size={16} />}
                  label="حداکثر دفعات مجاز"
                  value={String(eligibility.maxAttempts ?? "نامحدود")}
                />
              </div>
            )}

            <div className="flex flex-col sm:flex-row gap-3 justify-center pt-2">
              <Link href={`/nurse-portal/academy/${params.id}`} className="flex-1 sm:flex-none">
                <Button className="w-full sm:w-52 h-11 rounded-xl bg-gray-900 hover:bg-gray-800 dark:bg-white dark:text-gray-900">
                  <ArrowLeft className="mr-2 w-4 h-4" />
                  بازگشت به آموزش
                </Button>
              </Link>
              <Link href="/nurse-portal/academy" className="flex-1 sm:flex-none">
                <Button variant="ghost" className="w-full sm:w-52 h-11 rounded-xl">
                  لیست آموزش‌ها
                </Button>
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* AssessmentTaker */}
      {(phase === "ready" || phase === "submitting") && form && (
        <div className="bg-white dark:bg-gray-900 rounded-3xl border border-gray-100 dark:border-gray-800 p-4 md:p-6 shadow-xl shadow-teal-500/5">
          <div className="hidden md:flex md:items-center justify-between mb-6 px-2">
            <div className="flex items-center gap-3">
              <div className="p-3 rounded-2xl bg-teal-50 dark:bg-teal-900/20 text-teal-600 dark:text-teal-300">
                <GraduationCap size={24} />
              </div>
              <div>
                <h3 className="font-black text-lg text-gray-900 dark:text-white">
                  {form.title}
                </h3>
                <p className="text-gray-500 text-sm">{form.description || ""}</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <BadgeInfo
                label="سوالات"
                value={String(form.questions?.length ?? 0)}
              />
              {training?.passingThresholdPercent != null && (
                <BadgeInfo
                  label="حدنصاب قبولی"
                  value={formatPercent(training.passingThresholdPercent)}
                />
              )}
            </div>
          </div>
          <AssessmentTaker
            form={form}
            onSubmit={handleSubmit}
            loading={phase === "submitting"}
          />
        </div>
      )}

      {/* Submitting Overlay */}
      {phase === "submitting" && (
        <div className="fixed inset-0 z-[60] bg-black/40 backdrop-blur-sm flex items-center justify-center p-6">
          <div className="bg-white dark:bg-gray-900 rounded-3xl p-8 md:p-10 max-w-md w-full border border-gray-100 dark:border-gray-800 shadow-2xl text-center space-y-5">
            <div className="mx-auto w-16 h-16 rounded-full bg-teal-50 dark:bg-teal-900/20 text-teal-600 flex items-center justify-center">
              <Loader2 className="animate-spin" size={30} />
            </div>
            <div className="space-y-2">
              <h3 className="text-xl font-black text-gray-900 dark:text-white">
                در حال تصحیح آزمون...
              </h3>
              <p className="text-gray-500 leading-8">
                پاسخ‌های شما در حال محاسبه نمره و ثبت در دیتابیس است. لطفاً منتظر بمانید.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Result */}
      {phase === "result" && attemptResult && (
        <div className="space-y-6">
          <div
            className={cn(
              "relative overflow-hidden rounded-3xl border p-8 md:p-10",
              passed
                ? "bg-gradient-to-br from-emerald-50 to-teal-50 dark:from-emerald-950/40 dark:to-teal-950/40 border-emerald-200 dark:border-emerald-900/60"
                : "bg-gradient-to-br from-rose-50 to-amber-50 dark:from-rose-950/30 dark:to-amber-950/30 border-rose-200 dark:border-rose-900/60",
            )}
          >
            <div className="relative z-10 max-w-2xl mx-auto text-center space-y-6">
              <div
                className={cn(
                  "mx-auto w-24 h-24 rounded-full flex items-center justify-center ring-8",
                  passed
                    ? "bg-white text-emerald-600 ring-emerald-100 dark:bg-emerald-900/40 dark:text-emerald-200 dark:ring-emerald-900/60"
                    : "bg-white text-rose-600 ring-rose-100 dark:bg-rose-900/40 dark:text-rose-200 dark:ring-rose-900/60",
                )}
              >
                {passed ? (
                  <Trophy size={44} strokeWidth={1.6} />
                ) : (
                  <XCircle size={44} strokeWidth={1.6} />
                )}
              </div>

              <div className="space-y-2">
                <h2 className="text-3xl md:text-4xl font-black tracking-tight text-gray-900 dark:text-white">
                  {passed ? "تبریک! آزمون را قبول شدید" : "آزمون رد شد"}
                </h2>
                <p className="text-gray-600 dark:text-gray-300 text-lg leading-9">
                  {passed
                    ? "می‌توانید گواهی پایان دوره را مشاهده، چاپ یا دانلود کنید."
                    : "نمره شما کمتر از حدنصاب تعیین‌شده بود. با مدیر سیستم برای شرکت مجدد هماهنگ شوید."}
                </p>
              </div>

              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <StatCard
                  label="نمره"
                  value={formatPercent(attemptResult.score)}
                  tone={passed ? "emerald" : "rose"}
                />
                <StatCard
                  label="حدنصاب"
                  value={formatPercent(attemptResult.passingThreshold)}
                  tone="gray"
                />
                <StatCard
                  label="شماره تلاش"
                  value={String(attemptResult.attemptNumber)}
                  tone="gray"
                />
                <StatCard
                  label="تاریخ"
                  value={formatShamsi(attemptResult.attemptedAt)}
                  tone="gray"
                  compact
                />
              </div>

              {/* Status pill */}
              <div className="flex items-center justify-center gap-2">
                <span
                  className={cn(
                    "inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-sm font-black",
                    ProgressStatusClass[
                      passed
                        ? TrainingProgressStatus.ExamPassed
                        : TrainingProgressStatus.ExamFailed
                    ],
                  )}
                >
                  {passed ? (
                    <CheckCircle2 size={16} />
                  ) : (
                    <AlertCircle size={16} />
                  )}
                  {ProgressStatusLabel[
                    passed
                      ? TrainingProgressStatus.ExamPassed
                      : TrainingProgressStatus.ExamFailed
                  ]}
                </span>
              </div>

              {/* Actions */}
              <div className="flex flex-col md:flex-row gap-3 justify-center pt-2">
                {passed && (
                  <Link
                    href={`/nurse-portal/academy/${params.id}/certificate`}
                    className="flex-1 md:flex-none"
                  >
                    <Button className="w-full md:w-60 h-12 rounded-2xl bg-emerald-600 hover:bg-emerald-700 shadow-lg shadow-emerald-500/20 text-white">
                      <Award className="mr-2 w-5 h-5" />
                      مشاهده گواهی دوره
                    </Button>
                  </Link>
                )}
                <Link
                  href={`/nurse-portal/academy/${params.id}`}
                  className="flex-1 md:flex-none"
                >
                  <Button className="w-full md:w-52 h-12 rounded-2xl bg-gray-900 hover:bg-gray-800 dark:bg-white dark:text-gray-900">
                    بازگشت به جزئیات آموزش
                  </Button>
                </Link>
                <Link href="/nurse-portal/academy" className="flex-1 md:flex-none">
                  <Button variant="ghost" className="w-full md:w-52 h-12 rounded-2xl">
                    <ArrowLeft className="mr-2 w-4 h-4" />
                    لیست آموزش‌ها
                  </Button>
                </Link>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function BadgeInfo({ label, value }: { label: string; value: string }) {
  return (
    <div className="px-3 py-1.5 rounded-xl bg-gray-50 dark:bg-gray-800/60 border border-gray-100 dark:border-gray-700/60 text-sm">
      <span className="text-gray-400 ml-2">{label}:</span>
      <span className="font-bold text-gray-800 dark:text-gray-200">{value}</span>
    </div>
  );
}

function InfoChip({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
}) {
  return (
    <div className="rounded-2xl border border-gray-100 dark:border-gray-800 bg-gray-50 dark:bg-gray-900/50 px-4 py-3 space-y-1 text-right">
      <div className="flex items-center gap-1.5 text-gray-400 text-xs">
        {icon}
        <span>{label}</span>
      </div>
      <div className="text-base font-black text-gray-900 dark:text-white">{value}</div>
    </div>
  );
}

function StatCard({
  label,
  value,
  tone,
  compact,
}: {
  label: string;
  value: string;
  tone: "emerald" | "rose" | "gray";
  compact?: boolean;
}) {
  const toneCls = {
    emerald:
      "bg-white/80 dark:bg-emerald-900/20 text-emerald-700 dark:text-emerald-200 border-emerald-100 dark:border-emerald-900/60",
    rose:
      "bg-white/80 dark:bg-rose-900/20 text-rose-700 dark:text-rose-200 border-rose-100 dark:border-rose-900/60",
    gray:
      "bg-white/80 dark:bg-gray-900/40 text-gray-700 dark:text-gray-200 border-gray-100 dark:border-gray-800/80",
  }[tone];
  return (
    <div
      className={cn(
        "rounded-2xl border p-4 space-y-1",
        toneCls,
        compact ? "text-xs" : "text-sm",
      )}
    >
      <div className="text-[11px] font-bold opacity-80">{label}</div>
      <div
        className={cn(
          "font-black text-gray-900 dark:text-white",
          compact ? "text-sm" : "text-xl",
        )}
      >
        {value}
      </div>
    </div>
  );
}

function BookOpenCustom() {
  return <GraduationCap size={16} />;
}
