import Link from 'next/link';
import {
  ArrowLeft,
  BookOpen,
  Clock,
  Eye,
  Layers,
  Phone,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import Navbar from '@/components/landing/Navbar';
import Footer from '@/components/landing/Footer';
import Breadcrumb from '@/components/seo/Breadcrumb';
import { SmartBackLink } from '@/components/navigation/SmartBackLink';
import type { Article, ContentCategory } from '@/lib/types/content';

function formatDate(date?: string | Date) {
  if (!date) return '';
  try {
    const d = typeof date === 'string' ? new Date(date) : date;
    return new Intl.DateTimeFormat('fa-IR', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    }).format(d);
  } catch {
    return '';
  }
}

/** نام نویسنده را از فیلدهای جداگانهٔ API می‌سازد (fullName در پاسخ عمومی وجود ندارد). */
function authorName(author: any): string {
  if (!author) return '';
  const full = [author.firstName, author.lastName].filter(Boolean).join(' ').trim();
  return full || author.fullName || 'تیم محتوا';
}

function readTime(article: any): number {
  return article?.estimatedReadingTimeMinutes || article?.readingTime || 5;
}

interface CategoryArticlesViewProps {
  category: ContentCategory;
  articles: Article[];
  allCategories: ContentCategory[];
}

/**
 * نمای فهرست مقالات یک دسته‌بندی (Mobile-first).
 * برای دسته‌بندی‌هایی استفاده می‌شود که صفحهٔ لندینگ اختصاصی در CMS ندارند؛
 * بنابراین همهٔ دسته‌بندی‌های تعریف‌شده در پنل ادمین صفحهٔ اختصاصی خودشان را دارند.
 */
export default function CategoryArticlesView({
  category,
  articles,
  allCategories,
}: CategoryArticlesViewProps) {
  const chips = allCategories.filter((c) => !c.parentId && c.isActive !== false);
  const featured = articles.find((a) => a.isFeatured) || articles[0];
  const restArticles = articles.filter((a) => a.id !== featured?.id);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <Navbar />

      <main className="pt-24 pb-20">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Breadcrumb
              items={[
                { name: 'مجله سلامت', href: '/articles' },
                { name: category.name, href: `/articles/category/${category.slug}` },
              ]}
            />
            <SmartBackLink href="/articles" label="بازگشت" className="hidden sm:inline-flex" />
          </div>

          {/* HERO */}
          <section className="relative mt-4 overflow-hidden rounded-3xl border border-teal-100/70 bg-gradient-to-br from-teal-50 via-white to-white p-6 shadow-sm sm:mt-6 sm:p-9">
            <div
              className="pointer-events-none absolute inset-0 opacity-60"
              aria-hidden="true"
              style={{
                backgroundImage:
                  'radial-gradient(circle at 12% 18%, rgba(20, 184, 166, 0.14) 0%, transparent 42%), radial-gradient(circle at 92% 88%, rgba(59, 130, 246, 0.10) 0%, transparent 46%)',
              }}
            />
            <div className="relative">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-teal-600/15 bg-teal-600/10 px-3 py-1.5 text-xs font-bold text-teal-700 sm:text-sm">
                <Layers size={14} aria-hidden="true" />
                {articles.length > 0 ? `${articles.length} مقاله تخصصی` : 'در حال تکمیل محتوا'}
              </span>

              <h1 className="mt-4 text-2xl font-black leading-tight text-gray-900 sm:text-4xl lg:text-[2.6rem]">
                مقالات {category.name}
              </h1>

              <p className="mt-3 max-w-2xl text-sm leading-7 text-gray-600 sm:text-base sm:leading-8">
                {category.description ||
                  `آرشیو مقالات تخصصی دسته «${category.name}» با تأیید تیم پزشکی سالمندیار؛ راهنمای عملی و کاربردی برای مراقبت بهتر در منزل.`}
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
            </div>
          </section>

          {/* CATEGORY CHIPS */}
          {chips.length > 0 && (
            <nav
              aria-label="دسته‌بندی‌های مجله سلامت"
              className="sticky top-16 z-30 -mx-4 mt-5 border-y border-gray-100 bg-slate-50/90 px-4 py-3 backdrop-blur sm:mx-0 sm:rounded-2xl sm:border"
            >
              <ul className="flex gap-2 overflow-x-auto pb-1 sm:flex-wrap sm:overflow-visible sm:pb-0">
                <li className="flex-shrink-0">
                  <Link
                    href="/articles"
                    className="inline-flex min-h-9 items-center rounded-full border border-gray-200 bg-white px-3.5 text-xs font-bold text-gray-600 transition hover:border-teal-200 hover:bg-teal-50 hover:text-teal-700 sm:text-sm"
                  >
                    همه
                  </Link>
                </li>
                {chips.map((c) => {
                  const active = c.slug === category.slug;
                  return (
                    <li key={c.id} className="flex-shrink-0">
                      <Link
                        href={`/articles/category/${c.slug}`}
                        aria-current={active ? 'page' : undefined}
                        className={
                          active
                            ? 'inline-flex min-h-9 items-center rounded-full border border-teal-600 bg-teal-600 px-3.5 text-xs font-bold text-white shadow-sm sm:text-sm'
                            : 'inline-flex min-h-9 items-center rounded-full border border-gray-200 bg-white px-3.5 text-xs font-bold text-gray-600 transition hover:border-teal-200 hover:bg-teal-50 hover:text-teal-700 sm:text-sm'
                        }
                      >
                        {c.name}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </nav>
          )}

          {/* ARTICLES */}
          {articles.length === 0 ? (
            <section className="mt-8 rounded-3xl border border-dashed border-gray-200 bg-gradient-to-br from-white to-slate-50 p-10 text-center sm:p-14">
              <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-gray-100 text-gray-400">
                <BookOpen size={28} aria-hidden="true" />
              </div>
              <h2 className="text-lg font-black text-gray-800">هنوز مقاله‌ای در این دسته‌بندی منتشر نشده است</h2>
              <p className="mx-auto mt-2 max-w-md text-sm leading-7 text-gray-500">
                به‌زودی مقالات تخصصی این بخش منتشر می‌شود. می‌توانید مقالات سایر دسته‌بندی‌ها را مطالعه کنید.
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
            <section className="mt-6 space-y-5 sm:mt-8 sm:space-y-6">
              {featured && (
                <Link
                  href={`/articles/${featured.slug}`}
                  className="group block overflow-hidden rounded-3xl border border-gray-100 bg-white transition-all duration-300 hover:border-teal-200 hover:shadow-2xl hover:shadow-teal-100/40"
                >
                  <div className="relative aspect-[16/10] overflow-hidden bg-gray-100 sm:aspect-[16/7]">
                    {featured.featuredImageUrl ? (
                      <img
                        src={featured.featuredImageUrl}
                        alt={featured.featuredImageAlt || featured.title}
                        className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
                        loading="eager"
                        width={1200}
                        height={525}
                      />
                    ) : (
                      <div className="h-full w-full bg-gradient-to-br from-teal-100 via-teal-50 to-sky-100" />
                    )}
                    <div className="absolute right-3 top-3 flex flex-wrap gap-1.5">
                      {featured.isFeatured && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-500 px-2.5 py-1 text-[10px] font-bold text-white shadow-sm sm:text-xs">
                          <Sparkles size={12} aria-hidden="true" />
                          مقاله ویژه
                        </span>
                      )}
                      {featured.isMedicalContent && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-teal-600 px-2.5 py-1 text-[10px] font-bold text-white shadow-sm sm:text-xs">
                          <ShieldCheck size={12} aria-hidden="true" />
                          تأیید پزشکی
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="p-5 sm:p-7 lg:p-9">
                    <div className="mb-3 flex flex-wrap items-center gap-2">
                      <span className="rounded-full border border-teal-100 bg-teal-50 px-2.5 py-0.5 text-[11px] font-bold text-teal-700">
                        {featured.category?.name || category.name}
                      </span>
                      <span className="flex items-center gap-1 text-[11px] text-gray-500 sm:text-xs">
                        <Clock size={12} aria-hidden="true" />
                        {readTime(featured)} دقیقه مطالعه
                      </span>
                      <span className="flex items-center gap-1 text-[11px] text-gray-500 sm:text-xs">
                        <Eye size={12} aria-hidden="true" />
                        {(featured.viewCount || 0).toLocaleString('fa-IR')} بازدید
                      </span>
                    </div>

                    <h2 className="mb-2 text-lg font-black leading-snug text-gray-900 transition group-hover:text-teal-700 sm:text-2xl lg:text-3xl">
                      {featured.title}
                    </h2>

                    {featured.excerpt && (
                      <p className="line-clamp-3 text-sm leading-7 text-gray-600 sm:text-base sm:leading-8">
                        {featured.excerpt}
                      </p>
                    )}

                    <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-gray-50 pt-4">
                      <div className="flex items-center gap-2.5">
                        <div className="h-9 w-9 flex-shrink-0 overflow-hidden rounded-xl bg-gray-100">
                          {featured.author?.profileImageUrl ? (
                            <img
                              src={featured.author.profileImageUrl}
                              alt={authorName(featured.author)}
                              className="h-full w-full object-cover"
                              loading="lazy"
                            />
                          ) : (
                            <div className="flex h-full w-full items-center justify-center text-sm font-black text-teal-600">
                              {authorName(featured.author)[0] || 'س'}
                            </div>
                          )}
                        </div>
                        <div>
                          <p className="text-xs font-bold leading-tight text-gray-900">{authorName(featured.author)}</p>
                          <p className="text-[11px] leading-tight text-gray-500">{formatDate(featured.publishedAt)}</p>
                        </div>
                      </div>
                      <span className="inline-flex items-center gap-1 text-sm font-bold text-teal-600 transition group-hover:text-teal-700">
                        مطالعه مقاله
                        <ArrowLeft size={16} aria-hidden="true" />
                      </span>
                    </div>
                  </div>
                </Link>
              )}

              {restArticles.length > 0 && (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-5 lg:grid-cols-3">
                  {restArticles.map((article) => (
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
                          <div className="h-full w-full bg-gradient-to-br from-gray-100 to-gray-50" />
                        )}
                        <div className="absolute right-2.5 top-2.5 flex flex-wrap gap-1.5">
                          {article.isMedicalContent && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-teal-600 px-2 py-0.5 text-[10px] font-bold text-white shadow-sm">
                              <ShieldCheck size={10} aria-hidden="true" />
                              پزشکی
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-1 flex-col p-4 sm:p-5">
                        <div className="mb-2.5 flex flex-wrap items-center gap-2">
                          <span className="text-[11px] font-bold text-teal-600">
                            {article.category?.name || category.name}
                          </span>
                          <span className="flex items-center gap-1 text-[11px] text-gray-400">
                            <Clock size={11} aria-hidden="true" />
                            {readTime(article)} دقیقه
                          </span>
                        </div>

                        <h3 className="mb-2 line-clamp-2 text-base font-black leading-snug text-gray-900 transition group-hover:text-teal-700">
                          {article.title}
                        </h3>

                        {article.excerpt && (
                          <p className="mb-4 line-clamp-3 flex-1 text-sm leading-7 text-gray-600">
                            {article.excerpt}
                          </p>
                        )}

                        <div className="mt-auto flex items-center justify-between border-t border-gray-50 pt-3.5">
                          <span className="text-[11px] text-gray-500">{formatDate(article.publishedAt)}</span>
                          <span className="inline-flex items-center gap-1 text-xs font-bold text-teal-600 transition group-hover:text-teal-700">
                            مطالعه
                            <ArrowLeft size={13} aria-hidden="true" />
                          </span>
                        </div>
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </section>
          )}

          {/* FINAL CTA */}
          <section className="mt-12 sm:mt-16">
            <div className="relative overflow-hidden rounded-3xl bg-gradient-to-l from-teal-700 via-teal-600 to-emerald-600 shadow-xl shadow-teal-600/20">
              <div
                className="absolute inset-0 opacity-20"
                aria-hidden="true"
                style={{
                  backgroundImage:
                    'radial-gradient(circle at 90% 10%, rgba(255,255,255,0.8) 0%, transparent 45%), radial-gradient(circle at 10% 90%, rgba(255,255,255,0.6) 0%, transparent 45%)',
                }}
              />
              <div className="relative grid grid-cols-1 items-center gap-6 p-6 sm:p-9 lg:grid-cols-12">
                <div className="lg:col-span-8">
                  <h2 className="mb-2 text-xl font-black leading-tight text-white sm:text-2xl lg:text-3xl">
                    نیاز به مراقبت تخصصی در منزل دارید؟
                  </h2>
                  <p className="text-sm leading-7 text-teal-50/90 sm:text-base sm:leading-8">
                    کارشناسان پرستاری سالمندیار ۲۴ ساعته آماده پاسخگویی و اعزام پرستار به منزل شما هستند.
                  </p>
                </div>
                <div className="flex flex-wrap gap-3 lg:col-span-4 lg:justify-end">
                  <Link
                    href="/guest-request"
                    className="inline-flex min-h-11 items-center justify-center gap-2 rounded-2xl bg-white px-6 font-black text-teal-700 transition-all duration-300 hover:-translate-y-0.5 hover:shadow-2xl"
                  >
                    درخواست خدمات
                    <ArrowLeft size={18} aria-hidden="true" />
                  </Link>
                  <a
                    href="tel:09128718237"
                    className="inline-flex min-h-11 items-center justify-center gap-2 rounded-2xl border border-white/25 bg-white/10 px-6 font-black text-white backdrop-blur-sm transition hover:bg-white/20"
                  >
                    <Phone size={16} aria-hidden="true" />
                    ۰۹۱۲۸۷۱۸۲۳۷
                  </a>
                </div>
              </div>
            </div>
          </section>

          <div className="mt-6 flex justify-center sm:hidden">
            <SmartBackLink href="/articles" label="بازگشت به مجله سلامت" />
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
