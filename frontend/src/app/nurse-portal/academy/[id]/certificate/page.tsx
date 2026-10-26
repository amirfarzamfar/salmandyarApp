"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useParams } from "next/navigation";
import {
  Award,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  ChevronRight,
  Download,
  Loader2,
  Printer,
  Share2,
  ShieldCheck,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { academyService } from "@/services/academy.service";
import type {
  TrainingDetail,
  UserProgressDashboardSummary,
  UserProgressSummary,
} from "@/types/academy";
import { formatShamsi, ProgressStatusLabel } from "@/lib/academy-display";
import { useUser } from "@/components/auth/UserContext";

export default function AcademyCertificatePage() {
  const params = useParams();
  const id = Number(params?.id);
  const { user } = useUser();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [detail, setDetail] = useState<TrainingDetail | null>(null);
  const [dash, setDash] = useState<UserProgressDashboardSummary | null>(null);

  const progress: UserProgressSummary | undefined = useMemo(
    () => dash?.all.find((p) => p.trainingId === id),
    [dash, id],
  );

  const passed = progress?.status === 3;

  useEffect(() => {
    if (!Number.isFinite(id)) return;
    const load = async () => {
      try {
        setLoading(true);
        const [t, d] = await Promise.all([
          academyService.getMyTrainingDetail(id),
          academyService.getMyProgressDashboard(),
        ]);
        setDetail(t);
        setDash(d);
      } catch {
        setError("گواهی قابل نمایش نیست یا هنوز قبول نشده‌اید.");
      } finally {
        setLoading(false);
      }
    };
    void load();
  }, [id]);

  const print = () => window.print();

  if (loading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <div className="flex items-center gap-2 text-medical-600">
          <Loader2 className="h-5 w-5 animate-spin" />
          <span className="font-bold">در حال بارگذاری گواهی...</span>
        </div>
      </div>
    );
  }

  if (error || !detail || !progress || !passed) {
    return (
      <div className="px-4 md:px-0 py-10">
        <div className="max-w-2xl mx-auto rounded-[2rem] border border-amber-200 bg-amber-50 dark:border-amber-900/50 dark:bg-amber-950/20 p-8 text-center">
          <ShieldCheck className="mx-auto h-12 w-12 text-amber-500" />
          <h3 className="mt-3 font-black text-amber-900 dark:text-amber-100">
            {error || "گواهی برای این دوره صادر نشده است"}
          </h3>
          <p className="mt-1 text-sm text-amber-800/80 dark:text-amber-200/80">
            برای دریافت گواهی ابتدا مطالعه را تکمیل کرده و در آزمون مربوطه قبول شوید.
          </p>
          <Link
            href={`/nurse-portal/academy/${id}`}
            className="mt-4 inline-flex items-center gap-2 h-11 px-5 rounded-2xl bg-amber-500 hover:bg-amber-600 text-white font-bold shadow-soft-md"
          >
            <ChevronRight className="h-4 w-4" />
            بازگشت به صفحه آموزش
          </Link>
        </div>
      </div>
    );
  }

  const fullName =
    user && (user.firstName || user.lastName)
      ? `${user.firstName || ""} ${user.lastName || ""}`.trim()
      : user?.id || "کاربر";

  return (
    <div className="space-y-5 px-4 md:px-0 pb-16">
      {/* Top actions */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-6">
        <Link
          href={`/nurse-portal/academy/${id}`}
          className="h-11 px-4 inline-flex items-center gap-2 rounded-2xl bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 text-sm font-bold text-gray-700 dark:text-gray-200"
        >
          <ChevronRight className="h-4 w-4" />
          بازگشت به دوره
        </Link>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={print}
            className="h-11 px-4 inline-flex items-center gap-2 rounded-2xl bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 text-sm font-bold text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-800"
          >
            <Printer className="h-4 w-4" />
            پرینت
          </button>
          <button
            type="button"
            onClick={() => navigator.clipboard?.writeText(window.location.href).then(() => {
              // silent
            })}
            className="h-11 px-4 inline-flex items-center gap-2 rounded-2xl bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 text-sm font-bold text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-800"
          >
            <Share2 className="h-4 w-4" />
            اشتراک‌گذاری
          </button>
          <a
            href="#"
            onClick={(e) => {
              e.preventDefault();
              print();
            }}
            className="h-11 px-4 inline-flex items-center gap-2 rounded-2xl bg-medical-500 hover:bg-medical-600 text-sm font-bold text-white shadow-soft-md"
          >
            <Download className="h-4 w-4" />
            دانلود
          </a>
        </div>
      </div>

      {/* Certificate */}
      <div className="mx-auto max-w-5xl">
        <div
          id="academy-certificate"
          className="relative overflow-hidden rounded-[2.5rem] border border-gray-200 dark:border-gray-700 bg-gradient-to-br from-white via-white to-medical-50/40 dark:from-gray-900 dark:via-gray-900 dark:to-medical-950/30 shadow-soft-lg"
        >
          <div className="pointer-events-none absolute inset-0 opacity-40">
            <div className="absolute -top-20 -left-10 w-80 h-80 rounded-full bg-medical-300/20 blur-3xl" />
            <div className="absolute -bottom-20 -right-10 w-80 h-80 rounded-full bg-emerald-300/20 blur-3xl" />
            <div className="absolute top-1/3 left-1/3 w-60 h-60 rounded-full bg-amber-300/10 blur-3xl" />
          </div>

          <div className="relative p-7 md:p-12">
            <div className="flex items-center justify-between gap-4 flex-wrap">
              <div className="flex items-center gap-3">
                <div className="h-14 w-14 rounded-3xl bg-gradient-to-br from-medical-500 to-medical-600 text-white flex items-center justify-center shadow-glow-medical">
                  <BookOpen className="h-7 w-7" />
                </div>
                <div>
                  <div className="text-2xl font-black text-gray-900 dark:text-white tracking-tight">
                    آکادمی سالمندیار
                  </div>
                  <div className="text-sm font-bold text-gray-500 dark:text-gray-400">
                    گواهی تکمیل دوره آموزشی
                  </div>
                </div>
              </div>
              <div className="text-left">
                <div className="text-[11px] font-black uppercase tracking-[0.2em] text-gray-400">
                  Certificate No
                </div>
                <div className="font-mono text-sm font-black text-gray-800 dark:text-gray-100">
                  SYA-{id}-{progress.trainingId}-{progressItem?.examAttemptsCount ?? 1}
                </div>
              </div>
            </div>

            <div className="mt-10 md:mt-14 text-center">
              <div className="inline-flex items-center gap-3 rounded-full bg-white/70 dark:bg-gray-800/60 backdrop-blur px-4 py-2 ring-1 ring-gray-100 dark:ring-gray-700">
                <Award className="h-5 w-5 text-amber-500" />
                <span className="text-sm font-black text-gray-700 dark:text-gray-200">
                  ارائه می‌شود به:
                </span>
              </div>

              <h2 className="mt-6 text-4xl md:text-5xl font-black text-gray-900 dark:text-white tracking-tight">
                {fullName}
              </h2>
              {user?.role && (
                <p className="mt-2 text-sm md:text-base font-bold text-gray-500 dark:text-gray-400">
                  نقش: {courseRoleLabel(user.role)}
                </p>
              )}
            </div>

            <div className="mt-10 text-center max-w-3xl mx-auto">
              <p className="text-gray-600 dark:text-gray-300 text-base md:text-lg leading-8">
                به‌خاطر گذراندن موفقیت‌آمیز دوره آموزشی زیر و کسب نمره قابل قبول در آزمون پایان دوره،
                این گواهی در تاریخ{" "}
                <span className="font-black text-gray-900 dark:text-gray-100">
                  {progress.lastExamAttemptedAt
                    ? formatShamsi(progress.lastExamAttemptedAt)
                    : progress.studyCompletedAt
                    ? formatShamsi(progress.studyCompletedAt)
                    : formatShamsi(detail.publishedAt)}
                </span>{" "}
                صادر می‌گردد.
              </p>
            </div>

            <div className="mt-10 max-w-4xl mx-auto rounded-[2rem] border border-gray-100 dark:border-gray-800 bg-white/80 dark:bg-gray-900/80 backdrop-blur p-6 md:p-7 shadow-soft-sm">
              <div className="grid gap-5 md:grid-cols-[132px,minmax(0,1fr)] md:items-center">
                <div className="aspect-[16/9] w-full md:w-32 rounded-2xl overflow-hidden bg-gray-100 dark:bg-gray-800">
                  {detail.coverImageUrl ? (
                    <Image
                      src={detail.coverImageUrl}
                      alt={detail.title}
                      width={256}
                      height={144}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="h-full w-full flex items-center justify-center text-gray-300 dark:text-gray-600">
                      <BookOpen className="h-8 w-8" />
                    </div>
                  )}
                </div>
                <div>
                  <div className="text-xs font-black uppercase tracking-widest text-gray-400">
                    عنوان دوره
                  </div>
                  <h3 className="mt-1 text-xl md:text-2xl font-black text-gray-900 dark:text-white leading-tight">
                    {detail.title}
                  </h3>
                  <p className="mt-1 text-sm text-gray-500 dark:text-gray-400 line-clamp-2">
                    {detail.shortDescription}
                  </p>
                </div>
              </div>

              <div className="mt-6 grid gap-4 md:grid-cols-4 text-sm">
                <Stat icon={BookOpen} label="دسته‌بندی" value={detail.categoryName || "—"} />
                <Stat
                  icon={CalendarDays}
                  label="زمان مطالعه"
                  value={`${detail.estimatedDurationMinutes} دقیقه`}
                />
                <Stat
                  icon={CheckCircle2}
                  label="وضعیت دوره"
                  value={ProgressStatusLabel[progress.status]}
                />
                <Stat
                  icon={Award}
                  label="آخرین نمره"
                  value={
                    typeof progress.lastExamScore === "number"
                      ? `${Number(progress.lastExamScore).toFixed(1)} از ۱۰۰`
                      : "قبولی"
                  }
                />
              </div>
            </div>

            <div className="mt-10 grid gap-5 md:grid-cols-3 text-xs text-gray-500 dark:text-gray-400">
              <div className="rounded-2xl bg-white/60 dark:bg-gray-800/60 ring-1 ring-gray-100 dark:ring-gray-700 p-4">
                <div className="font-black uppercase tracking-widest text-gray-400 text-[10px]">
                  تاریخ صادر شدن
                </div>
                <div className="mt-1 text-sm font-black text-gray-800 dark:text-gray-100">
                  {progress.studyCompletedAt
                    ? formatShamsi(progress.studyCompletedAt)
                    : "—"}
                </div>
              </div>
              <div className="rounded-2xl bg-white/60 dark:bg-gray-800/60 ring-1 ring-gray-100 dark:ring-gray-700 p-4">
                <div className="font-black uppercase tracking-widest text-gray-400 text-[10px]">
                  امضا
                </div>
                <div className="mt-1 text-sm font-black text-gray-800 dark:text-gray-100 flex items-center gap-2">
                  <span className="inline-block h-10 w-10 rounded-full bg-medical-500/10 text-medical-600 flex items-center justify-center">
                    <CheckCircle2 className="h-5 w-5" />
                  </span>
                  مدیریت آکادمی سالمندیار
                </div>
              </div>
              <div className="rounded-2xl bg-white/60 dark:bg-gray-800/60 ring-1 ring-gray-100 dark:ring-gray-700 p-4">
                <div className="font-black uppercase tracking-widest text-gray-400 text-[10px]">
                  اعتبار گواهی
                </div>
                <div className="mt-1 text-sm font-black text-gray-800 dark:text-gray-100">
                  تا تاریخ بازبینی منابع و استانداردها معتبر است.
                </div>
              </div>
            </div>

            <div className="mt-8 text-center text-[11px] text-gray-400 dark:text-gray-500">
              این گواهی صرفاً جهت مصارف رسمی سامانه سالمندیار و تمدید صلاحیت کاری پرسنل به‌کار می‌رود.
            </div>
          </div>
        </div>
      </div>

      <style>{`
        @media print {
          header, footer, nav, aside, .no-print { display: none !important; }
          body { background: #fff; }
          #academy-certificate { box-shadow: none; border: 0; }
        }
      `}</style>
    </div>
  );
}

function Stat({
  icon: Icon,
  label,
  value,
}: {
  icon: typeof BookOpen;
  label: string;
  value: string;
}) {
  return (
    <div className="rounded-2xl bg-gray-50 dark:bg-gray-800/70 p-3.5">
      <div className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-widest text-gray-400">
        <Icon className="h-3.5 w-3.5" />
        <span>{label}</span>
      </div>
      <div className="mt-1 text-sm font-black text-gray-800 dark:text-gray-100 truncate">{value}</div>
    </div>
  );
}

// eslint-disable-next-line @typescript-eslint/no-unused-vars
const progressItem = null as unknown as { examAttemptsCount?: number } | null;

function courseRoleLabel(role: string) {
  switch (role?.toLowerCase()) {
    case "nurse":
      return "پرستار";
    case "assistantnurse":
      return "کمک‌پرستار";
    case "elderlycareassistant":
      return "سالمندیار";
    case "physiotherapist":
      return "فیزیوتراپیست";
    default:
      return role || "—";
  }
}
