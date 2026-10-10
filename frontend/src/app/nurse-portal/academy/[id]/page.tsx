"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useParams } from "next/navigation";
import {
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  GraduationCap,
  Loader2,
  AlertCircle,
  ListChecks,
  PlayCircle,
  Sparkles,
  FileText,
  Award,
  X,
  RotateCcw,
} from "lucide-react";
import { toast } from "react-hot-toast";
import { cn } from "@/lib/utils";
import { academyService } from "@/services/academy.service";
import type {
  CompleteStudyResultDto,
  ExamEligibilityDto,
  TrainingDetail,
  TrainingProgressStatus,
  UpdateProgressDto,
  UserProgressDashboardSummary,
} from "@/types/academy";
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
import TrainingBlocksRenderer, {
  extractTocFromBlocks,
  type TrainingContentBlock,
} from "@/components/academy/TrainingBlocksRenderer";

type TocItem = {
  key: string;
  title: string;
  level: number;
};

const EMPTY_TOC: TocItem[] = [
  { key: "intro", title: "مقدمه و اهداف دوره", level: 1 },
  { key: "content", title: "مطالب اصلی دوره", level: 1 },
  { key: "summary", title: "خلاصه و نکات کلیدی", level: 1 },
  { key: "questions", title: "پرسش‌های متداول", level: 1 },
];

export default function NurseAcademyDetailPage() {
  const params = useParams();
  const id = Number(params?.id);
  const [detail, setDetail] = useState<TrainingDetail | null>(null);
  const [dash, setDash] = useState<UserProgressDashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [activeKey, setActiveKey] = useState<string>("intro");
  const [progressPercent, setProgressPercent] = useState(0);
  const [examEligibility, setExamEligibility] = useState<ExamEligibilityDto | null>(null);
  const [tocOpen, setTocOpen] = useState(false);
  const [studyCompleted, setStudyCompleted] = useState(false);
  const [forcedStatus, setForcedStatus] = useState<TrainingProgressStatus | null>(null);
  const contentRef = useRef<HTMLDivElement | null>(null);
  const isScrollingProgrammatically = useRef(false);

  const progressItem = useMemo(
    () => dash?.all.find((p) => p.trainingId === id) ?? null,
    [dash, id],
  );

  const effectiveProgress = progressItem?.progressPercent ?? progressPercent;
  const effectiveStatus: TrainingProgressStatus = forcedStatus ?? progressItem?.status ?? 0;

  // Scroll to the target block/heading when user picks a TOC item
  const scrollToSection = (key: string) => {
    isScrollingProgrammatically.current = true;
    // Give the browser a tick to settle (blocks may be rendered)
    requestAnimationFrame(() => {
      const el = document.getElementById(key);
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "start" });
      }
      // Release lock shortly after so IntersectionObserver can take over
      window.setTimeout(() => {
        isScrollingProgrammatically.current = false;
      }, 650);
    });
  };

  useEffect(() => {
    if (!Number.isFinite(id)) return;
    const load = async () => {
      try {
        setLoading(true);
        setError(null);
        const [t, d] = await Promise.all([
          academyService.getMyTrainingDetail(id),
          academyService.getMyProgressDashboard().catch(() => null),
        ]);
        setDetail(t);
        setDash(d);
        const p = d?.all.find((x) => x.trainingId === id)?.progressPercent ?? 0;
        setProgressPercent(p);
        const st = d?.all.find((x) => x.trainingId === id)?.status ?? 0;
        if (st === 2 || st === 3) {
          setStudyCompleted(true);
        }
      } catch {
        setError("آموزش یافت نشد یا به آن دسترسی ندارید.");
      } finally {
        setLoading(false);
      }
    };
    void load();
  }, [id]);

  useEffect(() => {
    if (!Number.isFinite(id)) return;
    if (!progressItem) return;
    if (effectiveStatus === 2 || effectiveStatus === 3) {
      academyService
        .getExamEligibility(id)
        .then(setExamEligibility)
        .catch(() => null);
    }
  }, [id, progressItem, effectiveStatus]);

  const markStarted = async () => {
    if (!Number.isFinite(id)) return;
    try {
      await academyService.startTraining(id);
      toast.success("آموزش برای شما شروع شد");
      const d = await academyService.getMyProgressDashboard().catch(() => null);
      setDash(d);
    } catch {
      toast.error("خطا در شروع آموزش");
    }
  };

  const handleChapterChange = async (key: string, index: number, total: number) => {
    setActiveKey(key);
    setTocOpen(false);
    scrollToSection(key);
    if (!Number.isFinite(id)) return;
    const next = Math.max(effectiveProgress, Math.round((index / Math.max(1, total - 1)) * 100));
    setProgressPercent(next);
    try {
      const dto: UpdateProgressDto = {
        progressPercent: next,
        lastReadSectionKey: key,
      };
      await academyService.updateProgress(id, dto);
    } catch {
      /* silent */
    }
  };

  const handleCompleteStudy = async () => {
    if (!Number.isFinite(id) || !detail) return;
    try {
      setSaving(true);
      const res: CompleteStudyResultDto = await academyService.completeStudy(id);
      toast.success("مطالعه شما با موفقیت به پایان رسید");
      setProgressPercent(100);
      // Apply the server-returned status immediately so the completion UI
      // (exam button / certificate) renders without waiting for the dashboard
      // refresh (which would otherwise leave effectiveStatus stale).
      setForcedStatus(res.newStatus);
      setStudyCompleted(true);
      const d = await academyService.getMyProgressDashboard().catch(() => null);
      setDash(d);
      // Dashboard now reflects the new status; drop the forced override.
      setForcedStatus(null);
      if (detail.assessmentFormId) {
        const elig = await academyService.getExamEligibility(id).catch(() => null);
        setExamEligibility(elig);
      }
      if (!res.isEligibleForExam && res.ineligibilityReason) {
        toast.success(res.ineligibilityReason);
      }
      // Scroll user back to top to see the completion state / list
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch {
      toast.error("خطا در ثبت تکمیل مطالعه");
    } finally {
      setSaving(false);
    }
  };

  const contentHtml = detail?.contentHtml?.trim();
  const contentJsonRaw = (detail as any)?.contentJson as string | null | undefined;
  const parsedBlocks = useMemo<TrainingContentBlock[] | null>(() => {
    if (!contentJsonRaw) return null;
    try {
      const parsed = JSON.parse(contentJsonRaw);
      return Array.isArray(parsed) ? (parsed as TrainingContentBlock[]) : null;
    } catch {
      return null;
    }
  }, [contentJsonRaw]);

  const toc = useMemo<TocItem[]>(() => {
    if (contentHtml) return generateToc(contentHtml) ?? EMPTY_TOC;
    if (parsedBlocks && parsedBlocks.length) {
      const inner = extractTocFromBlocks(parsedBlocks);
      if (inner.length) return inner;
    }
    return EMPTY_TOC;
  }, [contentHtml, parsedBlocks]);

  // Track active section while scrolling (read-mode only)
  useEffect(() => {
    if (studyCompleted) return;
    const content = contentRef.current;
    if (!content) return;

    const headings = Array.from(
      content.querySelectorAll<HTMLElement>("h2[id], h3[id], [data-block-id]"),
    ).filter((el) => el.id);

    if (!headings.length) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (isScrollingProgrammatically.current) return;
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio);
        if (visible[0]) {
          setActiveKey(visible[0].target.id);
        }
      },
      { rootMargin: "-20% 0px -65% 0px", threshold: [0, 0.25, 0.5, 1] },
    );

    headings.forEach((h) => observer.observe(h));
    return () => observer.disconnect();
  }, [detail, parsedBlocks, studyCompleted, contentHtml, toc]);

  if (loading) {
    return (
      <div className="px-4 md:px-0 py-10 flex items-center justify-center">
        <div className="flex items-center gap-2 text-medical-600">
          <Loader2 className="h-5 w-5 animate-spin" />
          <span className="font-bold">در حال بارگذاری آموزش...</span>
        </div>
      </div>
    );
  }

  if (error || !detail) {
    return (
      <div className="px-4 md:px-0 py-10">
        <div className="rounded-[1.75rem] border border-rose-200 bg-rose-50 dark:border-rose-900/50 dark:bg-rose-950/20 p-8 text-center">
          <AlertCircle className="mx-auto h-10 w-10 text-rose-500" />
          <h3 className="mt-3 font-black text-rose-900 dark:text-rose-100">
            {error || "آموزش یافت نشد"}
          </h3>
          <Link
            href="/nurse-portal/academy"
            className="mt-4 inline-flex items-center gap-2 h-11 px-5 rounded-2xl bg-rose-500 text-white font-bold hover:bg-rose-600"
          >
            <ChevronRight className="h-4 w-4 -scale-x-100" />
            بازگشت به لیست آموزش‌ها
          </Link>
        </div>
      </div>
    );
  }

  // ---- State after study completed: show a compact completion view + training list link ----
  if (studyCompleted) {
    const canExam =
      effectiveStatus === 2 && detail.assessmentFormId && examEligibility?.isEligible;
    const passed = effectiveStatus === 3;
    return (
      <div className="space-y-5 px-4 md:px-0 pb-24 md:pb-10">
        <div className="pt-6 flex items-center justify-between">
          <Link
            href="/nurse-portal/academy"
            className="inline-flex items-center gap-2 h-10 px-3 rounded-2xl bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 text-sm font-bold text-gray-700 dark:text-gray-200"
          >
            <ChevronRight className="h-4 w-4 -scale-x-100" />
            بازگشت به لیست
          </Link>
        </div>

        <section className="relative overflow-hidden rounded-[2rem] border border-emerald-200 dark:border-emerald-900/50 bg-gradient-to-br from-emerald-50 to-white dark:from-emerald-950/30 dark:to-gray-900 shadow-soft-sm p-6 md:p-8 text-center">
          <div className="mx-auto h-16 w-16 rounded-3xl bg-emerald-500 text-white flex items-center justify-center shadow-glow-emerald">
            <CheckCircle2 className="h-9 w-9" />
          </div>
          <h1 className="mt-4 text-2xl md:text-3xl font-black text-gray-900 dark:text-gray-100">
            مطالعه دوره تکمیل شد
          </h1>
          <p className="mt-2 text-sm md:text-base text-gray-600 dark:text-gray-300 max-w-xl mx-auto">
            {detail.title}
          </p>

          <div className="mt-6 flex flex-col sm:flex-row items-center justify-center gap-3">
            {passed ? (
              <Link
                href={`/nurse-portal/academy/${detail.id}/certificate`}
                className="h-12 px-6 inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-amber-400 to-amber-500 text-white font-black shadow-soft-md hover:from-amber-500 hover:to-amber-600"
              >
                <Award className="h-5 w-5" />
                مشاهده گواهی دوره
              </Link>
            ) : canExam ? (
              <Link
                href={`/nurse-portal/academy/${detail.id}/exam`}
                className="h-12 px-6 inline-flex items-center gap-2 rounded-2xl bg-emerald-500 hover:bg-emerald-600 text-white font-bold shadow-soft-md"
              >
                <GraduationCap className="h-5 w-5" />
                رفتن به آزمون دوره
              </Link>
            ) : effectiveStatus === 2 && detail.assessmentFormId && examEligibility && !examEligibility.isEligible ? (
              <button
                type="button"
                disabled
                className="h-12 px-6 inline-flex items-center gap-2 rounded-2xl bg-gray-200 dark:bg-gray-800 text-gray-600 dark:text-gray-300 font-bold"
              >
                <GraduationCap className="h-5 w-5" />
                {examEligibility.reason ?? "آزمون در دسترس نیست"}
              </button>
            ) : (
              <div className="h-12 px-6 inline-flex items-center gap-2 rounded-2xl bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 font-bold">
                <CheckCircle2 className="h-5 w-5" />
                این دوره بدون آزمون است
              </div>
            )}

            <button
              type="button"
              onClick={() => {
                setStudyCompleted(false);
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
              className="h-12 px-6 inline-flex items-center gap-2 rounded-2xl bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 text-gray-700 dark:text-gray-200 font-bold hover:bg-gray-50 dark:hover:bg-gray-800"
            >
              <RotateCcw className="h-5 w-5" />
              مطالعه دوباره
            </button>
          </div>
        </section>

        <Link
          href="/nurse-portal/academy"
          className="block rounded-[1.75rem] border border-gray-100 dark:border-gray-800 bg-white dark:bg-gray-900 p-5 shadow-soft-sm hover:shadow-soft-md transition-shadow"
        >
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="h-11 w-11 rounded-2xl bg-medical-50 dark:bg-medical-900/30 text-medical-600 dark:text-medical-300 flex items-center justify-center">
                <ListChecks className="h-6 w-6" />
              </div>
              <div>
                <div className="font-black text-gray-900 dark:text-gray-100">بازگشت به لیست آموزش‌های من</div>
                <div className="text-xs text-gray-500 dark:text-gray-400">سایر آموزش‌های خود را مشاهده و ادامه دهید</div>
              </div>
            </div>
            <ChevronLeft className="h-5 w-5 text-gray-400" />
          </div>
        </Link>
      </div>
    );
  }

  // ---- Normal reading view ----
  return (
    <div className="relative space-y-4 md:space-y-5 px-4 md:px-0 pb-32 md:pb-14">
      {/* Slim top progress bar (mobile-first, non-intrusive) */}
      <div className="sticky top-0 z-30 -mx-4 px-4 pt-2 pb-2 bg-white/80 dark:bg-gray-950/80 backdrop-blur-md border-b border-gray-100 dark:border-gray-800">
        <div className="flex items-center justify-between gap-3">
          <Link
            href="/nurse-portal/academy"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-gray-600 dark:text-gray-300 hover:text-medical-600"
          >
            <ChevronRight className="h-3.5 w-3.5 -scale-x-100" />
            <span className="truncate max-w-[140px]">{detail.title}</span>
          </Link>
          <div className="flex items-center gap-2 min-w-0 flex-1 justify-end">
            <span className="text-[11px] font-black text-gray-400 dark:text-gray-500">
              {formatPercent(effectiveProgress)}
            </span>
            <div className="h-1.5 w-20 md:w-28 rounded-full bg-gray-100 dark:bg-gray-800 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-medical-400 to-medical-500 transition-all duration-500"
                style={{ width: `${effectiveProgress}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Mobile TOC toggle button */}
      <button
        type="button"
        onClick={() => setTocOpen((v) => !v)}
        className="lg:hidden w-full flex items-center justify-between gap-2 rounded-2xl bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 px-4 py-2.5 shadow-soft-sm"
      >
        <span className="inline-flex items-center gap-2 text-sm font-black text-medical-600 dark:text-medical-400">
          <ListChecks className="h-4 w-4" />
          فهرست مطالب
          <span className="text-[11px] font-black text-gray-400">({toc.length})</span>
        </span>
        <ChevronLeft
          className={cn(
            "h-4 w-4 text-gray-400 transition-transform",
            tocOpen ? "rotate-90" : "-rotate-90",
          )}
        />
      </button>

      {/* Header cover */}
      <section className="relative overflow-hidden rounded-[1.5rem] md:rounded-[2rem] border border-gray-100 dark:border-gray-800 bg-white dark:bg-gray-900 shadow-soft-sm">
        <div className="grid gap-0 md:grid-cols-5">
          <div className="relative aspect-[16/9] md:aspect-auto md:min-h-[220px] bg-gray-100 dark:bg-gray-800 overflow-hidden">
            {detail.coverImageUrl ? (
              <Image
                src={detail.coverImageUrl}
                alt={detail.title}
                fill
                sizes="(max-width: 768px) 100vw, 40vw"
                className="object-cover"
              />
            ) : (
              <div className="absolute inset-0 flex items-center justify-center text-gray-300 dark:text-gray-600">
                <BookOpen className="h-14 w-14" />
              </div>
            )}
          </div>
          <div className="md:col-span-3 p-4 md:p-6 flex flex-col gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              <span
                className={cn(
                  "inline-flex items-center rounded-full px-2.5 py-0.5 text-[10px] font-black",
                  MandatoryKindClass[detail.mandatoryKind],
                )}
              >
                {MandatoryKindLabel[detail.mandatoryKind]}
              </span>
              <span className="inline-flex items-center rounded-full bg-medical-50 dark:bg-medical-900/30 text-medical-700 dark:text-medical-300 px-2.5 py-0.5 text-[10px] font-black">
                {detail.categoryName}
              </span>
              <span className={cn("rounded-full px-2.5 py-0.5 text-[10px] font-black", ProgressStatusClass[effectiveStatus])}>
                {ProgressStatusLabel[effectiveStatus]}
              </span>
            </div>

            <h1 className="text-lg md:text-2xl font-black tracking-tight text-gray-900 dark:text-gray-100 leading-tight">
              {detail.title}
            </h1>
            <p className="text-xs md:text-sm text-gray-600 dark:text-gray-300 leading-relaxed line-clamp-3">
              {detail.shortDescription}
            </p>

            <div className="inline-flex items-center gap-1.5 self-start rounded-full bg-gray-50 dark:bg-gray-800 px-2.5 py-1 text-[11px] font-bold text-gray-500 dark:text-gray-400">
              <Clock className="h-3 w-3" />
              <span>{formatEstimatedDuration(detail.estimatedDurationMinutes)}</span>
            </div>

            <div className="grid gap-2 sm:grid-cols-2 text-[11px]">
              {detail.publishedAt && (
                <InfoPill icon={Sparkles} label="انتشار" value={formatShamsi(detail.publishedAt)} />
              )}
              {detail.lastReviewedDate && (
                <InfoPill icon={FileText} label="بازبینی" value={formatShamsi(detail.lastReviewedDate)} />
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Layout */}
      <div className="grid gap-4 md:gap-5 lg:grid-cols-[260px,minmax(0,1fr)]">
        {/* TOC — desktop sticky, mobile collapsible */}
        <aside
          className={cn(
            "lg:block lg:sticky lg:top-4 self-start rounded-[1.5rem] md:rounded-[1.75rem] border border-gray-100 dark:border-gray-800 bg-white dark:bg-gray-900 p-3 md:p-4 shadow-soft-sm",
            tocOpen ? "block" : "hidden",
          )}
        >
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2 text-medical-600 dark:text-medical-400 text-sm font-black">
              <ListChecks className="h-4 w-4" />
              <span>فهرست مطالب</span>
            </div>
            <button
              type="button"
              onClick={() => setTocOpen(false)}
              className="lg:hidden p-1 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800"
              aria-label="بستن فهرست"
            >
              <X className="h-4 w-4 text-gray-400" />
            </button>
          </div>
          <nav aria-label="فهرست مطالب" className="space-y-1 max-h-[60vh] overflow-y-auto pr-1">
            {toc.map((t, i) => {
              const active = activeKey === t.key;
              return (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => handleChapterChange(t.key, i, toc.length)}
                  className={cn(
                    "w-full text-right flex items-center gap-2 rounded-xl px-2.5 py-2 text-xs md:text-sm font-bold transition-all",
                    t.level > 1 ? "pr-6" : "",
                    active
                      ? "bg-medical-50 dark:bg-medical-900/30 text-medical-700 dark:text-medical-200 ring-1 ring-medical-200"
                      : "text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800",
                  )}
                >
                  <span className={cn("h-5 w-5 shrink-0 inline-flex items-center justify-center rounded-full text-[10px] font-black", active ? "bg-medical-500 text-white" : "bg-gray-100 dark:bg-gray-800 text-gray-500 dark:text-gray-300")}>
                    {i + 1}
                  </span>
                  <span className="truncate text-right">{t.title}</span>
                </button>
              );
            })}
          </nav>

          <div className="mt-4 pt-3 border-t border-gray-100 dark:border-gray-800 space-y-1.5 text-[11px] text-gray-500 dark:text-gray-400">
            {detail.assessmentFormId ? (
              <>
                <div className="flex items-center justify-between">
                  <span>آزمون:</span>
                  <span className="font-bold text-gray-700 dark:text-gray-200">{detail.assessmentFormTitle ?? "دارد"}</span>
                </div>
                {typeof detail.passingThresholdPercent === "number" && (
                  <div className="flex items-center justify-between">
                    <span>حدنصاب:</span>
                    <span className="font-bold text-emerald-600 dark:text-emerald-400">{detail.passingThresholdPercent}٪</span>
                  </div>
                )}
              </>
            ) : (
              <div className="flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
                <span>بدون آزمون</span>
              </div>
            )}
          </div>
        </aside>

        {/* Content Reader */}
        <section
          ref={contentRef}
          className="rounded-[1.5rem] md:rounded-[1.75rem] border border-gray-100 dark:border-gray-800 bg-white dark:bg-gray-900 p-4 md:p-7 shadow-soft-sm"
        >
          <div className="mb-5">
            <h2 className="text-base md:text-xl font-black text-gray-900 dark:text-gray-100">
              {toc.find((x) => x.key === activeKey)?.title ?? detail.title}
            </h2>
            <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
              بخش فعلی را مطالعه کنید؛ پیشرفت شما به‌صورت خودکار ذخیره می‌شود.
            </p>
          </div>

          <div dir="rtl">
            {contentHtml ? (
              <div
                className={cn(
                  "academy-reader prose prose-slate dark:prose-invert max-w-none",
                  "leading-7 md:leading-8 text-sm md:text-base text-gray-800 dark:text-gray-200",
                  "prose-headings:font-black prose-h3:text-lg md:prose-h3:text-xl prose-h2:text-xl md:prose-h2:text-2xl prose-h4:text-base md:prose-h4:text-lg",
                  "prose-a:text-medical-600 prose-a:no-underline hover:prose-a:underline",
                  "prose-strong:text-gray-900 dark:prose-strong:text-gray-100",
                  "prose-img:rounded-2xl md:prose-img:rounded-3xl prose-img:border prose-img:border-gray-100",
                  "prose-blockquote:border-medical-400 prose-blockquote:bg-medical-50 prose-blockquote:rounded-2xl",
                )}
                dangerouslySetInnerHTML={{ __html: contentHtml }}
              />
            ) : parsedBlocks && parsedBlocks.length ? (
              <TrainingBlocksRenderer
                blocks={parsedBlocks}
                activeId={activeKey}
              />
            ) : (
              <div
                className={cn(
                  "academy-reader prose prose-slate dark:prose-invert max-w-none",
                  "leading-7 md:leading-8 text-sm md:text-base text-gray-800 dark:text-gray-200",
                  "prose-headings:font-black prose-h3:text-lg md:prose-h3:text-xl prose-h2:text-xl md:prose-h2:text-2xl prose-h4:text-base md:prose-h4:text-lg",
                  "prose-a:text-medical-600 prose-a:no-underline hover:prose-a:underline",
                  "prose-strong:text-gray-900 dark:prose-strong:text-gray-100",
                  "prose-img:rounded-2xl md:prose-img:rounded-3xl prose-img:border prose-img:border-gray-100",
                  "prose-blockquote:border-medical-400 prose-blockquote:bg-medical-50 prose-blockquote:rounded-2xl",
                )}
                dangerouslySetInnerHTML={{ __html: fallbackContent(detail.title) }}
              />
            )}
          </div>

          {/* Tips / Callout */}
          {effectiveStatus === 0 && (
            <div className="mt-6 rounded-2xl md:rounded-3xl border border-amber-200 bg-gradient-to-br from-amber-50 to-white dark:from-amber-950/30 dark:to-gray-900 dark:border-amber-900/50 p-4 flex items-start gap-3">
              <PlayCircle className="h-5 w-5 text-amber-500 shrink-0 mt-0.5" />
              <div className="flex-1">
                <div className="font-black text-amber-900 dark:text-amber-100 text-sm">آموزش را شروع کنید</div>
                <p className="mt-0.5 text-xs text-amber-800/80 dark:text-amber-200/80">
                  برای ردیابی بهتر مطالعه، ابتدا آموزش را شروع کنید.
                </p>
                <button
                  type="button"
                  onClick={markStarted}
                  className="mt-3 h-9 px-3 inline-flex items-center gap-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold shadow-soft-sm"
                >
                  <PlayCircle className="h-3.5 w-3.5" />
                  شروع مطالعه
                </button>
              </div>
            </div>
          )}

          <nav className="mt-8 pt-5 border-t border-gray-100 dark:border-gray-800 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => {
                const idx = toc.findIndex((x) => x.key === activeKey);
                const next = Math.max(0, idx - 1);
                void handleChapterChange(toc[next].key, next, toc.length);
              }}
              disabled={activeKey === toc[0]?.key}
              className="h-10 px-3 inline-flex items-center gap-1.5 rounded-xl bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-200 text-xs font-bold disabled:opacity-50"
            >
              <ChevronRight className="h-4 w-4" />
              قبلی
            </button>

            {effectiveStatus !== 2 && effectiveStatus !== 3 && (
              <button
                type="button"
                onClick={handleCompleteStudy}
                disabled={saving}
                className="h-10 px-4 inline-flex items-center gap-2 rounded-xl bg-medical-500 hover:bg-medical-600 text-white text-xs font-bold shadow-soft-md disabled:opacity-60"
              >
                {saving ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    در حال ثبت...
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="h-4 w-4" />
                    تکمیل مطالعه
                  </>
                )}
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                const idx = toc.findIndex((x) => x.key === activeKey);
                const next = Math.min(toc.length - 1, idx + 1);
                void handleChapterChange(toc[next].key, next, toc.length);
              }}
              disabled={activeKey === toc[toc.length - 1]?.key}
              className="h-10 px-3 inline-flex items-center gap-1.5 rounded-xl bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-200 text-xs font-bold disabled:opacity-50"
            >
              بعدی
              <ChevronLeft className="h-4 w-4" />
            </button>
          </nav>
        </section>
      </div>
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
    <div className={cn("rounded-xl bg-gray-50 dark:bg-gray-800/80 px-2.5 py-1.5 border border-gray-100 dark:border-gray-800", className)}>
      <div className="flex items-center gap-1 text-[9px] font-black uppercase tracking-widest text-gray-400 dark:text-gray-500">
        <Icon className="h-3 w-3" />
        <span>{label}</span>
      </div>
      <div className="mt-0.5 text-[11px] font-bold text-gray-800 dark:text-gray-100 truncate">{value}</div>
    </div>
  );
}

function generateToc(html?: string | null): TocItem[] | null {
  if (!html) return null;
  try {
    const headings = Array.from(
      new DOMParser().parseFromString(html, "text/html").querySelectorAll("h2, h3, h4"),
    );
    if (!headings.length) return null;
    const result: TocItem[] = headings.map((h, i) => {
      const text = h.textContent?.trim() || `بخش ${i + 1}`;
      const level = Number(h.tagName.substring(1)) || 1;
      const id = (h as HTMLElement).id || `sec-${i + 1}`;
      (h as HTMLElement).id = id;
      return { key: id, title: text, level: Math.max(1, Math.min(3, level)) };
    });
    return result;
  } catch {
    return null;
  }
}

function fallbackContent(title: string): string {
  return `
    <p>محتوای آموزشی در حال آماده‌سازی برای دوره <strong>${title}</strong> است.</p>
    <h3>اهداف کلی دوره</h3>
    <ul>
      <li>آشنایی با مفاهیم پایه و الزامات مراقبت از سالمند</li>
      <li>یادگیری پروتکل‌های بالینی و استانداردهای به‌روز</li>
      <li>ارتقاء کیفیت خدمات و اطمینان از ایمنی دریافت‌کنندگان خدمات</li>
    </ul>
    <h3>نکات مهم پایان دوره</h3>
    <blockquote>
      <p>آموزش‌های آکادمی سالمندیار بر اساس منابع علمی به‌روز و زیر نظر متخصصان بالینی تأیید می‌شوند؛ در صورت وجود آزمون، نمره حدنصاب و دفعات مجاز شرکت پیش از شروع آزمون قابل مشاهده است.</p>
    </blockquote>
  `;
}
