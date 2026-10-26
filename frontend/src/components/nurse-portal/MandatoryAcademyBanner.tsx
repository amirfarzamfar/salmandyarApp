"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { AlertTriangle, BookOpen, ChevronLeft, X } from "lucide-react";
import { academyService } from "@/services/academy.service";
import type { UserProgressSummary } from "@/types/academy";
import { MandatoryKindLabel, ProgressStatusLabel, ProgressStatusClass } from "@/lib/academy-display";
import { cn } from "@/lib/utils";

export function MandatoryAcademyBanner() {
  const [data, setData] = useState<UserProgressSummary[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [show, setShow] = useState(true);
  const [error, setError] = useState<boolean>(false);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const res = await academyService.getMyProgressDashboard();
        if (!active) return;
        const pendingMandatory = res.all.filter(
          (x) => x.isMandatory && x.status !== 3 /* ExamPassed */ && x.status !== 2 /* StudyCompleted */,
        );
        setData(pendingMandatory);
      } catch {
        setError(true);
      } finally {
        if (active) setLoading(false);
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, []);

  if (!show) return null;
  if (loading || error) return null;
  if (!data || data.length === 0) return null;

  return (
    <section
      aria-label="یادآوری آموزش‌های اجباری"
      className="relative rounded-3xl border border-rose-200 bg-gradient-to-br from-rose-50 via-white to-rose-50 dark:from-rose-950/40 dark:via-gray-900 dark:to-rose-950/20 dark:border-rose-900/60 shadow-soft-md px-4 py-4 sm:px-5 sm:py-5 overflow-hidden"
    >
      <button
        type="button"
        onClick={() => setShow(false)}
        className="absolute left-2 top-2 h-9 w-9 inline-flex items-center justify-center rounded-2xl text-rose-500/70 hover:bg-rose-100/70 dark:hover:bg-rose-900/40 transition-colors"
        aria-label="بستن یادآوری"
      >
        <X className="h-5 w-5" />
      </button>

      <div className="flex items-start gap-3 pl-0 sm:pl-1">
        <div className="shrink-0 h-11 w-11 rounded-2xl bg-rose-100 dark:bg-rose-900/40 text-rose-600 dark:text-rose-300 flex items-center justify-center ring-1 ring-rose-200/70">
          <AlertTriangle className="h-6 w-6" strokeWidth={2.2} />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h3 className="font-bold text-rose-900 dark:text-rose-100">
              تکمیل آموزش‌های اجباری
            </h3>
            <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/15 text-rose-700 dark:text-rose-200 text-xs font-bold px-2.5 py-1 ring-1 ring-rose-500/20">
              {data.length} مورد
            </span>
          </div>
          <p className="mt-1 text-sm text-rose-800/80 dark:text-rose-100/80 leading-relaxed">
            پیش از شروع همکاری و یا تمدید صلاحیت کاری، آموزش‌های زیر را مطالعه و در صورت وجود، آزمون آن را پاس کنید.
          </p>

          <ul className="mt-4 space-y-2">
            {data.slice(0, 3).map((item) => (
              <li key={item.trainingId}>
                <Link
                  href={`/nurse-portal/academy/${item.trainingId}`}
                  className={cn(
                    "group flex items-center justify-between gap-3 rounded-2xl px-3.5 py-3",
                    "bg-white dark:bg-gray-900/70 border border-rose-100 dark:border-rose-900/40 hover:border-rose-300 dark:hover:border-rose-700/60 transition-colors",
                  )}
                >
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="truncate font-bold text-gray-900 dark:text-gray-100">
                        {item.trainingTitle}
                      </p>
                      <span
                        className={cn(
                          "text-[11px] font-bold rounded-full px-2 py-0.5",
                          ProgressStatusClass[item.status],
                        )}
                      >
                        {ProgressStatusLabel[item.status]}
                      </span>
                    </div>
                    <div className="mt-1 flex items-center gap-2 flex-wrap text-xs text-gray-500 dark:text-gray-400">
                      <span>{MandatoryKindLabel[item.mandatoryKind]}</span>
                      <span className="text-gray-300 dark:text-gray-600">•</span>
                      <span>{item.progressPercent}٪ مطالعه</span>
                      {item.examAttemptsCount > 0 && (
                        <>
                          <span className="text-gray-300 dark:text-gray-600">•</span>
                          <span>دفعات آزمون: {item.examAttemptsCount}</span>
                        </>
                      )}
                    </div>
                  </div>
                  <div className="shrink-0 flex items-center gap-1 text-rose-500 dark:text-rose-300 group-hover:-translate-x-0.5 transition-transform">
                    <span className="text-xs font-bold hidden sm:inline">مشاهده</span>
                    <ChevronLeft className="h-4 w-4 -scale-x-100" />
                  </div>
                </Link>
              </li>
            ))}
          </ul>

          {data.length > 3 && (
            <div className="mt-3 flex justify-end">
              <Link
                href="/nurse-portal/academy?filter=mandatory"
                className="inline-flex items-center gap-1 text-sm font-bold text-rose-600 dark:text-rose-300 hover:text-rose-700"
              >
                <BookOpen className="h-4 w-4" />
                مشاهده همه {data.length} مورد
                <ChevronLeft className="h-4 w-4 -scale-x-100" />
              </Link>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
