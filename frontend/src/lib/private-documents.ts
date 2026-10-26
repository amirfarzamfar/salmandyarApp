'use client';

import axios from 'axios';
import { useEffect, useState } from 'react';
import { getStoredToken } from '@/lib/auth-session';
import { resolveApiUrl } from '@/lib/network';

/**
 * مسیرهای مدارک محرمانه (بیمار و پرسنل). این فایل‌ها دیگر از طریق سرور استاتیک
 * عمومی سرو نمی‌شوند و فقط با احراز هویت از Endpoint امن بک‌اند قابل دریافت هستند.
 */
const PRIVATE_DOCUMENT_PREFIXES = ['/uploads/patient-profiles/', '/uploads/caregiver-profiles/'];

export function isPrivateDocumentUrl(url?: string | null): boolean {
  if (!url) return false;
  const normalized = url.startsWith('/') ? url : `/${url}`;
  return PRIVATE_DOCUMENT_PREFIXES.some((prefix) => normalized.startsWith(prefix));
}

function authHeaders(): Record<string, string> {
  const token = typeof window !== 'undefined' ? getStoredToken() : null;
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export async function fetchPrivateDocumentBlob(url: string): Promise<Blob> {
  const response = await axios.get<Blob>(resolveApiUrl(url), {
    responseType: 'blob',
    headers: authHeaders(),
    withCredentials: true,
  });
  return response.data;
}

/**
 * تبدیل URL یک مدرک به URL قابل استفاده در تگ‌های `<img>`.
 * تصاویر عمومی دست‌نخورده برمی‌گردند و مدارک محرمانه با احراز هویت دریافت و به
 * Object URL تبدیل می‌شوند.
 */
export async function resolvePrivateDocumentUrl(url?: string | null): Promise<string | null> {
  if (!url) return null;
  if (!isPrivateDocumentUrl(url)) return resolveApiUrl(url);

  try {
    const blob = await fetchPrivateDocumentBlob(url);
    return URL.createObjectURL(blob);
  } catch {
    return null;
  }
}

/** باز کردن مدرک در تب جدید؛ برای مدارک محرمانه با احراز هویت دریافت می‌شود. */
export async function openPrivateDocument(url?: string | null): Promise<void> {
  if (!url) return;
  if (!isPrivateDocumentUrl(url)) {
    window.open(resolveApiUrl(url), '_blank', 'noopener,noreferrer');
    return;
  }

  try {
    const blob = await fetchPrivateDocumentBlob(url);
    const objectUrl = URL.createObjectURL(blob);
    window.open(objectUrl, '_blank', 'noopener,noreferrer');
    // فرصت کوتاه به تب جدید برای بارگذاری، سپس آزادسازی حافظه.
    window.setTimeout(() => URL.revokeObjectURL(objectUrl), 60_000);
  } catch {
    // در صورت خطای دسترسی یا شبکه، عملیات بی‌صدا نادیده گرفته می‌شود.
  }
}

/** Hook برای دریافت امن یک مدرک و تبدیل آن به Object URL. */
export function usePrivateDocumentUrl(url?: string | null): string | null {
  const [resolved, setResolved] = useState<string | null>(null);

  useEffect(() => {
    if (!url) {
      setResolved(null);
      return;
    }

    let cancelled = false;
    let createdObjectUrl: string | null = null;

    void (async () => {
      const value = await resolvePrivateDocumentUrl(url);
      if (cancelled) {
        if (value?.startsWith('blob:')) {
          try {
            URL.revokeObjectURL(value);
          } catch {
            /* noop */
          }
        }
        return;
      }
      createdObjectUrl = value?.startsWith('blob:') ? value : null;
      setResolved(value);
    })();

    return () => {
      cancelled = true;
      if (createdObjectUrl) {
        try {
          URL.revokeObjectURL(createdObjectUrl);
        } catch {
          /* noop */
        }
      }
    };
  }, [url]);

  return resolved;
}
