'use client';

import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft, FileText, Loader2, Search, Tag, X } from 'lucide-react';
import { adPublicService } from '@/services/ad-public.service';
import { buildAdPath, faMatches } from '@/lib/ads';
import type { AdCategoryDto, AdListingListItemDto } from '@/types/ad';

interface AdsSearchBarProps {
  /** مقدار اولیه (از URL). */
  initialValue?: string;
  /** درخت دسته‌بندی‌ها برای پیشنهاد محلی و سریع. */
  categories?: AdCategoryDto[];
  /** عبارت‌های پرجست‌وجو برای نمایش در حالت خالی. */
  popular?: string[];
  /** اجرای جست‌وجو (Enter یا انتخاب پیشنهاد). */
  onSubmit: (query: string) => void;
  /** انتخاب دسته از میان پیشنهادها. */
  onSelectCategory?: (categoryId: number) => void;
  placeholder?: string;
  /** فوکوس خودکار روی ورودی هنگام نمایش (مناسب زمانی که نوار داخل مدال باز می‌شود). */
  autoFocus?: boolean;
}

type Row =
  | { kind: 'query'; key: string; text: string }
  | { kind: 'category'; key: string; id: number; title: string }
  | { kind: 'listing'; key: string; id: string; title: string; meta: string; slug: string; cityEnglishSlug?: string | null };

interface FlatCategory {
  id: number;
  title: string;
  parentId: number | null;
}

function flattenCategories(categories: AdCategoryDto[], out: FlatCategory[] = []): FlatCategory[] {
  for (const category of categories) {
    out.push({ id: category.id, title: category.title, parentId: category.parentId ?? null });
    if (category.children && category.children.length > 0) flattenCategories(category.children, out);
  }
  return out;
}

function listingMeta(item: AdListingListItemDto): string {
  return [item.cityName || item.province, item.categoryTitle].filter(Boolean).join(' · ');
}

/**
 * نوار جست‌وجوی حرفه‌ای آگهی‌ها.
 *
 * - جست‌وجوی اصلی در «بک‌اند» انجام می‌شود (نه فیلتر روی صفحهٔ جاری)؛ این کامپوننت فقط عبارت را
 *   به والد تحویل می‌دهد تا از مسیر API واقعی عبور کند.
 * - پیشنهادها با Debounce و AbortController از همان API عمومی گرفته می‌شوند تا درخواست‌های
 *   خارج‌از‌ترتیب (Out-of-order) رخ ندهد.
 * - تطبیق پیشنهادهای دسته‌بندی محلی با نرمال‌سازی فارسی (ی/ي، ک/ك، نیم‌فاصله و ارقام) انجام می‌شود.
 */
export function AdsSearchBar({
  initialValue = '',
  categories,
  popular = [],
  onSubmit,
  onSelectCategory,
  placeholder = 'چه آگهی‌ای می‌خواهید؟ مثلاً پرستار سالمند در تهران',
  autoFocus = false,
}: AdsSearchBarProps) {
  const router = useRouter();
  const listboxId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const [text, setText] = useState(initialValue);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [listingHits, setListingHits] = useState<AdListingListItemDto[]>([]);
  const [activeIndex, setActiveIndex] = useState(-1);

  // همگام‌سازی با مقدار بیرونی (تغییر از طریق URL یا پاک‌سازی فیلترها).
  useEffect(() => {
    setText(initialValue);
  }, [initialValue]);

  const flatCategories = useMemo(() => flattenCategories(categories ?? []), [categories]);

  const categoryHits = useMemo(() => {
    const q = text.trim();
    if (q.length < 2) return [];
    return flatCategories.filter((category) => faMatches(category.title, q)).slice(0, 3);
  }, [flatCategories, text]);

  // پیشنهاد زندهٔ آگهی‌ها از بک‌اند با Debounce و لغو درخواست قبلی.
  useEffect(() => {
    const q = text.trim();
    if (!open || q.length < 2) {
      if (q.length < 2) setListingHits([]);
      setLoading(false);
      return;
    }
    const controller = new AbortController();
    setLoading(true);
    const timer = setTimeout(() => {
      adPublicService
        .getListings(
          { search: q, pageSize: 6, sortBy: 'relevance', sortDescending: true },
          { signal: controller.signal },
        )
        .then((res) => setListingHits(res.items))
        .catch(() => {
          /* درخواست لغوشده یا خطای گذرا — نادیده گرفته می‌شود */
        })
        .finally(() => setLoading(false));
    }, 280);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [text, open]);

  const rows = useMemo<Row[]>(() => {
    const q = text.trim();
    if (!q) return [];
    const out: Row[] = [];

    // پیشنهاد «جست‌وجوی عبارت» همیشه در بالای فهرست.
    out.push({ kind: 'query', key: 'query', text: q });

    for (const category of categoryHits) {
      out.push({ kind: 'category', key: `cat-${category.id}`, id: category.id, title: category.title });
    }

    const seen = new Set<string>();
    for (const item of listingHits) {
      if (seen.has(item.title)) continue;
      seen.add(item.title);
      out.push({
        kind: 'listing',
        key: `ad-${item.id}`,
        id: item.id,
        title: item.title,
        meta: listingMeta(item),
        slug: item.slug,
        cityEnglishSlug: item.cityEnglishSlug,
      });
    }

    return out;
  }, [text, categoryHits, listingHits]);

  useEffect(() => {
    setActiveIndex(rows.length > 0 ? 0 : -1);
  }, [rows]);

  // بستن پیشنهادها با کلیک بیرون.
  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    return () => document.removeEventListener('mousedown', onPointerDown);
  }, [open]);

  const close = useCallback(() => {
    setOpen(false);
    setActiveIndex(-1);
  }, []);

  const runSearch = useCallback(
    (value: string) => {
      onSubmit(value.trim());
      close();
    },
    [onSubmit, close],
  );

  const selectRow = useCallback(
    (row: Row) => {
      if (row.kind === 'query') {
        runSearch(row.text);
        return;
      }
      if (row.kind === 'category') {
        onSelectCategory?.(row.id);
        close();
        return;
      }
      router.push(buildAdPath(row.slug, row.cityEnglishSlug));
      close();
    },
    [runSearch, onSelectCategory, router, close],
  );

  const onKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown') {
      if (!open && rows.length > 0) {
        setOpen(true);
        return;
      }
      event.preventDefault();
      setActiveIndex((prev) => (rows.length === 0 ? -1 : (prev + 1) % rows.length));
      return;
    }
    if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActiveIndex((prev) => (rows.length === 0 ? -1 : (prev - 1 + rows.length) % rows.length));
      return;
    }
    if (event.key === 'Enter') {
      event.preventDefault();
      if (open && activeIndex >= 0 && rows[activeIndex]) {
        selectRow(rows[activeIndex]);
      } else {
        runSearch(text);
      }
      return;
    }
    if (event.key === 'Escape') {
      close();
    }
  };

  const showPanel = open && (rows.length > 0 || (!text.trim() && popular.length > 0));

  return (
    <div ref={rootRef} className="relative w-full">
      <div className="flex items-center gap-2 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-[0_10px_30px_-18px_rgba(15,118,110,0.5)] transition focus-within:border-teal-400 focus-within:ring-2 focus-within:ring-teal-500/20">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-600">
          <Search size={18} />
        </span>

        <input
          ref={inputRef}
          autoFocus={autoFocus}
          role="combobox"
          aria-expanded={showPanel}
          aria-controls={listboxId}
          aria-autocomplete="list"
          aria-activedescendant={activeIndex >= 0 && rows[activeIndex] ? `${listboxId}-${activeIndex}` : undefined}
          value={text}
          onChange={(event) => {
            setText(event.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={onKeyDown}
          placeholder={placeholder}
          className="h-10 min-w-0 flex-1 bg-transparent text-sm text-slate-800 outline-none placeholder:text-slate-400"
        />

        {text && (
          <button
            type="button"
            onClick={() => {
              setText('');
              inputRef.current?.focus();
            }}
            aria-label="پاک کردن جست‌وجو"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
          >
            <X size={16} />
          </button>
        )}

        <button
          type="button"
          onClick={() => runSearch(text)}
          className="flex h-10 shrink-0 items-center gap-1.5 rounded-xl bg-teal-600 px-4 text-sm font-bold text-white transition hover:bg-teal-700"
        >
          {loading ? <Loader2 size={15} className="animate-spin" /> : <Search size={15} />}
          <span className="hidden sm:inline">جست‌وجو</span>
        </button>
      </div>

      {showPanel && (
        <div
          id={listboxId}
          role="listbox"
          className="absolute inset-x-0 top-[calc(100%+0.5rem)] z-40 max-h-[70vh] overflow-y-auto overscroll-contain rounded-2xl border border-slate-200 bg-white p-1.5 shadow-[0_24px_60px_-24px_rgba(15,23,42,0.35)]"
        >
          {rows.length === 0 && popular.length > 0 ? (
            <div className="p-2">
              <p className="px-1 pb-2 text-[11px] font-bold text-slate-400">جست‌وجوهای پرطرفدار</p>
              <div className="flex flex-wrap gap-2">
                {popular.map((term) => (
                  <button
                    key={term}
                    type="button"
                    onClick={() => {
                      setText(term);
                      runSearch(term);
                    }}
                    className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-bold text-slate-600 transition hover:border-teal-300 hover:bg-teal-50 hover:text-teal-700"
                  >
                    {term}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            rows.map((row, index) => {
              const active = index === activeIndex;
              return (
                <button
                  key={row.key}
                  id={`${listboxId}-${index}`}
                  role="option"
                  aria-selected={active}
                  type="button"
                  onMouseEnter={() => setActiveIndex(index)}
                  onClick={() => selectRow(row)}
                  className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-right transition ${
                    active ? 'bg-teal-50' : 'hover:bg-slate-50'
                  }`}
                >
                  <span
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                      row.kind === 'listing'
                        ? 'bg-slate-100 text-slate-500'
                        : row.kind === 'category'
                          ? 'bg-teal-50 text-teal-600'
                          : 'bg-teal-600 text-white'
                    }`}
                  >
                    {row.kind === 'listing' ? (
                      <FileText size={15} />
                    ) : row.kind === 'category' ? (
                      <Tag size={15} />
                    ) : (
                      <Search size={15} />
                    )}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13.5px] font-bold text-slate-800">
                      {row.kind === 'query'
                        ? `جست‌وجو برای «${row.text}»`
                        : row.kind === 'category'
                          ? `دستهٔ ${row.title}`
                          : row.title}
                    </span>
                    {row.kind === 'listing' && row.meta && (
                      <span className="mt-0.5 block truncate text-[11px] text-slate-400">{row.meta}</span>
                    )}
                  </span>
                  <ArrowLeft size={15} className="shrink-0 text-slate-300" />
                </button>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
