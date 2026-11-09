import type { Metadata } from 'next';
import Navbar from '@/components/landing/Navbar';
import Footer from '@/components/landing/Footer';
import Breadcrumb from '@/components/seo/Breadcrumb';
import { OrganizationSchema, TehranInjectionAreasServiceSchema } from '@/lib/seo/structured-data';
import { getFeaturedArticles, getServiceLandingBySlug, listArticles } from '@/lib/content-api';
import type { Article, FAQItem, ServiceSeoSection } from '@/lib/types/content';
import { TEHRAN_INJECTION_FAQS } from '@/lib/data/tehran-injection-areas';
import TehranInjectionLanding from '@/components/services/tehran-injection/TehranInjectionLanding';

const PAGE_PATH = '/services/tehran-injection-areas';

export const revalidate = 0;

export const metadata: Metadata = {
  title: 'تزریقات در شمال، جنوب، شرق و غرب تهران',
  description:
    'برای تزریقات در منزل تهران، منطقه خود را انتخاب کنید. خدمات پرستاری تزریقات در شمال، جنوب، شرق و غرب تهران؛ ثبت درخواست آنلاین و هماهنگی اعزام توسط سالمندیار.',
  keywords: [
    'تزریقات در شمال تهران',
    'تزریقات در جنوب تهران',
    'تزریقات در شرق تهران',
    'تزریقات در غرب تهران',
    'پرستار تزریقات تهران',
    'تزریق آمپول در منزل تهران',
    'سرم‌تراپی در منزل تهران',
  ],
  alternates: {
    canonical: PAGE_PATH,
  },
  openGraph: {
    title: 'تزریقات در شمال، جنوب، شرق و غرب تهران | سالمندیار',
    description:
      'منطقه خود را انتخاب کنید و درخواست پرستار تزریقات در منزل را در شمال، جنوب، شرق یا غرب تهران ثبت کنید.',
    type: 'website',
    url: PAGE_PATH,
  },
  twitter: {
    card: 'summary_large_image',
    title: 'تزریقات در شمال، جنوب، شرق و غرب تهران | سالمندیار',
    description:
      'ثبت درخواست تزریقات در منزل در مناطق چهارگانه تهران با هماهنگی اعزام پرستار توسط سالمندیار.',
  },
};

async function loadRelatedArticles(): Promise<Article[]> {
  const [linked, featured] = await Promise.all([
    listArticles({ serviceLanding: 'injection-at-home', pageSize: 6 }),
    getFeaturedArticles(6),
  ]);

  const articles: Article[] = [...(linked?.items ?? [])];
  if (articles.length < 3) {
    (featured ?? []).forEach((item) => {
      if (articles.length < 3 && !articles.some((a) => a.id === item.id)) {
        articles.push(item);
      }
    });
  }
  return articles.slice(0, 6);
}

export default async function TehranInjectionAreasPage() {
  const [articles, landing] = await Promise.all([
    loadRelatedArticles(),
    getServiceLandingBySlug('tehran-injection-areas'),
  ]);

  const extraSeoSections: ServiceSeoSection[] = (landing?.seoSections ?? []).filter(
    (s) => s.heading?.trim() || s.content?.trim()
  );
  const extraFaqs: FAQItem[] = (landing?.faqs ?? []).filter((f) => f.question?.trim());
  const schemaFaqs: FAQItem[] = [...TEHRAN_INJECTION_FAQS, ...extraFaqs];

  return (
    <div className="min-h-screen bg-white text-slate-900">
      <OrganizationSchema />
      <TehranInjectionAreasServiceSchema faqs={schemaFaqs} pagePath={PAGE_PATH} />
      <Navbar />

      <main>
        <div className="container mx-auto px-4 pt-28 sm:px-6 lg:px-8">
          <Breadcrumb
            items={[
              { name: 'خدمات پرستاری', href: '/services' },
              { name: 'تزریقات در مناطق تهران', href: PAGE_PATH },
            ]}
          />
        </div>
        <TehranInjectionLanding articles={articles} seoSections={extraSeoSections} faqs={extraFaqs} />
      </main>

      <Footer />
    </div>
  );
}
