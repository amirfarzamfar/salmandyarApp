import type { Metadata } from 'next';
import { getArticlePreviewBySlug } from '@/lib/content-api';
import ArticlePreviewClient from './preview-client';

/**
 * پیش‌نمایش مقاله باید همیشه تازه و مخصوص همان درخواست باشد؛ چون محتوای
 * ذخیره‌نشده/پیش‌نویس هم باید قابل مشاهده باشد و نتیجه نباید کش شود.
 */
export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'پیش‌نمایش مقاله',
  robots: { index: false, follow: false },
};

export default async function ArticlePreviewPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;

  // داده در سرور خوانده می‌شود تا پیش‌نمایش به Service Worker، آدرس‌های نسبی
  // مرورگر یا وضعیت شبکه‌ی کلاینت وابسته نباشد و هیچ‌گاه در حالت «در حال بارگذاری» نماند.
  const article = await getArticlePreviewBySlug(slug);

  return <ArticlePreviewClient slug={slug} initialArticle={article} />;
}
