import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import {
  Phone, CheckCircle2, ShieldCheck, Clock, BadgePercent, ClipboardCheck, RefreshCw,
  HeartHandshake, HandHeart, ChevronDown, MapPin, Sparkles, Award, BookOpen,
} from 'lucide-react';
import Navbar from '@/components/landing/Navbar';
import Footer from '@/components/landing/Footer';
import Breadcrumb from '@/components/seo/Breadcrumb';
import { FAQSchema, OrganizationSchema } from '@/lib/seo/structured-data';
import { getSitePageBySlug, listServicesWithSeo } from '@/lib/content-api';
import { resolveApiUrl } from '@/lib/network';
import type { LucideIcon } from 'lucide-react';

export const revalidate = 0;

const ICON_NAME_MAP: Record<string, LucideIcon> = {
  ShieldCheck, Clock, BadgePercent, ClipboardCheck, RefreshCw, HeartHandshake,
  Sparkles, Award, MapPin, CheckCircle2,
};

const PHONE_DISPLAY = '۰۹۱۲۸۷۱۸۲۳۷';
const PHONE_RAW = '09128718237';

export async function generateMetadata(): Promise<Metadata> {
  const page = await getSitePageBySlug('about');
  if (!page) return {};

  const title = page.metaTitle || 'درباره سالمندیار';
  const description = page.metaDescription || page.longDescription;

  return {
    title,
    description,
    keywords: [page.primaryKeyword || '', ...(page.secondaryKeywords || [])].filter(Boolean),
    alternates: { canonical: page.canonicalUrl || '/about' },
    openGraph: {
      title,
      description,
      type: 'website',
      url: '/about',
      images: page.ogImageUrl || page.heroImageUrl ? [page.ogImageUrl || page.heroImageUrl!] : undefined,
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: page.twitterImageUrl || page.heroImageUrl ? [page.twitterImageUrl || page.heroImageUrl!] : undefined,
    },
  };
}

export default async function AboutPage() {
  const [page, allServices] = await Promise.all([
    getSitePageBySlug('about'),
    listServicesWithSeo(),
  ]);

  if (!page) notFound();

  const sections = [...(page.seoSections || [])].sort((a, b) => a.displayOrder - b.displayOrder);
  const values = [...(page.benefits || [])].sort((a, b) => a.displayOrder - b.displayOrder);
  const faqs = [...(page.faqs || [])].sort((a, b) => a.displayOrder - b.displayOrder);

  const relatedSlugs = page.relatedServicesSlugs || [];
  const relatedServices = (allServices || [])
    .filter((s) => relatedSlugs.includes(s.slug))
    .slice(0, 3);

  const phoneHref = `tel:${PHONE_RAW}`;
  const ctaHref = page.primaryCtaLink || '/guest-request';
  const ctaText = page.primaryCtaText || 'درخواست مشاوره رایگان';

  return (
    <div className="min-h-screen bg-white text-slate-900">
      <OrganizationSchema />
      {faqs.length > 0 && <FAQSchema faqs={faqs} pageUrl="/about" />}
      <Navbar />

      <main>
        {/* Hero */}
        <section className="relative overflow-hidden bg-gradient-to-br from-teal-50 via-white to-blue-50/50 pt-32 pb-16">
          <div className="pointer-events-none absolute top-0 right-0 h-[500px] w-[500px] rounded-full bg-teal-200/20 blur-3xl" />
          <div className="pointer-events-none absolute bottom-0 left-0 h-[400px] w-[400px] rounded-full bg-blue-200/20 blur-3xl" />
          <div className="container relative mx-auto px-4 sm:px-6 lg:px-8">
            <Breadcrumb items={[{ name: 'درباره ما', href: '/about' }]} />

            <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12">
              <div className="lg:col-span-7">
                <span className="mb-5 inline-flex items-center gap-1.5 rounded-full bg-teal-600 px-3 py-1.5 text-xs font-bold text-white shadow-lg shadow-teal-600/20">
                  <Award size={14} />
                  {page.serviceDefinition?.title || 'درباره سالمندیار'}
                </span>

                <h1 className="mb-6 text-4xl font-black leading-[1.15] text-gray-900 sm:text-5xl lg:text-6xl">
                  مراقبت حرفه‌ای از سالمند،
                  <br />
                  <span className="bg-gradient-to-l from-teal-600 to-teal-400 bg-clip-text text-transparent">
                    در آرامش خانهٔ خودش
                  </span>
                </h1>

                <p className="mb-8 max-w-2xl text-lg leading-relaxed text-gray-600 sm:text-xl">
                  {page.longDescription}
                </p>

                <div className="flex flex-col flex-wrap gap-3 sm:flex-row">
                  <Link
                    href={ctaHref}
                    className="inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-l from-teal-600 to-teal-700 px-8 py-4 text-lg font-black text-white shadow-xl shadow-teal-600/25 transition-all hover:scale-[1.02] hover:shadow-2xl"
                  >
                    <HandHeart size={20} />
                    {ctaText}
                  </Link>
                  <a
                    href={phoneHref}
                    className="inline-flex items-center justify-center gap-2 rounded-2xl border-2 border-teal-200 bg-white px-8 py-4 text-lg font-black text-teal-700 shadow-sm transition-all hover:border-teal-500 hover:bg-teal-50"
                  >
                    <Phone size={20} />
                    تماس فوری {PHONE_DISPLAY}
                  </a>
                </div>

                <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3 text-sm text-gray-500">
                  <span className="flex items-center gap-1.5">
                    <CheckCircle2 size={16} className="text-green-500" /> پرستاران دارای مجوز وزارت بهداشت
                  </span>
                  <span className="flex items-center gap-1.5">
                    <CheckCircle2 size={16} className="text-green-500" /> پشتیبانی ۲۴ ساعته، ۷ روز هفته
                  </span>
                  <span className="flex items-center gap-1.5">
                    <CheckCircle2 size={16} className="text-green-500" /> پوشش تهران، کرج و مناطق اطراف
                  </span>
                </div>
              </div>

              <div className="lg:col-span-5">
                <div className="relative aspect-[4/3] overflow-hidden rounded-3xl border border-white bg-gradient-to-br from-teal-100 to-blue-100 shadow-2xl">
                  {page.heroImageUrl && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={resolveApiUrl(page.heroImageUrl)}
                      alt={page.serviceDefinition?.title || 'درباره سالمندیار'}
                      className="h-full w-full object-cover"
                    />
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-teal-900/40 via-transparent to-transparent" />
                </div>
              </div>
            </div>
          </div>
        </section>

        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          {/* تعهدات و ارزش‌ها */}
          {values.length > 0 && (
            <section className="border-t border-gray-100 py-16">
              <SectionHeader eyebrow="تعهدات ما" title="سالمندیار چه چیزی را تضمین می‌کند؟" />
              <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
                {values.map((v, idx) => {
                  const IconComp = v.iconName ? ICON_NAME_MAP[v.iconName] : undefined;
                  return (
                    <div
                      key={idx}
                      className="group rounded-3xl border border-gray-100 bg-gradient-to-br from-white to-gray-50/50 p-6 transition-all hover:border-teal-100 hover:shadow-xl"
                    >
                      <div
                        className={`mb-4 flex h-14 w-14 items-center justify-center rounded-2xl shadow-lg ${
                          v.colorClass || 'bg-gradient-to-br from-teal-100 to-teal-50 text-teal-600'
                        }`}
                      >
                        {IconComp ? <IconComp size={26} /> : <Sparkles size={26} className="text-teal-500" />}
                      </div>
                      <h3 className="mb-2 text-lg font-black text-gray-900 transition group-hover:text-teal-700">
                        {v.title}
                      </h3>
                      {v.description && (
                        <p className="text-sm leading-relaxed text-gray-600">{v.description}</p>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* بخش‌های محتوایی */}
          {sections.length > 0 && (
            <section className="border-t border-gray-100 py-16">
              <SectionHeader eyebrow="معرفی سالمندیار" title="داستان، مأموریت و شیوهٔ کار ما" />
              <div className="mx-auto max-w-4xl space-y-6">
                {sections.map((sec, idx) => (
                  <article
                    key={idx}
                    className="group relative overflow-hidden rounded-[2rem] border border-gray-100 bg-white p-7 shadow-[0_10px_40px_-15px_rgba(15,23,42,0.08)] transition-all duration-500 hover:border-teal-100 hover:shadow-[0_20px_60px_-15px_rgba(20,184,166,0.18)] sm:p-9 lg:p-10"
                  >
                    <div className="pointer-events-none absolute top-0 right-0 h-52 w-52 -translate-y-1/3 translate-x-1/4 rounded-full bg-gradient-to-br from-teal-50 to-slate-50 opacity-60 blur-2xl transition-opacity duration-500 group-hover:opacity-100" />
                    <div className="relative">
                      <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-teal-100/60 bg-gradient-to-r from-teal-50 to-emerald-50 px-3 py-1 text-[10px] font-black tracking-wider text-teal-700 sm:text-xs">
                        <span className="flex h-5 w-5 items-center justify-center rounded-lg bg-gradient-to-br from-teal-500 to-emerald-500 text-[10px] text-white shadow-md shadow-teal-500/20">
                          {String(idx + 1).padStart(2, '۰').replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[+d])}
                        </span>
                        بخش {idx + 1} از {sections.length}
                      </div>

                      <h2 className="mb-6 flex items-start gap-3 text-2xl font-black leading-[1.25] text-gray-900 sm:gap-4 sm:text-3xl">
                        <span className="mt-2 h-10 w-1.5 flex-shrink-0 rounded-full bg-gradient-to-b from-teal-600 via-teal-500 to-emerald-500 shadow-md shadow-teal-500/30 sm:w-2" />
                        {sec.heading}
                      </h2>

                      <p className="whitespace-pre-line text-justify text-[15px] leading-[2.2] text-gray-700 sm:text-[17px] sm:leading-[2.35]">
                        {sec.content}
                      </p>
                    </div>
                  </article>
                ))}
              </div>
            </section>
          )}

          {/* خدمات مرتبط */}
          {relatedServices.length > 0 && (
            <section className="border-t border-gray-100 py-16">
              <SectionHeader eyebrow="خدمات ما" title="خدماتی که در سالمندیار ارائه می‌شود" />
              <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
                {relatedServices.map((s) => (
                  <Link
                    key={s.slug}
                    href={`/services/${s.slug}`}
                    className="group rounded-3xl border border-gray-100 bg-white p-6 transition-all hover:border-teal-100 hover:shadow-xl"
                  >
                    <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-teal-100 to-teal-50 text-teal-600">
                      <BookOpen size={22} />
                    </div>
                    <h3 className="mb-2 text-lg font-black leading-snug text-gray-900 transition group-hover:text-teal-700">
                      {s.serviceDefinition?.title || s.metaTitle || s.slug}
                    </h3>
                    {s.longDescription && (
                      <p className="line-clamp-2 text-sm leading-relaxed text-gray-600">
                        {s.longDescription}
                      </p>
                    )}
                    <span className="mt-4 inline-block text-xs font-bold text-teal-600">مشاهدهٔ خدمت ←</span>
                  </Link>
                ))}
              </div>
            </section>
          )}

          {/* سوالات متداول */}
          {faqs.length > 0 && (
            <section className="border-t border-gray-100 py-16">
              <SectionHeader eyebrow="سوالات متداول" title="پرسش‌هایی که ممکن است داشته باشید" />
              <div className="mx-auto max-w-3xl space-y-3">
                {faqs.map((faq, idx) => (
                  <details
                    key={idx}
                    className="group overflow-hidden rounded-2xl border border-gray-100 bg-white transition-all hover:border-teal-200 open:border-teal-100 open:shadow-lg"
                  >
                    <summary className="flex cursor-pointer items-center justify-between gap-4 p-5 font-black text-gray-900 transition marker:content-[''] hover:bg-teal-50/30 sm:p-6">
                      <span className="flex items-start gap-3 leading-relaxed">
                        <span className="mt-0.5 flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-lg bg-teal-50 text-xs font-black text-teal-600">
                          {String(idx + 1).padStart(2, '۰').replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[+d])}
                        </span>
                        {faq.question}
                      </span>
                      <ChevronDown
                        size={20}
                        className="flex-shrink-0 text-gray-400 transition group-open:rotate-180 group-open:text-teal-500"
                      />
                    </summary>
                    <div className="border-t border-gray-100 px-5 pb-6 pt-4 leading-loose text-gray-700 sm:px-6 sm:pr-[52px]">
                      {faq.answer}
                    </div>
                  </details>
                ))}
              </div>
            </section>
          )}

          {/* فراخوان پایانی */}
          <section className="relative my-16 overflow-hidden rounded-[2.5rem] bg-gradient-to-br from-teal-600 via-teal-700 to-teal-800 p-10 text-white shadow-2xl sm:p-16">
            <div
              className="absolute inset-0 opacity-20"
              style={{
                backgroundImage:
                  'radial-gradient(circle at 20% 20%, white 0%, transparent 40%), radial-gradient(circle at 80% 80%, white 0%, transparent 40%)',
              }}
            />
            <div className="relative grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
              <div className="lg:col-span-7">
                <p className="mb-5 inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/15 px-3 py-1.5 text-xs font-bold text-white backdrop-blur">
                  <Clock size={13} />
                  مشاورهٔ اولیه رایگان • ۷ روز هفته
                </p>
                <h2 className="mb-5 text-3xl font-black leading-tight sm:text-4xl lg:text-5xl">
                  مطمئن نیستید کدام خدمت مناسب سالمند شماست؟
                </h2>
                <p className="mb-6 max-w-xl text-lg leading-relaxed text-teal-100">
                  کارشناسان سالمندیار ابتدا با شما گفتگو می‌کنند، نیاز سالمند را ارزیابی می‌کنند و سپس
                  مناسب‌ترین گزینه را پیشنهاد می‌دهند؛ بدون هیچ هزینه‌ای پیش از شروع خدمت.
                </p>
                <div className="flex flex-col flex-wrap gap-3 sm:flex-row">
                  <Link
                    href={ctaHref}
                    className="inline-flex items-center justify-center gap-2 rounded-2xl bg-white px-8 py-4 text-lg font-black text-teal-700 shadow-xl transition-all hover:scale-[1.02] hover:shadow-2xl"
                  >
                    <HandHeart size={20} />
                    {ctaText}
                  </Link>
                  <a
                    href={phoneHref}
                    className="inline-flex items-center justify-center gap-2 rounded-2xl border-2 border-teal-400/40 bg-teal-500/30 px-8 py-4 text-lg font-black text-white backdrop-blur transition-all hover:bg-teal-500/50"
                  >
                    <Phone size={20} />
                    مشاورهٔ رایگان تلفنی
                  </a>
                </div>
              </div>
              <div className="lg:col-span-5">
                <div className="rounded-3xl border border-white/20 bg-white/10 p-6 backdrop-blur-xl">
                  <p className="mb-5 flex items-center gap-2 text-xl font-black">
                    <ShieldCheck size={22} className="text-teal-200" />
                    اصول کاری سالمندیار
                  </p>
                  <ul className="space-y-3">
                    {[
                      'بررسی مدارک و پروانهٔ اشتغال مراقبان پیش از همکاری',
                      'شفافیت کامل هزینه‌ها پیش از شروع خدمت',
                      'گزارش‌دهی مستند از وضعیت سالمند به خانواده',
                      'امکان تعویض مراقب در صورت نارضایتی',
                      'احترام، حفظ حریم خصوصی و کرامت سالمند',
                    ].map((item) => (
                      <li key={item} className="flex items-start gap-2.5">
                        <CheckCircle2 size={18} className="mt-0.5 flex-shrink-0 text-teal-300" />
                        <span className="text-sm leading-relaxed text-white/95">{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          </section>
        </div>
      </main>
      <Footer />
    </div>
  );
}

function SectionHeader({ eyebrow, title }: { eyebrow?: string; title: string }) {
  return (
    <div className="mx-auto mb-10 max-w-2xl text-center">
      {eyebrow && (
        <p className="mb-3 inline-block rounded-full border border-teal-100 bg-teal-50 px-3 py-1.5 text-xs font-black uppercase tracking-wider text-teal-600">
          {eyebrow}
        </p>
      )}
      <h2 className="text-3xl font-black leading-tight text-gray-900 sm:text-4xl">{title}</h2>
    </div>
  );
}
