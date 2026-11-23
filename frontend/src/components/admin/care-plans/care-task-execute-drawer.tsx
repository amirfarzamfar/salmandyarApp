"use client";

import { useEffect, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import {
  Ban,
  CheckCircle2,
  Clock,
  FileUp,
  Play,
  RotateCcw,
  SkipForward,
  ThumbsDown,
  ThumbsUp,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { careTaskService } from "@/services/care-task.service";
import {
  CareApprovalStatus,
  CareTaskOccurrence,
  CareTaskOutputType,
  CareTaskResultInputDto,
  CareTaskStatus,
} from "@/types/care-plan";
import {
  careApprovalStatusClasses,
  careApprovalStatusLabels,
  careTaskPriorityClasses,
  careTaskPriorityLabels,
  careTaskStatusClasses,
  careTaskStatusLabels,
  formatCareDateTime,
} from "@/lib/care-plan-format";
import { inputClass } from "./care-plan-shared";

interface Props {
  occurrence: CareTaskOccurrence | null;
  open: boolean;
  onClose: () => void;
  canApprove?: boolean;
  onChanged?: () => void;
}

export function CareTaskExecuteDrawer({ occurrence, open, onClose, canApprove = true, onChanged }: Props) {
  const qc = useQueryClient();
  const [notes, setNotes] = useState("");
  const [lateReason, setLateReason] = useState("");
  const [skipReason, setSkipReason] = useState("");
  const [rejectReason, setRejectReason] = useState("");
  const [numericValue, setNumericValue] = useState("");
  const [textValue, setTextValue] = useState("");
  const [evidence, setEvidence] = useState<CareTaskResultInputDto[]>([]);
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    if (open) {
      setNotes("");
      setLateReason("");
      setSkipReason("");
      setRejectReason("");
      setNumericValue(occurrence?.results?.[0]?.numericValue?.toString() ?? "");
      setTextValue(occurrence?.results?.[0]?.textValue ?? "");
      setEvidence([]);
    }
  }, [open, occurrence]);

  const done = () => {
    qc.invalidateQueries({ queryKey: ["care-occurrences"] });
    qc.invalidateQueries({ queryKey: ["care-plan-dashboard"] });
    onChanged?.();
    onClose();
  };

  const start = useMutation({ mutationFn: () => careTaskService.start(occurrence!.id), onSuccess: () => { toast.success("اجرا آغاز شد"); done(); }, onError: () => toast.error("شروع اجرا انجام نشد") });
  const complete = useMutation({
    mutationFn: () =>
      careTaskService.complete(occurrence!.id, {
        notes: notes || null,
        lateReason: lateReason || null,
        results: buildResults(),
      }),
    onSuccess: () => { toast.success("وظیفه تکمیل شد"); done(); },
    onError: () => toast.error("ثبت اجرا انجام نشد"),
  });
  const skip = useMutation({ mutationFn: () => careTaskService.skip(occurrence!.id, { skipReason }), onSuccess: () => { toast.success("وظیفه رد شد"); done(); }, onError: () => toast.error("ثبت عدم اجرا انجام نشد") });
  const cancel = useMutation({ mutationFn: () => careTaskService.cancel(occurrence!.id, {}), onSuccess: () => { toast.success("وظیفه لغو شد"); done(); }, onError: () => toast.error("لغو انجام نشد") });
  const approve = useMutation({ mutationFn: () => careTaskService.approve(occurrence!.id), onSuccess: () => { toast.success("تأیید شد"); done(); }, onError: () => toast.error("تأیید انجام نشد") });
  const reject = useMutation({ mutationFn: () => careTaskService.reject(occurrence!.id, { rejectionReason: rejectReason }), onSuccess: () => { toast.success("رد شد"); done(); }, onError: () => toast.error("رد انجام نشد") });

  function buildResults(): CareTaskResultInputDto[] {
    const results: CareTaskResultInputDto[] = [];
    const type = occurrence?.outputType ?? CareTaskOutputType.None;
    if ((type === CareTaskOutputType.Number || type === CareTaskOutputType.Multiple) && numericValue !== "") {
      results.push({ resultType: CareTaskOutputType.Number, numericValue: Number(numericValue) });
    }
    if (type === CareTaskOutputType.Text || type === CareTaskOutputType.Multiple) {
      if (textValue.trim()) results.push({ resultType: CareTaskOutputType.Text, textValue: textValue.trim() });
    }
    return [...results, ...evidence];
  }

  async function onUpload(file?: File | null) {
    if (!file || !occurrence) return;
    if (file.size > 5 * 1024 * 1024) {
      toast.error("حجم فایل باید کمتر از ۵ مگابایت باشد");
      return;
    }
    try {
      setUploading(true);
      const res = await careTaskService.uploadEvidence(occurrence.id, file);
      setEvidence((prev) => [
        ...prev,
        { resultType: CareTaskOutputType.File, filePath: res.filePath, fileName: res.fileName, mimeType: res.mimeType },
      ]);
      toast.success("فایل بارگذاری شد");
    } catch {
      toast.error("بارگذاری فایل انجام نشد");
    } finally {
      setUploading(false);
    }
  }

  const busy = start.isPending || complete.isPending || skip.isPending || cancel.isPending || approve.isPending || reject.isPending;

  return (
    <>
      <div
        className={cn("fixed inset-0 z-40 bg-slate-900/40 transition-opacity", open ? "opacity-100" : "pointer-events-none opacity-0")}
        onClick={onClose}
        aria-hidden
      />
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-50 flex w-full max-w-md flex-col bg-white shadow-2xl transition-transform duration-300",
          open ? "translate-x-0" : "-translate-x-full",
        )}
      >
        {occurrence && (
          <>
            <header className="flex items-start justify-between gap-3 border-b border-slate-100 p-4">
              <div className="min-w-0">
                <p className="text-[11px] text-slate-400">{occurrence.careRecipientName} · {occurrence.categoryTitle}</p>
                <h2 className="mt-0.5 truncate text-base font-black text-slate-900">{occurrence.taskTitle}</h2>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  <span className={cn("rounded-full border px-2 py-0.5 text-[10px] font-bold", careTaskStatusClasses[occurrence.status])}>{careTaskStatusLabels[occurrence.status]}</span>
                  <span className={cn("rounded-full border px-2 py-0.5 text-[10px] font-bold", careTaskPriorityClasses[occurrence.priority])}>{careTaskPriorityLabels[occurrence.priority]}</span>
                  <span className={cn("rounded-full border px-2 py-0.5 text-[10px] font-bold", careApprovalStatusClasses[occurrence.approvalStatus])}>{careApprovalStatusLabels[occurrence.approvalStatus]}</span>
                </div>
              </div>
              <button type="button" onClick={onClose} className="rounded-xl p-2 text-slate-400 hover:bg-slate-100" aria-label="بستن">
                <X className="h-4 w-4" />
              </button>
            </header>

            <div className="flex-1 space-y-4 overflow-y-auto p-4">
              <div className="rounded-2xl bg-slate-50 p-3 text-xs text-slate-600">
                <p className="flex items-center gap-1.5 font-bold text-slate-700">
                  <Clock className="h-3.5 w-3.5" /> زمان‌بندی: {formatCareDateTime(occurrence.scheduledForUtc)}
                </p>
                {occurrence.instructions && <p className="mt-2 leading-6">{occurrence.instructions}</p>}
                {occurrence.assignedToName && <p className="mt-1 text-[11px] text-slate-400">مسئول: {occurrence.assignedToName}</p>}
                {occurrence.isOverdue && <p className="mt-2 font-bold text-rose-600">این وظیفه از موعد گذشته است.</p>}
              </div>

              {occurrence.status === CareTaskStatus.Completed && (
                <div className="space-y-2 rounded-2xl border border-teal-100 bg-teal-50/40 p-3 text-xs">
                  <p className="font-bold text-teal-800">نتیجه ثبت‌شده</p>
                  {occurrence.results?.length ? (
                    occurrence.results.map((r) => (
                      <div key={r.id} className="rounded-xl bg-white p-2">
                        <p className="text-slate-700">
                          {r.resultType === CareTaskOutputType.Number
                            ? `${r.numericValue ?? ""} ${r.unit ?? ""}`.trim()
                            : r.resultType === CareTaskOutputType.Text
                              ? r.textValue
                              : r.fileName}
                        </p>
                        <p className="text-[10px] text-slate-400">{formatCareDateTime(r.recordedAtUtc)}</p>
                      </div>
                    ))
                  ) : (
                    <p className="text-slate-500">بدون نتیجه ثبت‌شده</p>
                  )}
                  {occurrence.notes && <p className="text-slate-600">یادداشت: {occurrence.notes}</p>}
                </div>
              )}

              {(occurrence.status === CareTaskStatus.Pending || occurrence.status === CareTaskStatus.InProgress) && (
                <div className="space-y-3">
                  {(occurrence.outputType === CareTaskOutputType.Number || occurrence.outputType === CareTaskOutputType.Multiple) && (
                    <label className="block space-y-1">
                      <span className="text-xs font-bold text-slate-700">مقدار عددی</span>
                      <input type="number" className={inputClass} value={numericValue} onChange={(e) => setNumericValue(e.target.value)} />
                    </label>
                  )}
                  {(occurrence.outputType === CareTaskOutputType.Text || occurrence.outputType === CareTaskOutputType.Multiple) && (
                    <label className="block space-y-1">
                      <span className="text-xs font-bold text-slate-700">متن نتیجه</span>
                      <textarea className={`${inputClass} min-h-16`} value={textValue} onChange={(e) => setTextValue(e.target.value)} />
                    </label>
                  )}
                  <label className="block space-y-1">
                    <span className="text-xs font-bold text-slate-700">یادداشت اجرا</span>
                    <textarea className={`${inputClass} min-h-16`} value={notes} onChange={(e) => setNotes(e.target.value)} />
                  </label>
                  {occurrence.isOverdue && (
                    <label className="block space-y-1">
                      <span className="text-xs font-bold text-amber-700">علت تأخیر</span>
                      <input className={inputClass} value={lateReason} onChange={(e) => setLateReason(e.target.value)} />
                    </label>
                  )}
                  {occurrence.requiresEvidence && (
                    <div className="rounded-2xl border border-dashed border-slate-200 p-3">
                      <label className="flex cursor-pointer items-center gap-2 text-xs font-bold text-slate-600">
                        <FileUp className="h-4 w-4" />
                        {uploading ? "در حال بارگذاری..." : "بارگذاری مدرک (تصویر/PDF، حداکثر ۵MB)"}
                        <input type="file" className="hidden" accept="image/*,application/pdf" onChange={(e) => onUpload(e.target.files?.[0])} />
                      </label>
                      {evidence.map((e, i) => (
                        <p key={i} className="mt-2 text-[11px] text-teal-700">✓ {e.fileName}</p>
                      ))}
                    </div>
                  )}
                  <label className="block space-y-1">
                    <span className="text-xs font-bold text-amber-700">علت عدم اجرا (در صورت رد کردن)</span>
                    <input className={inputClass} value={skipReason} onChange={(e) => setSkipReason(e.target.value)} />
                  </label>
                </div>
              )}

              {occurrence.status === CareTaskStatus.Completed && occurrence.approvalStatus === CareApprovalStatus.Pending && canApprove && (
                <label className="block space-y-1">
                  <span className="text-xs font-bold text-rose-700">علت رد تأیید (در صورت رد)</span>
                  <input className={inputClass} value={rejectReason} onChange={(e) => setRejectReason(e.target.value)} />
                </label>
              )}
            </div>

            <footer className="space-y-2 border-t border-slate-100 p-4">
              {(occurrence.status === CareTaskStatus.Pending || occurrence.status === CareTaskStatus.InProgress) && (
                <div className="flex flex-wrap gap-2">
                  {occurrence.status === CareTaskStatus.Pending && (
                    <button type="button" disabled={busy} onClick={() => start.mutate()} className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-sky-600 px-3 py-2 text-xs font-bold text-white disabled:opacity-40">
                      <Play className="h-4 w-4" /> شروع
                    </button>
                  )}
                  <button type="button" disabled={busy} onClick={() => complete.mutate()} className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-teal-600 px-3 py-2 text-xs font-bold text-white disabled:opacity-40">
                    <CheckCircle2 className="h-4 w-4" /> ثبت اجرا
                  </button>
                  <button type="button" disabled={busy || skipReason.trim().length < 2} onClick={() => skip.mutate()} className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-bold text-amber-700 disabled:opacity-40">
                    <SkipForward className="h-4 w-4" /> عدم اجرا
                  </button>
                  <button type="button" disabled={busy} onClick={() => cancel.mutate()} className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold text-slate-500 disabled:opacity-40">
                    <Ban className="h-4 w-4" /> لغو
                  </button>
                </div>
              )}

              {occurrence.status === CareTaskStatus.Completed && occurrence.approvalStatus === CareApprovalStatus.Pending && canApprove && (
                <div className="flex gap-2">
                  <button type="button" disabled={busy} onClick={() => approve.mutate()} className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-teal-600 px-3 py-2 text-xs font-bold text-white disabled:opacity-40">
                    <ThumbsUp className="h-4 w-4" /> تأیید
                  </button>
                  <button type="button" disabled={busy || rejectReason.trim().length < 2} onClick={() => reject.mutate()} className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-rose-600 px-3 py-2 text-xs font-bold text-white disabled:opacity-40">
                    <ThumbsDown className="h-4 w-4" /> رد
                  </button>
                </div>
              )}

              {occurrence.status !== CareTaskStatus.Pending &&
                occurrence.status !== CareTaskStatus.InProgress &&
                !(occurrence.status === CareTaskStatus.Completed && occurrence.approvalStatus === CareApprovalStatus.Pending) && (
                  <p className="flex items-center justify-center gap-1.5 text-xs text-slate-400">
                    <RotateCcw className="h-3.5 w-3.5" /> این وظیفه در وضعیت فعلی قابل تغییر نیست
                  </p>
                )}
            </footer>
          </>
        )}
      </aside>
    </>
  );
}
