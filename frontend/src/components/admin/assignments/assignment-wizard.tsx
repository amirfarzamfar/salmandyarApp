"use client";

import { useState, useEffect, useMemo, useRef } from "react";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { Button } from "@/components/ui/Button";
import { SearchableSelect } from "@/components/ui/searchable-select";
import { AssignmentDto, AssignmentType, ShiftSlot } from "@/types/assignment";
import { assignmentService } from "@/services/assignment.service";
import { userService } from "@/services/user.service";
import { patientService } from "@/services/patient.service";
import { translateRole } from "@/utils/role-translation";
import { toast } from "react-hot-toast";
import { Loader2, X } from "lucide-react";
import DatePicker from "react-multi-date-picker";
import persian from "react-date-object/calendars/persian";
import persian_fa from "react-date-object/locales/persian_fa";

// Default start/end times per shift slot (used when admin does not enter custom times)
const SHIFT_DEFAULT_TIMES: Record<number, { start: string; end: string }> = {
  [ShiftSlot.Morning]: { start: "07:00", end: "13:00" },
  [ShiftSlot.Evening]: { start: "13:00", end: "19:00" },
  [ShiftSlot.Long]: { start: "07:00", end: "19:00" },
  [ShiftSlot.Night]: { start: "19:00", end: "07:00" },
  [ShiftSlot.TwentyFourHour]: { start: "07:00", end: "07:00" },
};

// Caregiver roles to show in the dropdown (all service-provider roles)
const CAREGIVER_ROLES = ["Nurse", "AssistantNurse", "ElderlyCareAssistant"] as const;

function getCaregiverDisplayRole(roles: string[]): string {
  const priority = ["Nurse", "AssistantNurse", "ElderlyCareAssistant"];
  for (const r of priority) {
    if (roles.some((x) => x.toLowerCase() === r.toLowerCase())) return r;
  }
  return roles[0] ?? "Nurse";
}

// Combine a date ISO string with a "HH:mm" time string into a new ISO string.
function combineDateAndTime(dateIso?: string, timeStr?: string): string | undefined {
  if (!dateIso) return undefined;
  const base = new Date(dateIso);
  if (Number.isNaN(base.getTime())) return dateIso;
  if (!timeStr) return dateIso;
  const [h, m] = timeStr.split(":").map(Number);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return dateIso;
  const combined = new Date(base);
  combined.setHours(h, m, 0, 0);
  return combined.toISOString();
}

// Extract "HH:mm" from an ISO date string.
function extractTime(dateIso?: string): string {
  if (!dateIso) return "07:00";
  const d = new Date(dateIso);
  if (Number.isNaN(d.getTime())) return "07:00";
  const h = String(d.getHours()).padStart(2, "0");
  const m = String(d.getMinutes()).padStart(2, "0");
  return `${h}:${m}`;
}

const schema = z.object({
  patientId: z.string().min(1, "انتخاب بیمار الزامی است"),
  caregiverId: z.string().min(1, "انتخاب پرستار الزامی است"),
  assignmentType: z.string(),
  shiftSlot: z.string().optional(),
  startDate: z.string().min(1, "تاریخ شروع الزامی است"),
  startTime: z.string().min(1, "ساعت شروع الزامی است"),
  endDate: z.string().optional(),
  endTime: z.string().optional(),
  isPrimaryCaregiver: z.boolean(),
  notes: z.string().optional()
});

interface AssignmentWizardProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  initialData?: AssignmentDto | null;
}

export function AssignmentWizard({ isOpen, onClose, onSuccess, initialData }: AssignmentWizardProps) {
  const [patients, setPatients] = useState<any[]>([]);
  const [caregivers, setCaregivers] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  // Tracks whether the user has manually edited start/end time fields
  const userTouchedTimes = useRef(false);

  const { register, handleSubmit, watch, control, setValue, reset, formState: { errors } } = useForm({
    resolver: zodResolver(schema),
    defaultValues: {
      patientId: "",
      caregiverId: "",
      assignmentType: AssignmentType.ShiftBased.toString(),
      shiftSlot: ShiftSlot.Morning.toString(),
      isPrimaryCaregiver: true,
      startDate: "",
      startTime: "07:00",
      endDate: "",
      endTime: "13:00",
      notes: ""
    }
  });

  const assignmentType = watch("assignmentType");
  const shiftSlot = watch("shiftSlot");

  const fetchData = async () => {
    try {
      const [patientsData, ...caregiverResults] = await Promise.all([
        patientService.getAll(),
        ...CAREGIVER_ROLES.map((role) =>
          userService.getUsers({ role, pageNumber: 1, pageSize: 200 }).catch(() => ({ items: [] as any[] }))
        ),
      ]);

      setPatients(patientsData);

      // Merge caregivers from all roles, deduplicated by id
      const merged = new Map<string, any>();
      for (const res of caregiverResults) {
        for (const u of res.items) {
          if (!merged.has(u.id)) merged.set(u.id, u);
        }
      }
      setCaregivers(Array.from(merged.values()));
    } catch (error) {
      console.error("Error fetching data:", error);
      toast.error("خطا در دریافت اطلاعات اولیه");
    }
  };

  useEffect(() => {
    if (!isOpen) return;

    if (initialData) {
      // در حالت ویرایش، مقادیر بلافاصله پر می‌شوند تا کاربر منتظر دریافت
      // لیست بیماران/پرستاران نماند و فیلدها خالی نمانند. زمان‌های ذخیره‌شده
      // نیز دست‌نخورده باقی می‌مانند (userTouchedTimes = true).
      userTouchedTimes.current = true;
      setValue("patientId", initialData.patientId.toString());
      setValue("caregiverId", initialData.caregiverId);
      setValue("assignmentType", initialData.assignmentType.toString());
      setValue("shiftSlot", initialData.shiftSlot != null ? initialData.shiftSlot.toString() : ShiftSlot.Morning.toString());
      setValue("startDate", initialData.startDate);
      setValue("startTime", extractTime(initialData.startDate));
      if (initialData.endDate) {
        setValue("endDate", initialData.endDate);
        setValue("endTime", extractTime(initialData.endDate));
      } else {
        setValue("endDate", "");
        setValue("endTime", "");
      }
      setValue("isPrimaryCaregiver", initialData.isPrimaryCaregiver);
      setValue("notes", initialData.notes);
    } else {
      userTouchedTimes.current = false;
      reset({
        patientId: "",
        caregiverId: "",
        assignmentType: AssignmentType.ShiftBased.toString(),
        shiftSlot: ShiftSlot.Morning.toString(),
        isPrimaryCaregiver: true,
        startDate: "",
        startTime: "07:00",
        endDate: "",
        endTime: "13:00",
        notes: ""
      });
    }

    // دریافت لیست بیماران و پرستاران به‌صورت موازی و غیرمسدودکننده
    void fetchData();
  }, [isOpen, initialData]);

  // Apply default start/end times when the shift slot changes (only if the user
  // has not manually edited the time fields).
  useEffect(() => {
    if (!isOpen) return;
    if (userTouchedTimes.current) return;

    const slot = Number(shiftSlot);
    const defaults = SHIFT_DEFAULT_TIMES[slot];
    if (!defaults) return;

    setValue("startTime", defaults.start);
    setValue("endTime", defaults.end);
  }, [shiftSlot, isOpen]);

  const onSubmit = async (data: any) => {
    setIsLoading(true);
    try {
      const isTwentyFourHour = data.assignmentType === AssignmentType.TwentyFourHour.toString();

      // Combine date + time for ALL assignment types so admin can set any start/end hour.
      const finalStartDate = combineDateAndTime(data.startDate, data.startTime) ?? data.startDate;

      const isShiftBased = data.assignmentType === AssignmentType.ShiftBased.toString();

      let finalEndDate: string | undefined;
      if (isTwentyFourHour) {
        // شیفت «۲۴ ساعته» همیشه دقیقاً ۲۴ ساعت بعد از شروع تمام می‌شود. مقادیر
        // تاریخ/ساعت پایان فرم نادیده گرفته می‌شوند تا تخصیص‌های قدیمی که پایان
        // اشتباه (مثلاً ۱۳:۰۰ همان روز) داشتند هنگام ویرایش اصلاح شوند.
        finalEndDate = undefined;
      } else if (data.endDate) {
        finalEndDate = combineDateAndTime(data.endDate, data.endTime) ?? data.endDate;
      } else if (isShiftBased && data.endTime) {
        // فقط برای تخصیص شیفتی پایان از «ساعت پایان» روز شروع محاسبه می‌شود
        // (نوبت شب به‌طور خودکار یک روز جلو می‌رود).
        finalEndDate = combineDateAndTime(data.startDate, data.endTime);
      }
      // برای «۲۴ ساعته» پایان در ادامه به‌صورت شروع + ۲۴ ساعت محاسبه می‌شود و برای
      // «روزانه/ماهانه» در صورت خالی‌بودن تاریخ پایان، تخصیص باز (بدون انقضا) می‌ماند.

      // For night / 24h shifts the end time is numerically earlier than the start
      // time (e.g. 19:00 -> 07:00), so the end falls on the next day.
      if (finalEndDate && finalStartDate) {
        const start = new Date(finalStartDate);
        const end = new Date(finalEndDate);
        if (end.getTime() <= start.getTime()) {
          end.setDate(end.getDate() + 1);
          finalEndDate = end.toISOString();
        }
      }

      // For 24h type: if end date is not set, auto-calculate 24h after start.
      if (isTwentyFourHour && !finalEndDate && finalStartDate) {
        const end = new Date(finalStartDate);
        end.setDate(end.getDate() + 1);
        finalEndDate = end.toISOString();
      }

      const payload = {
        patientId: parseInt(data.patientId),
        caregiverId: data.caregiverId,
        assignmentType: parseInt(data.assignmentType),
        shiftSlot: data.shiftSlot ? parseInt(data.shiftSlot) : undefined,
        startDate: finalStartDate,
        endDate: finalEndDate,
        isPrimaryCaregiver: data.isPrimaryCaregiver,
        notes: data.notes || ""
      };

      if (initialData) {
        await assignmentService.update(initialData.id, payload);
        toast.success("تخصیص با موفقیت ویرایش شد");
      } else {
        await assignmentService.create(payload);
        toast.success("تخصیص با موفقیت ایجاد شد");
      }
      
      onSuccess();
      onClose();
    } catch (error: any) {
      console.error("Error submitting assignment:", error);
      if (error.response?.status === 409) {
        const serverMessage = error.response?.data?.error;
        toast.error(serverMessage || "تداخل در تخصیص: پرستار در این بازه زمانی مشغول است یا بیمار پرستار اصلی دارد.");
      } else {
        toast.error(error.response?.data?.error || "خطا در عملیات");
      }
    } finally {
      setIsLoading(false);
    }
  };

  // گزینه‌های قابل‌جستجو برای بیمار؛ اگر بیمار فعلی در لیست بارگذاری‌شده نباشد
  // از نام ذخیره‌شده روی تخصیص استفاده می‌شود تا فیلد بلافاصله پر شود.
  const patientOptions = useMemo(() => {
    const opts = patients.map((p) => {
      const roleLabel = p.displayRole
        ? p.displayRole
        : translateRole(p.resolvedRoles?.[0] || p.roles?.[0] || "بیمار");
      const fullName = `${p.firstName ?? ""} ${p.lastName ?? ""}`.trim();
      return {
        value: String(p.id),
        label: fullName || `بیمار #${p.id}`,
        sublabel: roleLabel,
        searchText: `${fullName} ${p.id}`,
      };
    });
    if (initialData && !patients.some((p) => String(p.id) === String(initialData.patientId))) {
      opts.unshift({
        value: String(initialData.patientId),
        label: initialData.patientName,
        sublabel: initialData.patientRole || "بیمار",
        searchText: initialData.patientName,
      });
    }
    return opts;
  }, [patients, initialData]);

  // گزینه‌های قابل‌جستجو برای پرستار/سالمندیار
  const caregiverOptions = useMemo(() => {
    const opts = caregivers.map((c) => {
      const roleLabel = translateRole(getCaregiverDisplayRole(c.roles || [c.role].filter(Boolean)));
      const fullName = `${c.firstName ?? ""} ${c.lastName ?? ""}`.trim();
      return {
        value: c.id as string,
        label: fullName || c.email || c.phoneNumber || "بدون نام",
        sublabel: roleLabel,
        searchText: `${fullName} ${c.phoneNumber ?? ""} ${c.nationalCode ?? ""}`,
      };
    });
    if (initialData && !caregivers.some((c) => c.id === initialData.caregiverId)) {
      opts.unshift({
        value: initialData.caregiverId,
        label: initialData.caregiverName,
        sublabel: initialData.caregiverRole || "پرستار",
        searchText: initialData.caregiverName,
      });
    }
    return opts;
  }, [caregivers, initialData]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white shadow-2xl dark:bg-gray-800">
        <div className="sticky top-0 z-10 flex items-start justify-between gap-3 border-b bg-white p-4 dark:border-gray-700 dark:bg-gray-800 sm:p-6">
          <h2 className="text-lg font-bold text-gray-800 dark:text-gray-100 sm:text-xl">تخصیص پرستار به بیمار</h2>
          <button onClick={onClose} className="p-2 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-full transition-colors">
            <X className="w-5 h-5 text-gray-500" />
          </button>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-6 p-4 sm:p-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-2">
              <label className="text-sm font-medium text-gray-700 dark:text-gray-300">بیمار</label>
              <Controller
                control={control}
                name="patientId"
                render={({ field }) => (
                  <SearchableSelect
                    value={field.value}
                    onChange={field.onChange}
                    options={patientOptions}
                    placeholder="انتخاب بیمار..."
                    searchPlaceholder="جستجوی نام بیمار..."
                    emptyText="بیماری یافت نشد"
                    error={!!errors.patientId}
                  />
                )}
              />
              {errors.patientId && <p className="text-rose-500 text-xs mt-1">{errors.patientId.message as string}</p>}
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium text-gray-700 dark:text-gray-300">پرستار</label>
              <Controller
                control={control}
                name="caregiverId"
                render={({ field }) => (
                  <SearchableSelect
                    value={field.value}
                    onChange={field.onChange}
                    options={caregiverOptions}
                    placeholder="انتخاب پرستار..."
                    searchPlaceholder="جستجوی نام پرستار یا شماره تماس..."
                    emptyText="پرستاری یافت نشد"
                    error={!!errors.caregiverId}
                  />
                )}
              />
              {errors.caregiverId && <p className="text-rose-500 text-xs mt-1">{errors.caregiverId.message as string}</p>}
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium text-gray-700 dark:text-gray-300">نوع تخصیص</label>
              <select 
                {...register("assignmentType")}
                className="w-full p-3 bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-xl focus:ring-2 focus:ring-teal-500 outline-none transition-all"
              >
                <option value={AssignmentType.Daily}>روزانه</option>
                <option value={AssignmentType.Monthly}>ماهانه</option>
                <option value={AssignmentType.ShiftBased}>شیفتی</option>
                <option value={AssignmentType.TwentyFourHour}>۲۴ ساعته</option>
              </select>
            </div>

            {assignmentType === AssignmentType.ShiftBased.toString() && (
              <div className="space-y-2">
                <label className="text-sm font-medium text-gray-700 dark:text-gray-300">نوبت شیفت</label>
                <select 
                  {...register("shiftSlot")}
                  className="w-full p-3 bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-xl focus:ring-2 focus:ring-teal-500 outline-none transition-all"
                >
                  <option value={ShiftSlot.Morning}>صبح (۷ تا ۱۳)</option>
                  <option value={ShiftSlot.Evening}>عصر (۱۳ تا ۱۹)</option>
                  <option value={ShiftSlot.Long}>لانگ (۷ تا ۱۹)</option>
                  <option value={ShiftSlot.Night}>شب (۱۹ تا ۷)</option>
                  <option value={ShiftSlot.TwentyFourHour}>۲۴ ساعته (۷ تا ۷)</option>
                </select>
              </div>
            )}

            <div className="space-y-2">
              <label className="text-sm font-medium text-gray-700 dark:text-gray-300">تاریخ شروع</label>
              <Controller
                control={control}
                name="startDate"
                render={({ field: { onChange, value } }) => (
                  <DatePicker
                    value={value ? new Date(value) : undefined}
                    onChange={(date: any) => {
                      // date is a DateObject
                      if (date) {
                        onChange(new Date(date.valueOf()).toISOString());
                      } else {
                        onChange(undefined);
                      }
                    }}
                    calendar={persian}
                    locale={persian_fa}
                    calendarPosition="bottom-right"
                    inputClass="w-full p-3 bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-xl focus:ring-2 focus:ring-teal-500 outline-none transition-all font-sans"
                    containerClassName="w-full"
                    placeholder="انتخاب تاریخ..."
                  />
                )}
              />
              {errors.startDate && <p className="text-rose-500 text-xs mt-1">{errors.startDate.message as string}</p>}
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium text-gray-700 dark:text-gray-300">ساعت شروع</label>
              <input
                type="time"
                {...register("startTime")}
                onChange={(e) => {
                  userTouchedTimes.current = true;
                  register("startTime").onChange(e);
                }}
                className="w-full p-3 bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-xl focus:ring-2 focus:ring-teal-500 outline-none transition-all font-sans"
              />
              {errors.startTime && <p className="text-rose-500 text-xs mt-1">{errors.startTime.message as string}</p>}
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium text-gray-700 dark:text-gray-300">تاریخ پایان (اختیاری)</label>
              <Controller
                control={control}
                name="endDate"
                render={({ field: { onChange, value } }) => (
                  <DatePicker
                    value={value ? new Date(value) : undefined}
                    onChange={(date: any) => {
                      if (date) {
                        onChange(new Date(date.valueOf()).toISOString());
                      } else {
                        onChange(undefined);
                      }
                    }}
                    calendar={persian}
                    locale={persian_fa}
                    calendarPosition="bottom-right"
                    inputClass="w-full p-3 bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-xl focus:ring-2 focus:ring-teal-500 outline-none transition-all font-sans"
                    containerClassName="w-full"
                    placeholder="انتخاب تاریخ..."
                  />
                )}
              />
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium text-gray-700 dark:text-gray-300">ساعت پایان (اختیاری)</label>
              <input
                type="time"
                {...register("endTime")}
                onChange={(e) => {
                  userTouchedTimes.current = true;
                  register("endTime").onChange(e);
                }}
                className="w-full p-3 bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-xl focus:ring-2 focus:ring-teal-500 outline-none transition-all font-sans"
              />
              {assignmentType === AssignmentType.TwentyFourHour.toString() && (
                <p className="text-xs text-gray-500 mt-1">برای شیفت «۲۴ ساعته»، پایان به‌طور خودکار ۲۴ ساعت پس از شروع محاسبه می‌شود.</p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-3 p-4 bg-gray-50 dark:bg-gray-900 rounded-xl">
            <input 
              type="checkbox" 
              id="isPrimary" 
              {...register("isPrimaryCaregiver")}
              className="w-5 h-5 text-teal-600 rounded focus:ring-teal-500 border-gray-300"
            />
            <label htmlFor="isPrimary" className="text-sm font-medium text-gray-700 dark:text-gray-300 cursor-pointer select-none">
              پرستار اصلی (مسئول پرونده)
            </label>
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium text-gray-700 dark:text-gray-300">توضیحات تکمیلی</label>
            <input 
              {...register("notes")} 
              placeholder="یادداشت‌های ضروری..." 
              className="w-full p-3 bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-xl focus:ring-2 focus:ring-teal-500 outline-none transition-all"
            />
          </div>

          <div className="flex flex-col-reverse gap-3 border-t pt-4 dark:border-gray-700 sm:flex-row sm:justify-end">
            <Button type="button" variant="ghost" onClick={onClose} className="w-full sm:w-auto">انصراف</Button>
            <Button type="submit" disabled={isLoading} className="w-full sm:w-auto">
              {isLoading ? <Loader2 className="animate-spin mr-2 h-4 w-4" /> : null}
              {initialData ? "ویرایش تخصیص" : "ثبت تخصیص"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
