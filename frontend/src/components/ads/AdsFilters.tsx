'use client';

import { useMemo, useState, type ReactNode } from 'react';
import { ChevronDown, Hash, MapPin, RotateCcw, SlidersHorizontal } from 'lucide-react';
import { iranProvinces } from '@/data/iran-locations';
import {
  AdCooperationType,
  AdCooperationTypeLabels,
  AdGenderRequirement,
  AdGenderRequirementLabels,
  AdType,
  AdTypeShortLabels,
  toOptions,
  type AdCategoryDto,
  type AdPublicQueryParams,
} from '@/types/ad';

interface AdsFiltersProps {
  categories: AdCategoryDto[];
  value: AdPublicQueryParams;
  onChange: (next: AdPublicQueryParams) => void;
  /** کلاس اضافی برای ظرف فیلترها (مثلاً داخل Bottom Sheet). */
  className?: string;
}

const SORT_OPTIONS: { value: string; label: string; sortBy: string; sortDescending: boolean }[] = [
  { value: 'newest', label: 'جدیدترین', sortBy: 'publishedAt', sortDescending: true },
  { value: 'popular', label: 'پربازدیدترین', sortBy: 'viewCount', sortDescending: true },
  { value: 'oldest', label: 'قدیمی‌ترین', sortBy: 'publishedAt', sortDescending: false },
];

/** فیلترهای اختصاصی آگهی‌های استخدام/مراقبت مطابق همان پارامترهای موجود API عمومی. */
const JOB_TYPES: AdType[] = [AdType.Employment, AdType.Care];

function resolveSortValue(value: AdPublicQueryParams): string {
  if (value.search && (value.sortBy === 'relevance' || value.sortBy === undefined || value.sortBy === '')) {
    return 'relevance';
  }
  const match = SORT_OPTIONS.find(
    (option) =>
      option.sortBy === (value.sortBy ?? 'publishedAt') &&
      option.sortDescending === (value.sortDescending ?? true),
  );
  return match?.value ?? 'newest';
}

function Section({ title, icon, children }: { title: string; icon?: ReactNode; children: ReactNode }) {
  return (
    <div className="border-t border-slate-100 py-4 first:border-t-0 first:pt-0">
      <div className="mb-3 flex items-center gap-2">
        {icon && <span className="text-teal-600">{icon}</span>}
        <h3 className="text-[13px] font-black text-slate-800">{title}</h3>
      </div>
      {children}
    </div>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-xs font-bold text-slate-500">{label}</span>
      {children}
    </label>
  );
}

const inputClass =
  'h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-medium text-slate-800 outline-none transition hover:border-slate-300 focus:border-teal-500 focus:ring-2 focus:ring-teal-500/20';

/**
 * نوار کنار (سایدبار) دسته‌بندی و فیلتر آگهی‌ها.
 *
 * - درخت دسته‌بندی از دادهٔ واقعی API ساخته می‌شود و قابل باز/بسته شدن است.
 * - فیلترهای «اختصاصی استخدام/مراقبت» (حقوق، نوع همکاری، جنسیت) فقط با همان پارامترهای موجود
 *   API عمومی کار می‌کنند؛ بنابراین قرارداد بک‌اند دست‌نخورده می‌ماند.
 * - همهٔ تغییرات از طریق `onChange` به والد تحویل می‌شود تا با URL همگام شود.
 */
export function AdsFilters({ categories, value, onChange, className }: AdsFiltersProps) {
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [expandedIds, setExpandedIds] = useState<number[]>([]);

  const update = (patch: Partial<AdPublicQueryParams>) => {
    onChange({ ...value, ...patch, pageNumber: 1 });
  };

  const roots = useMemo(
    () =>
      categories
        .filter((category) => (category.parentId ?? null) === null && category.isActive !== false)
        .sort((a, b) => a.displayOrder - b.displayOrder),
    [categories],
  );

  const activeType = value.type;
  const showJobFilters =
    activeType == null || JOB_TYPES.includes(activeType) || value.cooperationType != null ||
    value.minSalary != null || value.maxSalary != null || value.genderRequirement != null;

  const advancedCount = [value.cooperationType, value.genderRequirement, value.minSalary, value.maxSalary].filter(
    (item) => item !== undefined && item !== null,
  ).length;

  const hasAnyFilter = Object.entries(value).some(
    ([key, val]) =>
      !['pageNumber', 'pageSize', 'sortBy', 'sortDescending'].includes(key) &&
      val !== undefined &&
      val !== null &&
      val !== '',
  );

  const sortValue = resolveSortValue(value);
  const sortOptions = value.search
    ? [{ value: 'relevance', label: 'مرتبط‌ترین' }, ...SORT_OPTIONS.map(({ value: v, label }) => ({ value: v, label }))]
    : SORT_OPTIONS.map(({ value: v, label }) => ({ value: v, label }));

  const toggleExpanded = (id: number) =>
    setExpandedIds((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]));

  const selectCategory = (categoryId?: number, subCategoryId?: number) =>
    update({ categoryId, subCategoryId });

  return (
    <div
      className={
        className ??
        'rounded-3xl border border-slate-200 bg-white p-5 shadow-[0_8px_30px_-18px_rgba(15,118,110,0.4)]'
      }
    >
      <div className="flex items-center justify-between gap-3 pb-1">
        <div className="flex items-center gap-2">
          <SlidersHorizontal size={16} className="text-teal-600" />
          <h2 className="text-sm font-black text-slate-900">فیلترها</h2>
        </div>
        {hasAnyFilter && (
          <button
            type="button"
            onClick={() => onChange({ pageNumber: 1, sortBy: 'publishedAt', sortDescending: true })}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-400 transition hover:text-rose-500"
          >
            <RotateCcw size={13} />
            پاک‌سازی
          </button>
        )}
      </div>

      <Section title="دسته‌بندی" icon={<Hash size={15} />}>
        <div className="space-y-1">
          <button
            type="button"
            onClick={() => selectCategory(undefined, undefined)}
            className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-right text-[13px] font-bold transition ${
              value.categoryId == null
                ? 'bg-teal-50 text-teal-700'
                : 'text-slate-600 hover:bg-slate-50 hover:text-slate-800'
            }`}
          >
            همه دسته‌ها
          </button>

          {roots.map((category) => {
            const hasChildren = (category.children?.length ?? 0) > 0;
            const expanded = expandedIds.includes(category.id);
            const rootActive = value.categoryId === category.id && value.subCategoryId == null;
            return (
              <div key={category.id}>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => selectCategory(category.id, undefined)}
                    className={`flex min-w-0 flex-1 items-center justify-between gap-2 rounded-xl px-3 py-2 text-right text-[13px] font-bold transition ${
                      rootActive ? 'bg-teal-50 text-teal-700' : 'text-slate-600 hover:bg-slate-50 hover:text-slate-800'
                    }`}
                  >
                    <span className="truncate">{category.title}</span>
                    <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-black text-slate-500">
                      {category.activeListingCount ?? 0}
                    </span>
                  </button>
                  {hasChildren && (
                    <button
                      type="button"
                      onClick={() => toggleExpanded(category.id)}
                      aria-label={expanded ? 'بستن زیردسته‌ها' : 'نمایش زیردسته‌ها'}
                      aria-expanded={expanded}
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
                    >
                      <ChevronDown size={16} className={`transition ${expanded ? 'rotate-180' : ''}`} />
                    </button>
                  )}
                </div>

                {hasChildren && expanded && (
                  <div className="mr-3 mt-1 space-y-0.5 border-r border-dashed border-slate-200 pr-2">
                    {category.children.map((child) => {
                      const childActive = value.subCategoryId === child.id;
                      return (
                        <button
                          key={child.id}
                          type="button"
                          onClick={() => selectCategory(category.id, child.id)}
                          className={`flex w-full items-center justify-between gap-2 rounded-lg px-3 py-1.5 text-right text-[12.5px] font-bold transition ${
                            childActive ? 'bg-teal-50 text-teal-700' : 'text-slate-500 hover:bg-slate-50 hover:text-slate-700'
                          }`}
                        >
                          <span className="truncate">{child.title}</span>
                          <span className="shrink-0 text-[10px] text-slate-400">{child.activeListingCount ?? 0}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </Section>

      <Section title="شهر / استان" icon={<MapPin size={15} />}>
        <Field label="استان">
          <select
            value={value.province ?? ''}
            onChange={(event) => update({ province: event.target.value || undefined })}
            className={inputClass}
          >
            <option value="">همه استان‌ها</option>
            {iranProvinces.map((province) => (
              <option key={province.name} value={province.name}>
                {province.name}
              </option>
            ))}
          </select>
        </Field>
      </Section>

      <Section title="مرتب‌سازی">
        <Field label="ترتیب نمایش">
          <select
            value={sortValue}
            onChange={(event) => {
              const next = event.target.value;
              if (next === 'relevance') {
                update({ sortBy: 'relevance', sortDescending: true });
                return;
              }
              const option = SORT_OPTIONS.find((item) => item.value === next) ?? SORT_OPTIONS[0];
              update({ sortBy: option.sortBy, sortDescending: option.sortDescending });
            }}
            className={inputClass}
          >
            {sortOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </Field>
      </Section>

      {showJobFilters && (
        <div className="border-t border-slate-100 py-4">
          <button
            type="button"
            onClick={() => setShowAdvanced((prev) => !prev)}
            className="flex w-full items-center justify-between gap-2 text-right"
            aria-expanded={showAdvanced}
          >
            <span className="inline-flex items-center gap-2 text-[13px] font-black text-slate-800">
              <SlidersHorizontal size={15} className="text-teal-600" />
              فیلترهای استخدام و مراقبت
              {advancedCount > 0 && (
                <span className="inline-flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-teal-600 px-1.5 text-[10px] font-black text-white">
                  {advancedCount}
                </span>
              )}
            </span>
            <ChevronDown size={16} className={`text-slate-400 transition ${showAdvanced ? 'rotate-180' : ''}`} />
          </button>

          {showAdvanced && (
            <div className="mt-4 space-y-4">
              <Field label="نوع همکاری">
                <select
                  value={value.cooperationType ?? ''}
                  onChange={(event) =>
                    update({
                      cooperationType:
                        event.target.value === '' ? undefined : (Number(event.target.value) as AdCooperationType),
                    })
                  }
                  className={inputClass}
                >
                  <option value="">همه</option>
                  {toOptions(AdCooperationTypeLabels).map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </Field>

              <Field label="جنسیت مورد نیاز">
                <select
                  value={value.genderRequirement ?? ''}
                  onChange={(event) =>
                    update({
                      genderRequirement:
                        event.target.value === '' ? undefined : (Number(event.target.value) as AdGenderRequirement),
                    })
                  }
                  className={inputClass}
                >
                  <option value="">همه</option>
                  {toOptions(AdGenderRequirementLabels).map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </Field>

              <div className="grid grid-cols-2 gap-3">
                <Field label="حداقل حقوق">
                  <input
                    type="number"
                    min={0}
                    value={value.minSalary ?? ''}
                    onChange={(event) =>
                      update({ minSalary: event.target.value === '' ? undefined : Number(event.target.value) })
                    }
                    placeholder="۰"
                    className={inputClass}
                  />
                </Field>
                <Field label="حداکثر حقوق">
                  <input
                    type="number"
                    min={0}
                    value={value.maxSalary ?? ''}
                    onChange={(event) =>
                      update({ maxSalary: event.target.value === '' ? undefined : Number(event.target.value) })
                    }
                    placeholder="۰"
                    className={inputClass}
                  />
                </Field>
              </div>
            </div>
          )}
        </div>
      )}

      {value.type != null && (
        <p className="mt-2 rounded-xl bg-slate-50 px-3 py-2 text-[11px] leading-5 text-slate-500">
          دستهٔ فعال: <span className="font-bold text-slate-700">{AdTypeShortLabels[value.type]}</span>
        </p>
      )}
    </div>
  );
}
