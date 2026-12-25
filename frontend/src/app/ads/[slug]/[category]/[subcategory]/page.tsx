import type { Metadata } from 'next';
import { notFound, permanentRedirect } from 'next/navigation';
import { findAdCategoryBySlug, getPublicAdCategories } from '@/lib/ads-api';
import type { AdCategoryCityDto, AdCategoryDto } from '@/types/ad';

/**
 * مسیر قدیمی «شهر × دسته × زیردسته» (`/ads/{شهر}/{دسته}/{زیردسته}`) به فرمت تمیز جدید
 * `/ads/{دسته}/{زیردسته}?city={شهر}` منتقل شده است. برای اینکه هیچ URL معتبر قدیمی ۴۰۴ نشود،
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

function findSubCategory(parent: AdCategoryDto, childParam: string): AdCategoryDto | null {
  const target = decodeParam(childParam);
  return (
    (parent.children ?? []).find(
      (child) => child.isActive !== false && (child.slug === childParam || child.slug === target),
    ) ?? null
  );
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
  // این مسیر صرفاً ریدایرکت می‌شود؛ نباید در نتایج جست‌وجو ایندکس شود.
  return { robots: { index: false, follow: true } };
}

export default async function LegacyAdCityCategorySubPage({
  params,
}: {
  params: Promise<{ slug: string; category: string; subcategory: string }>;
}) {
  const { slug: cityParam, category: categoryParam, subcategory: subParam } = await params;
  const categories = await getPublicAdCategories();

  const category = findAdCategoryBySlug(categories, categoryParam);
  if (!category) notFound();

  const cityEntry = findCityEntry(category, cityParam);
  const subCategory = findSubCategory(category, subParam);

  if (cityEntry && subCategory) {
    permanentRedirect(
      `/ads/${encodeURIComponent(category.slug)}/${encodeURIComponent(subCategory.slug)}?city=${encodeURIComponent(cityEntry.citySlug)}`,
    );
  }

  if (cityEntry) {
    permanentRedirect(`/ads/${encodeURIComponent(category.slug)}?city=${encodeURIComponent(cityEntry.citySlug)}`);
  }

  notFound();
}
