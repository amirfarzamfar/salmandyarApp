import type { PublicSeoRedirectDto } from '@/types/seo';

export type SeoRedirectMap = Map<string, { to: string; status: number }>;

// کش ماژول‌سطحی (به‌ازای هر ایزولهٔ middleware) با TTL کوتاه تا درخواست هر بازدید
// به API نزند، اما تغییرات هم دیرتر از یک دقیقه اعمال شوند.
const CACHE_TTL_MS = 60_000;

let cache: { map: SeoRedirectMap; expires: number } | null = null;

function trimApiSuffix(value: string): string {
  return value.trim().replace(/\/+$/, '').replace(/\/api$/i, '');
}

/**
 * دریافت نگاشت ریدایرکت‌های فعال از API.
 * در صورت خطای شبکه، آخرین نسخهٔ کش‌شده (یا نقشهٔ خالی) برگردانده می‌شود تا
 * هیچ‌گاه باعث خطا یا بلاک‌شدن صفحات نشود.
 */
export async function getSeoRedirectMap(origins: string[]): Promise<SeoRedirectMap> {
  const now = Date.now();
  if (cache && cache.expires > now) return cache.map;

  for (const origin of origins) {
    const base = trimApiSuffix(origin);
    if (!base) continue;
    try {
      const res = await fetch(`${base}/api/public/seo/redirects`, {
        headers: { Accept: 'application/json' },
        cache: 'no-store',
      });
      if (!res.ok) continue;

      const data = (await res.json()) as PublicSeoRedirectDto[];
      const map: SeoRedirectMap = new Map();
      for (const item of Array.isArray(data) ? data : []) {
        if (item?.fromPath) {
          map.set(item.fromPath, { to: item.toPath, status: item.statusCode || 301 });
        }
      }
      cache = { map, expires: now + CACHE_TTL_MS };
      return map;
    } catch {
      // origin بعدی امتحان می‌شود.
    }
  }

  return cache?.map ?? new Map();
}
