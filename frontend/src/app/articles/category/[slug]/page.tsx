import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import {
  listArticles,
  listCategories,
} from '@/lib/content-api';
import type { Article, ContentCategory } from '@/lib/types/content';
import CategoryLandingPage from '@/components/content/CategoryLandingPage';
import CategoryArticlesView from '@/components/content/CategoryArticlesView';
import {
  CollectionPageSchema,
  CategoryFAQSchema,
} from '@/lib/seo/structured-data';
import { getCategoryContent } from '@/lib/data/category-content';

/**
 * این صفحه با فچ `no-store` از CMS تغذیه می‌شود؛ در Next.js 16 رندر استاتیک +
 * فچ no-store باعث خطای «static to dynamic» و 500 در محیط عملیاتی می‌شود،
 * پس صراحتاً Dynamic است تا تغییرات دسته‌بندی/مقاله‌های CMS بلافاصله دیده شود.
 */
export const dynamic = 'force-dynamic';

const VALID_CAT_STATUSES: string[] = ['Draft', 'PendingReview', 'Published', 'Archived'];
const CAT_STATUS_NUM_TO_STR: Record<number, string> = {
  0: 'Draft', 1: 'PendingReview', 2: 'Published', 3: 'Archived',
};
function normalizeCatStatus(v: unknown): string {
  if (typeof v === 'number') return CAT_STATUS_NUM_TO_STR[v] ?? 'Draft';
  if (typeof v === 'string') {
    if (VALID_CAT_STATUSES.includes(v)) return v;
    const low = v.toLowerCase();
    if (low === 'published' || low === 'publish') return 'Published';
    if (/^\d+$/.test(v)) return CAT_STATUS_NUM_TO_STR[parseInt(v, 10)] ?? 'Draft';
  }
  return 'Draft';
}

/**
 * اندپوینت عمومی فقط مقالات منتشرشده را برمی‌گرداند و فیلد status را نمی‌فرستد؛
 * بنابراین نبودِ status یعنی «منتشرشده».
 */
function isPublishedCatArticle(article: any): boolean {
  const status = article?.status;
  if (status === undefined || status === null || status === '') return true;
  return normalizeCatStatus(status) === 'Published';
}

const PAGE_PATH_BASE = '/articles/category';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const categories = await listCategories();
  const category = (categories || []).find((c: any) => c.slug === slug);
  if (!category) return {};

  const cat = category as ContentCategory;
  const content = getCategoryContent(slug);

  const title =
    cat.metaTitle ||
    content?.hero.h1 ||
    `${cat.name} | مقالات تخصصی مجله سلامت سالمندیار`;
  const description =
    cat.metaDescription ||
    content?.hero.subtitle ||
    cat.description ||
    `مقالات تخصصی ${cat.name} با تأیید تیم پزشکی سالمندیار`;
  const pagePath = `${PAGE_PATH_BASE}/${slug}`;
  const keywords = content
    ? [
        content.keywords.primary,
        ...content.keywords.secondary,
        ...content.keywords.longTail.slice(0, 5),
      ].filter(Boolean)
    : undefined;

  return {
    title,
    description,
    keywords,
    alternates: {
      canonical: cat.canonicalUrl || pagePath,
    },
    robots: {
      index: true,
      follow: true,
      googleBot: {
        index: true,
        follow: true,
        'max-image-preview': 'large',
        'max-snippet': -1,
      },
    },
    openGraph: {
      type: 'website',
      url: pagePath,
      title,
      description,
      siteName: 'سالمندیار | مجله سلامت',
      locale: 'fa_IR',
      images: cat.coverImageUrl
        ? [
            {
              url: cat.coverImageUrl,
              width: 1200,
              height: 630,
              alt: title,
              type: 'image/jpeg',
            },
          ]
        : undefined,
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: cat.coverImageUrl ? [cat.coverImageUrl] : undefined,
    },
  };
}

export default async function CategoryPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const categories = await listCategories();
  const category = (categories || []).find((c: any) => c.slug === slug) as
    | ContentCategory
    | undefined;

  // اندپوینت عمومی همیشه فیلد isActive را برنمی‌گرداند؛ فقط false صریح یعنی غیرفعال.
  if (!category || category.isActive === false) {
    notFound();
  }

  const pagePath = `${PAGE_PATH_BASE}/${slug}`;
  const content = getCategoryContent(slug);

  const [articlesResult] = await Promise.all([
    listArticles({ categoryId: category.id, pageSize: 24 }),
  ]);

  const publishedArticles: Article[] = (articlesResult?.items || []).filter(
    isPublishedCatArticle
  ) as Article[];

  const sortedArticles: Article[] = [...publishedArticles].sort((a: any, b: any) => {
    const fa = a.isFeatured ? 0 : 1;
    const fb = b.isFeatured ? 0 : 1;
    if (fa !== fb) return fa - fb;
    const ta = a.publishedAt ? +new Date(a.publishedAt) : 0;
    const tb = b.publishedAt ? +new Date(b.publishedAt) : 0;
    return tb - ta;
  });

  const collectionDescription = content
    ? `${content.introduction.paragraphs[0]?.slice(0, 180)}${
        content.introduction.paragraphs[0] &&
        content.introduction.paragraphs[0].length > 180
          ? '…'
          : ''
      }`
    : undefined;

  return (
    <>
      <CollectionPageSchema
        category={category}
        articles={sortedArticles}
        description={collectionDescription}
        pagePath={pagePath}
      />
      {content && content.faqs.length > 0 && (
        <CategoryFAQSchema
          faqs={content.faqs}
          categorySlug={category.slug}
          pagePath={pagePath}
        />
      )}
      {content ? (
        <CategoryLandingPage
          category={category}
          articles={sortedArticles}
          allCategories={(categories || []) as ContentCategory[]}
        />
      ) : (
        // دسته‌بندی‌هایی که صفحهٔ لندینگ اختصاصی ندارند هم باید فهرست مقالات
        // خودشان را نشان دهند (قبلاً صفحه سفید/خالی بود).
        <CategoryArticlesView
          category={category}
          articles={sortedArticles}
          allCategories={(categories || []) as ContentCategory[]}
        />
      )}
    </>
  );
}
