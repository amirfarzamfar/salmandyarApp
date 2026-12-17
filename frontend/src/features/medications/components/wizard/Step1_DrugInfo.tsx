import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import { Controller, useFormContext, useWatch } from 'react-hook-form';
import {
  Check,
  ChevronDown,
  Plus,
  Search,
  Pill,
  Tablets,
  FlaskConical,
  Syringe,
  Brush,
  Droplet,
  SprayCan,
  Wind,
  Utensils,
  type LucideIcon,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { MedicationFormData } from '../../types';
import { DOSE_UNIT_OPTIONS, composeDosage, parseDosageParts, toLatinDigits } from '../../lib/medication-labels';

type SelectOption = {
  value: string;
  label: string;
  hint?: string;
  icon: LucideIcon;
};

const FORM_OPTIONS: SelectOption[] = [
  { value: 'قرص', label: 'قرص', icon: Pill },
  { value: 'کپسول', label: 'کپسول', icon: Tablets },
  { value: 'شربت', label: 'شربت', icon: FlaskConical },
  { value: 'آمپول', label: 'آمپول', icon: Syringe },
  { value: 'پماد', label: 'پماد', icon: Brush },
  { value: 'قطره', label: 'قطره', icon: Droplet },
  { value: 'اسپری', label: 'اسپری', icon: SprayCan },
];

const ROUTE_OPTIONS: SelectOption[] = [
  { value: 'Oral (PO)', label: 'خوراکی', hint: 'PO', icon: Utensils },
  { value: 'IV', label: 'وریدی', hint: 'IV', icon: Droplet },
  { value: 'IM', label: 'عضلانی', hint: 'IM', icon: Syringe },
  { value: 'SC', label: 'زیرجلدی', hint: 'SC', icon: Syringe },
  { value: 'Topical', label: 'موضعی', hint: 'TOP', icon: Brush },
  { value: 'Inhalation', label: 'استنشاقی', hint: 'INH', icon: Wind },
];

interface FieldSelectProps {
  value?: string;
  onChange: (value: string) => void;
  options: SelectOption[];
  placeholder: string;
  placeholderIcon: LucideIcon;
  invalid?: boolean;
}

/**
 * دراپ‌داون جستجوپذیر و موبایل‌فرست دارو.
 * امکان انتخاب از فهرست استاندارد و همچنین ورود مقدار دلخواه را فراهم می‌کند.
 */
const FieldSelect = ({
  value,
  onChange,
  options,
  placeholder,
  placeholderIcon: PlaceholderIcon,
  invalid,
}: FieldSelectProps) => {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [menuStyle, setMenuStyle] = useState<CSSProperties | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const selected = options.find((option) => option.value === value);
  const trimmedQuery = query.trim();
  const filtered = options.filter((option) => {
    if (!trimmedQuery) return true;
    const q = trimmedQuery.toLowerCase();
    return (
      option.label.toLowerCase().includes(q) ||
      option.value.toLowerCase().includes(q) ||
      (option.hint?.toLowerCase().includes(q) ?? false)
    );
  });
  const showCustomAction =
    !!trimmedQuery && !options.some((option) => option.value === trimmedQuery);

  /**
   * منو در `document.body` رندر می‌شود تا داخل کانتینرهای دارای overflow
   * (بدنه ویزارد) بریده نشود. موقعیت آن بر اساس مکان دکمه و فضای موجود
   * به‌صورت پویا محاسبه شده و در صورت کمبود فضا به سمت بالا باز می‌شود.
   */
  const updateMenuPosition = useCallback(() => {
    const button = buttonRef.current;
    if (!button) return;

    const rect = button.getBoundingClientRect();
    const viewportHeight = window.innerHeight;
    const viewportWidth = window.innerWidth;
    const gap = 8;
    const preferredHeight = 320;
    const spaceBelow = viewportHeight - rect.bottom - gap;
    const spaceAbove = rect.top - gap;
    const openUp = spaceBelow < preferredHeight && spaceAbove > spaceBelow;
    const available = openUp ? spaceAbove : spaceBelow;
    const maxHeight = Math.max(180, Math.min(preferredHeight, available));
    const left = Math.min(Math.max(8, rect.left), Math.max(8, viewportWidth - rect.width - 8));

    setMenuStyle({
      position: 'fixed',
      left,
      width: rect.width,
      maxHeight,
      ...(openUp ? { bottom: viewportHeight - rect.top + gap } : { top: rect.bottom + gap }),
    });
  }, []);

  useEffect(() => {
    if (!open) return;

    updateMenuPosition();

    const handlePointerDown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (containerRef.current?.contains(target)) return;
      if (menuRef.current?.contains(target)) return;
      setOpen(false);
    };
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    const handleReflow = () => updateMenuPosition();

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKey);
    window.addEventListener('resize', handleReflow);
    window.addEventListener('scroll', handleReflow, true);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKey);
      window.removeEventListener('resize', handleReflow);
      window.removeEventListener('scroll', handleReflow, true);
    };
  }, [open, updateMenuPosition]);

  const toggleOpen = () => {
    if (open) {
      setOpen(false);
      return;
    }
    setQuery('');
    updateMenuPosition();
    setOpen(true);
  };

  const pick = (next: string) => {
    onChange(next);
    setOpen(false);
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        ref={buttonRef}
        type="button"
        onClick={toggleOpen}
        aria-haspopup="listbox"
        aria-expanded={open}
        className={cn(
          'group flex w-full items-center gap-3 rounded-xl border bg-white px-3.5 py-2.5 text-right transition-all outline-none focus:ring-2 focus:ring-teal-200',
          invalid ? 'border-red-300 focus:border-red-400' : 'border-gray-300 focus:border-teal-500',
          open && (invalid ? 'border-red-400 ring-2 ring-red-100' : 'border-teal-500 ring-2 ring-teal-200')
        )}
      >
        <span
          className={cn(
            'flex h-9 w-9 shrink-0 items-center justify-center rounded-lg transition-colors',
            selected ? 'bg-teal-50 text-teal-600' : 'bg-gray-100 text-gray-400'
          )}
        >
          {selected ? <selected.icon className="h-5 w-5" /> : <PlaceholderIcon className="h-5 w-5" />}
        </span>

        <span className="min-w-0 flex-1 truncate text-sm">
          {selected ? (
            <span className="flex items-center gap-2">
              <span className="truncate font-medium text-gray-800">{selected.label}</span>
              {selected.hint && (
                <span className="shrink-0 rounded-md bg-gray-100 px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-wide text-gray-500">
                  {selected.hint}
                </span>
              )}
            </span>
          ) : (
            <span className="text-gray-400">{placeholder}</span>
          )}
        </span>

        <ChevronDown
          className={cn('h-4 w-4 shrink-0 text-gray-400 transition-transform duration-200', open && 'rotate-180')}
        />
      </button>

      {open &&
        menuStyle &&
        createPortal(
          <div
            ref={menuRef}
            style={menuStyle}
            className="z-[9999] flex flex-col overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-2xl ring-1 ring-black/5 animate-in fade-in slide-in-from-top-2 duration-150"
          >
          <div className="border-b border-gray-100 p-2">
            <div className="relative">
              <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
              <input
                autoFocus
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="جستجو یا ورود دستی..."
                className="w-full rounded-xl border border-gray-200 bg-gray-50 py-2 pr-9 pl-3 text-sm text-gray-700 outline-none transition-colors focus:border-teal-400 focus:bg-white"
              />
            </div>
          </div>

          <div className="flex-1 overflow-y-auto overscroll-contain p-2">
            {filtered.length > 0 && (
              <ul role="listbox" className="grid grid-cols-1 gap-1 sm:grid-cols-2">
                {filtered.map((option) => {
                  const isSelected = option.value === value;
                  const Icon = option.icon;
                  return (
                    <li key={option.value} role="option" aria-selected={isSelected}>
                      <button
                        type="button"
                        onClick={() => pick(option.value)}
                        className={cn(
                          'flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-right transition-colors',
                          isSelected ? 'bg-teal-50' : 'hover:bg-gray-50 active:bg-gray-100'
                        )}
                      >
                        <span
                          className={cn(
                            'flex h-9 w-9 shrink-0 items-center justify-center rounded-lg',
                            isSelected ? 'bg-teal-100 text-teal-700' : 'bg-gray-100 text-gray-500'
                          )}
                        >
                          <Icon className="h-5 w-5" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-medium text-gray-800">
                            {option.label}
                          </span>
                          {option.hint && (
                            <span className="block truncate font-mono text-xs uppercase tracking-wide text-gray-400">
                              {option.hint}
                            </span>
                          )}
                        </span>
                        {isSelected && <Check className="h-4 w-4 shrink-0 text-teal-600" />}
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}

            {showCustomAction && (
              <button
                type="button"
                onClick={() => pick(trimmedQuery)}
                className="mt-1 flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-right transition-colors hover:bg-teal-50 active:bg-teal-100"
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-teal-50 text-teal-600">
                  <Plus className="h-5 w-5" />
                </span>
                <span className="flex-1 text-sm text-gray-700">
                  استفاده از «<span className="font-medium text-gray-900">{trimmedQuery}</span>»
                </span>
              </button>
            )}

            {filtered.length === 0 && !showCustomAction && (
              <p className="px-3 py-6 text-center text-sm text-gray-400">موردی یافت نشد</p>
            )}
          </div>
          </div>,
          document.body
        )}
    </div>
  );
};

export const Step1_DrugInfo = () => {
  const { register, control, setValue, formState: { errors } } = useFormContext<MedicationFormData>();

  const dosageValue = useWatch({ control, name: 'dosage' }) ?? '';
  const unitValue = useWatch({ control, name: 'unit' }) ?? '';
  const parsedDosage = useMemo(() => parseDosageParts(dosageValue), [dosageValue]);
  // واحد مؤثر: مقدار فیلد مستقل، و در صورت نبود آن واحد استخراج‌شده از رشته دوز
  // (برای داروهای قدیمی که فقط رشته دوز داشتند) — تا نمایش و ویرایش هم‌سو باشند.
  const effectiveUnit = unitValue || parsedDosage.unit;

  const [doseAmount, setDoseAmount] = useState(() => parsedDosage.amount);
  // آخرین رشته‌ای که خودمان در فیلد dosage نوشتیم؛ برای تفکیک تغییرات بیرونی
  // (مثل بارگذاری داروی موجود در حالت ویرایش) از تایپ کاربر.
  const lastComposedDosage = useRef(composeDosage(parsedDosage.amount, effectiveUnit));

  useEffect(() => {
    const current = dosageValue ?? '';
    if (current === lastComposedDosage.current) return;
    setDoseAmount(parseDosageParts(current).amount);
    lastComposedDosage.current = current;
  }, [dosageValue]);

  const unitOptions = useMemo(() => {
    const options = [...DOSE_UNIT_OPTIONS];
    if (effectiveUnit && !options.includes(effectiveUnit)) options.unshift(effectiveUnit);
    return options;
  }, [effectiveUnit]);

  const handleAmountChange = (value: string) => {
    setDoseAmount(value);
    const composed = composeDosage(value, effectiveUnit);
    lastComposedDosage.current = composed;
    setValue('dosage', composed, { shouldValidate: true, shouldDirty: true });
  };

  const handleUnitChange = (value: string) => {
    setValue('unit', value, { shouldDirty: true });
    const composed = composeDosage(doseAmount, value);
    lastComposedDosage.current = composed;
    setValue('dosage', composed, { shouldValidate: true, shouldDirty: true });
  };

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-right-4 duration-300">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="space-y-2">
          <label className="block text-sm font-medium text-gray-700">
            نام دارو <span className="text-red-500">*</span>
          </label>
          <input
            {...register('name')}
            className="w-full px-4 py-2.5 rounded-xl border border-gray-300 focus:border-teal-500 focus:ring-2 focus:ring-teal-200 transition-all outline-none"
            placeholder="مثلاً: متفورمین"
          />
          {errors.name && (
            <p className="text-xs text-red-500">{errors.name.message}</p>
          )}
        </div>

        <div className="space-y-2">
          <label className="block text-sm font-medium text-gray-700">
            شکل دارویی <span className="text-red-500">*</span>
          </label>
          <Controller
            control={control}
            name="form"
            render={({ field }) => (
              <FieldSelect
                value={field.value}
                onChange={field.onChange}
                options={FORM_OPTIONS}
                placeholder="انتخاب شکل دارویی"
                placeholderIcon={Pill}
                invalid={!!errors.form}
              />
            )}
          />
          {errors.form && (
            <p className="text-xs text-red-500">{errors.form.message}</p>
          )}
        </div>

        <div className="space-y-2">
          <label className="block text-sm font-medium text-gray-700">
            دوز مصرفی <span className="text-red-500">*</span>
          </label>
          <div className="flex gap-2">
            <input
              value={doseAmount}
              onChange={(event) => handleAmountChange(event.target.value)}
              inputMode="decimal"
              className="w-1/2 px-4 py-2.5 rounded-xl border border-gray-300 focus:border-teal-500 focus:ring-2 focus:ring-teal-200 transition-all outline-none"
              placeholder="مقدار؛ مثلاً ۵۰۰"
            />
            <select
              value={effectiveUnit}
              onChange={(event) => handleUnitChange(event.target.value)}
              className="w-1/2 px-3 py-2.5 rounded-xl border border-gray-300 bg-white focus:border-teal-500 focus:ring-2 focus:ring-teal-200 transition-all outline-none"
            >
              <option value="">— واحد دوز —</option>
              {unitOptions.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
          </div>
          {errors.dosage && (
            <p className="text-xs text-red-500">{errors.dosage.message}</p>
          )}
        </div>

        <div className="space-y-2">
          <label className="block text-sm font-medium text-gray-700">
            روش مصرف (Route) <span className="text-red-500">*</span>
          </label>
          <Controller
            control={control}
            name="route"
            render={({ field }) => (
              <FieldSelect
                value={field.value}
                onChange={field.onChange}
                options={ROUTE_OPTIONS}
                placeholder="انتخاب روش مصرف"
                placeholderIcon={Utensils}
                invalid={!!errors.route}
              />
            )}
          />
          {errors.route && (
            <p className="text-xs text-red-500">{errors.route.message}</p>
          )}
        </div>
      </div>

      <div className="space-y-4">
        <h4 className="font-semibold text-gray-800">موجودی و هشدار اتمام دارو</h4>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="space-y-2">
            <label className="block text-sm font-medium text-gray-700">تعداد کل دارو (موجود)</label>
            <input
              type="number"
              {...register('totalQuantity', {
                valueAsNumber: true,
                setValueAs: (v) => {
                  if (v === '' || v === null || v === undefined) return 0;
                  const n = typeof v === 'number' ? v : Number(v);
                  return Number.isFinite(n) ? n : 0;
                }
              })}
              className="w-full px-4 py-2.5 rounded-xl border border-gray-300 focus:border-teal-500 focus:ring-2 focus:ring-teal-200 transition-all outline-none"
              placeholder="مثلا: 30"
              min="0"
            />
          </div>

          <div className="space-y-2">
            <label className="block text-sm font-medium text-gray-700">آستانه هشدار (تعداد)</label>
            <input
              type="number"
              {...register('alertLimit', {
                valueAsNumber: true,
                setValueAs: (v) => {
                  if (v === '' || v === null || v === undefined) return 0;
                  const n = typeof v === 'number' ? v : Number(v);
                  return Number.isFinite(n) ? n : 0;
                }
              })}
              className="w-full px-4 py-2.5 rounded-xl border border-gray-300 focus:border-teal-500 focus:ring-2 focus:ring-teal-200 transition-all outline-none"
              placeholder="مثلا: 5"
              min="0"
            />
            <p className="text-xs text-gray-500">وقتی موجودی به این عدد یا کمتر برسد هشدار فعال می‌شود و تا زمان افزایش موجودی باقی می‌ماند.</p>
          </div>

          <div className="space-y-2">
            <label className="block text-sm font-medium text-gray-700">مقدار پیش‌فرض کسر موجودی در هر نوبت</label>
            <input
              type="number"
              step="0.25"
              {...register('doseQuantity', {
                valueAsNumber: true,
                setValueAs: (v) => {
                  if (v === '' || v === null || v === undefined) return 1;
                  const n = typeof v === 'number' ? v : Number(toLatinDigits(String(v)));
                  return Number.isFinite(n) && n >= 0 ? n : 1;
                }
              })}
              className="w-full px-4 py-2.5 rounded-xl border border-gray-300 focus:border-teal-500 focus:ring-2 focus:ring-teal-200 transition-all outline-none"
              placeholder="مثلاً: 1 یا 0.5"
              min="0"
            />
            <p className="text-xs text-gray-500">با ثبت هر نوبت مصرف به‌عنوان «انجام شد»، این مقدار از موجودی کم می‌شود. مقدار پیش‌فرض هر نوبت است و در گام زمان‌بندی می‌توانید برای هر ساعت یا هر روز مقدار متفاوتی تعیین کنید (مثلاً نصف قرص = ۰٫۵).</p>
          </div>
        </div>
      </div>
    </div>
  );
};
