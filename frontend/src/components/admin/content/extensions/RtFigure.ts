import Image from '@tiptap/extension-image';
import { mergeAttributes, Node } from '@tiptap/core';

/**
 * تصویر سالمندیار.
 *
 * تنها تفاوت با اکستنشن استاندارد Tiptap، نحوه‌ی ذخیره‌ی عرض تصویر است.
 * عرض به‌صورت `data-rt-width` + `style="width: …"` ذخیره می‌شود تا هم درصد
 * و هم پیکسل پشتیبانی شود و تصاویر قدیمی (که فقط `width="۴۰۰"` دارند) هم
 * بدون تغییر ظاهر بازخوانی شوند.
 */
export const RtImage = Image.extend({
  addAttributes() {
    const parentAttributes = this.parent?.() ?? {};

    return {
      ...parentAttributes,
      width: {
        default: null as string | null,
        parseHTML: (element: HTMLElement) =>
          element.getAttribute('data-rt-width') ?? element.getAttribute('width'),
        renderHTML: (attributes: Record<string, unknown>) => {
          const raw = attributes.width;
          if (raw === null || raw === undefined || raw === '') {
            return {};
          }
          const value = String(raw).trim();
          const cssValue = /^\d+$/.test(value) ? `${value}px` : value;
          return {
            'data-rt-width': value,
            style: `width: ${cssValue}; height: auto;`,
          };
        },
      },
    };
  },
});

/**
 * شکل (figure) برای نگه‌داشتن تصویر همراه با کپشن.
 * خروجی استاندارد HTML است: ‎<figure><img /><figcaption>…</figcaption></figure>‎
 */
export const RtFigure = Node.create({
  name: 'figure',
  group: 'block',
  content: 'image figcaption?',
  draggable: true,
  isolating: true,

  addOptions() {
    return {
      HTMLAttributes: { class: 'rt-figure' },
    };
  },

  parseHTML() {
    return [{ tag: 'figure' }];
  },

  renderHTML({ HTMLAttributes }) {
    return ['figure', mergeAttributes(this.options.HTMLAttributes, HTMLAttributes), 0];
  },
});

/**
 * کپشن تصویر. گروه ندارد تا فقط داخل figure قابل استفاده باشد.
 */
export const RtFigcaption = Node.create({
  name: 'figcaption',
  content: 'inline*',

  parseHTML() {
    return [{ tag: 'figcaption' }];
  },

  renderHTML({ HTMLAttributes }) {
    return ['figcaption', mergeAttributes(HTMLAttributes), 0];
  },
});
