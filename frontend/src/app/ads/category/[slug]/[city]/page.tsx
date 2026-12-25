import type { Metadata } from 'next';
import { notFound, permanentRedirect } from 'next/navigation';
import { buildAdCategoryPath, findAdCategoryBySlug, getPublicAdCategories } from '@/lib/ads-api';
import type { AdCategoryCityDto, AdCategoryDto } from '@/types/ad';

/**
 * مسیر قدیمی «دسته × شهر» (`/ads/category/{دسته}/{شهر}`) به فرمت تمیز جدید
 * `/ads/{دسته}?city={شهر}` منتقل شده است. برای اینکه هیچ URL معتبر قدیمی ۴۰۴ نشود،
 * این مسیر با ریدایرکت دائمی (308) هدایت می‌شود.
 */
export const dynamic = 'force-dynamic';

function decodeParam(value: string): string {
  const raw = (value || '').trim();
  if (!raw) return '';
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
}

function findCityEntry(category: AdCategoryDto, cityParam: string): AdCategoryCityDto | null {
  const target = decodeParam(cityParam);
  return (
    (category.cities ?? []).find(
      (c) => c.isActive !== false && (c.citySlug === cityParam || c.citySlug === target),
    ) ?? null
  );
}

export async function generateMetadata(): Promise<Metadata> {
  return { robots: { index: false, follow: true } };
}

export default async function LegacyAdCategoryCityPage({
  params,
}: {
  params: Promise<{ slug: string; city: string }>;
}) {
  const { slug, city } = await params;
  const categories = await getPublicAdCategories();
  const category = findAdCategoryBySlug(categories, slug);
  if (!category) notFound();

  const path = encodeURI(buildAdCategoryPath(categories, category));
  const cityEntry = findCityEntry(category, city);
  if (cityEntry) {
    permanentRedirect(`${path}?city=${encodeURIComponent(cityEntry.citySlug)}`);
  }

  permanentRedirect(path);
}
