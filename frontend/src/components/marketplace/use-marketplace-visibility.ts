'use client';

import { useQuery } from '@tanstack/react-query';
import { marketplaceSettingsService } from '@/services/marketplace-settings.service';

/**
 * وضعیت نمایش بخش «یار بازار» در پنل پرسنل و بیماران را برمی‌گرداند.
 *
 * تا زمانی که مقدار از سرور دریافت نشده، برای جلوگیری از نمایش لحظه‌ای محتوای
 * مخفی، مقدار پیش‌فرض «مخفی» در نظر گرفته می‌شود.
 */
export function useMarketplaceVisibility() {
  const { data, isLoading } = useQuery({
    queryKey: ['marketplace-visibility'],
    queryFn: marketplaceSettingsService.getVisibility,
    staleTime: 60_000,
  });

  return {
    isHidden: isLoading ? true : Boolean(data),
    isLoading,
  };
}
