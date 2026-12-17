import { useEffect, type ReactNode } from 'react';
import { useFormContext, Controller, useWatch } from 'react-hook-form';
import { MedicationFormData, MedicationFrequencyType } from '../../types';
import { TimeListSelector } from '../shared/TimeListSelector';
import DatePicker from 'react-multi-date-picker';
import persian from 'react-date-object/calendars/persian';
import persian_fa from 'react-date-object/locales/persian_fa';
import { Calendar } from 'lucide-react';
import {
  buildScheduleSlots,
  formatDoseNumber,
  parseDosageParts,
  toPersianTime,
} from '../../lib/medication-labels';

const WEEK_DAYS = [
  { id: 6, label: 'شنبه' },
  { id: 0, label: 'یک‌شنبه' },
  { id: 1, label: 'دوشنبه' },
  { id: 2, label: 'سه‌شنبه' },
  { id: 3, label: 'چهارشنبه' },
  { id: 4, label: 'پنج‌شنبه' },
  { id: 5, label: 'جمعه' },
];

/** ورودی دوز برای یک نوبت مشخص (روز هفته × ساعت). */
const SlotDoseInput = ({
  dayOfWeek,
  time,
  dose,
  unit,
  onChange,
}: {
  dayOfWeek: number | null;
  time: string;
  dose: number;
  unit?: string | null;
  onChange: (dayOfWeek: number | null, time: string, value: number) => void;
}) => (
  <label className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5">
    <span className="text-xs font-bold tabular-nums text-slate-600">{toPersianTime(time)}</span>
    <input
      type="number"
      min={0}
      step={0.25}
      inputMode="decimal"
      value={Number.isFinite(dose) ? dose : 0}
      onChange={(event) => onChange(dayOfWeek, time, event.target.value === '' ? 0 : Number(event.target.value))}
      className="w-16 rounded-md border border-slate-200 px-2 py-1 text-center text-sm font-bold text-slate-800 outline-none focus:border-teal-400"
    />
    {unit ? <span className="text-xs text-gray-400">{unit}</span> : null}
  </label>
);

/** بخش راهنمای ویرایش دوز هر نوبت. */
const DoseSlotsSection = ({ hint, children }: { hint: string; children: ReactNode }) => (
  <div className="mt-4 space-y-3 rounded-xl border border-teal-100 bg-teal-50/40 p-3">
    <p className="text-xs font-bold text-teal-700">دوز مصرفی هر نوبت</p>
    <p className="text-xs leading-5 text-gray-500">{hint}</p>
    {children}
  </div>
);

export const Step2_Scheduling = () => {
  const { register, control, setValue, getValues, formState: { errors } } = useFormContext<MedicationFormData>();
  
  const frequencyType = useWatch<MedicationFormData, 'frequencyType'>({ control, name: 'frequencyType' });
  const frequencyDetail = useWatch<MedicationFormData, 'frequencyDetail'>({ control, name: 'frequencyDetail' });

  const handleDayToggle = (dayId: number, currentDetail: string | null | undefined) => {
    // Format: "DAYS:0,1|TIMES:08:00" or simple "0,1|08:00"
    const parts = (currentDetail || '').split('|');
    const daysPart = parts[0] || '';
    const timesPart = parts[1] || '';
    
    let currentDays = daysPart ? daysPart.split(',').map(Number) : [];
    
    if (currentDays.includes(dayId)) {
      currentDays = currentDays.filter(d => d !== dayId);
    } else {
      currentDays.push(dayId);
    }
    
    const newDaysStr = currentDays.join(',');
    const newValue = `${newDaysStr}|${timesPart}`;
    setValue('frequencyDetail', newValue, { shouldValidate: true, shouldDirty: true });
  };

  const handleWeeklyTimesChange = (newTimes: string[]) => {
    const currentDetail = getValues('frequencyDetail');
    const parts = (currentDetail || '').split('|');
    const daysPart = parts[0] || '';
    
    const newTimesStr = newTimes.join(',');
    setValue('frequencyDetail', `${daysPart}|${newTimesStr}`, { shouldValidate: true, shouldDirty: true });
  };

  const getWeeklyDays = () => {
    // Force dependency on frequencyDetail to ensure re-render
    const detail = frequencyDetail || ''; 
    if (!detail) return [];
    
    if (!detail.includes('|') && Number(frequencyType) === MedicationFrequencyType.Weekly) {
         // If we switched to Weekly but format is still Daily (just times), return empty days
         return [];
    }
    
    const [daysStr] = detail.split('|');
    return daysStr ? daysStr.split(',').map(d => parseInt(d)).filter(n => !isNaN(n)) : [];
  };

  const getWeeklyTimes = () => {
    const detail = frequencyDetail || '';
    if (!detail) return [];
    
    if (!detail.includes('|')) {
        return [];
    }

    const [, timesStr] = detail.split('|');
    return timesStr ? Array.from(new Set(timesStr.split(',').map((t) => t.trim()).filter(Boolean))) : [];
  };

  const scheduleSlots = useWatch<MedicationFormData, 'scheduleSlots'>({ control, name: 'scheduleSlots' });
  const doseQuantity = useWatch<MedicationFormData, 'doseQuantity'>({ control, name: 'doseQuantity' });
  const dosageValue = useWatch<MedicationFormData, 'dosage'>({ control, name: 'dosage' });
  const unitValue = useWatch<MedicationFormData, 'unit'>({ control, name: 'unit' });
  const effectiveUnit = (unitValue ?? '') || parseDosageParts(dosageValue ?? '').unit;
  const defaultDose = doseQuantity && doseQuantity > 0 ? doseQuantity : 1;

  // با هر تغییر در الگو/ساعت‌ها/دوز پیش‌فرض، اسلات‌های زمان‌بندی بازسازی می‌شوند؛ اما
  // دوزهایی که کاربر قبلاً برای همان (روز، ساعت) تعیین کرده، حفظ می‌شوند.
  useEffect(() => {
    const next = buildScheduleSlots(frequencyType, frequencyDetail, defaultDose, getValues('scheduleSlots'));
    setValue('scheduleSlots', next, { shouldDirty: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [frequencyType, frequencyDetail, defaultDose]);

  const getDailyTimes = () => {
    const detail = frequencyDetail || '';
    if (!detail || detail.includes('|')) return [];
    return Array.from(new Set(detail.split(',').map((t) => t.trim()).filter(Boolean)));
  };

  const getSlotDose = (dayOfWeek: number | null, time: string): number => {
    const found = (scheduleSlots ?? []).find(
      (slot) => (slot.dayOfWeek ?? null) === dayOfWeek && slot.time === time
    );
    return found ? found.doseAmount : defaultDose;
  };

  const handleSlotDoseChange = (dayOfWeek: number | null, time: string, value: number) => {
    const current = getValues('scheduleSlots') ?? [];
    const hasSlot = current.some((slot) => (slot.dayOfWeek ?? null) === dayOfWeek && slot.time === time);
    const next = hasSlot
      ? current.map((slot) =>
          (slot.dayOfWeek ?? null) === dayOfWeek && slot.time === time ? { ...slot, doseAmount: value } : slot
        )
      : [...current, { dayOfWeek, time, doseAmount: value }];
    setValue('scheduleSlots', next, { shouldDirty: true });
  };

  const doseHint = `دوز پیش‌فرض هر نوبت از گام ۱ (${formatDoseNumber(defaultDose)}${
    effectiveUnit ? ` ${effectiveUnit}` : ''
  }) گرفته شده است؛ می‌توانید برای هر ساعت${
    Number(frequencyType) === MedicationFrequencyType.Weekly ? ' و هر روز' : ''
  } مقدار متفاوتی وارد کنید.`;

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-right-4 duration-300">
      
      {/* Frequency Section */}
      <div className="space-y-4">
        <h3 className="text-lg font-semibold text-gray-800 flex items-center gap-2">
          <Calendar className="w-5 h-5 text-teal-600" />
          زمان‌بندی مصرف
        </h3>
        
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="space-y-2">
            <label className="block text-sm font-medium text-gray-700">
              الگوی تکرار
            </label>
            <Controller
              control={control}
              name="frequencyType"
              render={({ field }) => (
                <select
                  value={field.value}
                  onChange={(e) => {
                    const newType = Number(e.target.value);
                    field.onChange(newType);
                    
                    // Reset frequency detail when type changes to avoid format mismatch
                    // This ensures the UI renders correctly for the new type
                    setValue('frequencyDetail', '', { shouldValidate: true, shouldDirty: true });
                  }}
                  className="w-full px-4 py-2.5 rounded-xl border border-gray-300 focus:border-teal-500 focus:ring-2 focus:ring-teal-200 transition-all outline-none bg-white"
                >
                  <option value={MedicationFrequencyType.Daily}>روزانه (همه روزها)</option>
                  <option value={MedicationFrequencyType.Weekly}>هفتگی (روزهای خاص)</option>
                  <option value={MedicationFrequencyType.PRN}>PRN (در صورت نیاز)</option>
                  <option value={MedicationFrequencyType.Interval}>بازه زمانی (هر X ساعت)</option>
                </select>
              )}
            />
          </div>

          {/* Dynamic Frequency Detail Input */}
          <div className="space-y-2">
            <label className="block text-sm font-medium text-gray-700">
              جزئیات زمان‌بندی
            </label>
            
            {Number(frequencyType) === MedicationFrequencyType.Daily ? (
              <Controller
                control={control}
                name="frequencyDetail"
                render={({ field }) => (
                  <TimeListSelector
                    value={field.value && !field.value.includes('|') ? field.value.split(',').filter(Boolean) : []}
                    onChange={(times) => field.onChange(times.join(','))}
                  />
                )}
              />
            ) : Number(frequencyType) === MedicationFrequencyType.Weekly ? (
              <div className="space-y-4 animate-in fade-in duration-300">
                 {/* Week Days Selector */}
                 <div className="space-y-2">
                    <span className="text-xs text-gray-500">روزهای مصرف:</span>
                    <div className="flex flex-wrap gap-2">
                        {WEEK_DAYS.map((day) => {
                            const selectedDays = getWeeklyDays();
                            const isSelected = selectedDays.includes(day.id);
                            
                            return (
                                <button
                                    key={day.id}
                                    type="button"
                                    onClick={(e) => {
                                        e.preventDefault();
                                        handleDayToggle(day.id, frequencyDetail);
                                    }}
                                    className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-all border ${
                                        isSelected 
                                        ? 'bg-teal-600 text-white border-teal-600 shadow-md shadow-teal-200' 
                                        : 'bg-white text-gray-600 border-gray-200 hover:border-teal-300 hover:bg-teal-50'
                                    }`}
                                >
                                    {day.label}
                                </button>
                            );
                        })}
                    </div>
                 </div>

                 {/* Times Selector for Weekly */}
                 <div className="space-y-2 pt-2 border-t border-gray-100">
                    <span className="text-xs text-gray-500">ساعات مصرف در روزهای انتخاب شده:</span>
                    <TimeListSelector
                        value={getWeeklyTimes()}
                        onChange={handleWeeklyTimesChange}
                    />
                 </div>
              </div>
            ) : Number(frequencyType) === MedicationFrequencyType.Interval ? (
              <div className="relative">
                <input
                  type="number"
                  placeholder="مثلاً: 8"
                  {...register('frequencyDetail')}
                  className="w-full px-4 py-2.5 rounded-xl border border-gray-300 focus:border-teal-500 focus:ring-2 focus:ring-teal-200 transition-all outline-none pl-12"
                />
                <span className="absolute left-4 top-2.5 text-gray-400 text-sm">ساعت یکبار</span>
              </div>
            ) : (
              <input
                {...register('frequencyDetail')}
                placeholder={
                  Number(frequencyType) === MedicationFrequencyType.PRN 
                    ? "حداکثر دفعات مجاز یا شرایط مصرف" 
                    : "توضیحات تکمیلی"
                }
                className="w-full px-4 py-2.5 rounded-xl border border-gray-300 focus:border-teal-500 focus:ring-2 focus:ring-teal-200 transition-all outline-none"
              />
            )}
          </div>
        </div>

        {Number(frequencyType) === MedicationFrequencyType.Daily && getDailyTimes().length > 0 && (
          <DoseSlotsSection hint={doseHint}>
            <div className="flex flex-wrap gap-2">
              {getDailyTimes().map((time, index) => (
                <SlotDoseInput
                  key={`daily-${index}-${time}`}
                  dayOfWeek={null}
                  time={time}
                  dose={getSlotDose(null, time)}
                  unit={effectiveUnit}
                  onChange={handleSlotDoseChange}
                />
              ))}
            </div>
          </DoseSlotsSection>
        )}

        {Number(frequencyType) === MedicationFrequencyType.Weekly &&
          getWeeklyDays().length > 0 &&
          getWeeklyTimes().length > 0 && (
            <DoseSlotsSection hint={doseHint}>
              <div className="space-y-3">
                {WEEK_DAYS.filter((day) => getWeeklyDays().includes(day.id)).map((day) => (
                  <div key={day.id} className="space-y-1.5">
                    <p className="text-xs font-bold text-slate-600">{day.label}</p>
                    <div className="flex flex-wrap gap-2">
                      {getWeeklyTimes().map((time, index) => (
                        <SlotDoseInput
                          key={`${day.id}-${index}-${time}`}
                          dayOfWeek={day.id}
                          time={time}
                          dose={getSlotDose(day.id, time)}
                          unit={effectiveUnit}
                          onChange={handleSlotDoseChange}
                        />
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </DoseSlotsSection>
          )}
      </div>

      <div className="border-t border-gray-100 my-6"></div>

      {/* Date Range Section */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="space-y-2">
          <label className="block text-sm font-medium text-gray-700">
            تاریخ شروع <span className="text-red-500">*</span>
          </label>
          <Controller
            control={control}
            name="startDate"
            render={({ field }) => (
              <DatePicker
                value={field.value ? new Date(field.value) : new Date()}
                onChange={(date: any) => field.onChange(date ? date.toDate().toISOString() : '')}
                calendar={persian}
                locale={persian_fa}
                calendarPosition="bottom-right"
                inputClass="w-full px-4 py-2.5 rounded-xl border border-gray-300 focus:border-teal-500 focus:ring-2 focus:ring-teal-200 transition-all outline-none"
                format="YYYY/MM/DD"
              />
            )}
          />
          {errors.startDate && (
            <p className="text-xs text-red-500">{errors.startDate.message}</p>
          )}
        </div>

        <div className="space-y-2">
          <label className="block text-sm font-medium text-gray-700">
            تاریخ پایان (اختیاری)
          </label>
          <Controller
            control={control}
            name="endDate"
            render={({ field }) => (
              <DatePicker
                value={field.value ? new Date(field.value) : undefined}
                onChange={(date: any) => field.onChange(date ? date.toDate().toISOString() : undefined)}
                calendar={persian}
                locale={persian_fa}
                calendarPosition="bottom-right"
                inputClass="w-full px-4 py-2.5 rounded-xl border border-gray-300 focus:border-teal-500 focus:ring-2 focus:ring-teal-200 transition-all outline-none placeholder-gray-400"
                format="YYYY/MM/DD"
                placeholder="--/--/--"
              />
            )}
          />
        </div>
      </div>
    </div>
  );
};
