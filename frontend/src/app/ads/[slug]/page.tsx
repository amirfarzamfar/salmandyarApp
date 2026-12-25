import type { Metadata } from 'next';
import { notFound, permanentRedirect } from 'next/navigation';
import AdCategoryPageView, {
  buildAdCategoryMetadata,
} from '@/components/ads/category/AdCategoryPageView';
import {
  AdExpiredView,
  buildAdDetailMetadata,
} from '@/components/ads/ad-detail/AdDetailView';
import {
  buildAdCategoryPath,
  findAdCategoryBySlug,
  getPublicAdBySlug,
  getPublicAdCategories,
} from '@/lib/ads-api';
import { buildAdPath } from '@/lib/ads';

/**
 * مسیر تک‌سگمنتی `/ads/{نامک}`.
 *
 * این مسیر پس از استقرار ساختار دوسگمنتی `/ads/{شهر-انگلیسی}/{نامک}` صرفاً نقش
 * سازگاری و ریدایرکت را دارد: اگر سگمنت نخست یک دستهٔ آگهی باشد صفحهٔ دسته نمایش داده
 * می‌شود؛ در غیر این صورت اگر آگهی معتبری با این نامک وجود داشته باشد، به آدرس
 * دوسگمنتی (Canonical) ریدایرکت دائمی می‌شود.
 */
export const dynamic = 'force-dynamic';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;

  // تشخیص خودکار: اگر سگمنت نخست یک دسته‌بندی باشد، متادیتای صفحهٔ دسته تولید می‌شود.
  const categories = await getPublicAdCategories();
  if (findAdCategoryBySlug(categories, slug)) {
    return buildAdCategoryMetadata(slug);
  }

  const result = await getPublicAdBySlug(slug);

  // آگهی ناموجود: متادیتای صفحه توسط not-found.tsx مدیریت می‌شود (noindex).
  if (result.kind === 'notFound') return {};

  // آگهی منقضی: صفحهٔ وضعیت انقضا با noindex؛ نباید ایندکس شود.
  if (result.kind === 'gone') {
    return {
      title: 'این آگهی منقضی شده است',
      description: 'مدت اعتبار این آگهی به پایان رسیده است. آگهی‌های فعال مشابه را در سالمندیار ببینید.',
      robots: { index: false, follow: true },
    };
  }

  return buildAdDetailMetadata(result.data);
}

export default async function AdDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ page?: string; city?: string; sub?: string }>;
}) {
  const { slug } = await params;

  // تشخیص خودکار: سگمنت نخست ابتدا با نامک دسته‌ها تطبیق داده می‌شود.
  // اگر دسته بود، صفحهٔ دسته (و برای زیردسته، مسیر درست با ریدایرکت دائمی) نمایش داده می‌شود.
  const categories = await getPublicAdCategories();
  const category = findAdCategoryBySlug(categories, slug);
  if (category) {
    const canonicalPath = buildAdCategoryPath(categories, category);
    if (canonicalPath !== `/ads/${slug}`) permanentRedirect(encodeURI(canonicalPath));
    return <AdCategoryPageView categorySlug={slug} searchParams={await searchParams} />;
  }

  const result = await getPublicAdBySlug(slug);

  if (result.kind === 'notFound') notFound();
  if (result.kind === 'gone') return <AdExpiredView />;

  const detail = result.data;

  // آدرس قدیمی تک‌سگمنتی به آدرس دوسگمنتی (Canonical) ریدایرکت دائمی می‌شود.
  permanentRedirect(encodeURI(buildAdPath(detail.slug, detail.cityEnglishSlug)));
}
