"use client";

import Link from "next/link";
import {
  ArrowLeft,
  Save,
  Upload,
  X,
  Plus,
  Trash2,
  GraduationCap,
  Image as ImageIcon,
  FileText,
  CheckCircle2,
  GripVertical,
  ExternalLink,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { academyService } from "@/services/academy.service";
import { assessmentService } from "@/services/assessment.service";
import {
  CreateTrainingDto,
  MandatoryKind,
  TrainingStatus,
  UpdateTrainingDto,
} from "@/types/academy";
import { toast } from "react-hot-toast";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { cn } from "@/lib/utils";

const MAX_COVER_KB = 900;
const MAX_COVER_BYTES = MAX_COVER_KB * 1024;
const ALLOWED_MIME = ["image/jpeg", "image/jpg", "image/png", "image/webp"];

type AllowedRole = { label: string; value: string };

const ALLOWED_ROLES: AllowedRole[] = [
  { label: "پرستار", value: "Nurse" },
  { label: "کمک‌پرستار", value: "AssistantNurse" },
  { label: "سالمندیار (مراقبت از سالمند)", value: "ElderlyCareAssistant" },
  { label: "فیزیوتراپیست", value: "Physiotherapist" },
];

const CONTENT_TYPE_OPTIONS: { label: string; value: string }[] = [
  { label: "متن / بند", value: "paragraph" },
  { label: "سرتیتر ۲", value: "h2" },
  { label: "سرتیتر ۳", value: "h3" },
  { label: "لیست نامرتب", value: "list" },
  { label: "لیست مرتب", value: "orderedList" },
  { label: "نکات مهم (Callout)", value: "callout" },
  { label: "تصویر", value: "image" },
  { label: "ویدئو", value: "video" },
];

type CalloutStyle = "info" | "warning" | "success" | "danger";
type VideoProvider = "youtube" | "vimeo" | "direct" | "loom";

type TrainingContentBlock =
  | { id: string; type: "paragraph" | "h2" | "h3"; content: string }
  | { id: string; type: "list" | "orderedList"; items: string[] }
  | { id: string; type: "callout"; title?: string; content: string; style: CalloutStyle }
  | { id: string; type: "image"; url: string; alt?: string }
  | { id: string; type: "video"; url: string; provider: VideoProvider };

type FormModel = {
  title: string;
  slug: string;
  shortDescription: string;
  coverImageUrl: string | null;
  categoryId: number | "";
  allowedRoles: string[];
  status: TrainingStatus;
  mandatoryKind: MandatoryKind;
  assessmentFormId: number | "";
  passingThresholdPercent: number | "";
  maxExamAttempts: number | "";
  estimatedDurationMinutes: number | "";
  contentBlocks: TrainingContentBlock[];
  scientificSource: string;
  lastReviewedDate: string;
  approvedBy: string;
};

const EMPTY: FormModel = {
  title: "",
  slug: "",
  shortDescription: "",
  coverImageUrl: null,
  categoryId: "",
  allowedRoles: ["Nurse", "AssistantNurse", "ElderlyCareAssistant"],
  status: TrainingStatus.Draft,
  mandatoryKind: MandatoryKind.None,
  assessmentFormId: "",
  passingThresholdPercent: 70,
  maxExamAttempts: 3,
  estimatedDurationMinutes: 60,
  contentBlocks: [],
  scientificSource: "",
  lastReviewedDate: "",
  approvedBy: "",
};

const uid = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID().slice(0, 8)
    : String(Date.now() + Math.floor(Math.random() * 100000)).slice(-8);

const makeEmptyContentBlock = (type: string): TrainingContentBlock => {
  const id = "b_" + uid();
  switch (type) {
    case "h2":
      return { id, type: "h2", content: "" };
    case "h3":
      return { id, type: "h3", content: "" };
    case "list":
      return { id, type: "list", items: [""] };
    case "orderedList":
      return { id, type: "orderedList", items: [""] };
    case "callout":
      return { id, type: "callout", title: "", content: "", style: "info" };
    case "image":
      return { id, type: "image", url: "", alt: "" };
    case "video":
      return { id, type: "video", url: "", provider: "youtube" };
    default:
      return { id, type: "paragraph", content: "" };
  }
};

const parseBlocksFromJson = (jsonStr?: string | null): TrainingContentBlock[] => {
  if (!jsonStr) return [];
  try {
    const parsed = JSON.parse(jsonStr);
    if (Array.isArray(parsed)) return parsed as TrainingContentBlock[];
    return [];
  } catch {
    return [];
  }
};

export type TrainingFormProps = {
  mode: "create" | "edit";
  initialId?: number;
};

export function AcademyTrainingForm({ mode, initialId }: TrainingFormProps) {
  const router = useRouter();
  const [form, setForm] = useState<FormModel>(EMPTY);
  const [categories, setCategories] = useState<{ id: number; name: string }[]>([]);
  const [forms, setForms] = useState<{ id: number; title: string }[]>([]);
  const [loading, setLoading] = useState(mode === "edit");
  const [submitting, setSubmitting] = useState(false);
  const [uploadingCover, setUploadingCover] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const bootstrap = async () => {
      try {
        const [cats, fs] = await Promise.all([
          academyService.getCategories(true),
          (async () => {
            try {
              const all = await assessmentService.getAllForms();
              return Array.isArray(all) ? all.map((f: any) => ({ id: f.id, title: f.title })) : [];
            } catch {
              return [];
            }
          })(),
        ]);
        setCategories(cats.map((c) => ({ id: c.id, name: c.name })));
        setForms(fs);
      } catch (e) {
        console.error(e);
      }
    };
    bootstrap();
  }, []);

  useEffect(() => {
    if (mode !== "edit" || !initialId) return;
    const load = async () => {
      setLoading(true);
      try {
        const d = await academyService.getAdminTrainingDetail(initialId);
        setForm({
          title: d.title ?? "",
          slug: d.slug ?? "",
          shortDescription: d.shortDescription ?? "",
          coverImageUrl: d.coverImageUrl ?? null,
          categoryId: d.categoryId ?? "",
          allowedRoles: Array.isArray(d.allowedRoles) ? d.allowedRoles : [],
          status: d.status ?? TrainingStatus.Draft,
          mandatoryKind: d.mandatoryKind ?? MandatoryKind.None,
          assessmentFormId: d.assessmentFormId ?? "",
          passingThresholdPercent: d.passingThresholdPercent ?? "",
          maxExamAttempts: d.maxExamAttempts ?? "",
          estimatedDurationMinutes: d.estimatedDurationMinutes ?? "",
          contentBlocks: parseBlocksFromJson((d as any).contentJson ?? null),
          scientificSource: d.scientificSource ?? "",
          lastReviewedDate: d.lastReviewedDate ?? "",
          approvedBy: d.approvedBy ?? "",
        });
      } catch (e: any) {
        console.error(e);
        toast.error(e?.response?.data?.message || "خطا در بارگذاری آموزش");
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [mode, initialId]);

  const isValid = useMemo(() => {
    if (!form.title.trim()) return false;
    if (form.categoryId === "") return false;
    if (!Array.isArray(form.allowedRoles) || form.allowedRoles.length === 0) return false;
    if (form.estimatedDurationMinutes === "" || Number(form.estimatedDurationMinutes) < 0) return false;
    return true;
  }, [form]);

  const setField = <K extends keyof FormModel>(key: K, value: FormModel[K]) =>
    setForm((s) => ({ ...s, [key]: value }));

  const handleCoverFile = async (file: File) => {
    if (!ALLOWED_MIME.includes(file.type)) {
      toast.error("فایل باید از نوع JPG / JPEG / PNG / WEBP باشد");
      return;
    }
    if (file.size > MAX_COVER_BYTES) {
      toast.error(`حجم فایل نباید از ${MAX_COVER_KB} کیلوبایت بیشتر باشد`);
      return;
    }
    setUploadingCover(true);
    try {
      const r = await academyService.uploadTrainingCover(file);
      setField("coverImageUrl", r.url ?? null);
      toast.success("کاور آپلود شد");
    } catch (e: any) {
      console.error(e);
      toast.error(e?.response?.data?.message || "خطا در آپلود");
    } finally {
      setUploadingCover(false);
    }
  };

  const updateBlock = (id: string, patch: Partial<TrainingContentBlock>) => {
    setForm((s) => ({
      ...s,
      contentBlocks: s.contentBlocks.map((b) =>
        b.id === id ? ({ ...b, ...patch } as TrainingContentBlock) : b,
      ),
    }));
  };

  const deleteBlock = (id: string) => {
    setForm((s) => ({ ...s, contentBlocks: s.contentBlocks.filter((b) => b.id !== id) }));
  };

  const addBlock = (type: string) => {
    setForm((s) => ({ ...s, contentBlocks: [...s.contentBlocks, makeEmptyContentBlock(type)] }));
  };

  const submit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!isValid) {
      toast.error("لطفاً همه فیلدهای الزامی را کامل کنید");
      return;
    }
    setSubmitting(true);
    try {
      const contentJson = JSON.stringify(form.contentBlocks);
      const isMandatory =
        form.mandatoryKind === MandatoryKind.Onboarding ||
        form.mandatoryKind === MandatoryKind.ReCertification;

      const basePayload = {
        title: form.title.trim(),
        slug: form.slug.trim() || undefined,
        shortDescription: form.shortDescription.trim(),
        coverImageUrl: form.coverImageUrl,
        categoryId: Number(form.categoryId),
        allowedRoles: form.allowedRoles,
        status: form.status,
        isMandatory,
        mandatoryKind: form.mandatoryKind,
        assessmentFormId: form.assessmentFormId === "" ? null : Number(form.assessmentFormId),
        passingThresholdPercent:
          form.passingThresholdPercent === "" ? null : Number(form.passingThresholdPercent),
        maxExamAttempts:
          form.maxExamAttempts === "" ? undefined : Number(form.maxExamAttempts),
        estimatedDurationMinutes: Number(form.estimatedDurationMinutes) || 0,
        contentJson,
        contentHtml: null as string | null,
        scientificSource: form.scientificSource.trim() || null,
        lastReviewedDate: form.lastReviewedDate || null,
        approvedBy: form.approvedBy.trim() || null,
      };

      if (mode === "create") {
        const dto: CreateTrainingDto = basePayload as CreateTrainingDto;
        const created = await academyService.createTraining(dto);
        toast.success("آموزش با موفقیت ساخته شد");
        router.push(`/dashboard/admin/academy/${created.id}/edit`);
      } else if (initialId != null) {
        const dto: UpdateTrainingDto = basePayload as UpdateTrainingDto;
        await academyService.updateTraining(initialId, dto);
        toast.success("تغییرات ذخیره شد");
        router.refresh();
      }
    } catch (e: any) {
      console.error(e);
      const rawMsg = e?.response?.data?.message;
      const errors = e?.response?.data?.errors;
      let msg: string = rawMsg || "خطا در ثبت";
      if (errors && typeof errors === "object") {
        const parts = Object.entries(errors as Record<string, any>).map(
          ([k, v]) => `${k}: ${String(Array.isArray(v) ? v.join("، ") : v)}`,
        );
        if (parts.length) msg = parts.join(" | ");
      }
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-5xl p-10 text-center text-slate-400">
        در حال بارگذاری فرم...
      </div>
    );
  }

  return (
    <form
      onSubmit={submit}
      className="mx-auto max-w-5xl space-y-6 p-4 md:p-6 pb-40"
    >
      {/* Header */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between sticky top-0 z-30 bg-slate-950/80 backdrop-blur-md border-b border-slate-800 -mx-4 -mt-4 md:-mx-6 md:-mt-6 px-4 md:px-6 py-4">
        <div>
          <Link
            href="/dashboard/admin/academy"
            className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-teal-400 mb-1 transition-colors"
          >
            <ArrowLeft size={14} />
            بازگشت به لیست آموزش‌ها
          </Link>
          <h1 className="text-xl md:text-2xl font-black text-white flex items-center gap-2">
            <GraduationCap className="text-teal-400" />
            {mode === "create" ? "ایجاد آموزش جدید" : "ویرایش آموزش"}
          </h1>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => {
              setField("status", TrainingStatus.Draft);
              submit();
            }}
            disabled={submitting}
            className="hidden md:inline-flex h-11 px-4 rounded-xl bg-slate-700 hover:bg-slate-600 text-white items-center gap-2 disabled:opacity-60 transition-colors"
          >
            ذخیره پیش‌نویس
          </button>
          <button
            type="submit"
            disabled={submitting || !isValid}
            className="inline-flex h-11 px-5 rounded-xl bg-teal-500 hover:bg-teal-600 text-white font-black items-center gap-2 shadow-lg shadow-teal-500/20 disabled:opacity-60 disabled:cursor-not-allowed transition-colors"
          >
            <Save size={16} />
            {submitting ? "در حال ذخیره..." : "ذخیره آموزش"}
          </button>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* LEFT */}
        <div className="lg:col-span-2 space-y-6">
          <Card title="اطلاعات پایه" icon={<FileText size={18} className="text-teal-400" />}>
            <div className="space-y-4">
              <Field label="عنوان آموزش *">
                <input
                  value={form.title}
                  onChange={(e) => setField("title", e.target.value)}
                  placeholder="مثلاً: اصول پانسمان زخم فشار در سالمندان"
                  className={INPUT}
                />
              </Field>
              <div className="grid gap-3 md:grid-cols-2">
                <Field label="Slug (اختیاری)">
                  <input
                    value={form.slug}
                    onChange={(e) => setField("slug", e.target.value)}
                    placeholder="wound-care-essentials"
                    className={cn(INPUT, "font-mono text-xs")}
                    dir="ltr"
                  />
                </Field>
                <Field label="مدت مطالعه تقریبی (دقیقه) *">
                  <input
                    type="number"
                    min={0}
                    value={String(form.estimatedDurationMinutes)}
                    onChange={(e) =>
                      setField(
                        "estimatedDurationMinutes",
                        e.target.value === "" ? "" : Number(e.target.value),
                      )
                    }
                    className={INPUT}
                  />
                </Field>
              </div>
              <Field label="توضیحات کوتاه / چکیده *">
                <textarea
                  rows={3}
                  value={form.shortDescription}
                  onChange={(e) => setField("shortDescription", e.target.value)}
                  placeholder="خلاصه‌ای از آنچه پرسنل پس از گذراندن این آموزش خواهند آموخت..."
                  className={cn(INPUT, "!h-auto !py-2.5 resize-none")}
                />
              </Field>
              <Field label="تصویر کاور">
                <div className="rounded-xl border border-dashed border-slate-600 p-4 bg-slate-900/30 space-y-3">
                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      disabled={uploadingCover}
                      className="inline-flex h-10 px-4 rounded-lg bg-teal-500/15 hover:bg-teal-500/25 text-teal-300 font-bold items-center gap-2 transition-colors"
                    >
                      <Upload size={16} />
                      {uploadingCover ? "در حال آپلود..." : "انتخاب فایل کاور"}
                    </button>
                    <div className="text-xs text-slate-400">
                      حداکثر {MAX_COVER_KB} کیلوبایت — JPG / JPEG / PNG / WEBP
                    </div>
                    {form.coverImageUrl && (
                      <button
                        type="button"
                        onClick={() => setField("coverImageUrl", null)}
                        className="mr-auto inline-flex items-center gap-1 text-xs text-rose-400 hover:text-rose-300 transition-colors"
                      >
                        <X size={14} />
                        حذف کاور
                      </button>
                    )}
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept={ALLOWED_MIME.join(",")}
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) handleCoverFile(f);
                        if (fileInputRef.current) fileInputRef.current.value = "";
                      }}
                    />
                  </div>
                  <div className="flex gap-3 flex-wrap">
                    {form.coverImageUrl ? (
                      <div className="relative h-40 w-full max-w-sm overflow-hidden rounded-lg border border-slate-700">
                        <Image
                          src={form.coverImageUrl}
                          alt="cover"
                          fill
                          sizes="400px"
                          className="object-cover"
                        />
                      </div>
                    ) : (
                      <div className="h-36 w-full max-w-sm rounded-lg bg-slate-800/80 border border-slate-700 flex flex-col items-center justify-center text-slate-500 gap-2">
                        <ImageIcon size={26} />
                        <span className="text-xs">هنوز کاور انتخاب نشده است</span>
                      </div>
                    )}
                  </div>
                </div>
              </Field>
            </div>
          </Card>

          {/* Content editor */}
          <Card
            title="محتوای آموزشی"
            subtitle="ساختار متنوع محتوا (تیتر، بند، لیست، تصویر، ویدئو، نکات مهم)"
            icon={<FileText size={18} className="text-teal-400" />}
          >
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-bold text-slate-400 mr-1">افزودن بخش:</span>
                {CONTENT_TYPE_OPTIONS.map((o) => (
                  <button
                    key={o.value}
                    type="button"
                    onClick={() => addBlock(o.value)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-700/60 hover:bg-teal-500/20 text-slate-200 hover:text-teal-300 text-xs font-bold transition-colors"
                  >
                    <Plus size={12} />
                    {o.label}
                  </button>
                ))}
              </div>

              <div className="space-y-3">
                {form.contentBlocks.length === 0 && (
                  <EmptyBlock>
                    هنوز بخشی اضافه نشده است. با دکمه‌های بالا شروع کنید.
                  </EmptyBlock>
                )}
                {form.contentBlocks.map((b, i) => (
                  <ContentBlockEditor
                    key={b.id}
                    index={i}
                    block={b}
                    onChange={(p) => updateBlock(b.id, p)}
                    onDelete={() => deleteBlock(b.id)}
                  />
                ))}
              </div>
            </div>
          </Card>

          {/* Validity */}
          <Card
            title="اعتبار محتوای بالینی (اختیاری)"
            subtitle="برای آموزش‌های پرستاری و مراقبت از سالمند، منبع و تاریخ بازبینی ثبت کنید"
            icon={<CheckCircle2 size={18} className="text-teal-400" />}
          >
            <div className="space-y-4">
              <Field label="منبع علمی / مرجع">
                <input
                  value={form.scientificSource}
                  onChange={(e) => setField("scientificSource", e.target.value)}
                  placeholder="مثلاً: کتاب اصول پرستاری سالمندی، ویرایش نهم / رهنمودهای وزارت بهداشت"
                  className={INPUT}
                />
              </Field>
              <div className="grid gap-3 md:grid-cols-2">
                <Field label="تاریخ آخرین بازبینی محتوا">
                  <input
                    type="date"
                    value={form.lastReviewedDate}
                    onChange={(e) => setField("lastReviewedDate", e.target.value)}
                    className={INPUT}
                  />
                </Field>
                <Field label="مسئول تأیید محتوا">
                  <input
                    value={form.approvedBy}
                    onChange={(e) => setField("approvedBy", e.target.value)}
                    placeholder="نام و سمت — مثلاً: مریم رضایی، کارشناس ارشد پرستاری"
                    className={INPUT}
                  />
                </Field>
              </div>
            </div>
          </Card>
        </div>

        {/* RIGHT */}
        <div className="space-y-6">
          <Card title="دسترسی و انتشار" icon={<GripVertical size={18} className="text-teal-400" />}>
            <div className="space-y-4">
              <Field label="دسته‌بندی *">
                <select
                  value={String(form.categoryId)}
                  onChange={(e) =>
                    setField(
                      "categoryId",
                      e.target.value === "" ? "" : Number(e.target.value),
                    )
                  }
                  className={INPUT}
                >
                  <option value="">— انتخاب دسته‌بندی —</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="وضعیت انتشار">
                <select
                  value={String(form.status)}
                  onChange={(e) =>
                    setField("status", Number(e.target.value) as TrainingStatus)
                  }
                  className={INPUT}
                >
                  {[
                    { v: TrainingStatus.Draft, l: "پیش‌نویس" },
                    { v: TrainingStatus.Published, l: "منتشر شده" },
                    { v: TrainingStatus.Archived, l: "آرشیو / غیرفعال" },
                  ].map((o) => (
                    <option key={o.v} value={o.v}>
                      {o.l}
                    </option>
                  ))}
                </select>
              </Field>
              <Field
                label="نقش‌های مجاز *"
                subtitle="فقط کاربران با این نقش‌ها آموزش را مشاهده می‌کنند"
              >
                <div className="grid grid-cols-1 gap-2">
                  {ALLOWED_ROLES.map((r) => {
                    const checked = form.allowedRoles.includes(r.value);
                    return (
                      <label
                        key={r.value}
                        className={cn(
                          "flex items-center gap-2 rounded-xl px-3 py-2.5 border cursor-pointer transition-colors",
                          checked
                            ? "bg-teal-500/10 border-teal-500/40 text-teal-200"
                            : "bg-slate-900/40 border-slate-700/70 text-slate-300 hover:border-slate-600",
                        )}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setField(
                              "allowedRoles",
                              checked
                                ? form.allowedRoles.filter((x) => x !== r.value)
                                : [...form.allowedRoles, r.value],
                            )
                          }
                          className="w-4 h-4 accent-teal-500"
                        />
                        <span className="text-sm font-bold">{r.label}</span>
                      </label>
                    );
                  })}
                </div>
              </Field>
            </div>
          </Card>

          <Card
            title="اجباری بودن آموزش"
            subtitle="آموزش‌های اجباری در داشبورد پرسنل هشدار داده می‌شوند"
            icon={<GraduationCap size={18} className="text-amber-400" />}
          >
            <select
              value={String(form.mandatoryKind)}
              onChange={(e) =>
                setField("mandatoryKind", Number(e.target.value) as MandatoryKind)
              }
              className={INPUT}
            >
              <option value={MandatoryKind.None}>اختیاری</option>
              <option value={MandatoryKind.Onboarding}>
                اجباری برای شروع همکاری (Onboarding)
              </option>
              <option value={MandatoryKind.ReCertification}>
                اجباری برای تمدید صلاحیت (Re-Certification)
              </option>
            </select>
          </Card>

          <Card
            title="آزمون پایانی"
            subtitle="با آزمون‌ساز فعلی پروژه متصل می‌شود"
            icon={<FileText size={18} className="text-indigo-400" />}
          >
            <div className="space-y-4">
              <Field label="انتخاب آزمون (Assessment Form)">
                <div className="flex gap-2">
                  <select
                    value={String(form.assessmentFormId)}
                    onChange={(e) =>
                      setField(
                        "assessmentFormId",
                        e.target.value === "" ? "" : Number(e.target.value),
                      )
                    }
                    className={INPUT}
                  >
                    <option value="">— بدون آزمون —</option>
                    {forms.map((f) => (
                      <option key={f.id} value={f.id}>
                        [{f.id}] {f.title}
                      </option>
                    ))}
                  </select>
                  <Link
                    href="/dashboard/admin/assessments"
                    target="_blank"
                    rel="noreferrer"
                    title="مدیریت آزمون‌ها در پنل آزمون‌ساز"
                    className="h-10 px-3 rounded-xl bg-slate-700/60 hover:bg-slate-600 text-slate-200 inline-flex items-center transition-colors"
                  >
                    <ExternalLink size={14} />
                  </Link>
                </div>
              </Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label="حد نصاب قبولی (%)">
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={String(form.passingThresholdPercent)}
                    onChange={(e) => {
                      const v = e.target.value === "" ? "" : Number(e.target.value);
                      setField(
                        "passingThresholdPercent",
                        typeof v === "number" ? Math.max(0, Math.min(100, v)) : v,
                      );
                    }}
                    placeholder="70"
                    className={INPUT}
                  />
                </Field>
                <Field label="دفعات مجاز آزمون">
                  <input
                    type="number"
                    min={0}
                    value={String(form.maxExamAttempts)}
                    onChange={(e) =>
                      setField(
                        "maxExamAttempts",
                        e.target.value === "" ? "" : Number(e.target.value),
                      )
                    }
                    placeholder="نامحدود"
                    className={INPUT}
                  />
                </Field>
              </div>
              {form.assessmentFormId !== "" && (
                <div className="rounded-lg bg-indigo-500/10 ring-1 ring-indigo-500/20 p-3 text-xs text-indigo-200 leading-7">
                  پس از تکمیل مطالعه، پرسنل می‌توانند در این آزمون شرکت کنند. نمره و
                  وضعیت قبولی از روی ارسال در آزمون‌ساز فعلی محاسبه می‌شود.
                </div>
              )}
            </div>
          </Card>
        </div>
      </div>
    </form>
  );
}

const INPUT =
  "w-full h-10 px-3 rounded-xl bg-slate-900/60 border border-slate-700/80 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-teal-500 transition-colors";

function Field({
  label,
  subtitle,
  children,
}: {
  label: string;
  subtitle?: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block space-y-1.5">
      <div className="space-y-0.5">
        <span className="text-xs font-black text-slate-300">{label}</span>
        {subtitle && <p className="text-[11px] text-slate-500 leading-5">{subtitle}</p>}
      </div>
      {children}
    </label>
  );
}

function Card({
  title,
  subtitle,
  icon,
  children,
}: {
  title: string;
  subtitle?: string;
  icon: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-2xl bg-slate-800/80 border border-slate-700/60 p-4 md:p-5 space-y-4">
      <div className="flex items-start gap-3 border-b border-slate-700/60 pb-3">
        <div className="w-9 h-9 rounded-xl bg-teal-500/10 flex items-center justify-center flex-shrink-0 mt-0.5">
          {icon}
        </div>
        <div className="min-w-0">
          <h3 className="text-sm md:text-base font-black text-white">{title}</h3>
          {subtitle && <p className="text-xs text-slate-400 mt-0.5 leading-6">{subtitle}</p>}
        </div>
      </div>
      {children}
    </section>
  );
}

function EmptyBlock({ children }: { children: React.ReactNode }) {
  return (
    <div className="rounded-xl bg-slate-900/30 ring-1 ring-dashed ring-slate-700 px-4 py-10 text-center text-sm text-slate-500">
      {children}
    </div>
  );
}

function ContentBlockEditor({
  block,
  index,
  onChange,
  onDelete,
}: {
  block: TrainingContentBlock;
  index: number;
  onChange: (p: Partial<TrainingContentBlock>) => void;
  onDelete: () => void;
}) {
  const fieldStyle =
    "w-full px-3 py-2.5 rounded-xl bg-slate-900/60 border border-slate-700 text-sm text-white focus:outline-none focus:border-teal-500 transition-colors";

  const typeLabel =
    CONTENT_TYPE_OPTIONS.find((o) => o.value === block.type)?.label ?? block.type;

  return (
    <div className="rounded-2xl bg-slate-900/40 border border-slate-700/70 p-4 space-y-3 group">
      <div className="flex items-center gap-2">
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-700/60 text-xs font-black text-slate-200">
          #{index + 1} · {typeLabel}
        </span>
        <button
          type="button"
          onClick={onDelete}
          className="mr-auto p-1.5 rounded-lg bg-rose-500/10 text-rose-400 hover:bg-rose-500/20 opacity-0 group-hover:opacity-100 transition-opacity"
          title="حذف این بخش"
        >
          <Trash2 size={14} />
        </button>
      </div>

      {(block.type === "paragraph" ||
        block.type === "h2" ||
        block.type === "h3" ||
        block.type === "callout") && (
        <>
          {block.type === "callout" && (
            <input
              placeholder="عنوان کادر نکات مهم (اختیاری)"
              className={fieldStyle}
              value={block.title ?? ""}
              onChange={(e) => onChange({ title: e.target.value } as any)}
            />
          )}
          <textarea
            rows={block.type === "paragraph" || block.type === "callout" ? 4 : 2}
            placeholder={
              block.type === "h2"
                ? "سرتیتر سطح ۲..."
                : block.type === "h3"
                ? "سرتیتر سطح ۳..."
                : block.type === "callout"
                ? "متن نکات مهم..."
                : "متن آموزشی خود را اینجا بنویسید..."
            }
            className={cn(fieldStyle, "!h-auto resize-none leading-7")}
            value={block.content}
            onChange={(e) => onChange({ content: e.target.value } as any)}
          />
          {block.type === "callout" && (
            <div className="flex gap-2 flex-wrap">
              {(["info", "warning", "success", "danger"] as CalloutStyle[]).map((s) => {
                const active = block.style === s;
                return (
                  <button
                    key={s}
                    type="button"
                    onClick={() => onChange({ style: s } as any)}
                    className={cn(
                      "px-3 py-1.5 rounded-lg text-xs font-bold transition-colors",
                      active
                        ? "bg-teal-500/20 text-teal-300 ring-1 ring-teal-500/30"
                        : "bg-slate-700/60 text-slate-300 hover:bg-slate-700",
                    )}
                  >
                    {s === "info"
                      ? "اطلاعاتی"
                      : s === "warning"
                      ? "هشدار"
                      : s === "success"
                      ? "موفقیت"
                      : "خطر"}
                  </button>
                );
              })}
            </div>
          )}
        </>
      )}

      {(block.type === "list" || block.type === "orderedList") && (
        <div className="space-y-2">
          {block.items.map((it: string, i: number, arr: string[]) => (
            <div key={i} className="flex gap-2">
              <span className="w-8 h-10 flex items-center justify-center text-xs font-bold text-slate-400 bg-slate-800 rounded-lg border border-slate-700/60 flex-shrink-0">
                {block.type === "orderedList" ? `${i + 1}.` : "•"}
              </span>
              <input
                value={it}
                onChange={(e) => {
                  const next = [...arr];
                  next[i] = e.target.value;
                  onChange({ items: next } as any);
                }}
                placeholder="مورد لیست..."
                className={fieldStyle}
              />
              {arr.length > 1 && (
                <button
                  type="button"
                  onClick={() => {
                    const next = arr.filter((_: string, k: number) => k !== i);
                    onChange({ items: next } as any);
                  }}
                  className="h-10 px-3 rounded-lg bg-slate-700/60 hover:bg-slate-600 text-slate-300 inline-flex items-center transition-colors"
                >
                  <X size={14} />
                </button>
              )}
            </div>
          ))}
          <button
            type="button"
            onClick={() => onChange({ items: [...block.items, ""] } as any)}
            className="text-xs text-teal-400 hover:text-teal-300 font-bold inline-flex items-center gap-1 transition-colors"
          >
            <Plus size={12} /> افزودن مورد جدید
          </button>
        </div>
      )}

      {block.type === "image" && (
        <div className="space-y-2">
          <input
            placeholder="آدرس URL تصویر"
            className={fieldStyle}
            dir="ltr"
            value={block.url}
            onChange={(e) => onChange({ url: e.target.value } as any)}
          />
          <input
            placeholder="متن جایگزین / توضیح تصویر (Alt)"
            className={fieldStyle}
            value={block.alt ?? ""}
            onChange={(e) => onChange({ alt: e.target.value } as any)}
          />
          {block.url && (
            <div className="relative h-48 w-full rounded-lg overflow-hidden border border-slate-700">
              <Image
                src={block.url}
                alt={block.alt || "preview"}
                fill
                sizes="(max-width: 768px) 100vw, 600px"
                className="object-cover"
              />
            </div>
          )}
        </div>
      )}

      {block.type === "video" && (
        <div className="space-y-2">
          <input
            placeholder="لینک ویدئو (YouTube / Vimeo / Loom / مستقیم)"
            className={fieldStyle}
            dir="ltr"
            value={block.url}
            onChange={(e) => onChange({ url: e.target.value } as any)}
          />
          <div className="flex gap-2 flex-wrap">
            {(["youtube", "vimeo", "loom", "direct"] as VideoProvider[]).map((p) => {
              const active = block.provider === p;
              return (
                <button
                  key={p}
                  type="button"
                  onClick={() => onChange({ provider: p } as any)}
                  className={cn(
                    "px-3 py-1.5 rounded-lg text-xs font-bold transition-colors",
                    active
                      ? "bg-teal-500/20 text-teal-300 ring-1 ring-teal-500/30"
                      : "bg-slate-700/60 text-slate-300 hover:bg-slate-700",
                  )}
                >
                  {p === "youtube"
                    ? "YouTube"
                    : p === "vimeo"
                    ? "Vimeo"
                    : p === "loom"
                    ? "Loom"
                    : "لینک مستقیم"}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
