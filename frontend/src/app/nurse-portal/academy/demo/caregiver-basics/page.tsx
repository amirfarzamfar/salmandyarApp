﻿"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  GraduationCap,
  Loader2,
  AlertCircle,
  ListChecks,
  Sparkles,
  FileText,
  Award,
  Beaker,
} from "lucide-react";
import { toast } from "react-hot-toast";
import { cn } from "@/lib/utils";
import CARE_GIVER_BASICS_SAMPLE from "@/data/samples/academy.caregiver-basics.sample";
import {
  extractTocFromBlocks,
  TrainingBlocksRenderer,
  type TocItem,
} from "@/components/academy/TrainingBlocksRenderer";
import {
  formatEstimatedDuration,
  formatPercent,
  formatShamsi,
  MandatoryKindClass,
  MandatoryKindLabel,
  ProgressStatusClass,
  ProgressStatusLabel,
  courseRoleLabel,
} from "@/lib/academy-display";
import type { MandatoryKind } from "@/types/academy";
import { TrainingProgressStatus } from "@/types/academy";

export default function NurseAcademyDemoCaregiverBasicsPage() {
  const router = useRouter();
  const demo = CARE_GIVER_BASICS_SAMPLE;
  const tocFull = useMemo<TocItem[]>(() => extractTocFromBlocks(demo.blocks), [demo]);

  // Prepend goals intro + Ch0 as first section
  const toc: TocItem[] = useMemo(
    () => [
      { key: "intro", title: "معرفی و اهداف دوره", level: 1 },
      ...tocFull,
      { key: "summary", title: "خلاصه و آمادگی برای آزمون", level: 1 },
    ],
    [tocFull],
  );

  const [activeKey, setActiveKey] = useState<string>("intro");
  const [progressPercent, setProgressPercent] = useState(0);
  const [effectiveStatus, setEffectiveStatus] = useState<TrainingProgressStatus>(TrainingProgressStatus.NotStarted);
  const [eligibleForExam, setEligibleForExam] = useState(false);
  const [saving, setSaving] = useState(false);
  const [started, setStarted] = useState(false);

  const mk = Number(demo.meta.mandatoryKind) as MandatoryKind;

  const markStarted = () => {
    setStarted(true);
    setEffectiveStatus(TrainingProgressStatus.InProgress);
    setProgressPercent(1);
    toast.success("آموزش دمو برای شما شروع شد (حالت تست)");
  };

  const handleChapterChange = (key: string, index: number, total: number) => {
    setActiveKey(key);
    const next = Math.max(
      progressPercent,
      Math.round((index / Math.max(1, total - 1)) * 100),
    );
    setProgressPercent(next);
    // Auto start on first navigation
    if (!started) {
      setStarted(true);
      setEffectiveStatus(TrainingProgressStatus.InProgress);
    }
  };

  const handleCompleteStudy = async () => {
    setSaving(true);
    await new Promise((r) => setTimeout(r, 800));
    setProgressPercent(100);
    setEffectiveStatus(TrainingProgressStatus.StudyCompleted);
    setEligibleForExam(true);
    setSaving(false);
    toast.success("مطالعه شما در حالت دمو تکمیل شد. آزمون از طریق پنل واقعی قابل ارزیابی است.");
  };

  return (
    <div className="space-y-5 px-4 md:px-0 pb-32 md:pb-14 max-w-7xl mx-auto">
      {/* Breadcrumb + Demo Chip */}
      <div className="flex flex-wrap items-center gap-2 pt-6">
        <Link
          href="/nurse-portal/academy"
          className="inline-flex items-center gap-2 h-10 px-3 rounded-2xl bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 text-sm font-bold text-gray-700 dark:text-gray-200"
        >
          <ChevronRight className="h-4 w-4 -scale-x-100" />
          بازگشت به لیست آموزش‌ها
        </Link>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-fuchsia-500/10 text-fuchsia-700 dark:text-fuchsia-300 ring-1 ring-fuchsia-500/20 px-3 py-1.5 text-[11px] font-black">
          <Beaker className="h-3.5 w-3.5" />
          حالت دمو / Sandbox — بدون نیاز به سرور
        </span>
        <div className="inline-flex items-center gap-2 rounded-full bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 px-3 py-1.5 text-xs font-bold text-gray-500 dark:text-gray-300 mr-auto">
          <Clock className="h-3.5 w-3.5" />
          <span>زمان تقریبی: {formatEstimatedDuration(demo.meta.estimatedDurationMinutes)}</span>
        </div>
      </div>

      {/* Header cover */}
      <section className="relative overflow-hidden rounded-[2rem] border border-gray-100 dark:border-gray-800 bg-white dark:bg-gray-900 shadow-soft-sm">
        <div className="grid gap-0 md:grid-cols-5">
          <div className="relative aspect-[16/9] md:aspect-auto md:min-h-[260px] bg-gray-100 dark:bg-gray-800 overflow-hidden">
            {demo.meta.coverImageUrl ? (
              <Image
                src={demo.meta.coverImageUrl}
                alt={demo.meta.title}
                fill
                sizes="(max-width: 768px) 100vw, 40vw"
                className="object-cover"
                priority
              />
            ) : (
              <div className="absolute inset-0 flex items-center justify-center text-gray-300 dark:text-gray-600">
                <BookOpen className="h-16 w-16" />
              </div>
            )}
          </div>
          <div className="md:col-span-3 p-5 md:p-7 flex flex-col gap-4">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={cn(
                  "inline-flex items-center rounded-full px-3 py-1 text-[11px] font-black",
                  MandatoryKindClass[mk],
                )}
              >
                {MandatoryKindLabel[mk]}
              </span>
              <span className="inline-flex items-center rounded-full bg-medical-50 dark:bg-medical-900/30 text-medical-700 dark:text-medical-300 px-3 py-1 text-[11px] font-black">
                {demo.meta.categoryName}
              </span>
              <span
                className={cn(
                  "rounded-full px-3 py-1 text-[11px] font-black",
                  ProgressStatusClass[effectiveStatus],
                )}
              >
                {ProgressStatusLabel[effectiveStatus]}
              </span>
              {demo.meta.allowedRoles?.length ? (
                <span className="inline-flex items-center rounded-full bg-sky-50 dark:bg-sky-900/30 text-sky-700 dark:text-sky-200 px-3 py-1 text-[11px] font-black">
                  {demo.meta.allowedRoles.slice(0, 3).map(courseRoleLabel).join("، ") ||
                    "همه نقش‌ها"}
                </span>
              ) : null}
            </div>

            <h1 className="text-2xl md:text-3xl font-black tracking-tight text-gray-900 dark:text-gray-100 leading-tight">
              {demo.meta.title}
            </h1>
            <p className="text-sm md:text-base text-gray-600 dark:text-gray-300 leading-relaxed">
              {demo.meta.shortDescription}
            </p>

            <div className="grid gap-3 sm:grid-cols-3 text-xs">
              {demo.meta.lastReviewedDate && (
                <InfoPill icon={FileText} label="آخرین بازبینی" value={formatShamsi(demo.meta.lastReviewedDate)} />
              )}
              {demo.meta.approvedBy && (
                <InfoPill icon={CheckCircle2} label="مسئول تأیید" value={demo.meta.approvedBy} />
              )}
              {demo.meta.scientificSource && (
                <InfoPill icon={ListChecks} label="منبع علمی" value={demo.meta.scientificSource} className="sm:col-span-2" />
              )}
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs font-bold text-gray-500 dark:text-gray-400">
                <span>پیشرفت مطالعه (حالت دمو)</span>
                <span>{formatPercent(progressPercent)}</span>
              </div>
              <div className="h-3 w-full rounded-full bg-gray-100 dark:bg-gray-800 overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-medical-400 to-medical-500 transition-all duration-500"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Scientific banner */}
      <section className="rounded-[1.75rem] border border-medical-100 dark:border-medical-900/40 bg-gradient-to-br from-medical-50 to-white dark:from-medical-950/30 dark:to-gray-900 p-5 md:p-6 shadow-soft-sm">
        <div className="flex items-start gap-3">
          <div className="h-11 w-11 shrink-0 rounded-2xl bg-medical-100 dark:bg-medical-900/40 text-medical-600 dark:text-medical-300 flex items-center justify-center ring-1 ring-medical-200">
            <CheckCircle2 className="h-6 w-6" />
          </div>
          <div className="flex-1 grid gap-2 sm:grid-cols-3 text-sm">
            {demo.meta.scientificSource && (
              <div>
                <div className="text-[11px] font-black text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                  منبع علمی
                </div>
                <div className="font-bold text-gray-800 dark:text-gray-100">
                  {demo.meta.scientificSource}
                </div>
              </div>
            )}
            {demo.meta.lastReviewedDate && (
              <div>
                <div className="text-[11px] font-black text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                  تاریخ بازبینی
                </div>
                <div className="font-bold text-gray-800 dark:text-gray-100">
                  {formatShamsi(demo.meta.lastReviewedDate)}
                </div>
              </div>
            )}
            {demo.meta.approvedBy && (
              <div>
                <div className="text-[11px] font-black text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                  مسئول تأیید
                </div>
                <div className="font-bold text-gray-800 dark:text-gray-100">{demo.meta.approvedBy}</div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Layout */}
      <div className="grid gap-5 lg:grid-cols-[280px,minmax(0,1fr)]">
        {/* TOC */}
        <aside className="rounded-[1.75rem] border border-gray-100 dark:border-gray-800 bg-white dark:bg-gray-900 p-4 md:p-5 shadow-soft-sm self-start lg:sticky lg:top-4">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2 text-medical-600 dark:text-medical-400 text-sm font-black">
              <ListChecks className="h-4 w-4" />
              <span>فهرست مطالب</span>
            </div>
            <span className="text-[11px] font-black text-gray-400">{toc.length} بخش</span>
          </div>
          <nav aria-label="فهرست مطالب" className="space-y-1.5 max-h-[75vh] overflow-y-auto pr-1">
            {toc.map((t, i) => {
              const active = activeKey === t.key;
              return (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => handleChapterChange(t.key, i, toc.length)}
                  className={cn(
                    "w-full text-right flex items-center gap-2 rounded-2xl px-3 py-2.5 text-sm font-bold transition-all",
                    t.level > 1 ? "pr-8" : "",
                    t.level === 3 ? "pr-12 text-[13px]" : "",
                    active
                      ? "bg-medical-50 dark:bg-medical-900/30 text-medical-700 dark:text-medical-200 ring-1 ring-medical-200"
                      : "text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800",
                  )}
                >
                  <span
                    className={cn(
                      "h-6 w-6 shrink-0 inline-flex items-center justify-center rounded-full text-[11px] font-black",
                      active
                        ? "bg-medical-500 text-white"
                        : "bg-gray-100 dark:bg-gray-800 text-gray-500 dark:text-gray-300",
                    )}
                  >
                    {i + 1}
                  </span>
                  <span className="truncate">{t.title}</span>
                </button>
              );
            })}
          </nav>

          <div className="mt-5 pt-4 border-t border-gray-100 dark:border-gray-800 space-y-2 text-xs text-gray-500 dark:text-gray-400">
            <div className="flex items-center justify-between">
              <span>آزمون مرتبط:</span>
              <span className="font-bold text-gray-700 dark:text-gray-200">
                {demo.meta.assessmentFormId ? "دارد (در پنل واقعی)" : "ندارد (دمو)"}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span>حدنصاب قبولی:</span>
              <span className="font-bold text-emerald-600 dark:text-emerald-400">
                {demo.meta.passingThresholdPercent}٪
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span>دفعات مجاز آزمون:</span>
              <span className="font-bold text-gray-700 dark:text-gray-200">
                {demo.meta.maxExamAttempts} بار
              </span>
            </div>
          </div>
        </aside>

        {/* Content Reader */}
        <section className="rounded-[1.75rem] border border-gray-100 dark:border-gray-800 bg-white dark:bg-gray-900 p-5 md:p-7 shadow-soft-sm">
          <div className="mb-6">
            <h2 className="text-xl md:text-2xl font-black text-gray-900 dark:text-gray-100">
              {toc.find((x) => x.key === activeKey)?.title ?? demo.meta.title}
            </h2>
            <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
              بخش فعلی را مطالعه کنید؛ پیشرفت شما در این دمو به‌صورت محلی ذخیره می‌شود.
            </p>
          </div>

          {activeKey === "intro" ? (
            <IntroSection demo={demo} />
          ) : activeKey === "summary" ? (
            <SummarySection
              demo={demo}
              effectiveStatus={effectiveStatus}
              onComplete={handleCompleteStudy}
              saving={saving}
              eligibleForExam={eligibleForExam}
              started={started}
            />
          ) : (
            <ActiveSectionByToc
              blocks={demo.blocks}
              activeToc={toc.find((t) => t.key === activeKey)}
              nextToc={toc[toc.findIndex((t) => t.key === activeKey) + 1]}
            />
          )}

          {!started && (
            <div className="mt-8 rounded-3xl border border-amber-200 bg-gradient-to-br from-amber-50 to-white dark:from-amber-950/30 dark:to-gray-900 dark:border-amber-900/50 p-4 md:p-5 flex items-start gap-3">
              <Sparkles className="h-6 w-6 text-amber-500 shrink-0 mt-0.5" />
              <div>
                <div className="font-black text-amber-900 dark:text-amber-100">
                  برای ردیابی بهتر مطالعه
                </div>
                <p className="mt-0.5 text-sm text-amber-800/80 dark:text-amber-200/80">
                  برای فعال شدن ثبت پیشرفت و در نهایت تکمیل مطالعه، دکمه شروع زیر را بزنید.
                </p>
                <button
                  type="button"
                  onClick={markStarted}
                  className="mt-3 h-10 px-4 inline-flex items-center gap-2 rounded-2xl bg-amber-500 hover:bg-amber-600 text-white font-bold shadow-soft-sm"
                >
                  <BookOpen className="h-4 w-4" />
                  شروع مطالعه
                </button>
              </div>
            </div>
          )}

          <nav className="mt-10 pt-6 border-t border-gray-100 dark:border-gray-800 flex items-center justify-between gap-3 flex-wrap">
            <button
              type="button"
              onClick={() => {
                const idx = toc.findIndex((x) => x.key === activeKey);
                const next = Math.max(0, idx - 1);
                handleChapterChange(toc[next].key, next, toc.length);
                const el = document.getElementById(toc[next].key);
                if (el) el.scrollIntoView({ block: "start", behavior: "smooth" });
              }}
              disabled={activeKey === toc[0]?.key}
              className="h-11 px-4 inline-flex items-center gap-2 rounded-2xl bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-200 text-sm font-bold disabled:opacity-50"
            >
              <ChevronRight className="h-4 w-4" />
              قبلی
            </button>

            {effectiveStatus !== 2 && effectiveStatus !== 3 && activeKey === "summary" && (
              <button
                type="button"
                onClick={handleCompleteStudy}
                disabled={saving}
                className="h-11 px-5 inline-flex items-center gap-2 rounded-2xl bg-medical-500 hover:bg-medical-600 text-white font-bold shadow-soft-md disabled:opacity-60"
              >
                {saving ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    در حال ثبت...
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="h-4 w-4" />
                    تکمیل مطالعه (دمو)
                  </>
                )}
              </button>
            )}

            {effectiveStatus === TrainingProgressStatus.StudyCompleted && demo.meta.assessmentFormId && eligibleForExam ? (
              <Link
                href={`/nurse-portal/academy/${demo.meta.id}/exam`}
                className="h-11 px-5 inline-flex items-center gap-2 rounded-2xl bg-emerald-500 hover:bg-emerald-600 text-white font-bold shadow-soft-md"
              >
                <GraduationCap className="h-4 w-4" />
                رفتن به آزمون دوره
              </Link>
            ) : effectiveStatus === TrainingProgressStatus.StudyCompleted ? (
              <div className="h-11 px-5 inline-flex items-center gap-2 rounded-2xl bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300 font-bold ring-1 ring-emerald-500/20">
                <CheckCircle2 className="h-4 w-4" />
                مطالعه تکمیل شد (دمو — آزمون در پنل واقعی)
              </div>
            ) : null}

            {effectiveStatus === TrainingProgressStatus.ExamPassed && (
              <Link
                href={`/nurse-portal/academy/${demo.meta.id}/certificate`}
                className="h-11 px-5 inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-500 hover:to-amber-600 text-white font-black shadow-soft-md"
              >
                <Award className="h-4 w-4" />
                مشاهده گواهی دوره
              </Link>
            )}

            <button
              type="button"
              onClick={() => {
                const idx = toc.findIndex((x) => x.key === activeKey);
                const next = Math.min(toc.length - 1, idx + 1);
                handleChapterChange(toc[next].key, next, toc.length);
                const el = document.getElementById(toc[next].key);
                if (el) el.scrollIntoView({ block: "start", behavior: "smooth" });
              }}
              disabled={activeKey === toc[toc.length - 1]?.key}
              className="h-11 px-4 inline-flex items-center gap-2 rounded-2xl bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-200 text-sm font-bold disabled:opacity-50"
            >
              بعدی
              <ChevronLeft className="h-4 w-4" />
            </button>
          </nav>
        </section>
      </div>

      {/* Sticky bottom bar: status */}
      <StickyDemoStatus
        hasExam={!!demo.meta.assessmentFormId}
        effectiveStatus={effectiveStatus}
        eligibleForExam={eligibleForExam}
        progressPercent={progressPercent}
        onStart={markStarted}
      />
    </div>
  );
}

function InfoPill({
  icon: Icon,
  label,
  value,
  className,
}: {
  icon: typeof Clock;
  label: string;
  value: string;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "rounded-2xl bg-gray-50 dark:bg-gray-800/80 px-3 py-2.5 border border-gray-100 dark:border-gray-800",
        className,
      )}
    >
      <div className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-widest text-gray-400 dark:text-gray-500">
        <Icon className="h-3.5 w-3.5" />
        <span>{label}</span>
      </div>
      <div className="mt-0.5 text-xs font-bold text-gray-800 dark:text-gray-100 truncate">
        {value}
      </div>
    </div>
  );
}

function IntroSection({ demo }: { demo: typeof CARE_GIVER_BASICS_SAMPLE }) {
  const firstCallout = demo.blocks.find((b) => b.id === "b_disclaimer")!;
  const goalsList = demo.blocks.find((b) => b.id === "b_goals_list")!;
  return (
    <div className="space-y-8">
      <TrainingBlocksRenderer blocks={[firstCallout]} />
      <div className="border-t border-gray-100 dark:border-gray-800 pt-8 space-y-6">
        <h3 className="text-2xl font-black text-gray-900 dark:text-gray-100 flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-full bg-medical-500" />
          اهداف این دوره آموزشی
        </h3>
        <p className="text-base leading-8 text-gray-700 dark:text-gray-200">
          این دوره با هدف ایجاد دانش پایه و مهارت رفتاری لازم برای مراقبان، کمک‌پرستاران و
          پرستاران شاغل در بخش مراقبت در منزل و خدمات سنتی سالمندیار طراحی شده است. پس از
          گذراندن ۱۸ فصل و شرکت در آزمون پایانی، شرکت‌کننده باید موارد زیر را در حدود صلاحیت
          و شرح وظایف خود ایفا نماید:
        </p>
        <TrainingBlocksRenderer blocks={[goalsList]} />
      </div>
      <div className="rounded-3xl bg-gradient-to-br from-fuchsia-500/10 to-medical-500/10 ring-1 ring-fuchsia-500/20 dark:ring-fuchsia-500/10 p-5 md:p-6">
        <div className="flex items-start gap-3">
          <div className="h-11 w-11 shrink-0 rounded-2xl bg-fuchsia-500/20 text-fuchsia-600 dark:text-fuchsia-300 flex items-center justify-center ring-1 ring-fuchsia-500/30">
            <Beaker className="h-5 w-5" />
          </div>
          <div>
            <div className="font-black text-gray-900 dark:text-gray-100 text-lg">
              چالش تست ناوبری (تست دسترسی و UX)
            </div>
            <p className="mt-1 text-sm text-gray-700 dark:text-gray-200 leading-7">
              برای تست کیفیت رابط کاربری، چند سناریوی زیر را انجام دهید:
            </p>
            <ol className="mt-3 text-sm leading-7 text-gray-800 dark:text-gray-200 space-y-1 pr-3">
              <li>
                ۱. از منوی سمت راست روی هر بخش کلیک کنید؛ آیا نوار پیشرفت حرکت می‌کند؟
              </li>
              <li>
                ۲. دکمه‌های «قبلی» و «بعدی» را تست کنید؛ آیا به بخش درست می‌روید؟
              </li>
              <li>
                ۳. عرض پنجره را به موبایل (کمتر از ۷۶۸ پیکسل) کاهش دهید؛ آیا افقی اسکرول ناخواسته‌ای ایجاد می‌شود؟
              </li>
              <li>
                ۴. روی «شروع مطالعه» کلیک کنید و به انتهای بخش خلاصه بروید و روی «تکمیل مطالعه» بزنید.
              </li>
              <li>
                ۵. استایل Callout های Info / Warning / Success / Danger را بررسی کنید.
              </li>
            </ol>
          </div>
        </div>
      </div>
    </div>
  );
}

function ActiveSectionByToc({
  blocks,
  activeToc,
  nextToc,
}: {
  blocks: typeof CARE_GIVER_BASICS_SAMPLE["blocks"];
  activeToc: TocItem | undefined;
  nextToc: TocItem | undefined;
}) {
  if (!activeToc) return null;
  const startIdx = blocks.findIndex((b) => b.id === activeToc.key);
  if (startIdx < 0) {
    return (
      <div className="rounded-2xl bg-gray-50 dark:bg-gray-800/50 border border-gray-200 dark:border-gray-800 p-6 text-center text-gray-500">
        بخشی برای نمایش یافت نشد.
      </div>
    );
  }
  let endIdx = blocks.length;
  if (nextToc) {
    const nextIdx = blocks.findIndex((b) => b.id === nextToc.key);
    if (nextIdx >= 0 && nextIdx > startIdx) endIdx = nextIdx;
  }
  const slice = blocks.slice(startIdx, endIdx);
  return <TrainingBlocksRenderer blocks={slice} activeId={activeToc.key} />;
}

function SummarySection({
  demo,
  effectiveStatus,
  onComplete,
  saving,
  eligibleForExam,
  started,
}: {
  demo: typeof CARE_GIVER_BASICS_SAMPLE;
  effectiveStatus: number;
  onComplete: () => void;
  saving: boolean;
  eligibleForExam: boolean;
  started: boolean;
}) {
  return (
    <div className="space-y-6">
      <div className="rounded-3xl bg-gradient-to-br from-emerald-50 to-white dark:from-emerald-950/30 dark:to-gray-900 ring-1 ring-emerald-500/20 dark:ring-emerald-500/10 p-5 md:p-6 space-y-3">
        <div className="flex items-start gap-3">
          <div className="h-11 w-11 shrink-0 rounded-2xl bg-emerald-500 text-white flex items-center justify-center shadow-soft-sm">
            <CheckCircle2 className="h-6 w-6" />
          </div>
          <div className="flex-1">
            <h3 className="text-xl md:text-2xl font-black text-emerald-900 dark:text-emerald-100">
              پایان فصل‌های اصلی
            </h3>
            <p className="mt-1 text-sm md:text-base leading-8 text-emerald-900/80 dark:text-emerald-100/80">
              شما کلیه ۱۸ فصل اصلی دوره آموزش پایه مراقب سالمند را طی کردید. برای انتقال
              به مرحله «تکمیل مطالعه» و سپس شرکت در آزمون، از دکمه انتهای صفحه استفاده کنید.
            </p>
          </div>
        </div>
      </div>

      <div className="rounded-2xl border border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-gray-800/30 p-5 space-y-3">
        <h3 className="text-lg font-black text-gray-900 dark:text-gray-100">
          خلاصه‌ی درسنامه و ۵ نکته‌ی طلایی دوره
        </h3>
        <ol className="space-y-2 text-sm md:text-base leading-8 pr-3 text-gray-800 dark:text-gray-200 font-medium">
          <li>
            ۱. <b>کرامت و محرمانگی</b> پیش از هر اقدام مراقبتی دیگری است؛ اجازه‌خواهی و
            توضیح به سالمند، صلاحیت شما را بالاتر از سرعت عمل می‌رساند.
          </li>
          <li>
            ۲. <b>مرز صلاحیت</b> را همیشه رعایت کنید؛ اقدامات خارج از آموزش شما، حتی با
            نیت خیر، می‌تواند پیامدهای جبران‌ناپذیری داشته باشد.
          </li>
          <li>
            ۳. <b>گزارش‌نویسی دقیق و به‌موقع</b> جزئی از وظیفه شماست؛ حادثه‌ای که ثبت
            نشده، به معنی «اتفاق نیفتاده» در روند پیگیری قانونی و بالینی است.
          </li>
          <li>
            ۴. <b>ایمنی دارویی</b> حساس‌ترین حوزه است؛ در مورد مصرف دارو «احتمالاً» و «باید»
            و «من فکر می‌کنم» کافی نیست؛ فقط طبق برنامه کتبی و تأیید شده عمل کنید.
          </li>
          <li>
            ۵. <b>خود مراقب</b> نباید از سلامت و آمادگی خود غافل شود؛ یک مراقب خسته یا
            بیمار، خطا می‌کند. در صورت ناتوانی حتماً موضوع را گزارش دهید.
          </li>
        </ol>
      </div>

      <div className="rounded-2xl border border-indigo-200 dark:border-indigo-900/40 bg-gradient-to-br from-indigo-50 to-white dark:from-indigo-950/30 dark:to-gray-900 p-5 space-y-3">
        <div className="flex items-center gap-2 text-indigo-900 dark:text-indigo-100">
          <Award className="h-5 w-5 text-indigo-600 dark:text-indigo-300" />
          <h3 className="font-black text-lg">آزمون پایان دوره (توضیح حالت دمو)</h3>
        </div>
        <p className="text-sm leading-8 text-indigo-900/80 dark:text-indigo-100/80">
          در حالت واقعی آکادمی سالمندیار:
        </p>
        <ul className="list-none space-y-2 pr-3 text-sm md:text-base text-indigo-900 dark:text-indigo-100 leading-8">
          <li>
            ✔ پرسنل ابتدا باید مطالعه را به ۱۰۰٪ برساند و روی «تکمیل مطالعه» کلیک کند.
          </li>
          <li>
            ✔ در مرحله بعد، بررسی «واجبیت شرکت» از نظر دفعات مجاز و حد نصاب در سرور انجام می‌شود.
          </li>
          <li>
            ✔ سپس از طریق <code className="rounded bg-black/10 dark:bg-white/10 px-1.5 py-0.5">AssessmentTaker</code> به آزمون متصل (AssessmentForm فعلی) وارد می‌شوند.
          </li>
          <li>
            ✔ نمره و قبولی از روی ارسال آزمون‌ساز فعلی در سرور محاسبه می‌شود؛ نه به داده ارسالی از کلاینت.
          </li>
          <li>
            ✔ پس از قبولی، گواهی پایان دوره قابل دانلود و چاپ است.
          </li>
        </ul>
      </div>

      {effectiveStatus === TrainingProgressStatus.NotStarted && !started && (
        <div className="rounded-2xl border border-amber-200 dark:border-amber-900/50 bg-amber-50 dark:bg-amber-950/20 p-4 text-sm text-amber-900 dark:text-amber-100">
          ⚠️ برای فعال شدن دکمه «تکمیل مطالعه» ابتدا روی <b>شروع مطالعه</b> بالا کلیک کنید یا حداقل یک بار بین بخش‌ها جابجا شوید.
        </div>
      )}

      {effectiveStatus === TrainingProgressStatus.StudyCompleted && (
        <div className="rounded-2xl border border-emerald-200 dark:border-emerald-900/50 bg-emerald-50 dark:bg-emerald-950/30 p-4 text-sm text-emerald-900 dark:text-emerald-100 leading-7">
          ✅ در دمو، مطالعه شما با موفقیت به‌عنوان «تکمیل‌شده» ثبت شد.
          {demo.meta.assessmentFormId ? (
            <>
              {" "}
              اکنون می‌توانید از دکمه CTA پایین صفحه یا دکمه «رفتن به آزمون دوره» در نوار پایین، به سمت
              آزمون هدایت شوید (در محیط واقعی به AssessmentTaker متصل می‌شود).
            </>
          ) : (
            <>
              {" "}
              دوره واقعی شامل آزمون نیست، اما این نسخه برای اتصال به «فرم آزمون» در پنل ادمین، آماده
              و سازگار با ساختار فعلی AssessmentForm پروژه است.
            </>
          )}
        </div>
      )}
    </div>
  );
}

function StickyDemoStatus({
  hasExam,
  effectiveStatus,
  eligibleForExam,
  progressPercent,
  onStart,
}: {
  hasExam: boolean;
  effectiveStatus: number;
  eligibleForExam: boolean;
  progressPercent: number;
  onStart: () => void;
}) {
  const passed = effectiveStatus === TrainingProgressStatus.ExamPassed;
  const canExam = effectiveStatus === TrainingProgressStatus.StudyCompleted && eligibleForExam;
  const studyCompleted = effectiveStatus === TrainingProgressStatus.StudyCompleted;
  return (
    <div className="fixed bottom-4 md:bottom-6 right-4 left-4 md:right-6 md:left-auto md:w-[36rem] z-40 pointer-events-none">
      <div className="pointer-events-auto rounded-3xl border border-gray-100 dark:border-gray-800 bg-white/95 dark:bg-gray-900/95 backdrop-blur-xl shadow-soft-lg p-3 md:p-4 flex items-center gap-3">
        <div className="shrink-0 h-12 w-12 rounded-2xl bg-medical-50 dark:bg-medical-900/30 text-medical-600 dark:text-medical-300 flex items-center justify-center ring-1 ring-medical-200">
          {passed ? (
            <Award className="h-6 w-6" />
          ) : studyCompleted ? (
            <GraduationCap className="h-6 w-6" />
          ) : (
            <BookOpen className="h-6 w-6" />
          )}
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between text-[11px] font-black text-gray-400 dark:text-gray-500">
            <span>وضعیت دوره</span>
            <span className="text-medical-600 dark:text-medical-300">{progressPercent}٪</span>
          </div>
          <div className="text-sm font-black text-gray-900 dark:text-gray-100 truncate">
            {passed
              ? "تبریک! شما در آزمون قبول شدید"
              : canExam
              ? "آزمون دوره آماده ارزیابی شماست"
              : studyCompleted
              ? "مطالعه تکمیل شد — آزمون در محیط واقعی"
              : hasExam
              ? "ابتدا مطالعه را تکمیل کنید"
              : "مطالعه را ادامه دهید"}
          </div>
        </div>
        <div className="shrink-0">
          {passed ? (
            <Link
              href="/nurse-portal/academy"
              className="h-11 px-4 inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-amber-400 to-amber-500 text-white font-black shadow-soft-md hover:from-amber-500 hover:to-amber-600"
            >
              <Award className="h-4 w-4" />
              گواهی
            </Link>
          ) : canExam ? (
            <Link
              href="/nurse-portal/academy"
              className="h-11 px-4 inline-flex items-center gap-2 rounded-2xl bg-emerald-500 hover:bg-emerald-600 text-white font-bold shadow-soft-md"
            >
              <GraduationCap className="h-4 w-4" />
              آزمون
            </Link>
          ) : effectiveStatus === TrainingProgressStatus.NotStarted ? (
            <button
              onClick={onStart}
              className="h-11 px-4 inline-flex items-center gap-2 rounded-2xl bg-amber-500 hover:bg-amber-600 text-white font-bold shadow-soft-md"
            >
              <BookOpen className="h-4 w-4" />
              شروع
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
}

