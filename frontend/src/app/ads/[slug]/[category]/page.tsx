import type { Metadata } from 'next';
import { notFound, permanentRedirect } from 'next/navigation';
import AdCategoryPageView, {
  buildAdCategoryMetadata,
} from '@/components/ads/category/AdCategoryPageView';
import AdDetailView, {
  AdExpiredView,
  buildAdDetailMetadata,
} from '@/components/ads/ad-detail/AdDetailView';
import { buildAdPath } from '@/lib/ads';
import {
  findAdCategoryBySlug,
  getPublicAdBySlug,
  getPublicAdCategories,
} from '@/lib/ads-api';
import type { AdCategoryCityDto, AdCategoryDto } from '@/types/ad';

/**
 * مسیر دو سگمنتی `/ads/{سگمنت‌اول}/{سگمنت‌دوم}`.
 *
 * توجه مسیریابی: Next.js اجازه نمی‌دهد دو سگمنت داینامیک هم‌سطح نام متفاوت داشته باشند؛ پس
 * این مسیر همان `[slug]/[category]` را به اشتراک می‌گذارد و سه حالت را تشخیص می‌دهد:
 * ۱) `/ads/{والد}/{زیردسته}` → صفحهٔ زیردسته؛
 * ۲) (قدیمی) `/ads/{شهر}/{دسته}` → ریدایرکت دائمی به `/ads/{دسته}?city={شهر}`؛
 * ۳) `/ads/{شهر-انگلیسی}/{نامک آگهی}` → صفحهٔ جزئیات آگهی (ساختار دوسگمنتی جدید).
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

/** متادیتای صفحهٔ «آگهی منقضی‌شده» برای مسیر آگهی (noindex). */
function expiredAdMetadata(): Metadata {
  return {
    title: 'این آگهی منقضی شده است',
    description: 'مدت اعتبار این آگهی به پایان رسیده است. آگهی‌های فعال مشابه را در سالمندیار ببینید.',
    robots: { index: false, follow: true },
  };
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

  // حالت آگهی دوسگمنتی: `/ads/{شهر-انگلیسی}/{نامک آگهی}`.
  const adResult = await getPublicAdBySlug(childParam);
  if (adResult.kind === 'ok') return buildAdDetailMetadata(adResult.data);
  if (adResult.kind === 'gone') return expiredAdMetadata();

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
      permanentRedirect(`/ads/${encodeURIComponent(targetCategory.slug)}?city=${encodeURIComponent(cityEntry.citySlug)}`);
    }
  }

  // حالت ۳ (جدید): `/ads/{شهر-انگلیسی}/{نامک آگهی}` → صفحهٔ جزئیات آگهی.
  const adResult = await getPublicAdBySlug(childParam);
  if (adResult.kind === 'ok') {
    // سگمنت شهر نقش سئویی دارد؛ اگر با شهر واقعی آگهی هم‌خوان نباشد، به آدرس Canonical منتقل می‌شود.
    const canonicalPath = buildAdPath(adResult.data.slug, adResult.data.cityEnglishSlug);
    if (canonicalPath !== `/ads/${decodeParam(slug)}/${decodeParam(childParam)}`) {
      permanentRedirect(encodeURI(canonicalPath));
    }
    return <AdDetailView detail={adResult.data} />;
  }
  if (adResult.kind === 'gone') return <AdExpiredView />;

  notFound();
}
