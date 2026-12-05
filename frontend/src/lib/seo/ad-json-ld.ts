import { AdCooperationType, AdSalaryUnit, AdType, type AdPublicListingDetailDto } from '@/types/ad';

/**
 * ساخت داده‌ی ساختاریافتهٔ (JSON-LD) اختصاصی هر آگهی.
 *
 * این توابع «خالص» هستند و فقط از فیلدهای واقعی همان آگهی استفاده می‌کنند؛
 * هیچ داده‌ی ساختگی (امتیاز، نظر، آدرس یا حقوق جعلی) تولید نمی‌شود تا
 * اطلاعات ساختاریافته دقیقاً با محتوای قابل‌مشاهدهٔ صفحه مطابقت داشته باشد.
 */

export interface JsonLdObject {
  '@context': 'https://schema.org';
  [key: string]: unknown;
}

export interface BreadcrumbEntry {
  name: string;
  item: string;
}

export function buildBreadcrumbList(items: BreadcrumbEntry[]): JsonLdObject {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((entry, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: entry.name,
      item: entry.item,
    })),
  };
}

/** نگاشت نوع همکاری آگهی به `employmentType` استاندارد Schema.org. */
function toEmploymentType(cooperationType: AdCooperationType | null | undefined): string | undefined {
  switch (cooperationType) {
    case AdCooperationType.FullTime:
    case AdCooperationType.ShiftWork:
    case AdCooperationType.NightShift:
    case AdCooperationType.FullDayNight:
    case AdCooperationType.Shift12Hours:
    case AdCooperationType.Shift24Hours:
      return 'FULL_TIME';
    case AdCooperationType.PartTime:
    case AdCooperationType.Hourly:
    case AdCooperationType.DailyWage:
      return 'PART_TIME';
    case AdCooperationType.Contract:
    case AdCooperationType.Project:
      return 'CONTRACTOR';
    default:
      return undefined;
  }
}

function toSalaryUnitText(unit: AdSalaryUnit | null | undefined): string | undefined {
  switch (unit) {
    case AdSalaryUnit.Monthly:
      return 'MONTH';
    case AdSalaryUnit.Daily:
      return 'DAY';
    case AdSalaryUnit.Hourly:
      return 'HOUR';
    case AdSalaryUnit.Yearly:
      return 'YEAR';
    default:
      return undefined;
  }
}

function toIso(value?: string | null): string | undefined {
  if (!value) return undefined;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? undefined : date.toISOString();
}

function buildPostalAddress(detail: AdPublicListingDetailDto) {
  return {
    '@type': 'PostalAddress',
    addressCountry: 'IR',
    ...(detail.province ? { addressRegion: detail.province } : {}),
    ...(detail.cityName ? { addressLocality: detail.cityName } : {}),
  };
}

function buildHiringOrganization(detail: AdPublicListingDetailDto) {
  return {
    '@type': 'Organization',
    name: detail.advertiserName?.trim() || 'سالمندیار',
  };
}

/**
 * آگهی استخدام یا درخواست مراقبت → `JobPosting`.
 * این دو نوع در عمل «فرصت شغلی / نیاز به نیروی مراقبتی» هستند.
 */
function buildJobPosting(detail: AdPublicListingDetailDto, siteUrl: string): JsonLdObject {
  const emp = detail.employmentDetail;
  const employmentType = toEmploymentType(emp?.cooperationType);

  const data: JsonLdObject = {
    '@context': 'https://schema.org',
    '@type': 'JobPosting',
    title: detail.title,
    description: detail.description,
    datePosted: toIso(detail.publishedAt),
    hiringOrganization: buildHiringOrganization(detail),
    jobLocation: {
      '@type': 'Place',
      address: buildPostalAddress(detail),
    },
    url: `${siteUrl}/ads/${detail.slug}`,
    identifier: {
      '@type': 'PropertyValue',
      name: 'کد آگهی',
      value: detail.code,
    },
    ...(detail.categoryTitle ? { industry: detail.categoryTitle } : {}),
    ...(emp?.jobTitle ? { occupationalCategory: emp.jobTitle } : {}),
    ...(employmentType ? { employmentType } : {}),
    ...(toIso(detail.expiresAt) ? { validThrough: toIso(detail.expiresAt) } : {}),
  };

  // حقوق فقط وقتی «توافقی» نیست و عدد واقعی دارد؛ مبلغ ذخیره‌شده تومان است و
  // برای دقت واحد پول (ریال) در ده ضرب می‌شود. هیچ مقدار ساختگی اضافه نمی‌شود.
  const min = emp?.minSalary ?? undefined;
  const max = emp?.maxSalary ?? undefined;
  if (min != null || max != null) {
    data.baseSalary = {
      '@type': 'MonetaryAmount',
      currency: 'IRR',
      value: {
        '@type': 'QuantitativeValue',
        ...(min != null ? { minValue: min * 10 } : {}),
        ...(max != null ? { maxValue: max * 10 } : {}),
        ...(toSalaryUnitText(emp?.salaryUnit) ? { unitText: toSalaryUnitText(emp?.salaryUnit) } : {}),
      },
    };
  }

  return data;
}

/** خدمات پزشکی و پرستاری → `Service`. */
function buildServiceSchema(detail: AdPublicListingDetailDto, siteUrl: string): JsonLdObject {
  const service = detail.serviceDetail;
  return {
    '@context': 'https://schema.org',
    '@type': 'Service',
    name: detail.title,
    description: detail.description,
    serviceType: service?.serviceType?.trim() || detail.categoryTitle || 'خدمات مراقبت و پرستاری',
    provider: buildHiringOrganization(detail),
    areaServed: {
      '@type': 'City',
      name: detail.cityName?.trim() || detail.province?.trim() || 'ایران',
    },
    url: `${siteUrl}/ads/${detail.slug}`,
    ...(detail.featuredImageUrl ? { image: detail.featuredImageUrl } : {}),
  };
}

/** همکاری، مراکز و سازمان‌ها → `Organization`. */
function buildOrganizationSchema(detail: AdPublicListingDetailDto, siteUrl: string): JsonLdObject {
  const coop = detail.cooperationDetail;
  const website = coop?.website?.trim();
  return {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: coop?.centerName?.trim() || detail.title,
    description: detail.description,
    url: `${siteUrl}/ads/${detail.slug}`,
    ...(detail.featuredImageUrl ? { logo: detail.featuredImageUrl } : {}),
    address: buildPostalAddress(detail),
    ...(coop?.contactPhone?.trim() ? { telephone: coop.contactPhone.trim() } : {}),
    ...(website ? { sameAs: [website] } : {}),
  };
}

/** تجهیزات پزشکی → `Product` (با `Offer` تنها در صورت وجود قیمت واقعی). */
function buildProductSchema(detail: AdPublicListingDetailDto, siteUrl: string): JsonLdObject {
  const eq = detail.equipmentDetail;
  const url = `${siteUrl}/ads/${detail.slug}`;
  return {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: eq?.productName?.trim() || detail.title,
    description: detail.description,
    url,
    ...(detail.featuredImageUrl ? { image: detail.featuredImageUrl } : {}),
    ...(eq?.brand?.trim() ? { brand: { '@type': 'Brand', name: eq.brand.trim() } } : {}),
    ...(eq?.model?.trim() ? { model: eq.model.trim() } : {}),
    ...(eq?.price != null
      ? {
          offers: {
            '@type': 'Offer',
            url,
            priceCurrency: 'IRR',
            price: eq.price * 10,
            availability: 'https://schema.org/InStock',
          },
        }
      : {}),
  };
}

/**
 * داده‌ی ساختاریافتهٔ اصلی آگهی بر پایهٔ نوع آن.
 * Employment/Care → JobPosting، MedicalService → Service، Cooperation → Organization،
 * Equipment → Product. BreadcrumbList جداگانه ساخته می‌شود.
 */
export function buildAdJsonLd(detail: AdPublicListingDetailDto, siteUrl: string): JsonLdObject {
  switch (detail.type) {
    case AdType.MedicalService:
      return buildServiceSchema(detail, siteUrl);
    case AdType.Cooperation:
      return buildOrganizationSchema(detail, siteUrl);
    case AdType.Equipment:
      return buildProductSchema(detail, siteUrl);
    case AdType.Employment:
    case AdType.Care:
    default:
      return buildJobPosting(detail, siteUrl);
  }
}
