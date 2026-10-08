"use client";

import { useState, useEffect } from "react";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { Button } from "@/components/ui/Button";
import { AssignmentDto, AssignmentType, ShiftSlot } from "@/types/assignment";
import { assignmentService } from "@/services/assignment.service";
import { userService } from "@/services/user.service";
import { patientService } from "@/services/patient.service";
import { toast } from "react-hot-toast";
import { Loader2, X } from "lucide-react";
import DatePicker from "react-multi-date-picker";
import persian from "react-date-object/calendars/persian";
import persian_fa from "react-date-object/locales/persian_fa";
import { translateRole } from "@/utils/role-translation";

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

function getPatientLabel(p: any): string {
  const name = `${p.firstName ?? ''} ${p.lastName ?? ''}`.trim() || `بیمار ${p.id ?? ''}`.trim();
  const rawRole = p.displayRole
    || (p.roles && Array.isArray(p.roles) && p.roles.length > 0 ? p.roles[0] : undefined)
    || (p.userId ? undefined : undefined)
    || 'بیمار';
  const fa = translateRole(rawRole) || (typeof rawRole === 'string' && rawRole.trim().length > 0 ? rawRole : 'بیمار');
  return `${name} — ${fa}`;
}

function getCaregiverLabel(c: any): string {
  const name = `${c.firstName ?? ''} ${c.lastName ?? ''}`.trim() || `کاربر ${c.id ?? ''}`.trim();
  const rawRoles =
    (c.roles && Array.isArray(c.roles) && c.roles.length > 0) ? c.roles :
    (c.role ? [c.role] : []);
  const priority = ['Nurse', 'AssistantNurse', 'ElderlyCareAssistant', 'Physiotherapist', 'Supervisor', 'Manager', 'Admin', 'SuperAdmin'];
  const chosen = priority.find(r => rawRoles.some((rr: string) => typeof rr === 'string' && rr.toLowerCase().replace(/[_\s-]+/g, '') === r.toLowerCase()));
  const roleRaw = chosen ?? (rawRoles[0] ?? 'پرستار');
  const fa = translateRole(roleRaw) || (typeof roleRaw === 'string' && roleRaw.trim().length > 0 ? roleRaw : 'پرستار');
  return `${name} — ${fa}`;
}

export function AssignmentWizard({ isOpen, onClose, onSuccess, initialData }: AssignmentWizardProps) {
  const [patients, setPatients] = useState<any[]>([]);
  const [caregivers, setCaregivers] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [prefillPending, setPrefillPending] = useState(false);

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
      endTime: "07:00",
      notes: ""
    }
  });

  const assignmentType = watch("assignmentType");

  const extractTime = (isoString: string | undefined | null): string => {
    if (!isoString) return "07:00";
    try {
      const d = new Date(isoString);
      if (isNaN(d.getTime())) return "07:00";
      const hh = d.getHours().toString().padStart(2, '0');
      const mm = d.getMinutes().toString().padStart(2, '0');
      return `${hh}:${mm}`;
    } catch {
      return "07:00";
    }
  };

  const applyPrefill = (data: AssignmentDto) => {
    const typeValue = data.assignmentType?.toString?.() ?? AssignmentType.ShiftBased.toString();
    setValue("patientId", data.patientId.toString());
    setValue("caregiverId", String(data.caregiverId ?? ""));
    setValue("assignmentType", typeValue);
    if (data.shiftSlot !== undefined && data.shiftSlot !== null) {
      setValue("shiftSlot", data.shiftSlot.toString());
    }
    setValue("startDate", data.startDate);
    setValue("startTime", extractTime(data.startDate));
    if (data.endDate) {
      setValue("endDate", data.endDate);
      setValue("endTime", extractTime(data.endDate));
    } else {
      setValue("endTime", "07:00");
    }
    setValue("isPrimaryCaregiver", !!data.isPrimaryCaregiver);
    setValue("notes", data.notes ?? "");
  };

  useEffect(() => {
    if (isOpen) {
      if (initialData) setPrefillPending(true);
      fetchData().then(() => {
        if (initialData && prefillPending) {
          applyPrefill(initialData);
          setPrefillPending(false);
        }
      }).catch(() => {
        if (initialData && prefillPending) {
          applyPrefill(initialData);
          setPrefillPending(false);
        }
      });
      if (initialData) {
        applyPrefill(initialData);
      } else {
        reset({
          patientId: "",
          caregiverId: "",
          assignmentType: AssignmentType.ShiftBased.toString(),
          shiftSlot: ShiftSlot.Morning.toString(),
          isPrimaryCaregiver: true,
          startDate: "",
          startTime: "07:00",
          endDate: "",
          endTime: "07:00",
          notes: ""
        });
      }
    }
  }, [isOpen, initialData]);

  useEffect(() => {
    if (prefillPending && initialData && patients.length > 0 && caregivers.length > 0) {
      applyPrefill(initialData);
      setPrefillPending(false);
    }
  }, [prefillPending, initialData, patients.length, caregivers.length]);

  const fetchData = async () => {
    try {
      const [patientsData, nursesData, assistantNursesData, elderlyAssistantsData] = await Promise.all([
        patientService.getAll(),
        userService.getUsers({ role: 'Nurse', pageNumber: 1, pageSize: 200 }),
        userService.getUsers({ role: 'AssistantNurse', pageNumber: 1, pageSize: 200 }),
        userService.getUsers({ role: 'ElderlyCareAssistant', pageNumber: 1, pageSize: 200 })
      ]);

      const caregiverMap = new Map<string, any>();
      for (const list of [nursesData.items, assistantNursesData.items, elderlyAssistantsData.items]) {
        for (const item of (list ?? [])) {
          caregiverMap.set(item.id, item);
        }
      }

      setPatients(patientsData ?? []);
      setCaregivers(Array.from(caregiverMap.values()));
    } catch (error) {
      console.error("Error fetching data:", error);
      toast.error("خطا در دریافت اطلاعات اولیه");
    }
  };

  const combineDateAndTime = (dateIso: string | undefined, time: string | undefined): string | undefined => {
    if (!dateIso) return undefined;
    try {
      const d = new Date(dateIso);
      if (isNaN(d.getTime())) return undefined;
      if (!time) return dateIso;
      const [hh, mm] = time.split(':').map(Number);
      if (isNaN(hh) || isNaN(mm)) return dateIso;
      d.setHours(hh, mm, 0, 0);
      return d.toISOString();
    } catch {
      return dateIso;
    }
  };

  const onSubmit = async (data: any) => {
    setIsLoading(true);
    try {
      const isTwentyFourHour = data.assignmentType === AssignmentType.TwentyFourHour.toString();

      let finalStartDate = combineDateAndTime(data.startDate, data.startTime) ?? data.startDate;
      let finalEndDate: string | undefined = data.endDate
        ? (combineDateAndTime(data.endDate, data.endTime) ?? data.endDate)
        : undefined;

      if (isTwentyFourHour && !finalEndDate && finalStartDate) {
        const sd = new Date(finalStartDate);
        if (!isNaN(sd.getTime())) {
          const [hh, mm] = (data.endTime || "07:00").split(':').map(Number);
          sd.setDate(sd.getDate() + 1);
          sd.setHours(
            !isNaN(hh) ? hh : 7,
            !isNaN(mm) ? mm : 0,
            0,
            0
          );
          finalEndDate = sd.toISOString();
        }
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
              <select 
                {...register("patientId")}
                className="w-full p-3 bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-xl focus:ring-2 focus:ring-teal-500 outline-none transition-all"
              >
                <option value="">انتخاب کنید...</option>
                {initialData && (
                  <option key={`patient-${initialData.patientId}`} value={initialData.patientId} hidden>
                    {initialData.patientName || `بیمار ${initialData.patientId}`}
                  </option>
                )}
                {patients.map(p => (
                  <option key={p.id} value={p.id}>{getPatientLabel(p)}</option>
                ))}
              </select>
              {errors.patientId && <p className="text-rose-500 text-xs mt-1">{errors.patientId.message as string}</p>}
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium text-gray-700 dark:text-gray-300">پرستار / مراقب</label>
              <select 
                {...register("caregiverId")}
                className="w-full p-3 bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-xl focus:ring-2 focus:ring-teal-500 outline-none transition-all"
              >
                <option value="">انتخاب کنید...</option>
                {initialData && (
                  <option key={`caregiver-${initialData.caregiverId}`} value={initialData.caregiverId} hidden>
                    {initialData.caregiverName || `پرستار ${initialData.caregiverId}`}
                  </option>
                )}
                {caregivers.map(c => (
                  <option key={c.id} value={c.id}>{getCaregiverLabel(c)}</option>
                ))}
              </select>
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
                className="w-full p-3 bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-xl focus:ring-2 focus:ring-teal-500 outline-none transition-all font-sans"
              />
              {assignmentType === AssignmentType.TwentyFourHour.toString() && (
                <p className="text-gray-500 text-xs mt-1">در صورت عدم انتخاب تاریخ پایان، ۲۴ ساعت پس از شروع محاسبه می‌شود</p>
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
