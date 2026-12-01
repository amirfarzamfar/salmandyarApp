import { ReportCategory } from '@/types/report';

/** نوع ورودی‌هایی که مقدار واقعی آن‌ها باید توسط پرستار وارد شود (بدون مقدار پیش‌فرض ساختگی). */
const MEASURED_INPUT_TYPES = new Set(['number', 'date', 'time', 'datetime']);

/** آیا مقدار پیش‌فرض این آیتم باید در فرم پیش‌پر شود؟ (فیلدهای اندازه‌گیری هرگز پیش‌پر نمی‌شوند). */
export function shouldPrefillValue(inputType?: string | null): boolean {
  return !MEASURED_INPUT_TYPES.has((inputType || 'text').toLowerCase());
}

/**
 * ساخت متن نهایی یک آیتم بر اساس نوع ورودی.
 * فیلدهای اندازه‌گیری به‌صورت «عنوان: مقدار واحد» و فیلدهای متنی به‌صورت متن آزاد نمایش داده می‌شوند.
 * در صورت خالی بودن مقدار، هیچ مقدار ساختگی تولید نمی‌شود.
 */
export function buildItemText(
  item: { title: string; inputType?: string | null; unit?: string | null },
  value: string,
): string {
  const trimmed = (value ?? '').trim();
  const type = (item.inputType || 'text').toLowerCase();

  if (MEASURED_INPUT_TYPES.has(type)) {
    if (!trimmed) return item.title;
    const unit = item.unit ? ` ${item.unit}` : '';
    return `${item.title}: ${trimmed}${unit}`;
  }

  return trimmed || item.title;
}

/**
 * ساخت متن یک آیتم سطح اول به‌همراه زیرآیتم‌های انتخاب‌شده.
 * ترتیب و متن زیرآیتم‌ها از ورودی گرفته می‌شود و مقادیر تکراری حذف می‌شوند.
 */
export function buildItemWithSubItems(
  item: { title: string; inputType?: string | null; unit?: string | null },
  value: string,
  subTexts: string[],
): string {
  const base = buildItemText(item, value);
  const uniqueSubs = Array.from(new Set(subTexts.map((t) => t.trim()).filter(Boolean)));
  return uniqueSubs.length > 0 ? `${base} (${uniqueSubs.join('؛ ')})` : base;
}

export interface SelectedEntry {
  categoryId: number;
  text: string;
}

/**
 * تولید متن نهایی گزارش به‌صورت گروه‌بندی‌شده بر اساس دسته‌های اصلی.
 * فقط گزینه‌های انتخاب‌شده در گزارش می‌آیند، متن‌های تکراری ادغام می‌شوند و
 * دسته‌های بدون گزینه در خروجی ظاهر نمی‌شوند.
 */
export function buildReportContent(
  categories: Pick<ReportCategory, 'id' | 'title'>[],
  selected: SelectedEntry[],
): string {
  const blocks: string[] = [];

  for (const category of categories) {
    const seen = new Set<string>();
    const categoryTexts: string[] = [];

    for (const entry of selected) {
      if (entry.categoryId !== category.id) continue;
      const text = entry.text.trim();
      if (!text || seen.has(text)) continue;
      seen.add(text);
      categoryTexts.push(text);
    }

    if (categoryTexts.length > 0) {
      blocks.push(`**${category.title}**: ${categoryTexts.join('؛ ')}.`);
    }
  }

  return blocks.join('\n');
}
