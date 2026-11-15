'use client';

import { useState, type ReactNode } from 'react';
import { RotateCcw, SlidersHorizontal } from 'lucide-react';
import { iranProvinces } from '@/data/iran-locations';
import {
  AdCooperationType,
  AdCooperationTypeLabels,
  AdGenderRequirement,
  AdGenderRequirementLabels,
  toOptions,
  type AdCategoryDto,
  type AdPublicQueryParams,
} from '@/types/ad';

interface AdsFiltersProps {
  categories: AdCategoryDto[];
  value: AdPublicQueryParams;
  onChange: (next: AdPublicQueryParams) => void;
}

interface FlatCategory {
  id: number;
  title: string;
  depth: number;
}

const SORT_OPTIONS: { value: string; label: string; sortBy: string; sortDescending: boolean }[] = [
  { value: 'newest', label: 'جدیدترین', sortBy: 'publishedAt', sortDescending: true },
  { value: 'popular', label: 'پربازدیدترین', sortBy: 'viewCount', sortDescending: true },
  { value: 'oldest', label: 'قدیمی‌ترین', sortBy: 'publishedAt', sortDescending: false },
];

function flattenCategories(categories: AdCategoryDto[], depth = 0): FlatCategory[] {
  const out: FlatCategory[] = [];
  for (const category of categories) {
    out.push({ id: category.id, title: category.title, depth });
    if (category.children && category.children.length > 0) {
      out.push(...flattenCategories(category.children, depth + 1));
    }
  }
  return out;
}

function resolveSortValue(value: AdPublicQueryParams): string {
  const match = SORT_OPTIONS.find(
    (option) =>
      option.sortBy === (value.sortBy ?? 'publishedAt') &&
      option.sortDescending === (value.sortDescending ?? true),
  );
  return match?.value ?? 'newest';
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

export function AdsFilters({ categories, value, onChange }: AdsFiltersProps) {
  const [showAdvanced, setShowAdvanced] = useState(false);

  const update = (patch: Partial<AdPublicQueryParams>) => {
    onChange({ ...value, ...patch, pageNumber: 1 });
  };

  const flatCategories = flattenCategories(categories);

  const advancedCount = [
    value.cooperationType,
    value.genderRequirement,
    value.minSalary,
    value.maxSalary,
  ].filter((item) => item !== undefined && item !== null).length;

  const hasAnyFilter = Object.entries(value).some(
    ([key, val]) =>
      !['pageNumber', 'pageSize', 'sortBy', 'sortDescending'].includes(key) &&
      val !== undefined &&
      val !== null &&
      val !== '',
  );

  return (
    <div className="rounded-3xl border border-slate-200 bg-white/90 p-4 shadow-[0_8px_30px_-12px_rgba(15,118,110,0.25)] backdrop-blur sm:p-5">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Field label="دسته‌بندی">
          <select
            value={value.categoryId ?? ''}
            onChange={(e) =>
              update({
                categoryId: e.target.value === '' ? undefined : Number(e.target.value),
                subCategoryId: undefined,
              })
            }
            className={inputClass}
          >
            <option value="">همه دسته‌ها</option>
            {flatCategories.map((category) => (
              <option key={category.id} value={category.id}>
                {`${'— '.repeat(category.depth)}${category.title}`}
              </option>
            ))}
          </select>
        </Field>

        <Field label="شهر / استان">
          <select
            value={value.province ?? ''}
            onChange={(e) => update({ province: e.target.value || undefined })}
            className={inputClass}
          >
            <option value="">همه شهرها</option>
            {iranProvinces.map((province) => (
              <option key={province.name} value={province.name}>
                {province.name}
              </option>
            ))}
          </select>
        </Field>

        <Field label="مرتب‌سازی">
          <select
            value={resolveSortValue(value)}
            onChange={(e) => {
              const option = SORT_OPTIONS.find((item) => item.value === e.target.value) ?? SORT_OPTIONS[0];
              update({ sortBy: option.sortBy, sortDescending: option.sortDescending });
            }}
            className={inputClass}
          >
            {SORT_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </Field>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
        <button
          type="button"
          onClick={() => setShowAdvanced((prev) => !prev)}
          className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-bold text-slate-600 transition hover:border-teal-300 hover:bg-teal-50 hover:text-teal-700"
        >
          <SlidersHorizontal size={14} />
          فیلترهای بیشتر
          {advancedCount > 0 && (
            <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-teal-600 px-1 text-[10px] font-black text-white">
              {advancedCount}
            </span>
          )}
        </button>

        {hasAnyFilter && (
          <button
            type="button"
            onClick={() => onChange({ pageNumber: 1, sortBy: 'publishedAt', sortDescending: true })}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-400 transition hover:text-rose-500"
          >
            <RotateCcw size={13} />
            پاک‌سازی فیلترها
          </button>
        )}
      </div>

      {showAdvanced && (
        <div className="mt-4 grid grid-cols-1 gap-4 border-t border-dashed border-slate-100 pt-4 sm:grid-cols-2 lg:grid-cols-4">
          <Field label="نوع همکاری">
            <select
              value={value.cooperationType ?? ''}
              onChange={(e) =>
                update({
                  cooperationType:
                    e.target.value === '' ? undefined : (Number(e.target.value) as AdCooperationType),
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
              onChange={(e) =>
                update({
                  genderRequirement:
                    e.target.value === '' ? undefined : (Number(e.target.value) as AdGenderRequirement),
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

          <Field label="حداقل حقوق (تومان)">
            <input
              type="number"
              min={0}
              value={value.minSalary ?? ''}
              onChange={(e) =>
                update({ minSalary: e.target.value === '' ? undefined : Number(e.target.value) })
              }
              placeholder="۰"
              className={inputClass}
            />
          </Field>

          <Field label="حداکثر حقوق (تومان)">
            <input
              type="number"
              min={0}
              value={value.maxSalary ?? ''}
              onChange={(e) =>
                update({ maxSalary: e.target.value === '' ? undefined : Number(e.target.value) })
              }
              placeholder="۰"
              className={inputClass}
            />
          </Field>
        </div>
      )}
    </div>
  );
}
