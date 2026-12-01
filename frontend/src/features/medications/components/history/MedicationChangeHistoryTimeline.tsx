"use client";

import { useMemo, useState } from "react";
import type { ReactNode } from "react";
import DatePicker from "react-multi-date-picker";
import persian from "react-date-object/calendars/persian";
import persian_fa from "react-date-object/locales/persian_fa";
import {
  AlertTriangle,
  ArrowRightLeft,
  CalendarClock,
  CalendarX,
  Clock,
  FileText,
  Filter,
  History,
  Loader2,
  MessageSquarePlus,
  Package,
  Pause,
  Pill,
  Play,
  PlusCircle,
  RefreshCw,
  Repeat,
  Route,
  Search,
  Tag,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "react-hot-toast";
import { cn } from "@/lib/utils";
import { translateRole } from "@/utils/role-translation";
import { useAddMedicationChangeNote, useMedicationChangeHistory } from "../../hooks/useKardex";
import {
  MedicationChangeEventType,
  type CreateMedicationChangeNoteDto,
  type MedicationChangeHistoryFilters,
  type MedicationChangeLog,
} from "@/types/medication";

interface MedicationChangeHistoryTimelineProps {
  patientId: number;
  /** نقش نمایش‌دهنده — در حالت admin امکان ثبت یادداشت اصلاحی فراهم می‌شود. */
  mode?: "patient" | "staff" | "admin";
  className?: string;
}

type EventMeta = {
  label: string;
  icon: ReactNode;
  iconClass: string;
  ringClass: string;
  dotClass: string;
};

const EVENT_META: Record<MedicationChangeEventType, EventMeta> = {
  [MedicationChangeEventType.Added]: {
    label: "افزودن دارو",
    icon: <PlusCircle className="h-4 w-4" />,
    iconClass: "bg-emerald-50 text-emerald-600",
    ringClass: "ring-emerald-100",
    dotClass: "bg-emerald-500",
  },
  [MedicationChangeEventType.Removed]: {
    label: "حذف دارو",
    icon: <Trash2 className="h-4 w-4" />,
    iconClass: "bg-rose-50 text-rose-600",
    ringClass: "ring-rose-100",
    dotClass: "bg-rose-500",
  },
  [MedicationChangeEventType.DosageChanged]: {
    label: "تغییر دوز",
    icon: <ArrowRightLeft className="h-4 w-4" />,
    iconClass: "bg-amber-50 text-amber-600",
    ringClass: "ring-amber-100",
    dotClass: "bg-amber-500",
  },
  [MedicationChangeEventType.ScheduleTimeChanged]: {
    label: "تغییر ساعت مصرف",
    icon: <Clock className="h-4 w-4" />,
    iconClass: "bg-sky-50 text-sky-600",
    ringClass: "ring-sky-100",
    dotClass: "bg-sky-500",
  },
  [MedicationChangeEventType.FrequencyChanged]: {
    label: "تغییر تعداد دفعات",
    icon: <Repeat className="h-4 w-4" />,
    iconClass: "bg-indigo-50 text-indigo-600",
    ringClass: "ring-indigo-100",
    dotClass: "bg-indigo-500",
  },
  [MedicationChangeEventType.RouteChanged]: {
    label: "تغییر روش مصرف",
    icon: <Route className="h-4 w-4" />,
    iconClass: "bg-violet-50 text-violet-600",
    ringClass: "ring-violet-100",
    dotClass: "bg-violet-500",
  },
  [MedicationChangeEventType.StartDateChanged]: {
    label: "تغییر تاریخ شروع",
    icon: <CalendarClock className="h-4 w-4" />,
    iconClass: "bg-cyan-50 text-cyan-600",
    ringClass: "ring-cyan-100",
    dotClass: "bg-cyan-500",
  },
  [MedicationChangeEventType.EndDateChanged]: {
    label: "تغییر تاریخ پایان",
    icon: <CalendarX className="h-4 w-4" />,
    iconClass: "bg-orange-50 text-orange-600",
    ringClass: "ring-orange-100",
    dotClass: "bg-orange-500",
  },
  [MedicationChangeEventType.Paused]: {
    label: "توقف موقت",
    icon: <Pause className="h-4 w-4" />,
    iconClass: "bg-amber-50 text-amber-700",
    ringClass: "ring-amber-100",
    dotClass: "bg-amber-500",
  },
  [MedicationChangeEventType.Resumed]: {
    label: "شروع مجدد",
    icon: <Play className="h-4 w-4" />,
    iconClass: "bg-teal-50 text-teal-600",
    ringClass: "ring-teal-100",
    dotClass: "bg-teal-500",
  },
  [MedicationChangeEventType.InstructionsChanged]: {
    label: "تغییر دستور/توضیحات",
    icon: <FileText className="h-4 w-4" />,
    iconClass: "bg-slate-100 text-slate-600",
    ringClass: "ring-slate-200",
    dotClass: "bg-slate-400",
  },
  [MedicationChangeEventType.StatusChanged]: {
    label: "تغییر وضعیت",
    icon: <RefreshCw className="h-4 w-4" />,
    iconClass: "bg-blue-50 text-blue-600",
    ringClass: "ring-blue-100",
    dotClass: "bg-blue-500",
  },
  [MedicationChangeEventType.FormChanged]: {
    label: "تغییر شکل دارویی",
    icon: <Pill className="h-4 w-4" />,
    iconClass: "bg-fuchsia-50 text-fuchsia-600",
    ringClass: "ring-fuchsia-100",
    dotClass: "bg-fuchsia-500",
  },
  [MedicationChangeEventType.NameChanged]: {
    label: "تغییر نام دارو",
    icon: <Tag className="h-4 w-4" />,
    iconClass: "bg-slate-100 text-slate-600",
    ringClass: "ring-slate-200",
    dotClass: "bg-slate-400",
  },
  [MedicationChangeEventType.QuantityChanged]: {
    label: "تغییر موجودی",
    icon: <Package className="h-4 w-4" />,
    iconClass: "bg-indigo-50 text-indigo-600",
    ringClass: "ring-indigo-100",
    dotClass: "bg-indigo-500",
  },
  [MedicationChangeEventType.CorrectionNote]: {
    label: "یادداشت اصلاحی",
    icon: <MessageSquarePlus className="h-4 w-4" />,
    iconClass: "bg-rose-50 text-rose-600",
    ringClass: "ring-rose-100",
    dotClass: "bg-rose-500",
  },
};

const EVENT_FILTERS: { key: MedicationChangeEventType; label: string }[] = [
  { key: MedicationChangeEventType.Added, label: "افزودن" },
  { key: MedicationChangeEventType.Removed, label: "حذف" },
  { key: MedicationChangeEventType.DosageChanged, label: "تغییر دوز" },
  { key: MedicationChangeEventType.ScheduleTimeChanged, label: "تغییر ساعت" },
  { key: MedicationChangeEventType.FrequencyChanged, label: "تغییر دفعات" },
  { key: MedicationChangeEventType.RouteChanged, label: "تغییر روش" },
  { key: MedicationChangeEventType.StartDateChanged, label: "تاریخ شروع" },
  { key: MedicationChangeEventType.EndDateChanged, label: "تاریخ پایان" },
  { key: MedicationChangeEventType.Paused, label: "توقف" },
  { key: MedicationChangeEventType.Resumed, label: "شروع مجدد" },
  { key: MedicationChangeEventType.InstructionsChanged, label: "دستور" },
  { key: MedicationChangeEventType.StatusChanged, label: "وضعیت" },
  { key: MedicationChangeEventType.QuantityChanged, label: "موجودی" },
  { key: MedicationChangeEventType.CorrectionNote, label: "یادداشت" },
];

export function MedicationChangeHistoryTimeline({
  patientId,
  mode = "staff",
  className,
}: MedicationChangeHistoryTimelineProps) {
  const [search, setSearch] = useState("");
  const [eventType, setEventType] = useState<MedicationChangeEventType | "">("");
  const [medicationId, setMedicationId] = useState<number | "">("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [noteOpen, setNoteOpen] = useState(false);

  const filters = useMemo<MedicationChangeHistoryFilters>(
    () => ({
      search: search.trim() || undefined,
      eventType: eventType === "" ? undefined : eventType,
      medicationId: medicationId === "" ? undefined : medicationId,
      from: from || undefined,
      to: to || undefined,
    }),
    [search, eventType, medicationId, from, to]
  );

  const { data: logs, isLoading, isFetching } = useMedicationChangeHistory(patientId, filters);
  // Unfiltered query only feeds the medication dropdown so options stay stable while filtering.
  const { data: allLogs } = useMedicationChangeHistory(patientId, null);
  const { mutateAsync: addNote, isPending: isAddingNote } = useAddMedicationChangeNote(patientId);

  const knownMedications = useMemo(() => {
    const map = new Map<number, string>();
    (allLogs ?? []).forEach((log) => {
      if (!map.has(log.medicationId)) map.set(log.medicationId, log.medicationName);
    });
    return Array.from(map.entries()).map(([id, name]) => ({ id, name }));
  }, [allLogs]);

  const items = logs ?? [];
  const isAdmin = mode === "admin";
  const hasActiveFilter = Boolean(
    search.trim() || eventType !== "" || medicationId !== "" || from || to
  );

  const clearFilters = () => {
    setSearch("");
    setEventType("");
    setMedicationId("");
    setFrom("");
    setTo("");
  };

  const handleAddNote = async (data: CreateMedicationChangeNoteDto) => {
    try {
      await addNote(data);
      toast.success("یادداشت اصلاحی ثبت شد");
      setNoteOpen(false);
    } catch (error: unknown) {
      const message =
        (error as { response?: { data?: { error?: string; message?: string } } })?.response?.data?.error ||
        (error as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        "ثبت یادداشت انجام نشد.";
      toast.error(message);
    }
  };

  return (
    <div className={cn("rounded-3xl border border-slate-200 bg-white shadow-sm", className)}>
      {/* Header */}
      <div className="border-b border-slate-100 bg-gradient-to-l from-teal-50/60 to-white p-4 md:p-5">
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-teal-600 text-white shadow-lg shadow-teal-200">
                <History className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-lg font-black text-slate-800">تاریخچه مصرف دارویی</h2>
                <p className="text-xs text-slate-500">
                  همه تغییرات نسخه و برنامه دارویی بیمار با جزئیات کامل و قابل پیگیری
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {isFetching && !isLoading && (
                <Loader2 className="h-4 w-4 animate-spin text-teal-500" />
              )}
              <span className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-600">
                {items.length} رویداد
              </span>
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => setNoteOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-3 py-2 text-xs font-bold text-white shadow-sm shadow-teal-200 transition hover:bg-teal-700"
                >
                  <MessageSquarePlus className="h-3.5 w-3.5" />
                  ثبت یادداشت اصلاحی
                </button>
              )}
            </div>
          </div>

          {/* Filters */}
          <div className="rounded-2xl border border-slate-100 bg-white p-3">
            <div className="mb-2 flex items-center gap-2 text-[11px] font-bold text-slate-500">
              <Filter className="h-3.5 w-3.5" />
              فیلترها
              {hasActiveFilter && (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="mr-auto inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-500 transition hover:bg-slate-200"
                >
                  <X className="h-3 w-3" />
                  پاک‌کردن
                </button>
              )}
            </div>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
              <div className="relative">
                <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="جستجوی نام دارو یا توضیح"
                  className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pr-9 pl-3 text-sm outline-none focus:border-teal-400"
                />
              </div>

              <select
                value={medicationId}
                onChange={(event) =>
                  setMedicationId(event.target.value === "" ? "" : Number(event.target.value))
                }
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-teal-400"
              >
                <option value="">همه داروها</option>
                {knownMedications.map((med) => (
                  <option key={med.id} value={med.id}>
                    {med.name}
                  </option>
                ))}
              </select>

              <DatePicker
                value={from ? new Date(`${from}T12:00:00`) : undefined}
                onChange={(date) => {
                  if (!Array.isArray(date) && date?.isValid) {
                    setFrom(formatIsoDate(date.toDate()));
                  } else {
                    setFrom("");
                  }
                }}
                calendar={persian}
                locale={persian_fa}
                calendarPosition="bottom-right"
                placeholder="از تاریخ"
                inputClass="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-teal-400"
                containerStyle={{ width: "100%" }}
              />

              <DatePicker
                value={to ? new Date(`${to}T12:00:00`) : undefined}
                onChange={(date) => {
                  if (!Array.isArray(date) && date?.isValid) {
                    setTo(formatIsoDate(date.toDate()));
                  } else {
                    setTo("");
                  }
                }}
                calendar={persian}
                locale={persian_fa}
                calendarPosition="bottom-right"
                placeholder="تا تاریخ"
                inputClass="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-teal-400"
                containerStyle={{ width: "100%" }}
              />
            </div>

            <div className="mt-2 flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setEventType("")}
                className={cn(
                  "rounded-full px-3 py-1.5 text-[11px] font-bold transition",
                  eventType === ""
                    ? "bg-teal-600 text-white shadow-sm shadow-teal-200"
                    : "bg-slate-100 text-slate-500 hover:bg-slate-200"
                )}
              >
                همه رویدادها
              </button>
              {EVENT_FILTERS.map((filter) => (
                <button
                  key={filter.key}
                  type="button"
                  onClick={() => setEventType(filter.key)}
                  className={cn(
                    "rounded-full px-3 py-1.5 text-[11px] font-bold transition",
                    eventType === filter.key
                      ? "bg-teal-600 text-white shadow-sm shadow-teal-200"
                      : "bg-slate-100 text-slate-500 hover:bg-slate-200"
                  )}
                >
                  {filter.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Timeline */}
      <div className="p-4 md:p-5">
        {isLoading ? (
          <div className="flex justify-center p-12 text-teal-600">
            <Loader2 className="h-8 w-8 animate-spin" />
          </div>
        ) : items.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-slate-200 p-12 text-center text-slate-400">
            {hasActiveFilter
              ? "رویدادی با این فیلترها ثبت نشده است."
              : "هنوز تغییراتی در برنامه دارویی بیمار ثبت نشده است."}
          </div>
        ) : (
          <ol className="relative space-y-3">
            <span
              aria-hidden="true"
              className="absolute bottom-4 right-[22px] top-4 w-px bg-gradient-to-b from-slate-200 via-slate-200 to-transparent"
            />
            {items.map((log) => (
              <TimelineEvent key={log.id} log={log} />
            ))}
          </ol>
        )}
      </div>

      {isAdmin && noteOpen && (
        <CorrectionNoteDialog
          medications={knownMedications}
          isSubmitting={isAddingNote}
          onClose={() => setNoteOpen(false)}
          onSubmit={handleAddNote}
        />
      )}
    </div>
  );
}

function TimelineEvent({ log }: { log: MedicationChangeLog }) {
  const meta = EVENT_META[log.eventType] ?? EVENT_META[MedicationChangeEventType.StatusChanged];
  const label = log.eventTypeLabel || meta.label;
  const hasValueChange = Boolean(log.previousValue || log.newValue);

  return (
    <li className="relative flex gap-3 pr-0">
      <div className="relative z-10 flex flex-col items-center">
        <span
          className={cn(
            "flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ring-4 ring-white",
            meta.iconClass
          )}
        >
          {meta.icon}
        </span>
      </div>

      <div className="min-w-0 flex-1 rounded-2xl border border-slate-100 bg-white p-3.5 shadow-[0_1px_3px_rgba(15,23,42,0.05)] transition hover:shadow-[0_4px_14px_rgba(15,23,42,0.07)] md:p-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className={cn("rounded-full px-2.5 py-0.5 text-[11px] font-bold", meta.iconClass)}>
            {label}
          </span>
          <span className="truncate rounded-full border border-slate-100 bg-slate-50 px-2.5 py-0.5 text-[11px] font-bold text-slate-600" title={log.medicationName}>
            {log.medicationName}
          </span>
          <span className="ml-auto flex items-center gap-1 text-[11px] font-medium text-slate-400">
            <Clock className="h-3 w-3" />
            {formatPersianDateTime(log.createdAtUtc)}
          </span>
        </div>

        {hasValueChange && (
          <div className="mt-2.5 flex flex-wrap items-center gap-2 text-xs">
            <span className="rounded-lg bg-rose-50 px-2.5 py-1 font-bold text-rose-600 line-through decoration-rose-300">
              {log.previousValue || "—"}
            </span>
            <ArrowRightLeft className="h-3.5 w-3.5 text-slate-400" />
            <span className="rounded-lg bg-emerald-50 px-2.5 py-1 font-bold text-emerald-700">
              {log.newValue || "—"}
            </span>
          </div>
        )}

        {log.description && (
          <p className="mt-2.5 text-sm leading-6 text-slate-600">{log.description}</p>
        )}

        {log.reason && (
          <div className="mt-2 flex items-start gap-1.5 rounded-xl bg-amber-50/70 px-3 py-2 text-xs text-amber-800">
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span>علت تغییر: {log.reason}</span>
          </div>
        )}

        {log.notes && (
          <div className="mt-2 rounded-xl bg-slate-50 px-3 py-2 text-xs text-slate-600">
            <span className="font-bold text-slate-500">توضیحات: </span>
            {log.notes}
          </div>
        )}

        <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-400">
          <span className="flex items-center gap-1">
            <span className={cn("h-1.5 w-1.5 rounded-full", meta.dotClass)} />
            ثبت‌کننده: <span className="font-bold text-slate-500">{log.changedByName || "سیستم"}</span>
          </span>
          {log.changedByRole && (
            <span className="rounded-full bg-slate-100 px-2 py-0.5 font-bold text-slate-500">
              {translateRole(log.changedByRole)}
            </span>
          )}
        </div>
      </div>
    </li>
  );
}

function CorrectionNoteDialog({
  medications,
  isSubmitting,
  onClose,
  onSubmit,
}: {
  medications: { id: number; name: string }[];
  isSubmitting: boolean;
  onClose: () => void;
  onSubmit: (data: CreateMedicationChangeNoteDto) => void | Promise<void>;
}) {
  const [medicationId, setMedicationId] = useState<number | "">("");
  const [note, setNote] = useState("");
  const [reason, setReason] = useState("");

  const handleSubmit = () => {
    if (!note.trim()) {
      toast.error("متن یادداشت الزامی است.");
      return;
    }
    const selected = medications.find((med) => med.id === medicationId);
    void onSubmit({
      medicationId: medicationId === "" ? null : medicationId,
      medicationName: selected?.name ?? null,
      note: note.trim(),
      reason: reason.trim() || null,
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
      <div className="w-full max-w-lg overflow-hidden rounded-3xl bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <div className="flex items-center gap-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
              <MessageSquarePlus className="h-4 w-4" />
            </span>
            <h3 className="font-black text-slate-800">ثبت یادداشت اصلاحی</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-3 p-5">
          <div>
            <label className="mb-1 block text-xs font-bold text-slate-500">دارو (اختیاری)</label>
            <select
              value={medicationId}
              onChange={(event) =>
                setMedicationId(event.target.value === "" ? "" : Number(event.target.value))
              }
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-teal-400"
            >
              <option value="">یادداشت عمومی بیمار</option>
              {medications.map((med) => (
                <option key={med.id} value={med.id}>
                  {med.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-slate-500">متن یادداشت *</label>
            <textarea
              value={note}
              onChange={(event) => setNote(event.target.value)}
              rows={3}
              placeholder="توضیح اصلاحی مدیریتی..."
              className="w-full resize-none rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-teal-400"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-slate-500">علت اصلاح (اختیاری)</label>
            <input
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              placeholder="مثال: اصلاح اشتباه ثبت قبلی"
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-teal-400"
            />
          </div>

          <p className="rounded-xl bg-slate-50 px-3 py-2 text-[11px] leading-5 text-slate-500">
            تاریخچه اصلی قابل ویرایش یا حذف نیست؛ این یادداشت به‌صورت یک رویداد اصلاحی جدید با
            هویت، زمان و علت ثبت می‌شود.
          </p>
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-slate-100 px-5 py-4">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-bold text-slate-600 transition hover:bg-slate-50"
          >
            انصراف
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            disabled={isSubmitting}
            className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-4 py-2 text-sm font-bold text-white shadow-sm shadow-teal-200 transition hover:bg-teal-700 disabled:opacity-60"
          >
            {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
            ثبت یادداشت
          </button>
        </div>
      </div>
    </div>
  );
}

function formatIsoDate(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function formatPersianDateTime(value?: string | null) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  try {
    return new Intl.DateTimeFormat("fa-IR", {
      dateStyle: "medium",
      timeStyle: "short",
    }).format(date);
  } catch {
    return "—";
  }
}
