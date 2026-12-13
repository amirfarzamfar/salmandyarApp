import type { Metadata } from 'next';
import { notFound, permanentRedirect } from 'next/navigation';
import AdCategoryPageView, {
  buildAdCategoryMetadata,
} from '@/components/ads/category/AdCategoryPageView';
import { findAdCategoryBySlug, getPublicAdCategories } from '@/lib/ads-api';
import type { AdCategoryCityDto, AdCategoryDto } from '@/types/ad';

/**
 * مسیر دو سگمنتی `/ads/{والد}/{زیردسته}` برای صفحهٔ زیردستهٔ آگهی.
 *
 * توجه مسیریابی: Next.js اجازه نمی‌دهد دو سگمنت داینامیک هم‌سطح نام متفاوت داشته باشند؛ پس
 * این مسیر همان `[slug]/[category]` را به اشتراک می‌گذارد. علاوه بر زیردسته، مسیر قدیمی
 * «شهر × دسته» (`/ads/{شهر}/{دسته}`) نیز همین‌جا تشخیص داده و با ریدایرکت دائمی به فرمت
 * جدید `/ads/{دسته}?city={شهر}` منتقل می‌شود.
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

/** یافتن زیردستهٔ فعال با نامک داده‌شده در میان فرزندان دستهٔ والد. */
function findChildCategory(parent: AdCategoryDto, childParam: string): AdCategoryDto | null {
  const target = decodeParam(childParam);
  return (
    (parent.children ?? []).find(
      (child) => child.isActive !== false && (child.slug === childParam || child.slug === target),
    ) ?? null
  );
}

/** یافتن شهر در میان شهرهای یک دسته (برای مسیر قدیمی شهر × دسته). */
function findCityEntry(category: AdCategoryDto, cityParam: string): AdCategoryCityDto | null {
  const target = decodeParam(cityParam);
  return (
    (category.cities ?? []).find(
      (c) => c.isActive !== false && (c.citySlug === cityParam || c.citySlug === target),
    ) ?? null
  );
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string; category: string }>;
}): Promise<Metadata> {
  const { slug, category: childParam } = await params;
  const categories = await getPublicAdCategories();

  const parent = findAdCategoryBySlug(categories, slug);
  if (parent && findChildCategory(parent, childParam)) {
    return buildAdCategoryMetadata(childParam);
  }

  // مسیر قدیمی «شهر × دسته» → ریدایرکت می‌شود و نباید ایندکس شود.
  return { robots: { index: false, follow: true } };
}

export default async function AdCategorySubPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string; category: string }>;
  searchParams: Promise<{ page?: string; city?: string }>;
}) {
  const { slug, category: childParam } = await params;
  const categories = await getPublicAdCategories();

  // حالت ۱ (جدید): `/ads/{والد}/{زیردسته}` → صفحهٔ زیردسته.
  const parent = findAdCategoryBySlug(categories, slug);
  if (parent && parent.parentId == null) {
    const child = findChildCategory(parent, childParam);
    if (child) {
      return <AdCategoryPageView categorySlug={child.slug} searchParams={await searchParams} />;
    }
  }

  // حالت ۲ (قدیمی): `/ads/{شهر}/{دسته}` → ریدایرکت دائمی به `/ads/{دسته}?city={شهر}`.
  const targetCategory = findAdCategoryBySlug(categories, childParam);
  if (targetCategory) {
    const cityEntry = findCityEntry(targetCategory, slug);
    if (cityEntry) {
      permanentRedirect(`/ads/${targetCategory.slug}?city=${encodeURIComponent(cityEntry.citySlug)}`);
    }
  }

  notFound();
}
