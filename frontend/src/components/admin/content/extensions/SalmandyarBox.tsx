'use client';

import { Node, mergeAttributes, type NodeViewProps } from '@tiptap/core';
import { NodeViewContent, NodeViewWrapper, ReactNodeViewRenderer } from '@tiptap/react';
import {
  HeartHandshake,
  Info,
  Lightbulb,
  ShieldAlert,
  TriangleAlert,
  X,
} from 'lucide-react';
import React, { useEffect, useRef } from 'react';

export type RtBoxVariant = 'tip' | 'warning' | 'danger' | 'info' | 'care';

type RtBoxMeta = {
  /** برچسب فارسی که در نوار ابزار نمایش داده می‌شود */
  label: string;
  /** عنوان پیش‌فرض باکس هنگام درج */
  defaultTitle: string;
  Icon: React.ComponentType<{ className?: string }>;
};

export const RT_BOX_META: Record<RtBoxVariant, RtBoxMeta> = {
  tip: { label: 'نکته مهم', defaultTitle: 'نکته مهم', Icon: Lightbulb },
  warning: { label: 'هشدار', defaultTitle: 'هشدار', Icon: TriangleAlert },
  danger: { label: 'هشدار خطر', defaultTitle: 'هشدار مهم', Icon: ShieldAlert },
  info: { label: 'اطلاعات تکمیلی', defaultTitle: 'اطلاعات تکمیلی', Icon: Info },
  care: { label: 'توصیه مراقبتی', defaultTitle: 'توصیه مراقبتی', Icon: HeartHandshake },
};

export const RT_BOX_VARIANTS: RtBoxVariant[] = ['tip', 'warning', 'danger', 'info', 'care'];

export function normalizeBoxVariant(value: unknown): RtBoxVariant {
  return RT_BOX_VARIANTS.includes(value as RtBoxVariant) ? (value as RtBoxVariant) : 'tip';
}

export function defaultBoxTitle(variant: RtBoxVariant): string {
  return RT_BOX_META[variant].defaultTitle;
}

/**
 * نمای ویرایشی باکس. عنوان یک فیلد ورودی مستقل است تا هرگز با محتوای متنی
 * جابه‌جا نشود و ساختار باکس همیشه سالم بماند.
 */
function RtBoxNodeView({ node, updateAttributes, deleteNode, selected }: NodeViewProps) {
  const variant = normalizeBoxVariant(node.attrs.variant);
  const meta = RT_BOX_META[variant];
  const title = typeof node.attrs.title === 'string' ? node.attrs.title : '';
  const inputRef = useRef<HTMLInputElement | null>(null);

  // همگام‌سازی مقدار ورودی با مدل (بدون مزاحمت برای کاربر در حال تایپ)
  useEffect(() => {
    const el = inputRef.current;
    if (el && document.activeElement !== el && el.value !== title) {
      el.value = title;
    }
  }, [title]);

  return (
    <NodeViewWrapper
      className={`rt-box rt-box--${variant}${selected ? ' is-selected' : ''}`}
      data-rt-box={variant}
    >
      <div className="rt-box__head" contentEditable={false}>
        <input
          ref={inputRef}
          className="rt-box__title-input"
          type="text"
          defaultValue={title}
          placeholder={meta.defaultTitle}
          aria-label="عنوان باکس"
          onChange={(event) => updateAttributes({ title: event.target.value })}
        />
        <button
          type="button"
          className="rt-box__remove"
          title="حذف باکس"
          aria-label="حذف باکس"
          onClick={() => deleteNode()}
        >
          <X className="rt-box__remove-icon" aria-hidden="true" />
        </button>
      </div>
      <NodeViewContent className="rt-box__body" />
    </NodeViewWrapper>
  );
}

/**
 * باکس محتوایی اختصاصی سالمندیار.
 * خروجی HTML استاندارد است تا در ادیتور، پیش‌نمایش و مقاله منتشرشده یکسان دیده شود:
 *
 * <div class="rt-box rt-box--tip" data-rt-box="tip">
 *   <div class="rt-box__head"><p class="rt-box__title">نکته مهم</p></div>
 *   <div class="rt-box__body">…</div>
 * </div>
 */
const SalmandyarBox = Node.create({
  name: 'rtBox',
  group: 'block',
  content: 'block+',
  defining: true,
  isolating: true,

  addAttributes() {
    return {
      variant: {
        default: 'tip' as RtBoxVariant,
        parseHTML: (element: HTMLElement) =>
          normalizeBoxVariant(element.getAttribute('data-rt-box')),
        // در renderHTML به‌صورت دستی درج می‌شود
        renderHTML: () => ({}),
      },
      title: {
        default: '',
        parseHTML: (element: HTMLElement) =>
          element.querySelector('.rt-box__title')?.textContent?.trim() ?? '',
        renderHTML: () => ({}),
      },
    };
  },

  parseHTML() {
    return [
      {
        tag: 'div[data-rt-box]',
        priority: 60,
        contentElement: (element: HTMLElement) =>
          element.querySelector('.rt-box__body') ?? element,
      },
    ];
  },

  renderHTML({ node, HTMLAttributes }) {
    const variant = normalizeBoxVariant(node.attrs.variant);
    const rawTitle = typeof node.attrs.title === 'string' ? node.attrs.title.trim() : '';
    const title = rawTitle || RT_BOX_META[variant].defaultTitle;

    return [
      'div',
      mergeAttributes(HTMLAttributes, {
        class: `rt-box rt-box--${variant}`,
        'data-rt-box': variant,
      }),
      ['div', { class: 'rt-box__head' }, ['p', { class: 'rt-box__title' }, title]],
      ['div', { class: 'rt-box__body' }, 0],
    ];
  },

  addNodeView() {
    return ReactNodeViewRenderer(RtBoxNodeView);
  },
});

export default SalmandyarBox;
