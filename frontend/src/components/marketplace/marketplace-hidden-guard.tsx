'use client';

import { useEffect, type ReactNode } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { useMarketplaceVisibility } from './use-marketplace-visibility';

interface MarketplaceHiddenGuardProps {
  /** پیشوند مسیرهای بخش «یار بازار» در همین پنل (مثلاً /nurse-portal/marketplace). */
  marketplacePrefix: string;
  /** مقصدی که در صورت مخفی بودن بخش، کاربر به آن هدایت می‌شود. */
  homeHref: string;
  children: ReactNode;
}

/**
 * اگر سوپرادمین بخش «یار بازار» را برای پنل پرسنل/بیماران مخفی کرده باشد،
 * دسترسی مستقیم به مسیرهای این بخش مسدود شده و کاربر به صفحهٔ خانهٔ پنل هدایت می‌شود.
 */
export function MarketplaceHiddenGuard({
  marketplacePrefix,
  homeHref,
  children,
}: MarketplaceHiddenGuardProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { isHidden } = useMarketplaceVisibility();

  const inMarketplace =
    pathname === marketplacePrefix ||
    pathname.startsWith(`${marketplacePrefix}/`);

  useEffect(() => {
    if (isHidden && inMarketplace) {
      router.replace(homeHref);
    }
  }, [isHidden, inMarketplace, homeHref, router]);

  if (isHidden && inMarketplace) {
    return null;
  }

  return <>{children}</>;
}
