export type ArticleStatus = 'Draft' | 'PendingReview' | 'Published' | 'Archived';

export interface Author {
  id: number;
  firstName: string;
  lastName: string;
  fullName: string;
  title?: string;
  specialization?: string;
  biography?: string;
  experienceSummary?: string;
  yearsOfExperience?: number;
  profileImageUrl?: string;
  medicalLicenseNumber?: string;
  email?: string;
  slug?: string;
  isMedicalReviewer: boolean;
}

export interface ContentCategory {
  id: number;
  name: string;
  slug: string;
  description?: string;
  parentId?: number;
  parent?: ContentCategory;
  children?: ContentCategory[];
  displayOrder: number;
  metaTitle?: string;
  metaDescription?: string;
  canonicalUrl?: string;
  coverImageUrl?: string;
  isActive: boolean;
  showInMenu: boolean;
}

export interface ContentTag {
  id: number;
  name: string;
  slug: string;
  description?: string;
  metaTitle?: string;
  metaDescription?: string;
  coverImageUrl?: string;
}

export interface ArticleSource {
  id: number;
  title: string;
  url?: string;
  publisher?: string;
  publicationYear?: number;
  displayOrder?: number;
}

export interface FAQItem {
  id: number;
  question: string;
  answer: string;
  displayOrder: number;
}

export interface ArticleMedicalReview {
  id: number;
  medicalReviewer?: Author;
  reviewer?: Author;
  reviewNotes?: string;
  notes?: string;
  isApproved: boolean;
  approved?: boolean;
  reviewedAt: string;
  expiresAt?: string;
}

export interface ArticleTag {
  articleId: number;
  tagId: number;
  tag?: ContentTag;
}

export interface Article {
  id: number;
  title: string;
  slug: string;
  content: string;
  shortAnswer?: string;
  excerpt?: string;
  estimatedReadingTimeMinutes?: number;
  featuredImageUrl?: string;
  featuredImageAlt?: string;
  ogImageUrl?: string;
  twitterImageUrl?: string;
  imageGallery?: string[];
  metaTitle?: string;
  metaDescription?: string;
  primaryKeyword?: string;
  secondaryKeywords?: string[];
  canonicalUrl?: string;
  status: ArticleStatus;
  version?: number;
  publishedAt?: string;
  lastUpdatedAt?: string;
  authorId: number;
  author?: Author;
  categoryId: number;
  category?: ContentCategory;
  serviceDefinitionId?: number;
  /** نامک لندینگ خدمات مرتبط؛ برای لینک‌دهی داخلی و نمایش مقاله در صفحه لندینگ. */
  serviceLandingSlug?: string | null;
  diseaseId?: number;
  viewCount?: number;
  isFeatured: boolean;
  isMedicalContent: boolean;
  isFactChecked: boolean;
  tags?: ContentTag[];
  articleTags?: ArticleTag[];
  medicalReviews?: ArticleMedicalReview[];
  sources?: ArticleSource[];
  faqs?: FAQItem[];
}

export interface ServiceSeoSection {
  id: number;
  heading: string;
  headingLevel?: 2 | 3;
  content: string;
  subsections?: { heading: string; content: string }[];
  displayOrder: number;
}

export interface ServiceSeoProfile {
  id: number;
  serviceDefinitionId: number;
  serviceDefinition?: {
    id: number;
    code: string;
    title: string;
    description: string;
    category: string;
  };
  slug: string;
  longDescription?: string;
  heroImageUrl?: string;
  ogImageUrl?: string;
  twitterImageUrl?: string;
  metaTitle?: string;
  metaDescription?: string;
  primaryKeyword?: string;
  secondaryKeywords?: string[];
  canonicalUrl?: string;
  videoPresentationUrl?: string;
  primaryCtaText?: string;
  primaryCtaLink?: string;
  startingPrice?: number;
  priceRangeText?: string;
  showInHomePage: boolean;
  isFeatured: boolean;
  displayOrder: number;
  viewCount?: number;
  benefits?: ServiceBenefit[];
  targetPatients?: ServiceTargetPatient[];
  coverageAreas?: ServiceCoverageArea[];
  testimonials?: ServiceTestimonial[];
  faqs?: FAQItem[];
  seoSections?: ServiceSeoSection[];
  relatedServicesSlugs?: string[];
}

export interface ServiceBenefit {
  id: number;
  title: string;
  description?: string;
  iconName?: string;
  colorClass?: string;
  displayOrder: number;
}

export interface ServiceTargetPatient {
  id: number;
  title: string;
  description?: string;
  relatedDiseaseId?: number;
  displayOrder: number;
}

export interface ServiceCoverageArea {
  id: number;
  cityId?: number;
  areaName: string;
  district?: string;
  notes?: string;
  has24HourService: boolean;
  additionalCost?: number;
  displayOrder: number;
}

export interface ServiceTestimonial {
  id: number;
  clientFullName: string;
  clientRole?: string;
  profileImageUrl?: string;
  rating: number;
  content: string;
  highlight?: string;
  testimonialDate?: string;
  isApproved: boolean;
  isFeatured: boolean;
}

export interface Disease {
  id: number;
  name: string;
  slug: string;
  shortDescription?: string;
  definition?: string;
  causes?: string[];
  symptoms?: string[];
  riskFactors?: string[];
  diagnosis?: string[];
  treatment?: string[];
  prevention?: string[];
  homeCareInstructions?: string;
  coverImageUrl?: string;
  ogImageUrl?: string;
  metaTitle?: string;
  metaDescription?: string;
  primaryKeyword?: string;
  icd10Code?: string;
  severityLevel?: number;
  requiresImmediateMedicalAttention: boolean;
  medicalReviewerId?: number;
  medicalReviewer?: Author;
  faqs?: FAQItem[];
}

export interface City {
  id: number;
  name: string;
  slug: string;
  province?: string;
  population?: number;
  shortDescription?: string;
  aboutRegion?: string;
  coveredAreas?: string[];
  faqs?: FAQItem[];
  secondaryKeywords?: string[];
  phoneNumber?: string;
  coverImageUrl?: string;
  ogImageUrl?: string;
  metaTitle?: string;
  metaDescription?: string;
  primaryKeyword?: string;
  canonicalUrl?: string;
  latitude?: number;
  longitude?: number;
  displayOrder: number;
  viewCount?: number;
  createdAt?: string;
  updatedAt?: string;
  publishedAt?: string;
  // وضعیت بازار (مستقل از انتشار/سئو)
  marketStatus?: string;
  acceptsServiceRequests?: boolean;
  acceptsAdListings?: boolean;
  acceptsNurseRecruitment?: boolean;
  providesDispatchedServices?: boolean;
  adOnlyMarket?: boolean;
  // انتشار و ایندکس
  publishStatus?: string;
  isNoIndex?: boolean;
  isNoFollow?: boolean;
  // Hero
  heroTitle?: string;
  heroSubtitle?: string;
  heroDescription?: string;
  heroPrimaryButtonText?: string;
  heroPrimaryButtonUrl?: string;
  heroSecondaryButtonText?: string;
  heroSecondaryButtonUrl?: string;
  showHeroPrimaryButton?: boolean;
  showHeroSecondaryButton?: boolean;
  showHeroStats?: boolean;
  showCityServices?: boolean;
  showCityAds?: boolean;
  // بخش‌های ماژولار و CTA (JSON خام)
  ctaButtonsJson?: string;
  pageSectionsJson?: string;
  sectionSettingsJson?: string;
  trustSectionJson?: string;
  growthSettingsJson?: string;
  // OG/Twitter
  ogTitle?: string;
  ogDescription?: string;
  twitterImageUrl?: string;
  twitterCardType?: string;
  // داده‌های متصل
  cityServices?: CityServicePublic[];
  areas?: CityAreaPublic[];
  stats?: CityStatsPublic;
  relatedCities?: RelatedCity[];
}

export interface CityServicePublic {
  id: number;
  serviceDefinitionId: number;
  serviceCode?: string;
  serviceSlug?: string;
  title: string;
  baseTitle?: string;
  cityDescription?: string;
  imageUrl?: string;
  iconName?: string;
  serviceType?: string;
  startingPrice?: number;
  minPrice?: number;
  maxPrice?: number;
  priceUnit?: string;
  pricingNotes?: string;
  priceUpdatedAt?: string;
  priceSource?: string;
  showPrice?: boolean;
  estimatedResponseMinutes?: number;
  has24HourService?: boolean;
  isFeatured?: boolean;
  requestUrl?: string;
  landingUrl?: string;
}

export interface CityAreaPublic {
  id: number;
  name: string;
  neighborhood?: string;
  slug?: string;
  isCovered?: boolean;
  supportsDispatch?: boolean;
  displayOrder: number;
}

export interface CityStatsPublic {
  activeAds: number;
  verifiedProviders: number;
  serviceRequests: number;
  activeServices: number;
  areasCount: number;
}

export interface RelatedCity {
  id: number;
  name: string;
  slug: string;
  province?: string;
  coverImageUrl?: string;
}

export interface CityAdItem {
  id: string;
  code: string;
  slug: string;
  title: string;
  summary?: string;
  type: string;
  featuredImageUrl?: string;
  province?: string;
  region?: string;
  neighborhood?: string;
  isFeatured: boolean;
  publishedAt?: string;
  createdAt: string;
  viewCount: number;
}

export interface CityAdSection {
  total: number;
  items: CityAdItem[];
}

export interface CityAdsResponse {
  cityId: number;
  name: string;
  slug: string;
  showAds: boolean;
  acceptsAdListings: boolean;
  familySection: CityAdSection;
  providerSection: CityAdSection;
}

export interface CityProviderPublic {
  id: string;
  displayName: string;
  slug: string;
  bio?: string;
  avatarUrl?: string;
  city?: string;
  province?: string;
  ratingAverage?: number;
  ratingCount?: number;
  completedBookingsCount?: number;
  identityVerified?: boolean;
  professionalVerified?: boolean;
  kind?: string;
}

export interface Guide {
  id: number;
  title: string;
  slug: string;
  shortDescription?: string;
  content?: string;
  shortAnswer?: string;
  estimatedReadingTimeMinutes?: number;
  coverImageUrl?: string;
  ogImageUrl?: string;
  metaTitle?: string;
  metaDescription?: string;
  primaryKeyword?: string;
  secondaryKeywords?: string[];
  canonicalUrl?: string;
  authorId?: number;
  author?: Author;
  categoryId?: number;
  category?: ContentCategory;
  serviceDefinitionId?: number;
  diseaseId?: number;
  publishedAt?: string;
  lastUpdatedAt?: string;
  viewCount?: number;
  isFeatured: boolean;
  isMedicalContent: boolean;
  steps?: { title: string; description?: string; order: number }[];
  faqs?: FAQItem[];
  tags?: ContentTag[];
  sources?: ArticleSource[];
}

export interface HealthTool {
  id: number;
  name: string;
  slug: string;
  shortDescription?: string;
  description?: string;
  toolType: 'Calculator' | 'Checklist' | 'Assessment' | 'Converter' | 'Tracker';
  toolConfiguration?: Record<string, unknown>;
  howToUse?: string;
  interpretationGuide?: string;
  disclaimers?: string;
  usageCount?: number;
  coverImageUrl?: string;
  ogImageUrl?: string;
  twitterImageUrl?: string;
  metaTitle?: string;
  metaDescription?: string;
  canonicalUrl?: string;
  primaryKeyword?: string;
  secondaryKeywords?: string[];
  isFeatured?: boolean;
  displayOrder?: number;
  faqs?: FAQItem[];
}

export interface BreadcrumbItem {
  name: string;
  label?: string;
  href: string;
}

/** گزینه سریع انتخاب نوع خدمت که از CMS/لندینگ تغذیه می‌شود و به فرم موجود متصل می‌گردد. */
export interface ServiceQuickOption {
  id: number;
  title: string;
  description?: string;
  iconName?: string;
  /** شناسه گزینه در فرم ثبت درخواست (برای پیش‌انتخاب) */
  serviceOptionId?: number;
  displayOrder: number;
  conditionsText?: string;
  ctaText?: string;
  /** در صورت وجود، به‌جای اسکرول به فرم، کاربر به این مسیر هدایت می‌شود. */
  linkHref?: string;
}
