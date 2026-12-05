/**
 * تایپ‌ها و Enumهای ماژول «بازار خدمات سلامت» سالمندیار.
 * مقادیر عددی دقیقاً مطابق Enumهای بک‌اند (Salmandyar.Domain.Enums.MarketplaceEnums) هستند؛
 * چون API در حالت پیش‌فرض Enumها را به شکل عدد سریالایز می‌کند.
 */

/* ============================ Enums ============================ */

/** نوع ارائه‌دهنده در بازار. */
export enum MarketplaceProviderKind {
  /** ارائه‌دهنده حقیقی (پرستار/مراقب) */
  Individual = 1,
  /** ارائه‌دهنده حقوقی (سازمان/مرکز) */
  Organization = 2,
}

/** وضعیت پروفایل ارائه‌دهنده. */
export enum MarketplaceProviderStatus {
  Draft = 0,
  PendingReview = 1,
  Verified = 2,
  Rejected = 3,
  Suspended = 4,
}

/** سطح اعتبارسنجی ارائه‌دهنده. */
export enum ProviderVerificationLevel {
  Identity = 1,
  Professional = 2,
  Service = 3,
}

/** وضعیت یک رکورد اعتبارسنجی یا مدرک. */
export enum ProviderVerificationStatus {
  Pending = 0,
  UnderReview = 1,
  CorrectionRequired = 2,
  Verified = 3,
  Rejected = 4,
  Suspended = 5,
  Expired = 6,
}

/** وضعیت بازبینی یک مدرک بارگذاری‌شده. */
export enum ProviderDocumentStatus {
  Pending = 0,
  Approved = 1,
  CorrectionRequired = 2,
  Rejected = 3,
}

/** وضعیت خدمت منتشرشده در بازار. */
export enum ServiceListingStatus {
  Draft = 0,
  PendingReview = 1,
  Published = 2,
  Rejected = 3,
  Suspended = 4,
}

/** مدل قیمت‌گذاری خدمت. */
export enum MarketplacePricingModel {
  Negotiable = 0,
  Hourly = 1,
  Daily = 2,
  Overnight = 3,
  Shift = 4,
  Session = 5,
  Unit = 6,
  OrganizationTariff = 7,
}

/** وضعیت درخواست خدمت در بازار. */
export enum MarketplaceRequestStatus {
  Draft = 0,
  Submitted = 1,
  UnderReview = 2,
  Approved = 3,
  Matching = 4,
  WaitingForProvider = 5,
  ProposalReceived = 6,
  NoProviderFound = 7,
  Cancelled = 8,
  Closed = 9,
}

/* ============================ Labels ============================ */

export const MarketplaceProviderKindLabels: Record<MarketplaceProviderKind, string> = {
  [MarketplaceProviderKind.Individual]: 'ارائه‌دهنده فردی',
  [MarketplaceProviderKind.Organization]: 'مرکز / سازمان',
};

export const MarketplaceProviderStatusLabels: Record<MarketplaceProviderStatus, string> = {
  [MarketplaceProviderStatus.Draft]: 'پیش‌نویس',
  [MarketplaceProviderStatus.PendingReview]: 'در انتظار بررسی',
  [MarketplaceProviderStatus.Verified]: 'تأییدشده',
  [MarketplaceProviderStatus.Rejected]: 'رد‌شده',
  [MarketplaceProviderStatus.Suspended]: 'معلق',
};

export const ProviderVerificationLevelLabels: Record<ProviderVerificationLevel, string> = {
  [ProviderVerificationLevel.Identity]: 'احراز هویت',
  [ProviderVerificationLevel.Professional]: 'صلاحیت حرفه‌ای',
  [ProviderVerificationLevel.Service]: 'صلاحیت خدمت',
};

export const ProviderVerificationStatusLabels: Record<ProviderVerificationStatus, string> = {
  [ProviderVerificationStatus.Pending]: 'در انتظار',
  [ProviderVerificationStatus.UnderReview]: 'در حال بررسی',
  [ProviderVerificationStatus.CorrectionRequired]: 'نیازمند اصلاح',
  [ProviderVerificationStatus.Verified]: 'تأییدشده',
  [ProviderVerificationStatus.Rejected]: 'رد‌شده',
  [ProviderVerificationStatus.Suspended]: 'معلق',
  [ProviderVerificationStatus.Expired]: 'منقضی',
};

export const ServiceListingStatusLabels: Record<ServiceListingStatus, string> = {
  [ServiceListingStatus.Draft]: 'پیش‌نویس',
  [ServiceListingStatus.PendingReview]: 'در انتظار بررسی',
  [ServiceListingStatus.Published]: 'منتشرشده',
  [ServiceListingStatus.Rejected]: 'رد‌شده',
  [ServiceListingStatus.Suspended]: 'معلق',
};

export const MarketplacePricingModelLabels: Record<MarketplacePricingModel, string> = {
  [MarketplacePricingModel.Negotiable]: 'توافقی',
  [MarketplacePricingModel.Hourly]: 'ساعتی',
  [MarketplacePricingModel.Daily]: 'روزانه',
  [MarketplacePricingModel.Overnight]: 'شبانه‌روزی',
  [MarketplacePricingModel.Shift]: 'هر شیفت',
  [MarketplacePricingModel.Session]: 'هر جلسه',
  [MarketplacePricingModel.Unit]: 'هر واحد',
  [MarketplacePricingModel.OrganizationTariff]: 'تعرفهٔ سازمانی',
};

export const MarketplaceRequestStatusLabels: Record<MarketplaceRequestStatus, string> = {
  [MarketplaceRequestStatus.Draft]: 'پیش‌نویس',
  [MarketplaceRequestStatus.Submitted]: 'ثبت‌شده',
  [MarketplaceRequestStatus.UnderReview]: 'در حال بررسی',
  [MarketplaceRequestStatus.Approved]: 'تأییدشده',
  [MarketplaceRequestStatus.Matching]: 'در حال تطبیق',
  [MarketplaceRequestStatus.WaitingForProvider]: 'در انتظار ارائه‌دهنده',
  [MarketplaceRequestStatus.ProposalReceived]: 'پیشنهاد دریافت‌شده',
  [MarketplaceRequestStatus.NoProviderFound]: 'ارائه‌دهنده‌ای یافت نشد',
  [MarketplaceRequestStatus.Cancelled]: 'لغو‌شده',
  [MarketplaceRequestStatus.Closed]: 'بسته‌شده',
};

/* ============================ DTOs ============================ */

/** دسته‌بندی خدمات بازار (درخت والد/فرزند). */
export interface MarketplaceCategoryDto {
  id: number;
  parentId: number | null;
  title: string;
  slug: string;
  description?: string | null;
  iconName?: string | null;
  requiresProfessionalVerification: boolean;
  isActive: boolean;
  displayOrder: number;
  metaTitle?: string | null;
  metaDescription?: string | null;
  serviceDefinitionId?: number | null;
  publishedListingCount: number;
  children: MarketplaceCategoryDto[];
}

/** گزینهٔ سادهٔ دسته‌بندی برای انتخابگرها. */
export interface MarketplaceCategoryOptionDto {
  id: number;
  title: string;
  slug: string;
  parentId: number | null;
}

/** نمایش خلاصهٔ یک خدمت در فهرست عمومی. */
export interface ServiceListingPublicDto {
  id: string;
  slug: string;
  title: string;
  summary?: string | null;
  description?: string | null;
  categoryId: number;
  categoryTitle: string;
  providerProfileId: string;
  providerDisplayName: string;
  providerSlug?: string | null;
  providerKind: MarketplaceProviderKind;
  providerVerified: boolean;
  providerRatingAverage: number;
  providerRatingCount: number;
  pricingModel: MarketplacePricingModel;
  baseAmount?: number | null;
  priceUnit?: string | null;
  city?: string | null;
  province?: string | null;
  isFeatured: boolean;
  publishedAt?: string | null;
}

/** جزئیات کامل یک خدمت عمومی برای صفحهٔ SEO. */
export interface ServiceListingPublicDetailDto extends ServiceListingPublicDto {
  providerBio?: string | null;
  providerIdentityVerified: boolean;
  providerProfessionalVerified: boolean;
  coverageAreas: string[];
  requiredQualifications: string[];
  standardDurationMinutes?: number | null;
  cancellationPolicy?: string | null;
  relatedListings: ServiceListingPublicDto[];
}

/** نمایش عمومی ارائه‌دهنده در سایت. */
export interface MarketplaceProviderPublicDto {
  id: string;
  kind: MarketplaceProviderKind;
  displayName: string;
  slug?: string | null;
  bio?: string | null;
  province?: string | null;
  city?: string | null;
  identityVerified: boolean;
  professionalVerified: boolean;
  ratingAverage: number;
  ratingCount: number;
  completedBookingsCount: number;
  avatarUrl?: string | null;
  publishedListingCount: number;
  listings: ServiceListingPublicDto[];
}

/** آمار خلاصهٔ بازار برای نمایش در صفحهٔ اصلی. */
export interface MarketplaceStatsDto {
  publishedListingsCount: number;
  verifiedProvidersCount: number;
  categoriesCount: number;
  citiesCount: number;
}

/** دادهٔ صفحهٔ اصلی بازار. */
export interface MarketplaceHomeDto {
  categories: MarketplaceCategoryDto[];
  featuredListings: ServiceListingPublicDto[];
  latestListings: ServiceListingPublicDto[];
  stats: MarketplaceStatsDto;
}

/** آیتم Sitemap برای صفحات بازار. */
export interface MarketplaceSitemapItemDto {
  url: string;
  lastModified?: string | null;
}

/** پارامترهای جست‌وجوی عمومی بازار. */
export interface MarketplacePublicQueryParams {
  search?: string;
  categorySlug?: string;
  categoryId?: number;
  city?: string;
  province?: string;
  providerKind?: MarketplaceProviderKind;
  pricingModel?: MarketplacePricingModel;
  minAmount?: number;
  maxAmount?: number;
  sort?: string;
  pageNumber?: number;
  pageSize?: number;
}

/* ===================== Panel: Provider ===================== */

/** نمایش ارائه‌دهنده برای پنل‌ها و مدیر. */
export interface MarketplaceProviderDto {
  id: string;
  kind: MarketplaceProviderKind;
  displayName: string;
  slug?: string | null;
  bio?: string | null;
  province?: string | null;
  city?: string | null;
  serviceRadiusKm?: number | null;
  serviceAreas: string[];
  contactPhone?: string | null;
  avatarUrl?: string | null;
  status: MarketplaceProviderStatus;
  identityVerified: boolean;
  professionalVerified: boolean;
  ratingAverage: number;
  ratingCount: number;
  completedBookingsCount: number;
  publishedListingCount: number;
  reviewNote?: string | null;
  userId?: string | null;
  organizationId?: number | null;
  createdAt: string;
  submittedAt?: string | null;
}

/** مدرک بارگذاری‌شده برای یک سطح اعتبارسنجی. */
export interface ProviderVerificationDocumentDto {
  id: string;
  documentType: string;
  fileName: string;
  status: ProviderDocumentStatus;
  reviewNote?: string | null;
  expiresAt?: string | null;
  createdAt: string;
}

/** یک سطح اعتبارسنجی ارائه‌دهنده. */
export interface ProviderVerificationDto {
  id: string;
  level: ProviderVerificationLevel;
  status: ProviderVerificationStatus;
  note?: string | null;
  reviewedAt?: string | null;
  expiresAt?: string | null;
  documents: ProviderVerificationDocumentDto[];
}

/** نمایش کامل ارائه‌دهنده همراه با سطوح اعتبارسنجی (پنل ادمین). */
export interface MarketplaceProviderDetailDto extends MarketplaceProviderDto {
  verifications: ProviderVerificationDto[];
}

/** ثبت/ویرایش پروفایل ارائه‌دهنده توسط خودِ کاربر. */
export interface UpsertMarketplaceProviderDto {
  displayName: string;
  bio?: string | null;
  province?: string | null;
  city?: string | null;
  serviceRadiusKm?: number | null;
  serviceAreas: string[];
  contactPhone?: string | null;
  avatarUrl?: string | null;
}

/** تغییر وضعیت پروفایل ارائه‌دهنده توسط مدیر. */
export interface UpdateProviderStatusDto {
  status: MarketplaceProviderStatus;
  note?: string | null;
}

/** بازبینی یک سطح اعتبارسنجی توسط مدیر. */
export interface ReviewVerificationDto {
  status: ProviderVerificationStatus;
  note?: string | null;
  expiresAt?: string | null;
}

/* ===================== Panel: Listing ===================== */

/** نمایش کامل خدمت بازار برای پنل‌ها. */
export interface ServiceListingDto {
  id: string;
  code: string;
  slug: string;
  title: string;
  summary?: string | null;
  description: string;
  providerProfileId: string;
  providerDisplayName: string;
  providerKind: MarketplaceProviderKind;
  providerVerified: boolean;
  categoryId: number;
  categoryTitle: string;
  serviceDefinitionId?: number | null;
  status: ServiceListingStatus;
  pricingModel: MarketplacePricingModel;
  baseAmount?: number | null;
  priceUnit?: string | null;
  standardDurationMinutes?: number | null;
  overtimeRate?: number | null;
  travelFee?: number | null;
  holidayFee?: number | null;
  minBookingDurationMinutes?: number | null;
  cancellationPolicy?: string | null;
  tariffValidUntil?: string | null;
  coverageAreas: string[];
  requiredQualifications: string[];
  isFeatured: boolean;
  viewCount: number;
  rejectionReason?: string | null;
  publishedAt?: string | null;
  createdAt: string;
}

/** ثبت/ویرایش خدمت بازار توسط ارائه‌دهنده. */
export interface CreateServiceListingDto {
  title: string;
  summary?: string | null;
  description: string;
  categoryId: number;
  serviceDefinitionId?: number | null;
  pricingModel: MarketplacePricingModel;
  baseAmount?: number | null;
  priceUnit?: string | null;
  standardDurationMinutes?: number | null;
  overtimeRate?: number | null;
  travelFee?: number | null;
  holidayFee?: number | null;
  minBookingDurationMinutes?: number | null;
  cancellationPolicy?: string | null;
  tariffValidUntil?: string | null;
  coverageAreas: string[];
  requiredQualifications: string[];
}

export type UpdateServiceListingDto = CreateServiceListingDto;

/* ===================== Panel: Request ===================== */

export interface ServiceRequestDto {
  id: string;
  code: string;
  serviceSeekerUserId: string;
  serviceSeekerName?: string | null;
  careRecipientId?: number | null;
  careRecipientName?: string | null;
  categoryId: number;
  categoryTitle: string;
  serviceListingId?: string | null;
  title: string;
  description?: string | null;
  province?: string | null;
  city?: string | null;
  area?: string | null;
  address?: string | null;
  preferredStartAt?: string | null;
  durationMinutes?: number | null;
  frequency?: string | null;
  budgetAmount?: number | null;
  status: MarketplaceRequestStatus;
  rejectionReason?: string | null;
  submittedAt?: string | null;
  closedAt?: string | null;
  createdAt: string;
}

export interface CreateServiceRequestDto {
  categoryId: number;
  serviceListingId?: string | null;
  careRecipientId?: number | null;
  title: string;
  description?: string | null;
  province?: string | null;
  city?: string | null;
  area?: string | null;
  address?: string | null;
  preferredStartAt?: string | null;
  durationMinutes?: number | null;
  frequency?: string | null;
  budgetAmount?: number | null;
  submit?: boolean;
}

export interface UpdateServiceRequestDto {
  categoryId: number;
  careRecipientId?: number | null;
  title: string;
  description?: string | null;
  province?: string | null;
  city?: string | null;
  area?: string | null;
  address?: string | null;
  preferredStartAt?: string | null;
  durationMinutes?: number | null;
  frequency?: string | null;
  budgetAmount?: number | null;
}

export interface UpdateServiceRequestStatusDto {
  status: MarketplaceRequestStatus;
  note?: string | null;
}

/** نتیجهٔ تطبیق یک خدمت منتشرشده با یک درخواست. */
export interface MarketplaceMatchDto {
  listingId: string;
  listingTitle: string;
  listingSlug: string;
  providerProfileId: string;
  providerDisplayName: string;
  providerVerified: boolean;
  providerRatingAverage: number;
  baseAmount?: number | null;
  priceUnit?: string | null;
  score: number;
  reasons: string[];
}

/* ===================== Panel: Category (admin) ===================== */

export interface CreateMarketplaceCategoryDto {
  title: string;
  slug?: string | null;
  description?: string | null;
  iconName?: string | null;
  parentId?: number | null;
  requiresProfessionalVerification: boolean;
  isActive: boolean;
  displayOrder: number;
  metaTitle?: string | null;
  metaDescription?: string | null;
  serviceDefinitionId?: number | null;
}

export type UpdateMarketplaceCategoryDto = CreateMarketplaceCategoryDto;

/** پارامترهای صفحه‌بندی‌شدهٔ ارائه‌دهندگان (پنل ادمین). */
export interface MarketplaceProviderQueryParams {
  search?: string;
  status?: MarketplaceProviderStatus;
  kind?: MarketplaceProviderKind;
  city?: string;
  pageNumber?: number;
  pageSize?: number;
}

/** پارامترهای صفحه‌بندی‌شدهٔ خدمات (پنل‌های مدیریتی). */
export interface ServiceListingQueryParams {
  search?: string;
  categoryId?: number;
  city?: string;
  providerProfileId?: string;
  status?: ServiceListingStatus;
  pricingModel?: MarketplacePricingModel;
  minAmount?: number;
  maxAmount?: number;
  pageNumber?: number;
  pageSize?: number;
}

/** پارامترهای صفحه‌بندی‌شدهٔ درخواست‌ها (پنل‌های مدیریتی). */
export interface ServiceRequestQueryParams {
  search?: string;
  status?: MarketplaceRequestStatus;
  categoryId?: number;
  city?: string;
  pageNumber?: number;
  pageSize?: number;
}

export const ProviderDocumentStatusLabels: Record<ProviderDocumentStatus, string> = {
  [ProviderDocumentStatus.Pending]: 'در انتظار',
  [ProviderDocumentStatus.Approved]: 'تأییدشده',
  [ProviderDocumentStatus.CorrectionRequired]: 'نیازمند اصلاح',
  [ProviderDocumentStatus.Rejected]: 'رد‌شده',
};

/* ============================ Helpers ============================ */

/** تبدیل دیکشنری برچسب عددی به گزینه‌های `{ value, label }` برای انتخابگرها. */
export function toMarketplaceOptions<T extends number>(
  labels: Record<number, string>,
): { value: T; label: string }[] {
  return Object.entries(labels).map(([value, label]) => ({ value: Number(value) as T, label }));
}

/** ساخت برچسب قیمت فارسی از مدل قیمت‌گذاری، مبلغ و واحد. */
export function marketplacePriceLabel(item: ServiceListingPublicDto): string {
  if (item.pricingModel === MarketplacePricingModel.Negotiable || item.baseAmount == null) {
    return MarketplacePricingModelLabels[item.pricingModel] ?? 'توافقی';
  }
  const amount = item.baseAmount.toLocaleString('en-US').replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[Number(d)]);
  const unit = item.priceUnit?.trim() || MarketplacePricingModelLabels[item.pricingModel];
  return `${amount} تومان${unit ? ` / ${unit}` : ''}`;
}

/** پیمایش بازگشتی درخت دسته‌بندی‌ها و یافتن یک دسته بر اساس نامک. */
export function findMarketplaceCategoryBySlug(
  categories: MarketplaceCategoryDto[],
  slug: string,
): MarketplaceCategoryDto | null {
  for (const category of categories) {
    if (category.slug === slug) return category;
    const found = findMarketplaceCategoryBySlug(category.children ?? [], slug);
    if (found) return found;
  }
  return null;
}
