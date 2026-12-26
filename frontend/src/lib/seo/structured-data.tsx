import type {
  Article,
  ServiceSeoProfile,
  FAQItem,
  Disease,
  City,
  Author,
  ContentCategory,
} from '@/lib/types/content';

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'https://salmandyarapp.ir';

function toJsonLd(data: unknown): string {
  // خنثی‌سازی کاراکتر `<` تا محتوای CMS (مثل پاسخ سوالات متداول) نتواند
  // از تگ <script type="application/ld+json"> خارج شود و XSS ایجاد کند.
  return JSON.stringify(data).replace(/</g, '\\u003c');
}

function formatDate(dateStr?: string) {
  if (!dateStr) return undefined;
  try {
    return new Date(dateStr).toISOString();
  } catch {
    return undefined;
  }
}

/**
 * داده ساختاریافته (JSON-LD) را مستقیماً در HTML اولیهٔ سرور رندر می‌کند.
 * برخلاف روش قبلی (next/script با strategy="afterInteractive")، این اسکریپت‌ها
 * وابسته به اجرای JavaScript سمت کلاینت نیستند و خزنده‌های گوگل و موتورهای
 * هوش مصنوعی آن‌ها را در همان پاسخ اولیه مشاهده می‌کنند (فاز ۵ و ۱۱ سئو).
 */
function JsonLd({ id, data }: { id: string; data: unknown }) {
  return (
    <script
      id={id}
      type="application/ld+json"
      // eslint-disable-next-line react/no-danger
      dangerouslySetInnerHTML={{ __html: toJsonLd(data) }}
    />
  );
}

export function OrganizationSchema() {
  const data = {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: 'سالمندیار | پلتفرم پرستاری و مراقبت در منزل',
    legalName: 'سالمندیار',
    url: SITE_URL,
    logo: `${SITE_URL}/icons/salmandyar-logo.png`,
    description: 'پلتفرم جامع خدمات پرستاری و مراقبت در منزل با کادر پرستاری حرفه‌ای و دارای مجوز',
    foundingDate: '2023',
    contactPoint: [
      {
        '@type': 'ContactPoint',
        telephone: '+98-912-8718237',
        contactType: 'customer support',
        availableLanguage: ['Persian'],
        areaServed: 'IR',
      },
    ],
    address: {
      '@type': 'PostalAddress',
      addressCountry: 'IR',
      addressLocality: 'تهران',
      streetAddress: 'خیابان ولیعصر',
    },
    sameAs: [
      'https://instagram.com/salmandyar',
      'https://linkedin.com/company/salmandyar',
      'https://twitter.com/salmandyar',
    ],
  };
  return <JsonLd id="schema-organization" data={data} />;
}

export function ArticleSchema({ article }: { article: Article }) {
  const data: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': article.isMedicalContent ? 'MedicalWebPage' : 'Article',
    headline: article.title,
    description: article.excerpt || article.shortAnswer || article.metaDescription,
    image: article.featuredImageUrl ? [article.featuredImageUrl] : undefined,
    datePublished: formatDate(article.publishedAt),
    dateModified: formatDate(article.lastUpdatedAt || article.publishedAt),
    wordCount: article.content?.length ? Math.ceil(article.content.length / 6) : undefined,
    keywords: [
      article.primaryKeyword,
      ...(article.secondaryKeywords || []),
    ].filter(Boolean).join(', '),
  };

  if (article.author) {
    data.author = {
      '@type': 'Person',
      name: article.author.fullName,
      jobTitle: article.author.title,
      knowsAbout: article.author.specialization,
      hasCredential: article.author.medicalLicenseNumber ? article.author.medicalLicenseNumber : undefined,
      url: article.author.slug ? `${SITE_URL}/authors/${article.author.slug}` : undefined,
      image: article.author.profileImageUrl,
    };
  }

  if (article.medicalReviews && article.medicalReviews.length > 0) {
    const review = article.medicalReviews.find(r => r.approved);
    if (review && review.reviewer) {
      data.medicalReview = {
        '@type': 'MedicalGuideline',
        author: {
          '@type': 'Organization' as const,
          name: 'تیم پزشکی سالمندیار',
        },
        reviewer: {
          '@type': 'Person' as const,
          name: review.reviewer.fullName,
          jobTitle: review.reviewer.title,
        },
        dateReviewed: formatDate(review.reviewedAt),
      };
      data.reviewedBy = {
        '@type': 'Organization',
        name: 'تیم پزشکی سالمندیار',
      };
    }
  }

  if (article.sources && article.sources.length > 0) {
    data.citation = article.sources.map(s => ({
      '@type': 'CreativeWork',
      headline: s.title,
      url: s.url,
      publisher: s.publisher ? { '@type': 'Organization', name: s.publisher } : undefined,
      datePublished: s.publicationYear ? String(s.publicationYear) : undefined,
    }));
  }

  if (article.isFeatured) {
    data.mainEntityOfPage = true;
  }

  return <JsonLd id={`schema-article-${article.id}`} data={data} />;
}

export function FAQSchema({ faqs, pageUrl }: { faqs: FAQItem[]; pageUrl?: string }) {
  if (!faqs || faqs.length === 0) return null;
  const data = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faqs.map(faq => ({
      '@type': 'Question',
      name: faq.question,
      acceptedAnswer: {
        '@type': 'Answer',
        text: faq.answer,
      },
    })),
  };
  return <JsonLd id={`schema-faq-${pageUrl ? `${pageUrl}` : 'gen'}`} data={data} />;
}

export function ServiceSchema({ service, faqs }: { service: ServiceSeoProfile; faqs?: FAQItem[] }) {
  const has24Hour = (service.coverageAreas || []).some(c => c.has24HourService);
  const data: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'Service',
    name: service.serviceDefinition?.title,
    serviceType: service.serviceDefinition?.title,
    description: service.longDescription || service.metaDescription,
    provider: {
      '@type': 'LocalBusiness',
      name: 'سالمندیار',
      image: `${SITE_URL}/opengraph-image.svg`,
      url: SITE_URL,
      priceRange: service.startingPrice ? `${service.startingPrice.toLocaleString('fa-IR')} تومان` : undefined,
      openingHours: has24Hour ? 'Mo-Su 00:00-24:00' : undefined,
      address: {
        '@type': 'PostalAddress',
        addressCountry: 'IR',
        addressLocality: 'تهران',
      },
      telephone: '+98-912-8718237',
    },
    areaServed: (service.coverageAreas || []).map(c => ({
      '@type': 'City',
      name: c.areaName || c.district,
    })),
    url: `${SITE_URL}/services/${service.slug}`,
  };

  if (service.startingPrice || service.priceRangeText) {
    data.offers = {
      '@type': 'Offer',
      priceCurrency: 'IRR',
      price: service.startingPrice ? String(service.startingPrice) : undefined,
      availability: 'https://schema.org/InStock',
      itemCondition: 'https://schema.org/NewCondition',
    };
  }

  return (
    <>
      <JsonLd id={`schema-service-${service.id}`} data={data} />
      {faqs && faqs.length > 0 && <FAQSchema faqs={faqs} pageUrl={`/services/${service.slug}`} />}
    </>
  );
}

/**
 * Structured Data اختصاصی لندینگ «تزریقات در مناطق چهارگانه تهران».
 * از Review و AggregateRating جعلی استفاده نمی‌شود.
 */
export function TehranInjectionAreasServiceSchema({
  faqs,
  pagePath,
}: {
  faqs?: FAQItem[];
  pagePath: string;
}) {
  const data: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'Service',
    name: 'تزریقات در منزل در مناطق تهران',
    serviceType: 'تزریقات در منزل',
    description:
      'ثبت درخواست خدمات تزریقات در منزل در شمال، جنوب، شرق و غرب تهران؛ هماهنگی اعزام پرستار توسط سالمندیار.',
    provider: {
      '@type': 'LocalBusiness',
      name: 'سالمندیار',
      image: `${SITE_URL}/opengraph-image.svg`,
      url: SITE_URL,
      address: {
        '@type': 'PostalAddress',
        addressCountry: 'IR',
        addressLocality: 'تهران',
      },
      telephone: '+98-912-8718237',
    },
    areaServed: {
      '@type': 'City',
      name: 'تهران',
    },
    url: `${SITE_URL}${pagePath}`,
  };

  return (
    <>
      <JsonLd id="schema-tehran-injection-service" data={data} />
      {faqs && faqs.length > 0 && <FAQSchema faqs={faqs} pageUrl={pagePath} />}
    </>
  );
}

export function DiseaseSchema({ disease }: { disease: Disease }) {
  const symptoms = disease.symptoms ?? [];
  const causes = disease.causes ?? [];
  const riskFactors = disease.riskFactors ?? [];
  const treatment = disease.treatment ?? [];
  const diagnosis = disease.diagnosis ?? [];
  const prevention = disease.prevention ?? [];
  const data: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'MedicalCondition',
    name: disease.name,
    alternateName: disease.icd10Code,
    code: disease.icd10Code ? {
      '@type': 'MedicalCode',
      code: disease.icd10Code,
      codingSystem: 'ICD-10',
    } : undefined,
    description: disease.definition,
    symptomsAndSigns: symptoms.length ? symptoms.map(s => ({
      '@type': 'MedicalSignOrSymptom',
      name: s,
    })) : undefined,
    cause: causes.length ? causes.map(c => ({
      '@type': 'MedicalCause',
      name: c,
    })) : undefined,
    riskFactor: riskFactors.length ? riskFactors.map(r => ({
      '@type': 'MedicalRiskFactor',
      name: r,
    })) : undefined,
    possibleTreatment: treatment.length ? treatment.map(t => ({
      '@type': 'MedicalTherapy',
      name: t,
    })) : undefined,
    typicalTest: diagnosis.length ? diagnosis.map(d => ({
      '@type': 'MedicalTest',
      name: d,
    })) : undefined,
    primaryPrevention: prevention.length ? prevention.map(p => ({
      '@type': 'MedicalTherapy',
      name: p,
    })) : undefined,
    url: `${SITE_URL}/diseases/${disease.slug}`,
  };

  if (disease.medicalReviewer) {
    data.reviewedBy = {
      '@type': 'Organization',
      name: 'تیم پزشکی سالمندیار',
      medicalExpert: disease.medicalReviewer.fullName,
    };
  }

  return <JsonLd id={`schema-disease-${disease.id}`} data={data} />;
}

export function LocalBusinessSchema({ city }: { city: City }) {
  const data = {
    '@context': 'https://schema.org',
    '@type': 'LocalBusiness',
    name: `سالمندیار ${city.name}`,
    image: city.coverImageUrl || `${SITE_URL}/opengraph-image.svg`,
    url: `${SITE_URL}/cities/${city.slug}`,
    telephone: city.phoneNumber || '+98-912-8718237',
    priceRange: 'متوسط',
    address: {
      '@type': 'PostalAddress',
      addressCountry: 'IR',
      addressRegion: city.province,
      addressLocality: city.name,
    },
    geo: (city.latitude && city.longitude) ? {
      '@type': 'GeoCoordinates',
      latitude: city.latitude,
      longitude: city.longitude,
    } : undefined,
    areaServed: (city.coveredAreas || []).length ? city.coveredAreas : undefined,
  };
  return <JsonLd id={`schema-localbusiness-${city.id}`} data={data} />;
}

export function BreadcrumbSchema({ items }: { items: { name: string; item: string }[] }) {
  const data = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((it, idx) => ({
      '@type': 'ListItem',
      position: idx + 1,
      name: it.name,
      item: `${SITE_URL}${it.item}`,
    })),
  };
  return <JsonLd id={`schema-breadcrumb-${items.length}-${items[items.length - 1]?.item || ''}`} data={data} />;
}

export function AuthorSchema({ author }: { author: Author }) {
  const data: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': author.isMedicalReviewer ? 'Physician' : 'Person',
    name: author.fullName,
    givenName: author.firstName,
    familyName: author.lastName,
    honorificPrefix: author.title,
    jobTitle: author.title,
    knowsAbout: author.specialization,
    hasCredential: author.medicalLicenseNumber,
    image: author.profileImageUrl,
    description: `${author.title} ${author.fullName}، متخصص در حوزه ${author.specialization} با بیش از ${author.yearsOfExperience || 0} سال تجربه کاری`,
    url: `${SITE_URL}/authors/${author.slug}`,
    worksFor: {
      '@type': 'Organization',
      name: 'سالمندیار',
    },
  };
  return <JsonLd id={`schema-author-${author.id}`} data={data} />;
}

/**
 * داده ساختاریافتهٔ سایت (WebSite). این اسکیما یک‌بار در Root Layout رندر می‌شود
 * و شامل نام، نشانی و زبان محتوای سایت است (فاز ۱۱ سئو).
 */
export function WebSiteSchema() {
  const data = {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: 'سالمندیار',
    alternateName: 'پلتفرم پرستاری و مراقبت در منزل سالمندیار',
    url: SITE_URL,
    inLanguage: 'fa-IR',
    description: 'ارائه خدمات پرستاری در منزل، پانسمان، تزریقات، مراقبت سالمند و ICU در منزل توسط پرستاران دارای مجوز',
    publisher: {
      '@type': 'Organization',
      name: 'سالمندیار',
      url: SITE_URL,
    },
  };
  return <JsonLd id="schema-website" data={data} />;
}

export interface DrugCalcSchemaItem {
  slug: string;
  persianName: string;
  englishName: string;
  genericName?: string;
  category: string;
  seoDescription: string;
  pagePath: string;
  units: string[];
  faqs: { question: string; answer: string }[];
}

export function DrugCalculatorsCollectionSchema({ items, pagePath }: { items: DrugCalcSchemaItem[]; pagePath: string }) {
  if (!items || items.length === 0) return null;

  const allFaqs = items.flatMap(it => it.faqs.map(f => ({ question: f.question, answer: f.answer })));

  const faqData = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: allFaqs.map(f => ({
      '@type': 'Question',
      name: f.question,
      acceptedAnswer: { '@type': 'Answer', text: f.answer },
    })),
  };

  const collectionSchema = {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: 'ماشین حساب محاسبات دارویی | ۱۳ ابزار پرستاری ICU',
    description: 'مجموعه‌ای جامع از ماشین‌حساب‌های دارویی شامل دوپامین، هپارین، اپی نفرین، نیتروگلیسیرین، آمیودارون، فنتانیل، میدازولام، اکتریوتاید، قطره سرم، داروهای درصدی، مبدل واحد و ماشین حساب عمومی.',
    url: `${SITE_URL}${pagePath}`,
    hasPart: items.map(it => ({
      '@type': 'MedicalWebPage' as const,
      name: it.seoDescription.includes('محاسبه') ? it.persianName : `محاسبه ${it.persianName}`,
      description: it.seoDescription,
      url: `${SITE_URL}${pagePath}#${it.slug}`,
      specialty: it.category,
      mainEntity: {
        '@type': 'Drug' as const,
        name: it.persianName,
        alternateName: it.englishName,
        genericName: it.genericName,
        drugClass: it.category,
        availableStrength: it.units,
      },
    })),
  };

  const medicalOrgSchema = {
    '@context': 'https://schema.org',
    '@type': 'MedicalOrganization',
    name: 'سالمندیار | تیم پزشکی و پرستاری',
    description: 'تیم پرستاری و پزشکی سالمندیار، تهیه‌کننده محتوای تأیید شده پزشکی و ابزارهای محاسبات دارویی.',
    url: SITE_URL,
    medicalSpecialty: ['Nursing', 'Critical Care Medicine', 'Emergency Medicine'],
  };

  return (
    <>
      <JsonLd id="schema-drug-faq-collection" data={faqData} />
      <JsonLd id="schema-drug-calc-collection" data={collectionSchema} />
      <JsonLd id="schema-drug-medorg" data={medicalOrgSchema} />
    </>
  );
}

export interface ItemListEntry {
  name: string;
  url: string;
  description?: string;
}

/**
 * داده ساختاریافتهٔ عمومی برای صفحات فهرست (CollectionPage + ItemList).
 * در صفحاتی استفاده می‌شود که فهرست خدمات/بیماری/راهنما/ابزار/شهر/مقاله را نمایش می‌دهند
 * و پیش از این هیچ اسکیمایی نداشتند (فاز ۱۱ سئو و ایندکس بهتر در موتورهای هوش مصنوعی).
 */
export function ItemListSchema({
  id,
  name,
  description,
  pagePath,
  items,
  itemType = 'Thing',
}: {
  id: string;
  name: string;
  description?: string;
  pagePath: string;
  items: ItemListEntry[];
  itemType?: string;
}) {
  if (!items || items.length === 0) return null;
  const absolute = (u: string) => (u.startsWith('http') ? u : `${SITE_URL}${u}`);
  const data = {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name,
    description,
    url: absolute(pagePath),
    inLanguage: 'fa-IR',
    isPartOf: {
      '@type': 'WebSite',
      name: 'سالمندیار',
      url: SITE_URL,
    },
    mainEntity: {
      '@type': 'ItemList',
      numberOfItems: items.length,
      itemListElement: items.map((it, idx) => ({
        '@type': 'ListItem',
        position: idx + 1,
        name: it.name,
        url: absolute(it.url),
        item: {
          '@type': itemType,
          name: it.name,
          description: it.description,
          url: absolute(it.url),
        },
      })),
    },
  };
  return <JsonLd id={id} data={data} />;
}

export function CollectionPageSchema({
  category,
  articles,
  description,
  pagePath,
}: {
  category: ContentCategory;
  articles: Article[];
  description?: string;
  pagePath: string;
}) {
  const data: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: category.metaTitle || `مقالات ${category.name} | سالمندیار`,
    description:
      description || category.metaDescription || `مجموعه‌ای جامع از مقالات تخصصی درباره ${category.name} در مجله سلامت سالمندیار`,
    url: `${SITE_URL}${pagePath}`,
    inLanguage: 'fa-IR',
    isPartOf: {
      '@type': 'WebSite',
      name: 'مجله سلامت سالمندیار',
      url: `${SITE_URL}/articles`,
    },
    creator: {
      '@type': 'Organization',
      name: 'سالمندیار',
    },
  };

  if (articles.length > 0) {
    data.hasPart = articles.slice(0, 10).map(article => ({
      '@type': article.isMedicalContent ? 'MedicalWebPage' : 'Article',
      headline: article.title,
      description: article.excerpt || article.shortAnswer,
      url: `${SITE_URL}/articles/${article.slug}`,
      image: article.featuredImageUrl ? [article.featuredImageUrl] : undefined,
      datePublished: formatDate(article.publishedAt),
      dateModified: formatDate(article.lastUpdatedAt || article.publishedAt),
      author: article.author
        ? {
            '@type': 'Person',
            name: article.author.fullName,
          }
        : undefined,
      about: category.name,
    }));
    data.numberOfItems = articles.length;
  }

  return <JsonLd id={`schema-collectionpage-cat-${category.id}`} data={data} />;
}

export function CategoryFAQSchema({
  faqs,
  categorySlug,
  pagePath,
}: {
  faqs: FAQItem[];
  categorySlug: string;
  pagePath: string;
}) {
  if (!faqs || faqs.length === 0) return null;
  const data = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faqs.map(faq => ({
      '@type': 'Question',
      name: faq.question,
      acceptedAnswer: {
        '@type': 'Answer',
        text: faq.answer,
      },
    })),
    mainEntityOfPage: {
      '@type': 'WebPage',
      url: `${SITE_URL}${pagePath}`,
    },
  };
  return <JsonLd id={`schema-faq-category-${categorySlug}`} data={data} />;
}
