'use client';

import { useEffect } from 'react';
import { marketplacePublicService } from '@/services/marketplace-public.service';

/** ثبت یک بازدید برای خدمت (بدون بلاک‌کردن رندر و بدون خطای کاربر). */
export function MarketplaceViewTracker({ listingId }: { listingId: string }) {
  useEffect(() => {
    marketplacePublicService.registerListingView(listingId).catch(() => {
      /* ثبت بازدید اختیاری است */
    });
  }, [listingId]);

  return null;
}
