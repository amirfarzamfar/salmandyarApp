'use client';

import { useEffect, useState } from 'react';
import { Image as ImageIcon } from 'lucide-react';
import mediaApi, { mediaUrl } from '@/lib/media-api';

interface MediaThumbProps {
  id: string;
  src?: string | null;
  accessLevel?: string | null;
  alt?: string;
  className?: string;
  /** استفاده از نسخه بندانگشتی برای فایل خصوصی. */
  variant?: 'thumb' | null;
}

/**
 * نمایش تصویر رسانه با پشتیبانی از فایل‌های خصوصی.
 * برای فایل‌های خصوصی (که با توکن JWT سرو می‌شوند و در تگ img قابل ارسال نیستند)
 * یک لینک موقت امضاشده دریافت و استفاده می‌شود.
 */
export default function MediaThumb({
  id,
  src,
  accessLevel,
  alt = '',
  className = 'h-full w-full object-cover',
  variant = 'thumb',
}: MediaThumbProps) {
  const isPrivate = accessLevel === 'Private';
  const directSrc = !isPrivate && src ? mediaUrl(src) : null;

  const [signed, setSigned] = useState<{ id: string; url: string } | null>(null);
  const [failed, setFailed] = useState<string | null>(null);

  useEffect(() => {
    if (!isPrivate) return;
    let alive = true;
    const suffix = variant ? `?variant=${variant}` : '';
    mediaApi
      .createSignedUrl(id, 600)
      .then((res) => {
        if (alive) setSigned({ id, url: mediaUrl(`${res.url}${suffix}`) });
      })
      .catch(() => {
        if (alive) setSigned(null);
      });
    return () => {
      alive = false;
    };
  }, [id, isPrivate, variant]);

  const resolved = isPrivate ? (signed?.id === id ? signed.url : null) : directSrc;
  const hasError = failed === resolved;

  if (!resolved || hasError) {
    return (
      <div className="flex h-full w-full items-center justify-center bg-slate-100 text-slate-300">
        <ImageIcon className="h-8 w-8" />
      </div>
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={resolved} alt={alt} className={className} loading="lazy" onError={() => setFailed(resolved)} />
  );
}
