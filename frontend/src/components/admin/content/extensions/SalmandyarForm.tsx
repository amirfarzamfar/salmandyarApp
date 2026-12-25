'use client';

import { Node, mergeAttributes, type NodeViewProps } from '@tiptap/core';
import { NodeViewWrapper, ReactNodeViewRenderer } from '@tiptap/react';
import { CalendarClock, HeartPulse, Trash2 } from 'lucide-react';
import React from 'react';

/** انواع فرم قابل درج در متن مقاله */
export type RtFormKind = 'urgent-request' | 'callback';

type RtFormMeta = {
  /** برچسب فارسی که در نوار ابزار و پیش‌نمایش نمایش داده می‌شود */
  label: string;
  /** توضیح کوتاه برای پیش‌نمایش داخل ویرایشگر */
  description: string;
  /** آدرس جایگزین برای وقتی جاوااسکریپت اجرا نشود یا برای سئو */
  fallbackHref: string;
  /** متن لینک جایگزین */
  fallbackText: string;
  Icon: React.ComponentType<{ className?: string }>;
};

export const RT_FORM_META: Record<RtFormKind, RtFormMeta> = {
  'urgent-request': {
    label: 'فرم درخواست فوری پرستاری',
    description: 'ویزارد ثبت درخواست بدون ثبت‌نام؛ در مقاله به‌صورت فرم تعاملی نمایش داده می‌شود.',
    fallbackHref: '/guest-request',
    fallbackText: 'درخواست فوری پرستاری',
    Icon: HeartPulse,
  },
  callback: {
    label: 'فرم درخواست تماس',
    description: 'فرم کوتاه نام و شماره موبایل برای درخواست تماس؛ در مقاله به‌صورت فرم تعاملی نمایش داده می‌شود.',
    fallbackHref: '/guest-request',
    fallbackText: 'درخواست تماس',
    Icon: CalendarClock,
  },
};

export const RT_FORM_KINDS: RtFormKind[] = ['urgent-request', 'callback'];

export function normalizeFormKind(value: unknown): RtFormKind {
  return RT_FORM_KINDS.includes(value as RtFormKind) ? (value as RtFormKind) : 'urgent-request';
}

/** نمای ویرایشی فرم: کارت پیش‌نمایش با امکان حذف؛ خود فرم در مقالهٔ منتشرشده رندر می‌شود. */
function RtFormNodeView({ node, deleteNode, selected }: NodeViewProps) {
  const kind = normalizeFormKind(node.attrs.kind);
  const meta = RT_FORM_META[kind];
  const Icon = meta.Icon;

  return (
    <NodeViewWrapper
      className={`rt-form-node${selected ? ' is-selected' : ''}`}
      data-rt-form={kind}
      contentEditable={false}
    >
      <div className="rt-form-node__head">
        <span className="rt-form-node__icon" aria-hidden="true">
          <Icon className="rt-form-node__icon-svg" />
        </span>
        <div className="rt-form-node__info">
          <span className="rt-form-node__title">{meta.label}</span>
          <span className="rt-form-node__desc">{meta.description}</span>
        </div>
        <button
          type="button"
          className="rt-form-node__remove"
          title="حذف فرم"
          aria-label="حذف فرم"
          onClick={() => deleteNode()}
        >
          <Trash2 className="rt-form-node__remove-icon" aria-hidden="true" />
        </button>
      </div>
      <div className="rt-form-node__badge">پیش‌نمایش — این محل در مقاله به فرم واقعی تبدیل می‌شود</div>
    </NodeViewWrapper>
  );
}

/**
 * فرم قابل درج در متن مقاله.
 * خروجی HTML یک نشانگر (marker) است که در صفحهٔ عمومی/پیش‌نمایش با کامپوننت فرم واقعی هیدراته می‌شود:
 *
 * <div class="rt-embed-form" data-rt-form="urgent-request">
 *   <a class="rt-embed-form__link" href="/guest-request">درخواست فوری پرستاری</a>
 * </div>
 */
const SalmandyarForm = Node.create({
  name: 'rtForm',
  group: 'block',
  atom: true,
  selectable: true,
  draggable: true,

  addAttributes() {
    return {
      kind: {
        default: 'urgent-request' as RtFormKind,
        parseHTML: (element: HTMLElement) => normalizeFormKind(element.getAttribute('data-rt-form')),
        renderHTML: () => ({}),
      },
    };
  },

  parseHTML() {
    return [
      {
        tag: 'div[data-rt-form]',
        priority: 65,
      },
    ];
  },

  renderHTML({ node, HTMLAttributes }) {
    const kind = normalizeFormKind(node.attrs.kind);
    const meta = RT_FORM_META[kind];

    return [
      'div',
      mergeAttributes(HTMLAttributes, {
        class: 'rt-embed-form',
        'data-rt-form': kind,
      }),
      ['a', { class: 'rt-embed-form__link', href: meta.fallbackHref }, meta.fallbackText],
    ];
  },

  addNodeView() {
    return ReactNodeViewRenderer(RtFormNodeView);
  },
});

export default SalmandyarForm;
