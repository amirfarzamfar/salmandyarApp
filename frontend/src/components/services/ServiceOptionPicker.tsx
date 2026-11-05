'use client';

import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import {
  Activity,
  ArrowLeft,
  CheckCircle2,
  Droplet,
  Droplets,
  HeartPulse,
  Pill,
  ShieldCheck,
  Sparkles,
  Syringe,
  type LucideIcon,
} from 'lucide-react';
import type { ServiceQuickOption } from '@/lib/types/content';
import { cn } from '@/lib/utils';

const ICON_MAP: Record<string, LucideIcon> = {
  Syringe,
  Droplet,
  Droplets,
  Activity,
  HeartPulse,
  Pill,
  ShieldCheck,
  Sparkles,
};

interface ServiceSelectionValue {
  selectedQuickOptionId?: number;
  preselectedServiceOptionId?: number;
  select: (option: ServiceQuickOption) => void;
}

const ServiceSelectionContext = createContext<ServiceSelectionValue>({
  select: () => undefined,
});

/**
 * پل ارتباطی سبک بین کارت‌های انتخاب نوع خدمت و ویزارد ثبت درخواست.
 * این Context هیچ سیستم سفارش جدیدی نمی‌سازد؛ فقط انتخاب کاربر را به فرم موجود منتقل می‌کند.
 */
export function ServiceSelectionProvider({ children }: { children: ReactNode }) {
  const [selectedQuickOptionId, setSelectedQuickOptionId] = useState<number | undefined>();
  const [preselectedServiceOptionId, setPreselectedServiceOptionId] = useState<number | undefined>();

  const select = useCallback((option: ServiceQuickOption) => {
    setSelectedQuickOptionId(option.id);
    setPreselectedServiceOptionId(option.serviceOptionId);
    if (option.linkHref) {
      window.location.assign(option.linkHref);
      return;
    }
    const target = document.getElementById('guest-request-form');
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, []);

  const value = useMemo<ServiceSelectionValue>(
    () => ({ selectedQuickOptionId, preselectedServiceOptionId, select }),
    [selectedQuickOptionId, preselectedServiceOptionId, select],
  );

  return <ServiceSelectionContext.Provider value={value}>{children}</ServiceSelectionContext.Provider>;
}

export function useServiceSelection(): ServiceSelectionValue {
  return useContext(ServiceSelectionContext);
}

interface ServiceOptionPickerProps {
  options: ServiceQuickOption[];
  eyebrow?: string;
  title?: string;
  description?: string;
}

export default function ServiceOptionPicker({
  options,
  eyebrow = 'انتخاب نوع خدمت',
  title = 'برای چه نوع تزریقی پرستار نیاز دارید؟',
  description = 'نوع تزریق موردنیاز را انتخاب کنید تا فرم درخواست برای شما باز شود. امکان ثبت درخواست بدون عضویت فراهم است.',
}: ServiceOptionPickerProps) {
  const { selectedQuickOptionId, select } = useServiceSelection();

  const sortedOptions = useMemo(
    () => [...options].sort((a, b) => a.displayOrder - b.displayOrder),
    [options],
  );

  if (sortedOptions.length === 0) return null;

  return (
    <section id="injection-type-selector" className="py-14 sm:py-20 border-t border-gray-100">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        <div className="mb-10 sm:mb-12 text-center max-w-2xl mx-auto">
          <p className="text-xs font-black text-teal-600 uppercase tracking-wider mb-3 inline-block bg-teal-50 border border-teal-100 px-3 py-1.5 rounded-full">
            {eyebrow}
          </p>
          <h2 className="text-2xl sm:text-4xl font-black text-gray-900 leading-tight mb-3">{title}</h2>
          <p className="text-gray-600 text-sm sm:text-base leading-7">{description}</p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
          {sortedOptions.map((option) => {
            const Icon = (option.iconName && ICON_MAP[option.iconName]) || Sparkles;
            const isSelected = selectedQuickOptionId === option.id;
            return (
              <button
                key={option.id}
                type="button"
                onClick={() => select(option)}
                aria-pressed={isSelected}
                className={cn(
                  'group text-right p-5 sm:p-6 rounded-3xl bg-white border transition-all duration-300',
                  'hover:shadow-xl hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 focus-visible:ring-offset-2',
                  isSelected
                    ? 'border-teal-500 ring-2 ring-teal-500/30 shadow-lg shadow-teal-600/10'
                    : 'border-gray-100 hover:border-teal-200',
                )}
              >
                <div className="flex items-start justify-between gap-3 mb-4">
                  <div
                    className={cn(
                      'w-12 h-12 rounded-2xl flex items-center justify-center flex-shrink-0 transition-colors',
                      isSelected
                        ? 'bg-gradient-to-br from-teal-600 to-emerald-600 text-white shadow-lg shadow-teal-600/25'
                        : 'bg-teal-50 text-teal-600 group-hover:bg-teal-100',
                    )}
                  >
                    <Icon size={24} />
                  </div>
                  {isSelected && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-black text-teal-700 bg-teal-50 border border-teal-100 px-2 py-1 rounded-full">
                      <CheckCircle2 size={13} />
                      انتخاب شده
                    </span>
                  )}
                </div>

                <h3 className="font-black text-lg text-gray-900 mb-2 group-hover:text-teal-700 transition">
                  {option.title}
                </h3>
                {option.description && (
                  <p className="text-sm text-gray-600 leading-relaxed mb-3">{option.description}</p>
                )}
                {option.conditionsText && (
                  <p className="text-xs text-gray-500 leading-relaxed bg-slate-50 border border-slate-100 rounded-2xl p-3 mb-4">
                    <span className="font-bold text-gray-700">شرایط ارائه خدمت: </span>
                    {option.conditionsText}
                  </p>
                )}
                <span className="inline-flex items-center gap-1.5 text-sm font-bold text-teal-700 group-hover:gap-2.5 transition-all">
                  {option.ctaText || 'ثبت درخواست'}
                  <ArrowLeft size={15} />
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
