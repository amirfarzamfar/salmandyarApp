"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { ArrowLeft, ArrowRight, CheckCircle2, Clock, ListChecks, Save, Send, Target } from "lucide-react";
import { cn } from "@/lib/utils";
import { carePlanService } from "@/services/care-plan.service";
import { careTaskService } from "@/services/care-task.service";
import { CarePlanStatus, CreateCarePlanDto } from "@/types/care-plan";
import { combineDateAndTime, formatCareTime } from "@/lib/care-plan-format";
import { ConfirmDialog, ConfirmDialogState } from "@/components/admin/content/ConfirmDialog";
import { SmartCarePlanner } from "@/components/care-planner/smart-care-planner";
import { CareAssessmentPanel } from "./care-assessment-panel";
import { CareGoalsPanel } from "./care-goals-panel";
import { CareTasksPanel } from "./care-tasks-panel";
import { CareMedicationsPanel } from "./care-medications-panel";
import { CareMonitorsPanel } from "./care-monitors-panel";
import { Card, Field, inputClass, useCaregiverOptions, usePatientOptions } from "./care-plan-shared";
import { extractApiError } from "@/components/multi-tenancy/MtUi";
import { useUser } from "@/components/auth/UserContext";
import JalaliDateInput from "@/components/admin/ads/JalaliDateInput";

const STEPS = [
  "اطلاعات پایه",
  "ارزیابی",
  "اهداف",
  "وظایف و اقدامات",
  "داروها",
  "پایش",
  "مرور و انتشار",
] as const;

const DRAFT_KEY = "care-plan-wizard-draft";

interface BaseForm {
  careRecipientId: string;
  title: string;
  description: string;
  startDate: string;
  endDate: string;
  primaryCaregiverId: string;
  supervisorId: string;
}

const emptyBase: BaseForm = {
  careRecipientId: "",
  title: "",
  description: "",
  startDate: new Date().toISOString().slice(0, 10),
  endDate: "",
  primaryCaregiverId: "",
  supervisorId: "",
};

/** مشترک noop برای خواندن امن localStorage (بدون منبع تغییری خارجی). */
const noopSubscribe = () => () => {};

function readStoredDraft(): string | null {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(DRAFT_KEY);
}

/**
 * ساخت مقادیر اولیهٔ فرم در حالت «ایجاد»:
 * ابتدا پیش‌نویس محلی، سپس بیمار قفل‌شده و پرستار پیش‌فرض روی آن اعمال می‌شود.
 */
function buildCreateBase(draftRaw: string | null, initialPatientId?: number, defaultCaregiverId?: string): BaseForm {
  let next: BaseForm = { ...emptyBase };
  if (draftRaw) {
    try {
      next = { ...emptyBase, ...(JSON.parse(draftRaw) as BaseForm) };
    } catch {
      /* پیش‌نویس نامعتبر نادیده گرفته می‌شود */
    }
  }
  if (initialPatientId) next = { ...next, careRecipientId: String(initialPatientId) };
  if (defaultCaregiverId) next = { ...next, primaryCaregiverId: defaultCaregiverId };
  return next;
}

export function CarePlanWizard({
  planId: initialPlanId,
  initialPatientId,
  defaultCaregiverId,
  basePath = "/dashboard/admin/care-plans",
}: {
  planId?: number;
  /** در حالت ایجاد، شناسهٔ بیمار قفل‌شده (مثلاً وقتی از پنل پرستار باز می‌شود). */
  initialPatientId?: number;
  /** در حالت ایجاد، پرستار مسئول پیش‌فرض (مثلاً کاربر جاری در پنل پرستار). */
  defaultCaregiverId?: string;
  /** مسیر پایهٔ ناوبری داخلی (پیش‌فرض پنل مدیر). */
  basePath?: string;
}) {
  const router = useRouter();
  const qc = useQueryClient();
  const [step, setStep] = useState(0);
  const [planId, setPlanId] = useState<number | null>(initialPlanId ?? null);
  const [base, setBase] = useState<BaseForm>(() =>
    initialPlanId ? { ...emptyBase } : buildCreateBase(null, initialPatientId, defaultCaregiverId),
  );
  const [lockedPatient, setLockedPatient] = useState(() => Boolean(!initialPlanId && initialPatientId));
  const [publishConfirm, setPublishConfirm] = useState<ConfirmDialogState | null>(null);

  const { patients } = usePatientOptions();
  const caregivers = useCaregiverOptions("Nurse");
  const supervisors = useCaregiverOptions("Supervisor");
  const { user } = useUser();

  // گاهی کاربر جاری (مثلاً پرستار) در فهرست پرستاران قابل‌تخصیص نیست؛ او را به فهرست اضافه می‌کنیم.
  const caregiverOptions = useMemo(() => {
    const list = caregivers.users.map((u) => ({ id: u.id, label: `${u.firstName ?? ""} ${u.lastName ?? ""}`.trim() }));
    if (defaultCaregiverId && user && user.id === defaultCaregiverId && !list.some((option) => option.id === defaultCaregiverId)) {
      list.unshift({ id: defaultCaregiverId, label: `${user.firstName ?? ""} ${user.lastName ?? ""}`.trim() || "من" });
    }
    return list;
  }, [caregivers.users, defaultCaregiverId, user]);

  const existing = useQuery({
    queryKey: ["care-plan", initialPlanId],
    queryFn: () => carePlanService.getById(initialPlanId!),
    enabled: Boolean(initialPlanId),
  });

  // عناوین وظایف فعلی برنامه (برای جلوگیری از افزودن اقدام تکراری در برنامه‌ریزی هوشمند).
  const planTasks = useQuery({
    queryKey: ["care-tasks", planId],
    queryFn: () => careTaskService.getTasks({ planId: planId! }),
    enabled: Boolean(planId),
  });
  const existingTaskTitles = useMemo(() => (planTasks.data ?? []).map((t) => t.title), [planTasks.data]);
  // اقدامات فعال برای پیش‌نمایش پیش از انتشار.
  const previewTasks = useMemo(() => (planTasks.data ?? []).filter((t) => t.isActive).slice(0, 20), [planTasks.data]);

  // همگام‌سازی بدون افکت (الگوی «تنظیم state هنگام رندر»)؛ سازگار با SSR/هیدریشن و React Compiler.
  const [draftApplied, setDraftApplied] = useState(false);
  const [syncedPlanId, setSyncedPlanId] = useState<number | null>(null);
  // پیش‌نویس محلی فقط در کلاینت خوانده می‌شود (اسنپ‌شات سرور null است تا هیدریشن بدون اختلاف بماند).
  const storedDraft = useSyncExternalStore(noopSubscribe, readStoredDraft, () => null);

  // بازیابی پیش‌نویس محلی در حالت ایجاد؛ یک‌بار و پس از هیدریشن اعمال می‌شود.
  if (!initialPlanId && !draftApplied && storedDraft !== null) {
    setDraftApplied(true);
    setBase(buildCreateBase(storedDraft, initialPatientId, defaultCaregiverId));
  }

  // پر کردن فرم در حالت ویرایش از دادهٔ سرور (پس از دریافت برنامه).
  if (existing.data && existing.data.id !== syncedPlanId) {
    const p = existing.data;
    setSyncedPlanId(p.id);
    setBase({
      careRecipientId: String(p.careRecipientId),
      title: p.title,
      description: p.description ?? "",
      startDate: p.startDate.slice(0, 10),
      endDate: p.endDate ? p.endDate.slice(0, 10) : "",
      primaryCaregiverId: p.primaryCaregiverId ?? "",
      supervisorId: p.supervisorId ?? "",
    });
    setPlanId(p.id);
    setLockedPatient(true);
  }

  const saveBase = useMutation({
    mutationFn: async () => {
      const dto: CreateCarePlanDto = {
        careRecipientId: Number(base.careRecipientId),
        title: base.title.trim(),
        description: base.description,
        startDate: combineDateAndTime(base.startDate, "00:00")!,
        endDate: base.endDate ? combineDateAndTime(base.endDate, "23:59") : null,
        primaryCaregiverId: base.primaryCaregiverId || null,
        supervisorId: base.supervisorId || null,
      };
      if (planId) {
        return carePlanService.update(planId, {
          title: dto.title,
          description: dto.description,
          startDate: dto.startDate,
          endDate: dto.endDate,
          primaryCaregiverId: dto.primaryCaregiverId ?? null,
          supervisorId: dto.supervisorId ?? null,
          version: existing.data?.version ?? 1,
        });
      }
      return carePlanService.create(dto);
    },
    onSuccess: (plan) => {
      setPlanId(plan.id);
      qc.invalidateQueries({ queryKey: ["care-plan", plan.id] });
      qc.invalidateQueries({ queryKey: ["care-plans"] });
      if (!initialPlanId) {
        window.localStorage.removeItem(DRAFT_KEY);
        router.replace(`${basePath}/${plan.id}/edit`);
      }
      toast.success("اطلاعات پایه ذخیره شد");
      setStep(1);
    },
    onError: (error) => toast.error(extractApiError(error, "ذخیره اطلاعات پایه انجام نشد")),
  });

  const publish = useMutation({
    mutationFn: () => carePlanService.changeStatus(planId!, "publish", {}),
    onSuccess: () => {
      toast.success("برنامه منتشر شد");
      qc.invalidateQueries({ queryKey: ["care-plans"] });
      router.push(`${basePath}/${planId}`);
    },
    onError: (error) => toast.error(extractApiError(error, "انتشار برنامه انجام نشد")),
  });

  const canSaveBase = base.careRecipientId !== "" && base.title.trim().length >= 2 && base.startDate !== "";
  const baseValid = useMemo(() => canSaveBase, [canSaveBase]);

  const persistDraft = (next: BaseForm) => {
    setBase(next);
    if (!initialPlanId) window.localStorage.setItem(DRAFT_KEY, JSON.stringify(next));
  };

  const goNext = () => {
    if (step === 0) {
      if (!baseValid) {
        toast.error("بیمار، عنوان و تاریخ شروع الزامی است");
        return;
      }
      saveBase.mutate();
      return;
    }
    setStep((s) => Math.min(STEPS.length - 1, s + 1));
  };

  const canEditStructure = planId !== null && existing.data && existing.data.status !== CarePlanStatus.Archived;

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-black text-slate-900">{initialPlanId ? "ویرایش برنامه مراقبتی" : "برنامه مراقبتی جدید"}</h1>
          <p className="mt-1 text-xs text-slate-500">فرم چندمرحله‌ای؛ پیش‌نویس اطلاعات پایه به‌صورت خودکار ذخیره می‌شود.</p>
        </div>
        {planId && existing.data && (
          <button
            type="button"
            onClick={() => router.push(`${basePath}/${planId}`)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-600"
          >
            مشاهده جزئیات
          </button>
        )}
      </header>

      <ol className="flex flex-wrap gap-2">
        {STEPS.map((label, index) => (
          <li key={label}>
            <button
              type="button"
              onClick={() => setStep(index)}
              className={cn(
                "rounded-full border px-3 py-1.5 text-[11px] font-bold transition",
                index === step
                  ? "border-teal-300 bg-teal-100 text-teal-800"
                  : index < step
                    ? "border-teal-100 bg-white text-teal-600"
                    : "border-slate-200 bg-white text-slate-400",
              )}
            >
              {index + 1}. {label}
            </button>
          </li>
        ))}
      </ol>

      {step === 0 && (
        <Card>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="بیمار">
              <select
                className={inputClass}
                value={base.careRecipientId}
                disabled={lockedPatient}
                onChange={(e) => persistDraft({ ...base, careRecipientId: e.target.value })}
              >
                <option value="">انتخاب بیمار...</option>
                {patients.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.firstName} {p.lastName}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="عنوان برنامه">
              <input className={inputClass} value={base.title} onChange={(e) => persistDraft({ ...base, title: e.target.value })} />
            </Field>
            <Field label="تاریخ شروع">
              <JalaliDateInput value={base.startDate} onChange={(v) => persistDraft({ ...base, startDate: v })} />
            </Field>
            <Field label="تاریخ پایان (اختیاری)">
              <JalaliDateInput value={base.endDate} onChange={(v) => persistDraft({ ...base, endDate: v })} />
            </Field>
            <Field label="پرستار مسئول">
              <select className={inputClass} value={base.primaryCaregiverId} onChange={(e) => persistDraft({ ...base, primaryCaregiverId: e.target.value })}>
                <option value="">تخصیص‌نیافته</option>
                {caregiverOptions.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.label}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="سوپروایزر">
              <select className={inputClass} value={base.supervisorId} onChange={(e) => persistDraft({ ...base, supervisorId: e.target.value })}>
                <option value="">تخصیص‌نیافته</option>
                {supervisors.users.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.firstName} {u.lastName}
                  </option>
                ))}
              </select>
            </Field>
            <div className="sm:col-span-2">
              <Field label="توضیحات">
                <textarea className={`${inputClass} min-h-24`} value={base.description} onChange={(e) => persistDraft({ ...base, description: e.target.value })} />
              </Field>
            </div>
          </div>
        </Card>
      )}

      {step > 0 && step < 6 && (
        <div className="space-y-4">
          {!planId ? (
            <Card className="text-center text-xs text-amber-700">
              برای تکمیل این مرحله ابتدا اطلاعات پایه را ذخیره کنید.
            </Card>
          ) : (
            <>
              {step === 1 && <CareAssessmentPanel planId={planId} initial={existing.data?.assessment ?? null} />}
              {step === 2 && <CareGoalsPanel planId={planId} />}
              {step === 3 && (
                <div className="space-y-4">
                  <SmartCarePlanner
                    planId={planId}
                    careRecipientId={existing.data?.careRecipientId ?? (base.careRecipientId ? Number(base.careRecipientId) : 0)}
                    existingTitles={existingTaskTitles}
                    onPlanChanged={() => {
                      qc.invalidateQueries({ queryKey: ["care-tasks", planId] });
                      qc.invalidateQueries({ queryKey: ["care-plan", planId] });
                    }}
                  />
                  <CareTasksPanel planId={planId} />
                </div>
              )}
              {step === 4 && (
                <CareMedicationsPanel
                  planId={planId}
                  patientId={existing.data?.careRecipientId ?? (base.careRecipientId ? Number(base.careRecipientId) : null)}
                />
              )}
              {step === 5 && <CareMonitorsPanel planId={planId} />}
            </>
          )}
        </div>
      )}

      {step === 6 && (
        <div className="space-y-4">
          <Card>
            <div className="flex flex-col items-center gap-3 text-center">
              <CheckCircle2 className="h-10 w-10 text-teal-600" />
              <p className="text-sm font-bold text-slate-800">پیش‌نمایش و مرور نهایی برنامه</p>
              <p className="max-w-md text-xs leading-6 text-slate-500">
                پیش از انتشار، خلاصه برنامه را بررسی کنید. پس از انتشار، برنامه برای بیمار و خانواده در پورتال قابل مشاهده
                خواهد بود و زمان‌بندی اقدامات فعال می‌شود. پس از انتشار، نسخه جدید ثبت می‌گردد.
              </p>
              {planId && existing.data && (
                <div className="grid w-full max-w-lg grid-cols-2 gap-2 text-right text-xs sm:grid-cols-4">
                  <div className="rounded-xl bg-slate-50 p-2"><p className="text-slate-400">اهداف</p><p className="font-black text-slate-800">{existing.data.goals.length}</p></div>
                  <div className="rounded-xl bg-slate-50 p-2"><p className="text-slate-400">وظایف فعال</p><p className="font-black text-slate-800">{existing.data.activeTasksCount}</p></div>
                  <div className="rounded-xl bg-slate-50 p-2"><p className="text-slate-400">داروها</p><p className="font-black text-slate-800">{existing.data.medications.length}</p></div>
                  <div className="rounded-xl bg-slate-50 p-2"><p className="text-slate-400">پایش‌ها</p><p className="font-black text-slate-800">{existing.data.vitalMonitors.length}</p></div>
                </div>
              )}
            </div>
          </Card>

          {planId && (
            <Card>
              <div className="space-y-4">
                <div>
                  <p className="mb-2 flex items-center gap-1.5 text-xs font-black text-slate-700">
                    <ListChecks className="h-4 w-4 text-teal-600" /> اقدامات برنامه ({previewTasks.length})
                  </p>
                  {planTasks.isPending ? (
                    <div className="h-16 animate-pulse rounded-2xl bg-slate-50" />
                  ) : previewTasks.length === 0 ? (
                    <p className="rounded-2xl border border-dashed border-amber-200 bg-amber-50 px-4 py-3 text-center text-xs leading-6 text-amber-800">
                      هنوز اقدامی برای برنامه ثبت نشده است؛ بدون اقدام، برنامه‌ای برای پیگیری بیمار در پورتال ایجاد نخواهد شد. می‌توانید از بانک اقدامات یا تمپلیت‌ها استفاده کنید.
                    </p>
                  ) : (
                    <ul className="grid gap-1.5 sm:grid-cols-2">
                      {previewTasks.map((t) => (
                        <li key={t.id} className="flex items-center justify-between gap-2 rounded-xl border border-slate-100 bg-white px-3 py-2">
                          <span className="min-w-0 truncate text-[11px] font-bold text-slate-700">{t.title}</span>
                          <span className="inline-flex shrink-0 items-center gap-1 text-[10px] font-bold text-slate-400">
                            <Clock className="h-3 w-3" /> {formatCareTime(t.scheduledTime)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
                {(existing.data?.goals.length ?? 0) > 0 && (
                  <div>
                    <p className="mb-2 flex items-center gap-1.5 text-xs font-black text-slate-700">
                      <Target className="h-4 w-4 text-teal-600" /> اهداف
                    </p>
                    <ul className="flex flex-wrap gap-1.5">
                      {existing.data!.goals.map((g) => (
                        <li key={g.id} className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[10px] font-bold text-slate-600">{g.title}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </Card>
          )}

          <Card>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs text-slate-500">
                {planId ? "برنامه تا زمان انتشار به‌صورت پیش‌نویس باقی می‌ماند و برای بیمار نمایش داده نمی‌شود." : "برای انتشار ابتدا اطلاعات پایه را ذخیره کنید."}
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={!planId || publish.isPending}
                  onClick={() =>
                    setPublishConfirm({
                      title: "انتشار برنامه مراقبتی",
                      message:
                        "با انتشار، برنامه برای بیمار و خانواده در پورتال قابل مشاهده می‌شود و زمان‌بندی اقدامات آغاز می‌گردد. آیا از انتشار مطمئن هستید؟",
                      confirmLabel: "انتشار برنامه",
                      danger: false,
                    })
                  }
                  className="inline-flex items-center gap-2 rounded-xl bg-teal-600 px-4 py-2 text-xs font-bold text-white disabled:opacity-40"
                >
                  <Send className="h-4 w-4" /> {publish.isPending ? "در حال انتشار..." : "انتشار برنامه"}
                </button>
                {planId && (
                  <button
                    type="button"
                    onClick={() => router.push(`${basePath}/${planId}`)}
                    className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-600"
                  >
                    ذخیره پیش‌نویس و خروج
                  </button>
                )}
              </div>
            </div>
          </Card>
        </div>
      )}

      <div className="flex items-center justify-between">
        <button
          type="button"
          disabled={step === 0}
          onClick={() => setStep((s) => Math.max(0, s - 1))}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-600 disabled:opacity-40"
        >
          <ArrowRight className="h-4 w-4" /> مرحله قبل
        </button>
        {step < STEPS.length - 1 ? (
          <button
            type="button"
            onClick={goNext}
            disabled={saveBase.isPending || (step > 0 && !planId)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white disabled:opacity-40"
          >
            {step === 0 ? <Save className="h-4 w-4" /> : null}
            {step === 0 ? (saveBase.isPending ? "در حال ذخیره..." : "ذخیره و ادامه") : "مرحله بعد"}
            {step !== 0 && <ArrowLeft className="h-4 w-4" />}
          </button>
        ) : (
          <span className="text-[11px] text-slate-400">{canEditStructure ? "" : "برنامه آرشیو شده قابل ویرایش ساختاری نیست"}</span>
        )}
      </div>

      <ConfirmDialog
        state={publishConfirm}
        busy={publish.isPending}
        onCancel={() => setPublishConfirm(null)}
        onConfirm={() => {
          setPublishConfirm(null);
          publish.mutate();
        }}
      />
    </div>
  );
}
