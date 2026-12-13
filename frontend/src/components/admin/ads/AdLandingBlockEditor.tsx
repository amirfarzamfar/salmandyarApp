'use client';

import {
  ArrowDown,
  ArrowUp,
  Heading2,
  Image as ImageIcon,
  Info,
  List as ListIcon,
  MousePointerClick,
  Table as TableIcon,
  Trash2,
  Type as TextIcon,
} from 'lucide-react';
import type { AdLandingBlockDto, AdLandingBlockType, AdLandingCalloutTone } from '@/types/ad';

/**
 * ویرایشگر مشترک بلوک‌های محتوایی صفحهٔ فرود.
 * هم در «مدیریت آگهی‌ها → دسته‌بندی‌ها» و هم در «مدیریت محتوا → لندینگ‌ها» استفاده می‌شود
 * تا رفتار ویرایش محتوای لندینگ در کل پنل یکدست بماند.
 */

const INPUT_CLASS =
  'w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-teal-400 focus:outline-none';

interface BlockTypeMeta {
  value: AdLandingBlockType;
  label: string;
  icon: typeof TextIcon;
}

const BLOCK_TYPES: BlockTypeMeta[] = [
  { value: 'text', label: 'متن', icon: TextIcon },
  { value: 'heading', label: 'تیتر', icon: Heading2 },
  { value: 'list', label: 'لیست', icon: ListIcon },
  { value: 'table', label: 'جدول', icon: TableIcon },
  { value: 'image', label: 'تصویر', icon: ImageIcon },
  { value: 'callout', label: 'باکس نکات', icon: Info },
  { value: 'cta', label: 'دعوت به اقدام', icon: MousePointerClick },
];

const BLOCK_TYPE_META: Record<AdLandingBlockType, BlockTypeMeta> = BLOCK_TYPES.reduce(
  (acc, meta) => ({ ...acc, [meta.value]: meta }),
  {} as Record<AdLandingBlockType, BlockTypeMeta>,
);

const CALLOUT_TONES: { value: AdLandingCalloutTone; label: string }[] = [
  { value: 'info', label: 'اطلاع‌رسانی' },
  { value: 'warning', label: 'هشدار' },
  { value: 'success', label: 'تأکید' },
];

const itemsToText = (items?: string[] | null) => (items ?? []).join('\n');
const textToItems = (text: string) =>
  text
    .split('\n')
    .map((v) => v.trim())
    .filter(Boolean);

const headersToText = (headers?: string[] | null) => (headers ?? []).join(' | ');
const textToHeaders = (text: string) =>
  text
    .split('|')
    .map((v) => v.trim())
    .filter(Boolean);

const rowsToText = (rows?: string[][] | null) => (rows ?? []).map((row) => row.join(' | ')).join('\n');
const textToRows = (text: string) =>
  text
    .split('\n')
    .map((line) => line.split('|').map((cell) => cell.trim()))
    .filter((row) => row.some((cell) => cell.length > 0));

/** بلوک‌های کاملاً خالی حذف می‌شوند تا فقط محتوای واقعی ذخیره شود. */
export function isBlockEmpty(block: AdLandingBlockDto): boolean {
  switch (block.type) {
    case 'heading':
      return !(block.title ?? '').trim();
    case 'text':
      return !(block.text ?? '').trim();
    case 'list':
      return !(block.items ?? []).some((item) => item.trim());
    case 'table':
      return (block.tableHeaders ?? []).length === 0 && (block.tableRows ?? []).length === 0;
    case 'image':
      return !(block.imageUrl ?? '').trim();
    case 'callout':
      return !(block.title ?? '').trim() && !(block.text ?? '').trim();
    case 'cta':
      return !(block.title ?? '').trim() && !(block.buttonLabel ?? '').trim();
    default:
      return true;
  }
}

/** مقدار پیش‌فرض یک بلوک تازه بر اساس نوع آن. */
export function createLandingBlock(type: AdLandingBlockType): AdLandingBlockDto {
  return {
    type,
    ...(type === 'heading' ? { level: 2 } : {}),
    ...(type === 'list' ? { ordered: false } : {}),
    ...(type === 'callout' ? { tone: 'info' as AdLandingCalloutTone } : {}),
  };
}

export interface AdLandingBlockEditorProps {
  blocks: AdLandingBlockDto[];
  onChange: (blocks: AdLandingBlockDto[]) => void;
}

export default function AdLandingBlockEditor({ blocks, onChange }: AdLandingBlockEditorProps) {
  const addBlock = (type: AdLandingBlockType) => {
    onChange([...blocks, createLandingBlock(type)]);
  };

  const updateBlock = (index: number, patch: Partial<AdLandingBlockDto>) => {
    onChange(blocks.map((item, i) => (i === index ? { ...item, ...patch } : item)));
  };

  const removeBlock = (index: number) => {
    onChange(blocks.filter((_, i) => i !== index));
  };

  const moveBlock = (index: number, dir: -1 | 1) => {
    const target = index + dir;
    if (target < 0 || target >= blocks.length) return;
    const next = [...blocks];
    [next[index], next[target]] = [next[target], next[index]];
    onChange(next);
  };

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h4 className="mb-0 text-sm font-bold text-slate-700">بلوک‌های محتوایی صفحه فرود</h4>
        <div className="flex flex-wrap items-center gap-1.5">
          {BLOCK_TYPES.map((meta) => {
            const Icon = meta.icon;
            return (
              <button
                key={meta.value}
                type="button"
                onClick={() => addBlock(meta.value)}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-bold text-slate-600 transition hover:border-teal-300 hover:bg-teal-50 hover:text-teal-700"
              >
                <Icon className="h-3.5 w-3.5" />
                {meta.label}
              </button>
            );
          })}
        </div>
      </div>

      {blocks.length === 0 ? (
        <p className="text-sm text-slate-400">
          بلوکی اضافه نشده است. با دکمه‌های بالا یک بلوک محتوایی به صفحه اضافه کنید.
        </p>
      ) : (
        <div className="space-y-3">
          {blocks.map((block, index) => {
            const meta = BLOCK_TYPE_META[block.type];
            const Icon = meta.icon;
            return (
              <div key={index} className="rounded-xl border border-slate-200 bg-white p-3">
                <div className="mb-3 flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-black text-slate-700">
                    <Icon className="h-4 w-4 text-teal-600" />
                    {meta.label}
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => moveBlock(index, -1)}
                      disabled={index === 0}
                      className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 disabled:opacity-30"
                      title="جابه‌جایی به بالا"
                    >
                      <ArrowUp className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => moveBlock(index, 1)}
                      disabled={index === blocks.length - 1}
                      className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 disabled:opacity-30"
                      title="جابه‌جایی به پایین"
                    >
                      <ArrowDown className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => removeBlock(index)}
                      className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50"
                      title="حذف بلوک"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                {block.type === 'heading' && (
                  <div className="grid gap-3 sm:grid-cols-[1fr_120px]">
                    <input
                      value={block.title ?? ''}
                      onChange={(e) => updateBlock(index, { title: e.target.value })}
                      className={INPUT_CLASS}
                      placeholder="متن تیتر"
                    />
                    <select
                      value={block.level ?? 2}
                      onChange={(e) => updateBlock(index, { level: Number(e.target.value) })}
                      className={INPUT_CLASS}
                    >
                      <option value={2}>H2</option>
                      <option value={3}>H3</option>
                    </select>
                  </div>
                )}

                {block.type === 'text' && (
                  <textarea
                    value={block.text ?? ''}
                    onChange={(e) => updateBlock(index, { text: e.target.value })}
                    rows={3}
                    className={INPUT_CLASS}
                    placeholder="متن پاراگراف..."
                  />
                )}

                {block.type === 'list' && (
                  <div className="space-y-2">
                    <textarea
                      value={itemsToText(block.items)}
                      onChange={(e) => updateBlock(index, { items: textToItems(e.target.value) })}
                      rows={3}
                      className={INPUT_CLASS}
                      placeholder="هر آیتم در یک خط"
                    />
                    <label className="flex items-center gap-2 text-xs text-slate-500">
                      <input
                        type="checkbox"
                        checked={block.ordered === true}
                        onChange={(e) => updateBlock(index, { ordered: e.target.checked })}
                        className="h-4 w-4 rounded border-slate-300 text-teal-600 focus:ring-teal-500"
                      />
                      لیست شماره‌دار
                    </label>
                  </div>
                )}

                {block.type === 'table' && (
                  <div className="space-y-2">
                    <input
                      value={headersToText(block.tableHeaders)}
                      onChange={(e) => updateBlock(index, { tableHeaders: textToHeaders(e.target.value) })}
                      className={INPUT_CLASS}
                      placeholder="سرستون‌ها (با | جدا کنید)"
                    />
                    <textarea
                      value={rowsToText(block.tableRows)}
                      onChange={(e) => updateBlock(index, { tableRows: textToRows(e.target.value) })}
                      rows={3}
                      className={INPUT_CLASS}
                      placeholder="هر سطر یک ردیف؛ سلول‌ها با | جدا شوند"
                    />
                  </div>
                )}

                {block.type === 'image' && (
                  <div className="grid gap-3 sm:grid-cols-2">
                    <input
                      value={block.imageUrl ?? ''}
                      onChange={(e) => updateBlock(index, { imageUrl: e.target.value })}
                      className={INPUT_CLASS}
                      placeholder="https://..."
                      dir="ltr"
                    />
                    <input
                      value={block.imageAlt ?? ''}
                      onChange={(e) => updateBlock(index, { imageAlt: e.target.value })}
                      className={INPUT_CLASS}
                      placeholder="متن جایگزین (alt)"
                    />
                    <div className="sm:col-span-2">
                      <input
                        value={block.caption ?? ''}
                        onChange={(e) => updateBlock(index, { caption: e.target.value })}
                        className={INPUT_CLASS}
                        placeholder="کپشن تصویر (اختیاری)"
                      />
                    </div>
                  </div>
                )}

                {block.type === 'callout' && (
                  <div className="space-y-3">
                    <div className="grid gap-3 sm:grid-cols-[1fr_150px]">
                      <input
                        value={block.title ?? ''}
                        onChange={(e) => updateBlock(index, { title: e.target.value })}
                        className={INPUT_CLASS}
                        placeholder="عنوان باکس"
                      />
                      <select
                        value={block.tone ?? 'info'}
                        onChange={(e) => updateBlock(index, { tone: e.target.value as AdLandingCalloutTone })}
                        className={INPUT_CLASS}
                      >
                        {CALLOUT_TONES.map((tone) => (
                          <option key={tone.value} value={tone.value}>
                            {tone.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <textarea
                      value={block.text ?? ''}
                      onChange={(e) => updateBlock(index, { text: e.target.value })}
                      rows={2}
                      className={INPUT_CLASS}
                      placeholder="متن باکس"
                    />
                  </div>
                )}

                {block.type === 'cta' && (
                  <div className="grid gap-3 sm:grid-cols-2">
                    <input
                      value={block.title ?? ''}
                      onChange={(e) => updateBlock(index, { title: e.target.value })}
                      className={INPUT_CLASS}
                      placeholder="عنوان"
                    />
                    <input
                      value={block.buttonLabel ?? ''}
                      onChange={(e) => updateBlock(index, { buttonLabel: e.target.value })}
                      className={INPUT_CLASS}
                      placeholder="برچسب دکمه"
                    />
                    <div className="sm:col-span-2">
                      <input
                        value={block.text ?? ''}
                        onChange={(e) => updateBlock(index, { text: e.target.value })}
                        className={INPUT_CLASS}
                        placeholder="توضیح (اختیاری)"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <input
                        value={block.buttonHref ?? ''}
                        onChange={(e) => updateBlock(index, { buttonHref: e.target.value })}
                        className={INPUT_CLASS}
                        placeholder="/ads یا https://..."
                        dir="ltr"
                      />
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
