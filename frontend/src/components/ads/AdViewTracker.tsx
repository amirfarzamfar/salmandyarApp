'use client';

import { useEffect, useRef } from 'react';
import { adPublicService } from '@/services/ad-public.service';

/**
 * ثبت بازدید آگهی پس از بارگذاری سمت کلاینت.
 * این شمارش نباید مانع رندر سمت سرور شود؛ پس در یک جزیرهٔ کلاینت جدا انجام می‌شود
 * و فقط یک بار برای هر آگهی ثبت می‌شود.
 */
export function AdViewTracker({ adListingId }: { adListingId: string }) {
  const registered = useRef(false);

  useEffect(() => {
    if (registered.current || !adListingId) return;
    registered.current = true;
    void adPublicService.registerView(adListingId).catch(() => {});
  }, [adListingId]);

  return null;
}
