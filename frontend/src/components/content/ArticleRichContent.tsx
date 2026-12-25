'use client';

import { useEffect, useMemo, useRef } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import DOMPurify from 'isomorphic-dompurify';
import EmbeddedArticleForm, { type ArticleFormKind } from './EmbeddedArticleForm';

const VALID_FORM_KINDS: ArticleFormKind[] = ['urgent-request', 'callback'];

function resolveFormKind(value: string | null): ArticleFormKind {
  return VALID_FORM_KINDS.includes(value as ArticleFormKind) ? (value as ArticleFormKind) : 'urgent-request';
}

type Props = {
  /** HTML محتوای مقاله (خام از CMS) */
  html: string;
  className?: string;
};

/**
 * محتوای مقالهٔ غنی را با استایل یکسان ویرایشگر/پیش‌نمایش/سایت رندر می‌کند و
 * نشانگرهای فرم درج‌شده (‏<div data-rt-form="…">) را با فرم‌های واقعی و تعاملی پر می‌کند.
 * این کامپوننت هم روی سرور (SSR) و هم روی کلاینت رندر می‌شود؛ فرم‌ها فقط سمت کلاینت Mount می‌شوند.
 */
export default function ArticleRichContent({ html, className = 'richtext-content max-w-none' }: Props) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const sanitized = useMemo(
    () => DOMPurify.sanitize(html || '', { ADD_ATTR: ['target', 'rel'], ADD_TAGS: ['iframe'] }),
    [html],
  );

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    const roots: Root[] = [];
    host.querySelectorAll<HTMLElement>('[data-rt-form]').forEach((placeholder) => {
      const kind = resolveFormKind(placeholder.getAttribute('data-rt-form'));
      const mount = document.createElement('div');
      placeholder.replaceChildren(mount);
      const root = createRoot(mount);
      root.render(<EmbeddedArticleForm kind={kind} />);
      roots.push(root);
    });

    return () => {
      roots.forEach((root) => {
        try {
          root.unmount();
        } catch {
          /* نشانگر حذف‌شده؛ نادیده گرفته می‌شود */
        }
      });
    };
  }, [sanitized]);

  return <div ref={hostRef} className={className} dangerouslySetInnerHTML={{ __html: sanitized }} />;
}
