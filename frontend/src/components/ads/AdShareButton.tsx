'use client';

import { useState } from 'react';
import { Check, Share2 } from 'lucide-react';

interface AdShareButtonProps {
  title: string;
  className?: string;
}

/**
 * دکمهٔ اشتراک‌گذاری آگهی (تعاملی). در صورت پشتیبانی مرورگر از Web Share
 * از آن استفاده می‌کند و در غیر این صورت لینک صفحه را کپی می‌کند.
 */
export function AdShareButton({ title, className }: AdShareButtonProps) {
  const [copied, setCopied] = useState(false);

  const handleShare = async () => {
    const url = typeof window !== 'undefined' ? window.location.href : '';
    try {
      if (typeof navigator !== 'undefined' && navigator.share) {
        await navigator.share({ title, url });
        return;
      }
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* کاربر اشتراک‌گذاری را لغو کرد یا دسترسی ممکن نبود */
    }
  };

  return (
    <button
      type="button"
      onClick={handleShare}
      className={
        className ??
        'flex w-full items-center justify-center gap-2 rounded-full border border-slate-200 bg-white px-4 py-2.5 text-sm font-bold text-slate-600 transition hover:border-teal-300 hover:bg-teal-50 hover:text-teal-700'
      }
    >
      {copied ? <Check size={16} /> : <Share2 size={16} />}
      {copied ? 'لینک کپی شد' : 'اشتراک‌گذاری آگهی'}
    </button>
  );
}
