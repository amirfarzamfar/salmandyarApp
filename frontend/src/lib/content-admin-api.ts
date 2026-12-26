'use client';

import api from '@/lib/axios';

export interface CategoryItem {
  id: number;
  name: string;
  slug: string;
  description: string | null;
  parentId: number | null;
  displayOrder: number;
  isActive: boolean;
  showInMenu: boolean;
  metaTitle: string | null;
  metaDescription: string | null;
  canonicalUrl: string | null;
  coverImageUrl: string | null;
  createdAt: string;
  updatedAt: string | null;
  articleCount: number;
  childrenCount: number;
  parentName: string | null;
}

export interface TagItem {
  id: number;
  name: string;
  slug: string;
  description: string | null;
  isActive: boolean;
  metaTitle: string | null;
  metaDescription: string | null;
  coverImageUrl: string | null;
  createdAt: string;
  updatedAt: string | null;
  articleCount: number;
}

export interface AuthorStub { id: number; firstName: string; lastName: string; title: string | null; }
export interface CategoryStub { id: number; name: string; slug: string; }

export interface AuthorListItem {
  id: number;
  firstName: string;
  lastName: string;
  fullName: string;
  title: string | null;
  specialization: string | null;
  isMedicalReviewer: boolean;
  slug: string | null;
  profileImageUrl: string | null;
  yearsOfExperience: number | null;
}

export interface AuthorAdminItem {
  id: number;
  firstName: string;
  lastName: string;
  fullName: string;
  title: string | null;
  specialization: string | null;
  biography: string | null;
  experienceSummary: string | null;
  yearsOfExperience: number | null;
  profileImageUrl: string | null;
  medicalLicenseNumber: string | null;
  email: string | null;
  slug: string | null;
  metaTitle: string | null;
  metaDescription: string | null;
  isMedicalReviewer: boolean;
  isActive: boolean;
  createdAt: string;
  updatedAt: string | null;
  articleCount: number;
  reviewedCount: number;
}

export interface CreateAuthorPayload {
  firstName: string; lastName: string;
  title?: string | null; specialization?: string | null; biography?: string | null;
  experienceSummary?: string | null; yearsOfExperience?: number | null;
  profileImageUrl?: string | null; medicalLicenseNumber?: string | null;
  email?: string | null; slug?: string | null;
  metaTitle?: string | null; metaDescription?: string | null;
  isMedicalReviewer?: boolean; isActive?: boolean;
}
export interface UpdateAuthorPayload extends Partial<CreateAuthorPayload> { }

export interface ArticleItem {
  id: number;
  title: string;
  slug: string;
  status: string;
  excerpt: string | null;
  featuredImageUrl: string | null;
  viewCount: number | null;
  isFeatured: boolean;
  isMedicalContent: boolean;
  isFactChecked: boolean;
  estimatedReadingTimeMinutes: number | null;
  createdAt: string;
  publishedAt: string | null;
  updatedAt: string | null;
  author: AuthorStub | null;
  category: CategoryStub | null;
  authorId: number;
  categoryId: number;
  diseaseId: number | null;
  serviceDefinitionId: number | null;
  /** نامک لندینگ خدمات مرتبط؛ برای لینک‌دهی داخلی و نمایش مقاله در صفحه لندینگ. */
  serviceLandingSlug?: string | null;
}

export interface ArticlePagedResult { total: number; page: number; pageSize: number; items: ArticleItem[]; }

export interface CreateCategoryPayload {
  name: string; slug: string; description?: string | null;
  parentId?: number; displayOrder?: number; isActive?: boolean; showInMenu?: boolean;
  metaTitle?: string | null; metaDescription?: string | null; coverImageUrl?: string | null;
}
export interface UpdateCategoryPayload extends Partial<CreateCategoryPayload> { }

export interface CreateTagPayload {
  name: string; slug: string; description?: string | null;
  isActive?: boolean;
  metaTitle?: string | null; metaDescription?: string | null; coverImageUrl?: string | null;
}
export interface UpdateTagPayload extends Partial<CreateTagPayload> { }

export interface CreateArticlePayload {
  title: string; slug: string; authorId: number; categoryId: number;
  content?: string | null; excerpt?: string | null; shortAnswer?: string | null;
  estimatedReadingTimeMinutes?: number;
  featuredImageUrl?: string | null; featuredImageAlt?: string | null; ogImageUrl?: string | null;
  metaTitle?: string | null; metaDescription?: string | null;
  primaryKeyword?: string | null; secondaryKeywordsJson?: string | null;
  canonicalUrl?: string | null; status?: 'Draft' | 'PendingReview' | 'Published' | 'Archived';
  publishedAt?: string | null;
  serviceDefinitionId?: number; diseaseId?: number;
  /** نامک لندینگ خدمات مرتبط (دسته‌بندی خدمات)؛ برای لینک‌دهی داخلی و سئو. */
  serviceLandingSlug?: string | null;
  isFeatured?: boolean; isMedicalContent?: boolean; isFactChecked?: boolean;
  allowComments?: boolean; tagIds?: number[];
}
export interface UpdateArticlePayload extends Partial<CreateArticlePayload> { }

/* ============ Disease (بیماری‌ها) ============ */

export interface DiseaseItem {
  id: number;
  name: string;
  slug: string;
  shortDescription: string | null;
  coverImageUrl: string | null;
  icd10Code: string | null;
  severityLevel: number | null;
  prevalenceRank: number | null;
  requiresImmediateMedicalAttention: boolean;
  isActive: boolean;
  displayOrder: number;
  viewCount: number | null;
  createdAt: string;
  updatedAt: string | null;
  medicalReviewerId: number | null;
  medicalReviewer: AuthorStub | null;
  articleCount: number;
}

export interface DiseasePagedResult { total: number; page: number; pageSize: number; items: DiseaseItem[]; }

export interface DiseaseDetail {
  id: number;
  name: string;
  slug: string;
  shortDescription: string | null;
  definition: string | null;
  causes: string | null;
  symptoms: string | null;
  riskFactors: string | null;
  diagnosis: string | null;
  treatment: string | null;
  prevention: string | null;
  homeCareInstructions: string | null;
  complications: string | null;
  prognosis: string | null;
  relatedServicesJson: string | null;
  coverImageUrl: string | null;
  ogImageUrl: string | null;
  metaTitle: string | null;
  metaDescription: string | null;
  primaryKeyword: string | null;
  secondaryKeywordsJson: string | null;
  canonicalUrl: string | null;
  icd10Code: string | null;
  severityLevel: number | null;
  prevalenceRank: number | null;
  requiresImmediateMedicalAttention: boolean;
  isActive: boolean;
  displayOrder: number;
  viewCount: number | null;
  createdAt: string;
  updatedAt: string | null;
  medicalReviewerId: number | null;
  medicalReviewer: AuthorStub | null;
  articleCount: number;
}

export interface CreateDiseasePayload {
  name: string;
  slug: string;
  shortDescription?: string | null;
  definition?: string | null;
  causes?: string | null;
  symptoms?: string | null;
  riskFactors?: string | null;
  diagnosis?: string | null;
  treatment?: string | null;
  prevention?: string | null;
  homeCareInstructions?: string | null;
  complications?: string | null;
  prognosis?: string | null;
  relatedServicesJson?: string | null;
  coverImageUrl?: string | null;
  ogImageUrl?: string | null;
  metaTitle?: string | null;
  metaDescription?: string | null;
  primaryKeyword?: string | null;
  secondaryKeywordsJson?: string | null;
  canonicalUrl?: string | null;
  icd10Code?: string | null;
  severityLevel?: number | null;
  prevalenceRank?: number | null;
  requiresImmediateMedicalAttention?: boolean;
  isActive?: boolean;
  displayOrder?: number;
  medicalReviewerId?: number;
}
export interface UpdateDiseasePayload extends Partial<CreateDiseasePayload> { }

/* ============ City (شهرها) ============ */

export interface CityFaqInput {
  question: string;
  answer?: string | null;
  displayOrder?: number;
}

export interface CityServiceInput {
  serviceDefinitionId: number;
  isActive?: boolean;
  startingPrice?: number | null;
  pricingNotes?: string | null;
  estimatedResponseMinutes?: number;
  has24HourService?: boolean;
  cityTitle?: string | null;
  cityDescription?: string | null;
  imageUrl?: string | null;
  iconName?: string | null;
  serviceType?: string | null;
  minPrice?: number | null;
  maxPrice?: number | null;
  priceUnit?: string | null;
  priceUpdatedAt?: string | null;
  priceSource?: string | null;
  showPricePublicly?: boolean | null;
  coveredAreas?: string[];
  displayOrder?: number | null;
  isFeatured?: boolean | null;
  requestUrl?: string | null;
  landingUrl?: string | null;
}

export interface CityAreaInput {
  id?: number;
  name: string;
  neighborhood?: string | null;
  slug?: string | null;
  description?: string | null;
  isCovered?: boolean | null;
  supportsDispatch?: boolean | null;
  services?: string[];
  displayOrder?: number | null;
  isActive?: boolean | null;
}

export interface CityAreaDetail {
  id: number;
  name: string;
  neighborhood: string | null;
  slug: string | null;
  description: string | null;
  isCovered: boolean;
  supportsDispatch: boolean;
  services: string[];
  displayOrder: number;
  isActive: boolean;
  createdAt: string;
}

export interface CityListItem {
  id: number;
  name: string;
  slug: string;
  englishSlug: string | null;
  province: string | null;
  shortDescription: string | null;
  coverImageUrl: string | null;
  phoneNumber: string | null;
  population: number | null;
  isActive: boolean;
  displayOrder: number;
  viewCount: number | null;
  coveredAreasCount: number;
  serviceCount: number;
  createdAt: string;
  updatedAt: string | null;
  // وضعیت بازار و انتشار
  marketStatus: string;
  publishStatus: string;
  isNoIndex: boolean;
  isNoFollow: boolean;
  showInPublicList: boolean;
  acceptsAdListings: boolean;
  acceptsServiceRequests: boolean;
  acceptsNurseRecruitment: boolean;
  providesDispatchedServices: boolean;
  adOnlyMarket: boolean;
  heroTitle: string | null;
  heroSubtitle: string | null;
  metaTitle: string | null;
  metaDescription: string | null;
  publishedAt: string | null;
  // آمار واقعی
  activeAdCount: number;
  verifiedProviderCount: number;
  serviceRequestCount: number;
  areasCount: number;
  seoScore: number;
  readinessScore: number;
  readinessLevel: string;
}

export interface CityPagedResult { total: number; page: number; pageSize: number; items: CityListItem[]; }

export interface CityReadinessChecklistItem {
  key: string;
  label: string;
  passed: boolean;
}

export interface CityReadinessResult {
  score: number;
  level: string;
  checklist: CityReadinessChecklistItem[];
}

export interface CityServiceDetail {
  id: number;
  serviceDefinitionId: number;
  isActive: boolean;
  startingPrice: number | null;
  pricingNotes: string | null;
  estimatedResponseMinutes: number;
  has24HourService: boolean;
  cityTitle: string | null;
  cityDescription: string | null;
  imageUrl: string | null;
  iconName: string | null;
  serviceType: string | null;
  minPrice: number | null;
  maxPrice: number | null;
  priceUnit: string | null;
  priceUpdatedAt: string | null;
  priceSource: string | null;
  showPricePublicly: boolean;
  coveredAreaNames: string[];
  displayOrder: number;
  isFeatured: boolean;
  requestUrl: string | null;
  landingUrl: string | null;
}

export interface CityStats {
  activeServices: number;
  activeAds: number;
  verifiedProviders: number;
  serviceRequests: number;
  areasCount: number;
}

export interface CityDetail {
  id: number;
  name: string;
  slug: string;
  englishSlug: string | null;
  province: string | null;
  shortDescription: string | null;
  aboutRegion: string | null;
  coveredAreas: string[];
  localFAQs: CityFaqInput[];
  phoneNumber: string | null;
  coverImageUrl: string | null;
  ogImageUrl: string | null;
  metaTitle: string | null;
  metaDescription: string | null;
  primaryKeyword: string | null;
  secondaryKeywords: string[];
  canonicalUrl: string | null;
  latitude: number | null;
  longitude: number | null;
  isActive: boolean;
  displayOrder: number;
  population: number | null;
  viewCount: number | null;
  createdAt: string;
  updatedAt: string | null;
  // وضعیت بازار
  marketStatus: string;
  acceptsServiceRequests: boolean;
  acceptsAdListings: boolean;
  acceptsNurseRecruitment: boolean;
  providesDispatchedServices: boolean;
  adOnlyMarket: boolean;
  showInPublicList: boolean;
  // انتشار و ایندکس
  publishStatus: string;
  isNoIndex: boolean;
  isNoFollow: boolean;
  publishedAt: string | null;
  // Hero
  heroTitle: string | null;
  heroSubtitle: string | null;
  heroDescription: string | null;
  heroPrimaryButtonText: string | null;
  heroPrimaryButtonUrl: string | null;
  heroSecondaryButtonText: string | null;
  heroSecondaryButtonUrl: string | null;
  showHeroPrimaryButton: boolean;
  showHeroSecondaryButton: boolean;
  showHeroStats: boolean;
  showCityServices: boolean;
  showCityAds: boolean;
  // JSON بخش‌های صفحه
  ctaButtonsJson: string | null;
  pageSectionsJson: string | null;
  sectionSettingsJson: string | null;
  trustSectionJson: string | null;
  growthSettingsJson: string | null;
  // OG/Twitter
  ogTitle: string | null;
  ogDescription: string | null;
  twitterImageUrl: string | null;
  twitterCardType: string | null;
  services: CityServiceDetail[];
  areas: CityAreaDetail[];
  stats: CityStats;
  readiness: CityReadinessResult;
}

export interface CreateCityPayload {
  name: string;
  slug: string;
  englishSlug?: string | null;
  province?: string | null;
  shortDescription?: string | null;
  aboutRegion?: string | null;
  coveredAreas?: string[];
  localFAQs?: CityFaqInput[];
  phoneNumber?: string | null;
  coverImageUrl?: string | null;
  ogImageUrl?: string | null;
  metaTitle?: string | null;
  metaDescription?: string | null;
  primaryKeyword?: string | null;
  secondaryKeywords?: string[];
  canonicalUrl?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  isActive?: boolean;
  displayOrder?: number;
  population?: number | null;
  services?: CityServiceInput[];
  // وضعیت بازار
  marketStatus?: string | null;
  acceptsServiceRequests?: boolean | null;
  acceptsAdListings?: boolean | null;
  acceptsNurseRecruitment?: boolean | null;
  providesDispatchedServices?: boolean | null;
  adOnlyMarket?: boolean | null;
  showInPublicList?: boolean | null;
  // انتشار و ایندکس
  publishStatus?: string | null;
  isNoIndex?: boolean | null;
  isNoFollow?: boolean | null;
  // Hero
  heroTitle?: string | null;
  heroSubtitle?: string | null;
  heroDescription?: string | null;
  heroPrimaryButtonText?: string | null;
  heroPrimaryButtonUrl?: string | null;
  heroSecondaryButtonText?: string | null;
  heroSecondaryButtonUrl?: string | null;
  showHeroPrimaryButton?: boolean | null;
  showHeroSecondaryButton?: boolean | null;
  showHeroStats?: boolean | null;
  showCityServices?: boolean | null;
  showCityAds?: boolean | null;
  // JSON بخش‌ها
  ctaButtonsJson?: string | null;
  pageSectionsJson?: string | null;
  sectionSettingsJson?: string | null;
  trustSectionJson?: string | null;
  growthSettingsJson?: string | null;
  // OG/Twitter
  ogTitle?: string | null;
  ogDescription?: string | null;
  twitterImageUrl?: string | null;
  twitterCardType?: string | null;
  // مناطق تحت پوشش
  areas?: CityAreaInput[];
}
export interface UpdateCityPayload extends Partial<CreateCityPayload> { }

export interface UploadImageResult {
  url: string;
  fullUrl: string;
  fileName: string;
  sizeBytes: number;
  sizeKB: number;
}

/* ============ ServiceLanding (لندینگ خدمات) ============ */

export interface ServiceLandingServiceStub {
  id: number;
  code: string;
  title: string;
  description: string | null;
  category: number;
  isActive?: boolean;
}

export interface ServiceLandingListItem {
  id: number;
  slug: string;
  metaTitle: string | null;
  metaDescription: string | null;
  primaryKeyword: string | null;
  heroImageUrl: string | null;
  ogImageUrl: string | null;
  startingPrice: number | null;
  priceRangeText: string | null;
  isFeatured: boolean;
  showInHomePage: boolean;
  displayOrder: number;
  viewCount: number;
  createdAt: string;
  updatedAt: string | null;
  service: ServiceLandingServiceStub;
  benefitsCount: number;
  targetPatientsCount: number;
  coverageAreasCount: number;
  testimonialsCount: number;
  approvedTestimonialsCount: number;
  testimonialsRatingSum: number;
}

export interface ServiceLandingBenefitItem {
  id: number;
  title: string;
  description: string | null;
  iconName: string | null;
  colorClass: string | null;
  displayOrder: number;
}

export interface ServiceLandingTargetPatientItem {
  id: number;
  title: string;
  description: string | null;
  relatedDiseaseId: number | null;
  displayOrder: number;
}

export interface ServiceLandingCoverageAreaItem {
  id: number;
  cityId: number | null;
  cityName: string | null;
  areaName: string;
  district: string | null;
  notes: string | null;
  has24HourService: boolean;
  additionalCost: number | null;
  displayOrder: number;
}

export interface ServiceLandingTestimonialItem {
  id: number;
  clientFullName: string;
  clientRole: string | null;
  profileImageUrl: string | null;
  rating: number;
  content: string;
  highlight: string | null;
  testimonialDate: string | null;
  displayOrder: number;
  isApproved: boolean;
  isFeatured: boolean;
}

export interface ServiceLandingDetail {
  id: number;
  serviceDefinitionId: number;
  slug: string;
  longDescription: string | null;
  heroImageUrl: string | null;
  ogImageUrl: string | null;
  twitterImageUrl: string | null;
  metaTitle: string | null;
  metaDescription: string | null;
  primaryKeyword: string | null;
  secondaryKeywordsJson: string | null;
  canonicalUrl: string | null;
  videoPresentationUrl: string | null;
  primaryCtaText: string | null;
  primaryCtaLink: string | null;
  startingPrice: number | null;
  priceRangeText: string | null;
  showInHomePage: boolean;
  isFeatured: boolean;
  displayOrder: number;
  viewCount: number;
  createdAt: string;
  updatedAt: string | null;
  service: { id: number; code: string; title: string; description: string | null; category: number };
  benefits: ServiceLandingBenefitItem[];
  targetPatients: ServiceLandingTargetPatientItem[];
  coverageAreas: ServiceLandingCoverageAreaItem[];
  testimonials: ServiceLandingTestimonialItem[];
}

export interface AvailableServiceDefinition {
  id: number;
  code: string;
  title: string;
  description: string | null;
  category: number;
  isActive: boolean;
}

export interface ServiceLandingBenefitPayload {
  title: string;
  description?: string | null;
  iconName?: string | null;
  colorClass?: string | null;
  displayOrder?: number;
}
export interface ServiceLandingTargetPatientPayload {
  title: string;
  description?: string | null;
  relatedDiseaseId?: number | null;
  displayOrder?: number;
}
export interface ServiceLandingCoverageAreaPayload {
  areaName: string;
  cityId?: number | null;
  district?: string | null;
  notes?: string | null;
  has24HourService?: boolean;
  additionalCost?: number | null;
  displayOrder?: number;
}
export interface ServiceLandingTestimonialPayload {
  clientFullName: string;
  content: string;
  clientRole?: string | null;
  profileImageUrl?: string | null;
  rating?: number;
  highlight?: string | null;
  testimonialDate?: string | null;
  displayOrder?: number;
  isApproved?: boolean;
  isFeatured?: boolean;
}

export interface CreateServiceLandingPayload {
  serviceDefinitionId: number;
  slug: string;
  longDescription?: string | null;
  heroImageUrl?: string | null;
  ogImageUrl?: string | null;
  twitterImageUrl?: string | null;
  metaTitle?: string | null;
  metaDescription?: string | null;
  primaryKeyword?: string | null;
  secondaryKeywordsJson?: string | null;
  canonicalUrl?: string | null;
  videoPresentationUrl?: string | null;
  primaryCtaText?: string | null;
  primaryCtaLink?: string | null;
  startingPrice?: number | null;
  priceRangeText?: string | null;
  showInHomePage?: boolean;
  isFeatured?: boolean;
  displayOrder?: number;
  benefits?: ServiceLandingBenefitPayload[];
  targetPatients?: ServiceLandingTargetPatientPayload[];
  coverageAreas?: ServiceLandingCoverageAreaPayload[];
  testimonials?: ServiceLandingTestimonialPayload[];
}

export interface UpdateServiceLandingPayload extends Omit<CreateServiceLandingPayload, 'serviceDefinitionId'> {
  serviceDefinitionId?: number;
}

/* ============ ServiceLandingOverride (بازنویسی محتوای مقالات لندینگ) ============ */

export interface ServiceLandingSeoSectionPayload {
  id?: number;
  heading: string;
  content?: string | null;
  displayOrder?: number;
}

export interface ServiceLandingFaqPayload {
  id?: number;
  question: string;
  answer: string;
  displayOrder?: number;
}

export interface ServiceLandingOverrideListItem {
  id: number;
  slug: string;
  heroImageUrl: string | null;
  ogImageUrl: string | null;
  metaTitle: string | null;
  metaDescription: string | null;
  primaryKeyword: string | null;
  startingPrice: number | null;
  priceRangeText: string | null;
  isFeatured: boolean;
  showInHomePage: boolean;
  isActive: boolean;
  displayOrder: number;
  createdAt: string;
  updatedAt: string | null;
  benefitsCount: number | null;
  targetPatientsCount: number | null;
  coverageAreasCount: number | null;
  testimonialsCount: number | null;
  seoSectionsCount: number | null;
  faqsCount: number | null;
}

export interface ServiceLandingOverrideDetail {
  id: number;
  slug: string;
  longDescription: string | null;
  heroImageUrl: string | null;
  ogImageUrl: string | null;
  twitterImageUrl: string | null;
  metaTitle: string | null;
  metaDescription: string | null;
  primaryKeyword: string | null;
  secondaryKeywords: string[] | null;
  canonicalUrl: string | null;
  videoPresentationUrl: string | null;
  primaryCtaText: string | null;
  primaryCtaLink: string | null;
  startingPrice: number | null;
  priceRangeText: string | null;
  isFeatured: boolean;
  showInHomePage: boolean;
  isActive: boolean;
  displayOrder: number;
  createdAt: string;
  updatedAt: string | null;
  benefits: ServiceLandingBenefitPayload[] | null;
  targetPatients: ServiceLandingTargetPatientPayload[] | null;
  coverageAreas: ServiceLandingCoverageAreaPayload[] | null;
  testimonials: ServiceLandingTestimonialPayload[] | null;
  seoSections: ServiceLandingSeoSectionPayload[] | null;
  faqs: ServiceLandingFaqPayload[] | null;
  relatedServicesSlugs: string[] | null;
}

export interface UpsertServiceLandingOverridePayload {
  longDescription?: string | null;
  heroImageUrl?: string | null;
  ogImageUrl?: string | null;
  twitterImageUrl?: string | null;
  metaTitle?: string | null;
  metaDescription?: string | null;
  primaryKeyword?: string | null;
  secondaryKeywords?: string[] | null;
  canonicalUrl?: string | null;
  videoPresentationUrl?: string | null;
  primaryCtaText?: string | null;
  primaryCtaLink?: string | null;
  startingPrice?: number | null;
  priceRangeText?: string | null;
  isFeatured?: boolean;
  showInHomePage?: boolean;
  isActive?: boolean;
  displayOrder?: number;
  benefits?: ServiceLandingBenefitPayload[] | null;
  targetPatients?: ServiceLandingTargetPatientPayload[] | null;
  coverageAreas?: ServiceLandingCoverageAreaPayload[] | null;
  testimonials?: ServiceLandingTestimonialPayload[] | null;
  seoSections?: ServiceLandingSeoSectionPayload[] | null;
  faqs?: ServiceLandingFaqPayload[] | null;
  relatedServicesSlugs?: string[] | null;
}

/* ============ مدیریت منوها (Navigation Menus) ============ */

export type MenuLocationValue = 'Header' | 'Footer' | 'Mobile';

export type MenuLinkTypeValue =
  | 'Custom'
  | 'Article'
  | 'ArticleCategory'
  | 'Disease'
  | 'City'
  | 'HealthTool'
  | 'ServiceLanding'
  | 'Guide'
  | 'Author'
  | 'StaticPage';

export interface MenuListItem {
  id: number;
  title: string;
  key: string;
  description: string | null;
  location: MenuLocationValue;
  isActive: boolean;
  showOnMobile: boolean;
  showOnTablet: boolean;
  showOnDesktop: boolean;
  displayOrder: number;
  createdAt: string;
  updatedAt: string | null;
  itemCount: number;
  rootItemCount: number;
}

export interface MenuItemNode {
  id: number;
  menuId: number;
  parentId: number | null;
  title: string | null;
  resolvedTitle: string | null;
  linkType: MenuLinkTypeValue;
  linkUrl: string | null;
  targetId: number | null;
  targetSlug: string | null;
  iconName: string | null;
  badgeText: string | null;
  url: string | null;
  contentValid: boolean;
  displayOrder: number;
  isActive: boolean;
  showOnMobile: boolean;
  showOnTablet: boolean;
  showOnDesktop: boolean;
  openInNewTab: boolean;
  createdAt: string;
  updatedAt: string | null;
  children: MenuItemNode[];
}

export interface MenuDetail {
  id: number;
  title: string;
  key: string;
  description: string | null;
  location: MenuLocationValue;
  isActive: boolean;
  showOnMobile: boolean;
  showOnTablet: boolean;
  showOnDesktop: boolean;
  displayOrder: number;
  createdAt: string;
  updatedAt: string | null;
  items: MenuItemNode[];
}

export interface ContentSourceItem {
  id: number;
  title: string;
  slug: string;
  url: string;
  subtitle: string;
}

export interface UpsertMenuPayload {
  title: string;
  key?: string | null;
  description?: string | null;
  location: MenuLocationValue;
  isActive?: boolean;
  showOnMobile?: boolean;
  showOnTablet?: boolean;
  showOnDesktop?: boolean;
  displayOrder?: number;
}

export interface UpsertMenuItemPayload {
  parentId?: number | null;
  title?: string | null;
  linkType: MenuLinkTypeValue;
  linkUrl?: string | null;
  targetId?: number | null;
  targetSlug?: string | null;
  iconName?: string | null;
  badgeText?: string | null;
  displayOrder?: number;
  isActive?: boolean;
  showOnMobile?: boolean;
  showOnTablet?: boolean;
  showOnDesktop?: boolean;
  openInNewTab?: boolean;
}

export interface ReorderMenuItemPayload {
  id: number;
  parentId: number | null;
  displayOrder: number;
}

const DEFAULT_PAGE_SIZE = 20;

export const adminContentApi = {
  /* ============ ContentCategory ============ */
  listCategories: (): Promise<CategoryItem[]> =>
    api.get('/admin/content/categories').then(r => r.data as CategoryItem[]),

  getCategory: (id: number): Promise<CategoryItem> =>
    api.get(`/admin/content/categories/${id}`).then(r => r.data as CategoryItem),

  createCategory: (payload: CreateCategoryPayload) =>
    api.post('/admin/content/categories', payload).then(r => r.data),

  updateCategory: (id: number, payload: UpdateCategoryPayload) =>
    api.put(`/admin/content/categories/${id}`, payload).then(r => r.data),

  deleteCategory: (id: number) =>
    api.delete(`/admin/content/categories/${id}`).then(r => r.data),

  /* ============ ContentTag ============ */
  listTags: (): Promise<TagItem[]> =>
    api.get('/admin/content/tags').then(r => r.data as TagItem[]),

  getTag: (id: number): Promise<TagItem> =>
    api.get(`/admin/content/tags/${id}`).then(r => r.data as TagItem),

  createTag: (payload: CreateTagPayload) =>
    api.post('/admin/content/tags', payload).then(r => r.data),

  updateTag: (id: number, payload: UpdateTagPayload) =>
    api.put(`/admin/content/tags/${id}`, payload).then(r => r.data),

  deleteTag: (id: number) =>
    api.delete(`/admin/content/tags/${id}`).then(r => r.data),

  /* ============ Authors (نویسندگان) ============ */
  listAuthors: (): Promise<AuthorListItem[]> =>
    api.get('/public/content/authors').then(r => r.data as AuthorListItem[]),

  /* ============ Author (مدیریت اعضای تیم محتوا و پزشکی) ============ */
  listContentAuthors: (): Promise<AuthorAdminItem[]> =>
    api.get('/admin/content/authors').then(r => r.data as AuthorAdminItem[]),

  getContentAuthor: (id: number): Promise<AuthorAdminItem> =>
    api.get(`/admin/content/authors/${id}`).then(r => r.data as AuthorAdminItem),

  createAuthor: (payload: CreateAuthorPayload) =>
    api.post('/admin/content/authors', payload).then(r => r.data),

  updateAuthor: (id: number, payload: UpdateAuthorPayload) =>
    api.put(`/admin/content/authors/${id}`, payload).then(r => r.data),

  deleteAuthor: (id: number) =>
    api.delete(`/admin/content/authors/${id}`).then(r => r.data),

  /* ============ Article ============ */
  listArticles: (params?: {
    page?: number; pageSize?: number; search?: string;
    categoryId?: number; status?: string; onlyMedical?: boolean;
  }): Promise<ArticlePagedResult> => {
    const { page = 1, pageSize = DEFAULT_PAGE_SIZE, search, categoryId, status, onlyMedical } = params ?? {};
    const qs = new URLSearchParams();
    qs.set('page', String(page));
    qs.set('pageSize', String(pageSize));
    if (search) qs.set('search', search);
    if (categoryId != null) qs.set('categoryId', String(categoryId));
    if (status) qs.set('status', status);
    if (onlyMedical != null) qs.set('onlyMedical', String(onlyMedical));
    return api.get(`/admin/content/articles?${qs.toString()}`).then(r => r.data as ArticlePagedResult);
  },

  getArticle: (id: number) =>
    api.get(`/admin/content/articles/${id}`).then(r => r.data),

  createArticle: (payload: CreateArticlePayload) =>
    api.post('/admin/content/articles', payload).then(r => r.data),

  updateArticle: (id: number, payload: UpdateArticlePayload) =>
    api.put(`/admin/content/articles/${id}`, payload).then(r => r.data),

  deleteArticle: (id: number) =>
    api.delete(`/admin/content/articles/${id}`).then(r => r.data),

  publishArticle: (id: number) =>
    api.post(`/admin/content/articles/${id}/publish`).then(r => r.data),

  unpublishArticle: (id: number) =>
    api.post(`/admin/content/articles/${id}/unpublish`).then(r => r.data),

  /* ============ Disease (بیماری‌ها) ============ */
  listDiseases: (params?: {
    page?: number; pageSize?: number; search?: string;
    isActive?: boolean; requiresImmediate?: boolean; medicalReviewerId?: number;
  }): Promise<DiseasePagedResult> => {
    const { page = 1, pageSize = DEFAULT_PAGE_SIZE, search, isActive, requiresImmediate, medicalReviewerId } = params ?? {};
    const qs = new URLSearchParams();
    qs.set('page', String(page));
    qs.set('pageSize', String(pageSize));
    if (search) qs.set('search', search);
    if (isActive != null) qs.set('isActive', String(isActive));
    if (requiresImmediate != null) qs.set('requiresImmediate', String(requiresImmediate));
    if (medicalReviewerId != null) qs.set('medicalReviewerId', String(medicalReviewerId));
    return api.get(`/admin/content/diseases?${qs.toString()}`).then(r => r.data as DiseasePagedResult);
  },

  getDisease: (id: number): Promise<DiseaseDetail> =>
    api.get(`/admin/content/diseases/${id}`).then(r => r.data as DiseaseDetail),

  createDisease: (payload: CreateDiseasePayload) =>
    api.post('/admin/content/diseases', payload).then(r => r.data),

  updateDisease: (id: number, payload: UpdateDiseasePayload) =>
    api.put(`/admin/content/diseases/${id}`, payload).then(r => r.data),

  deleteDisease: (id: number) =>
    api.delete(`/admin/content/diseases/${id}`).then(r => r.data),

  /* ============ City (شهرها) ============ */
  listCities: (params?: {
    page?: number; pageSize?: number; search?: string; isActive?: boolean;
    province?: string; publishStatus?: string; marketStatus?: string; indexStatus?: string;
    sortBy?: string; sortDir?: 'asc' | 'desc';
  }): Promise<CityPagedResult> => {
    const {
      page = 1, pageSize = DEFAULT_PAGE_SIZE, search, isActive,
      province, publishStatus, marketStatus, indexStatus, sortBy, sortDir,
    } = params ?? {};
    const qs = new URLSearchParams();
    qs.set('page', String(page));
    qs.set('pageSize', String(pageSize));
    if (search) qs.set('search', search);
    if (isActive != null) qs.set('isActive', String(isActive));
    if (province) qs.set('province', province);
    if (publishStatus) qs.set('publishStatus', publishStatus);
    if (marketStatus) qs.set('marketStatus', marketStatus);
    if (indexStatus) qs.set('indexStatus', indexStatus);
    if (sortBy) qs.set('sortBy', sortBy);
    if (sortDir) qs.set('sortDir', sortDir);
    return api.get(`/admin/content/cities?${qs.toString()}`).then(r => r.data as CityPagedResult);
  },

  listCityProvinces: (): Promise<string[]> =>
    api.get('/admin/content/cities/provinces').then(r => r.data as string[]),

  getCityReadiness: (id: number): Promise<CityReadinessResult> =>
    api.get(`/admin/content/cities/${id}/readiness`).then(r => r.data as CityReadinessResult),

  bulkCityAction: (ids: number[], action: 'activate' | 'deactivate' | 'delete') =>
    api.post('/admin/content/cities/bulk', { ids, action }).then(r => r.data),

  getCity: (id: number): Promise<CityDetail> =>
    api.get(`/admin/content/cities/${id}`).then(r => r.data as CityDetail),

  createCity: (payload: CreateCityPayload) =>
    api.post('/admin/content/cities', payload).then(r => r.data),

  updateCity: (id: number, payload: UpdateCityPayload) =>
    api.put(`/admin/content/cities/${id}`, payload).then(r => r.data),

  deleteCity: (id: number) =>
    api.delete(`/admin/content/cities/${id}`).then(r => r.data),

  uploadImage: (file: File, use: 'featured' | 'inline' = 'featured'): Promise<UploadImageResult> => {
    const fd = new FormData();
    fd.append('file', file);
    fd.append('use', use);
    return api.post('/admin/content/upload-image', fd, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }).then(r => r.data as UploadImageResult);
  },

  /* ============ ServiceLanding (لندینگ خدمات) ============ */
  listServiceLandings: (): Promise<ServiceLandingListItem[]> =>
    api.get('/admin/content/services').then(r => r.data as ServiceLandingListItem[]),

  getServiceLanding: (id: number): Promise<ServiceLandingDetail> =>
    api.get(`/admin/content/services/${id}`).then(r => r.data as ServiceLandingDetail),

  listAvailableServiceDefinitions: (landingId?: number): Promise<AvailableServiceDefinition[]> =>
    api.get('/admin/content/services/available-definitions', {
      params: landingId ? { landingId } : undefined,
    }).then(r => r.data as AvailableServiceDefinition[]),

  createServiceLanding: (payload: CreateServiceLandingPayload) =>
    api.post('/admin/content/services', payload).then(r => r.data),

  updateServiceLanding: (id: number, payload: UpdateServiceLandingPayload) =>
    api.put(`/admin/content/services/${id}`, payload).then(r => r.data),

  deleteServiceLanding: (id: number) =>
    api.delete(`/admin/content/services/${id}`).then(r => r.data),

  /* ============ ServiceLandingOverride (بازنویسی محتوای مقالات لندینگ) ============ */
  listServiceLandingOverrides: (): Promise<ServiceLandingOverrideListItem[]> =>
    api.get('/admin/content/service-landings').then(r => r.data as ServiceLandingOverrideListItem[]),

  getServiceLandingOverride: (slug: string): Promise<ServiceLandingOverrideDetail> =>
    api
      .get(`/admin/content/service-landings/${encodeURIComponent(slug)}`)
      .then(r => r.data as ServiceLandingOverrideDetail),

  upsertServiceLandingOverride: (slug: string, payload: UpsertServiceLandingOverridePayload) =>
    api.put(`/admin/content/service-landings/${encodeURIComponent(slug)}`, payload).then(r => r.data),

  resetServiceLandingOverride: (slug: string) =>
    api.delete(`/admin/content/service-landings/${encodeURIComponent(slug)}`).then(r => r.data),

  /* ============ مدیریت منوها (Navigation Menus) ============ */
  listMenus: (): Promise<MenuListItem[]> =>
    api.get('/admin/menus').then(r => r.data as MenuListItem[]),

  getMenu: (id: number): Promise<MenuDetail> =>
    api.get(`/admin/menus/${id}`).then(r => r.data as MenuDetail),

  createMenu: (payload: UpsertMenuPayload) =>
    api.post('/admin/menus', payload).then(r => r.data),

  updateMenu: (id: number, payload: UpsertMenuPayload) =>
    api.put(`/admin/menus/${id}`, payload).then(r => r.data),

  deleteMenu: (id: number) =>
    api.delete(`/admin/menus/${id}`).then(r => r.data),

  createMenuItem: (menuId: number, payload: UpsertMenuItemPayload) =>
    api.post(`/admin/menus/${menuId}/items`, payload).then(r => r.data),

  updateMenuItem: (itemId: number, payload: UpsertMenuItemPayload) =>
    api.put(`/admin/menus/items/${itemId}`, payload).then(r => r.data),

  deleteMenuItem: (itemId: number) =>
    api.delete(`/admin/menus/items/${itemId}`).then(r => r.data),

  reorderMenuItems: (menuId: number, items: ReorderMenuItemPayload[]) =>
    api.post(`/admin/menus/${menuId}/reorder`, items).then(r => r.data),

  searchMenuContentSources: (type: MenuLinkTypeValue, q?: string): Promise<ContentSourceItem[]> => {
    const qs = new URLSearchParams();
    qs.set('type', type);
    if (q) qs.set('q', q);
    return api.get(`/admin/menus/content-sources?${qs.toString()}`)
      .then(r => (r.data?.items ?? []) as ContentSourceItem[]);
  },

  getMenuStaticPages: (): Promise<{ title: string; url: string }[]> =>
    api.get('/admin/menus/static-pages').then(r => r.data as { title: string; url: string }[]),
};

export default adminContentApi;
