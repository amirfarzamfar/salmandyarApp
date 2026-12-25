import { AdCooperationType, AdSalaryUnit, AdType, type AdPublicListingDetailDto } from '@/types/ad';
import { buildAdPath } from '@/lib/ads';

/**
 * ساخت داده‌ی ساختاریافتهٔ (JSON-LD) اختصاصی هر آگهی.
 *
 * قاعدهٔ تفکیک نوع آگهی (بدون استثنا):
 * - «استخدام و فرصت‌های شغلی» (Employment) → `JobPosting`
 * - «مراقبت و درخواست نیروی درمانی» (Care) → `Demand` (درخواست دریافت خدمت، نه آگهی استخدام)
 * - «خدمات پزشکی و پرستاری» (MedicalService) → `Service`
 * - «همکاری و مشارکت» (Cooperation) → `Organization`
 * - «تجهیزات و ملزومات پزشکی» (Equipment) → `Product`
 *
 * صفحات فهرست و دسته‌بندی آگهی‌ها هیچ‌گاه `JobPosting` تولید نمی‌کنند (فقط CollectionPage/BreadcrumbList).
 *
 * این توابع «خالص» هستند و فقط از فیلدهای واقعی همان آگهی استفاده می‌کنند؛
 * هیچ داده‌ی ساختگی (آدرس، حقوق، امتیاز یا نظر جعلی) تولید نمی‌شود تا اطلاعات ساختاریافته
 * دقیقاً با محتوای قابل‌مشاهدهٔ صفحه مطابقت داشته باشد. هر فیلد اختیاری که دادهٔ واقعی ندارد حذف می‌شود.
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

/**
 * نگاشت واحد حقوق آگهی به `unitText`.
 * فقط واحدهایی که معادل استاندارد و موردپذیرش گوگل دارند نگاشت می‌شوند
 * (HOUR / DAY / WEEK / MONTH / YEAR). واحدهای «هر جلسه» و «هر شیفت» و واحد نامشخص
 * مقدار `undefined` می‌گیرند تا هیچ واحدی حدس زده نشود و فیلد نادرست تولید نگردد.
 */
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

/**
 * آدرس آگهی صرفاً از فیلدهای واقعی و قابل‌مشاهدهٔ صفحه ساخته می‌شود.
 * `streetAddress` و `postalCode` در داده‌ی عمومی آگهی وجود ندارند و روی صفحه هم نمایش داده
 * نمی‌شوند؛ بنابراین تولید نمی‌شوند تا با محتوای HTML مطابقت داشته باشند و حدس‌زده نشوند.
 */
function buildPostalAddress(detail: AdPublicListingDetailDto) {
  const province = detail.province?.trim();
  const city = detail.cityName?.trim();
  return {
    '@type': 'PostalAddress',
    addressCountry: 'IR',
    ...(province ? { addressRegion: province } : {}),
    ...(city || province ? { addressLocality: city || province } : {}),
  };
}

function buildHiringOrganization(detail: AdPublicListingDetailDto) {
  return {
    '@type': 'Organization',
    name: detail.advertiserName?.trim() || 'سالمندیار',
  };
}

/**
 * آگهی استخدام و فرصت شغلی → `JobPosting`.
 * تمام فیلدها از دادهٔ واقعیِ همان آگهی تغذیه می‌شوند و فیلد بدون داده حذف می‌شود.
 */
function buildJobPosting(detail: AdPublicListingDetailDto, siteUrl: string): JsonLdObject {
  const emp = detail.employmentDetail;
  const employmentType = toEmploymentType(emp?.cooperationType);

  const data: JsonLdObject = {
    '@context': 'https://schema.org',
    '@type': 'JobPosting',
    // عنوان واقعی شغل (فیلد «عنوان شغلی»)، با بازگشت به عنوان آگهی در صورت خالی بودن.
    title: emp?.jobTitle?.trim() || detail.title,
    description: detail.description,
    datePosted: toIso(detail.publishedAt),
    hiringOrganization: buildHiringOrganization(detail),
    jobLocation: {
      '@type': 'Place',
      address: buildPostalAddress(detail),
    },
    url: `${siteUrl}${buildAdPath(detail.slug, detail.cityEnglishSlug)}`,
    identifier: {
      '@type': 'PropertyValue',
      name: 'کد آگهی',
      value: detail.code,
    },
    ...(detail.categoryTitle ? { industry: detail.categoryTitle } : {}),
    ...(emp?.jobTitle?.trim() ? { occupationalCategory: emp.jobTitle.trim() } : {}),
    ...(employmentType ? { employmentType } : {}),
    // فقط آگهی‌های دارای تاریخ انقضای واقعی، validThrough می‌گیرند.
    ...(toIso(detail.expiresAt) ? { validThrough: toIso(detail.expiresAt) } : {}),
  };

  // حقوق تنها زمانی تولید می‌شود که هم مبلغ واقعی و هم واحد قابل‌نگاشت وجود داشته باشد؛
  // مبلغ ذخیره‌شده تومان است و برای واحد پول رسمی (ریال) در ده ضرب می‌شود.
  const min = emp?.minSalary ?? undefined;
  const max = emp?.maxSalary ?? undefined;
  const unitText = toSalaryUnitText(emp?.salaryUnit);
  if ((min != null || max != null) && unitText) {
    data.baseSalary = {
      '@type': 'MonetaryAmount',
      currency: 'IRR',
      value: {
        '@type': 'QuantitativeValue',
        ...(min != null ? { minValue: min * 10 } : {}),
        ...(max != null ? { maxValue: max * 10 } : {}),
        unitText,
      },
    };
  }

  return data;
}

/**
 * آگهی «مراقبت و درخواست نیروی درمانی» (درخواست دریافت خدمت) → `Demand`.
 * این نوع آگهی «استخدام» نیست، پس هرگز `JobPosting` تولید نمی‌کند.
 */
function buildCareRequestSchema(detail: AdPublicListingDetailDto, siteUrl: string): JsonLdObject {
  const area = detail.cityName?.trim() || detail.province?.trim();

  return {
    '@context': 'https://schema.org',
    '@type': 'Demand',
    name: detail.title,
    description: detail.description,
    url: `${siteUrl}${buildAdPath(detail.slug, detail.cityEnglishSlug)}`,
    itemOffered: {
      '@type': 'Service',
      name: detail.categoryTitle?.trim() || 'خدمات مراقبت و پرستاری',
    },
    ...(area ? { areaServed: { '@type': 'City', name: area } } : {}),
    ...(toIso(detail.expiresAt) ? { validThrough: toIso(detail.expiresAt) } : {}),
  };
}

/** خدمات پزشکی و پرستاری (معرفی خدمت) → `Service`. */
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
    url: `${siteUrl}${buildAdPath(detail.slug, detail.cityEnglishSlug)}`,
    ...(detail.featuredImageUrl ? { image: detail.featuredImageUrl } : {}),
  };
}

/** معرفی مراکز و سازمان‌ها (همکاری و مشارکت) → `Organization`. */
function buildOrganizationSchema(detail: AdPublicListingDetailDto, siteUrl: string): JsonLdObject {
  const coop = detail.cooperationDetail;
  const website = coop?.website?.trim();
  return {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: coop?.centerName?.trim() || detail.title,
    description: detail.description,
    url: `${siteUrl}${buildAdPath(detail.slug, detail.cityEnglishSlug)}`,
    ...(detail.featuredImageUrl ? { logo: detail.featuredImageUrl } : {}),
    address: buildPostalAddress(detail),
    ...(coop?.contactPhone?.trim() ? { telephone: coop.contactPhone.trim() } : {}),
    ...(website ? { sameAs: [website] } : {}),
  };
}

/** تجهیزات پزشکی → `Product` (با `Offer` تنها در صورت وجود قیمت واقعی). */
function buildProductSchema(detail: AdPublicListingDetailDto, siteUrl: string): JsonLdObject {
  const eq = detail.equipmentDetail;
  const url = `${siteUrl}${buildAdPath(detail.slug, detail.cityEnglishSlug)}`;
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
 * داده‌ی ساختاریافتهٔ اصلی آگهی بر پایهٔ نوع آن (بدون تولید تکراری).
 * Employment → JobPosting، Care → Demand، MedicalService → Service،
 * Cooperation → Organization، Equipment → Product.
 * برای نوع ناشناخته `null` برمی‌گردد تا هرگز به‌صورت پیش‌فرض JobPosting تولید نشود.
 * BreadcrumbList جداگانه ساخته می‌شود.
 */
export function buildAdJsonLd(detail: AdPublicListingDetailDto, siteUrl: string): JsonLdObject | null {
  switch (detail.type) {
    case AdType.Employment:
      return buildJobPosting(detail, siteUrl);
    case AdType.Care:
      return buildCareRequestSchema(detail, siteUrl);
    case AdType.MedicalService:
      return buildServiceSchema(detail, siteUrl);
    case AdType.Cooperation:
      return buildOrganizationSchema(detail, siteUrl);
    case AdType.Equipment:
      return buildProductSchema(detail, siteUrl);
    default:
      return null;
  }
}
