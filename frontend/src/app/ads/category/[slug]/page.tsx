import type { Metadata } from 'next';
import { notFound, permanentRedirect } from 'next/navigation';
import { buildAdCategoryPath, findAdCategoryBySlug, getPublicAdCategories } from '@/lib/ads-api';

/**
 * مسیر قدیمی `/ads/category/{دسته}` به فرمت تمیز جدید (بدون واژهٔ ثابت «category») منتقل شده است:
 * دستهٔ اصلی → `/ads/{دسته}` و زیردسته → `/ads/{والد}/{زیردسته}`.
 * این مسیر با ریدایرکت دائمی (308) هدایت می‌شود تا هیچ URL معتبر قدیمی ۴۰۴ نشود.
 */
export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  // این مسیر صرفاً ریدایرکت می‌شود؛ نباید در نتایج جست‌وجو ایندکس شود.
  return { robots: { index: false, follow: true } };
}

export default async function LegacyAdCategoryPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const categories = await getPublicAdCategories();
  const category = findAdCategoryBySlug(categories, slug);
  if (!category) notFound();

  permanentRedirect(encodeURI(buildAdCategoryPath(categories, category)));
}
