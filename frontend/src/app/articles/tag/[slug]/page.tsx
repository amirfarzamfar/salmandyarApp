import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, BookOpen, Clock, Phone } from 'lucide-react';
import Navbar from '@/components/landing/Navbar';
import Footer from '@/components/landing/Footer';
import Breadcrumb from '@/components/seo/Breadcrumb';
import { listArticles, listTags } from '@/lib/content-api';
import type { Article, ContentCategory, ContentTag } from '@/lib/types/content';
import { CollectionPageSchema } from '@/lib/seo/structured-data';

/**
 * این صفحه با فچ `no-store` از CMS تغذیه می‌شود؛ در Next.js 16 رندر استاتیک +
 * فچ no-store باعث خطای «static to dynamic» می‌شود، پس صراحتاً Dynamic است.
 */
export const dynamic = 'force-dynamic';

const PAGE_PATH_BASE = '/articles/tag';

const VALID_STATUSES: string[] = ['Draft', 'PendingReview', 'Published', 'Archived'];
const STATUS_NUM_TO_STR: Record<number, string> = {
  0: 'Draft', 1: 'PendingReview', 2: 'Published', 3: 'Archived',
};
function normalizeStatus(v: unknown): string {
  if (typeof v === 'number') return STATUS_NUM_TO_STR[v] ?? 'Draft';
  if (typeof v === 'string') {
    if (VALID_STATUSES.includes(v)) return v;
    const low = v.toLowerCase();
    if (low === 'published' || low === 'publish') return 'Published';
    if (/^\d+$/.test(v)) return STATUS_NUM_TO_STR[parseInt(v, 10)] ?? 'Draft';
  }
  return 'Draft';
}

/**
 * اندپوینت عمومی فقط مقالات منتشرشده را برمی‌گرداند و فیلد status را نمی‌فرستد؛
 * بنابراین نبودِ status یعنی «منتشرشده».
 */
function isPublishedArticle(article: any): boolean {
  const status = article?.status;
  if (status === undefined || status === null || status === '') return true;
  return normalizeStatus(status) === 'Published';
}

function formatDate(dateStr?: string | Date) {
  if (!dateStr) return '';
  try {
    const d = typeof dateStr === 'string' ? new Date(dateStr) : dateStr;
    return new Intl.DateTimeFormat('fa-IR', { year: 'numeric', month: 'long', day: 'numeric' }).format(d);
  } catch {
    return '';
  }
}

function authorName(author: any): string {
  if (!author) return '';
  const full = [author.firstName, author.lastName].filter(Boolean).join(' ').trim();
  return full || author.fullName || 'تیم محتوا';
}

function readTime(article: any): number {
  return article?.estimatedReadingTimeMinutes || article?.readingTime || 5;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const tags = await listTags();
  const tag = (tags || []).find((t: any) => t.slug === slug);

  if (!tag) {
    return {
      title: 'برچسب یافت نشد | مجله سلامت سالمندیار',
      robots: { index: false, follow: true },
    };
  }

  const pagePath = `${PAGE_PATH_BASE}/${slug}`;
  const title = tag.metaTitle || `مقالات برچسب ${tag.name} | مجله سلامت سالمندیار`;
  const description =
    tag.metaDescription ||
    tag.description ||
    `آرشیو مقالات مرتبط با برچسب «${tag.name}» در مجله سلامت سالمندیار؛ راهنماهای تخصصی پرستاری و مراقبت از سالمند در منزل.`;

  return {
    title,
    description,
    alternates: { canonical: pagePath },
    robots: {
      index: true,
      follow: true,
      googleBot: { index: true, follow: true, 'max-image-preview': 'large', 'max-snippet': -1 },
    },
    openGraph: {
      type: 'website',
      url: pagePath,
      title,
      description,
      siteName: 'سالمندیار | مجله سلامت',
      locale: 'fa_IR',
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
    },
  };
}

export default async function TagPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const tags = await listTags();
  const tag = (tags || []).find((t: any) => t.slug === slug) as ContentTag | undefined;

  if (!tag) {
    notFound();
  }

  const pagePath = `${PAGE_PATH_BASE}/${slug}`;
  const result = await listArticles({ tagSlug: slug, pageSize: 24 });
  const articles: Article[] = (result?.items || []).filter(isPublishedArticle) as Article[];

  // برای بازاستفاده از اسکیمای CollectionPage، شکلی سازگار با ContentCategory می‌سازیم.
  const collectionCategory: ContentCategory = {
    id: tag.id,
    name: tag.name,
    slug: tag.slug,
    description: tag.description,
    metaTitle: tag.metaTitle,
    metaDescription: tag.metaDescription,
    displayOrder: 0,
    isActive: true,
    showInMenu: false,
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <CollectionPageSchema category={collectionCategory} articles={articles} pagePath={pagePath} />
      <Navbar />

      <main className="pt-24 pb-20">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <Breadcrumb
            items={[
              { name: 'مجله سلامت', href: '/articles' },
              { name: `برچسب: ${tag.name}`, href: pagePath },
            ]}
          />

          <section className="mt-4 overflow-hidden rounded-3xl border border-teal-100/70 bg-gradient-to-br from-teal-50 via-white to-white p-6 shadow-sm sm:p-9">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-teal-600/15 bg-teal-600/10 px-3 py-1.5 text-xs font-bold text-teal-700 sm:text-sm">
              <BookOpen size={14} aria-hidden="true" />
              {articles.length > 0 ? `${articles.length} مقاله` : 'در حال تکمیل محتوا'}
            </span>

            <h1 className="mt-4 text-2xl font-black leading-tight text-gray-900 sm:text-4xl lg:text-[2.6rem]">
              مقالات با برچسب «{tag.name}»
            </h1>

            <p className="mt-3 max-w-2xl text-sm leading-7 text-gray-600 sm:text-base sm:leading-8">
              {tag.description ||
                `آرشیو مقالات تخصصی مرتبط با «${tag.name}» با تأیید تیم پزشکی سالمندیار؛ راهنمای عملی برای مراقبت بهتر در منزل.`}
            </p>

            <div className="mt-6 flex flex-wrap items-center gap-3">
              <Link
                href="/articles"
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-2xl bg-gradient-to-l from-teal-600 to-teal-700 px-5 font-bold text-white shadow-sm transition-all duration-300 hover:-translate-y-0.5 hover:shadow-xl hover:shadow-teal-600/20"
              >
                همه مقالات
                <ArrowLeft size={17} aria-hidden="true" />
              </Link>
              <a
                href="tel:09128718237"
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-2xl border border-gray-200 bg-white px-5 font-bold text-gray-700 transition hover:border-gray-300 hover:bg-gray-50"
              >
                <Phone size={16} aria-hidden="true" />
                مشاوره رایگان
              </a>
            </div>
          </section>

          {articles.length === 0 ? (
            <section className="mt-8 rounded-3xl border border-dashed border-gray-200 bg-white p-10 text-center sm:p-14">
              <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-gray-100 text-gray-400">
                <BookOpen size={28} aria-hidden="true" />
              </div>
              <h2 className="text-lg font-black text-gray-800">هنوز مقاله‌ای با این برچسب منتشر نشده است</h2>
              <p className="mx-auto mt-2 max-w-md text-sm leading-7 text-gray-500">
                به‌زودی مقالات مرتبط منتشر می‌شود. می‌توانید سایر مقالات مجله سلامت را مطالعه کنید.
              </p>
              <Link
                href="/articles"
                className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-2xl bg-teal-600 px-5 text-sm font-bold text-white transition hover:bg-teal-700"
              >
                مشاهده همه مقالات
                <ArrowLeft size={15} aria-hidden="true" />
              </Link>
            </section>
          ) : (
            <section className="mt-6 grid grid-cols-1 gap-4 sm:mt-8 sm:grid-cols-2 sm:gap-5 lg:grid-cols-3">
              {articles.map((article) => (
                <Link
                  key={article.id}
                  href={`/articles/${article.slug}`}
                  className="group flex flex-col overflow-hidden rounded-3xl border border-gray-100 bg-white transition-all duration-300 hover:-translate-y-1 hover:border-teal-200 hover:shadow-xl hover:shadow-gray-200/60"
                >
                  <div className="relative aspect-[16/9] flex-shrink-0 overflow-hidden bg-gray-100">
                    {article.featuredImageUrl ? (
                      <img
                        src={article.featuredImageUrl}
                        alt={article.featuredImageAlt || article.title}
                        className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
                        loading="lazy"
                        width={500}
                        height={280}
                      />
                    ) : (
                      <div className="h-full w-full bg-gradient-to-br from-teal-100 via-teal-50 to-sky-100" />
                    )}
                  </div>

                  <div className="flex flex-1 flex-col p-4 sm:p-5">
                    <div className="mb-2.5 flex flex-wrap items-center gap-2">
                      {article.category?.name && (
                        <span className="text-[11px] font-bold text-teal-600">{article.category.name}</span>
                      )}
                      <span className="flex items-center gap-1 text-[11px] text-gray-400">
                        <Clock size={11} aria-hidden="true" />
                        {readTime(article)} دقیقه
                      </span>
                    </div>

                    <h3 className="mb-2 line-clamp-2 text-base font-black leading-snug text-gray-900 transition group-hover:text-teal-700">
                      {article.title}
                    </h3>

                    {article.excerpt && (
                      <p className="mb-4 line-clamp-3 flex-1 text-sm leading-7 text-gray-600">{article.excerpt}</p>
                    )}

                    <div className="mt-auto flex items-center justify-between border-t border-gray-50 pt-3.5">
                      <span className="text-[11px] text-gray-500">
                        {authorName(article.author) || formatDate(article.publishedAt)}
                      </span>
                      <span className="inline-flex items-center gap-1 text-xs font-bold text-teal-600 transition group-hover:text-teal-700">
                        مطالعه
                        <ArrowLeft size={13} aria-hidden="true" />
                      </span>
                    </div>
                  </div>
                </Link>
              ))}
            </section>
          )}
        </div>
      </main>

      <Footer />
    </div>
  );
}
