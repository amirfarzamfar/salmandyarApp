/**
 * تایپ‌ها و Enumهای ماژول نیازمندی‌های پزشکی، پرستاری و مراقبتی سالمندیار.
 * مقادیر عددی دقیقاً مطابق Enumهای بک‌اند (Salmandyar.Domain.Enums) هستند؛
 * چون API در حالت پیش‌فرض Enumها را به شکل عدد سریالایز می‌کند.
 */

/* ============================ Enums ============================ */

/** وضعیت نمایش آگهی در سایت (مستقل از وضعیت انتشار بله). */
export enum AdStatus {
  Draft = 0,
  PendingApproval = 1,
  Approved = 2,
  Published = 3,
  Rejected = 4,
  Expired = 5,
  Archived = 6,
  Cancelled = 7,
}

/** وضعیت انتشار آگهی در پیام‌رسان بله (Outbox). */
export enum AdBaleDeliveryStatus {
  None = 0,
  ReadyForSchedule = 1,
  Scheduled = 2,
  Queued = 3,
  Sending = 4,
  Sent = 5,
  Failed = 6,
  Cancelled = 7,
}

/** نوع آگهی؛ معادل پنج دسته اصلی. */
export enum AdType {
  Employment = 0,
  Care = 1,
  MedicalService = 2,
  Equipment = 3,
  Cooperation = 4,
}

/** مقصد انتشار در بله. */
export enum AdPublicationDestination {
  Channel = 0,
  Group = 1,
}

/** وضعیت پیگیری درخواست ارتباط. */
export enum AdContactRequestStatus {
  New = 0,
  InProgress = 1,
  Called = 2,
  Completed = 3,
  Cancelled = 4,
}

export enum AdGenderRequirement {
  Any = 0,
  Male = 1,
  Female = 2,
}

export enum AdSalaryType {
  Negotiable = 0,
  Fixed = 1,
  Range = 2,
}

export enum AdSalaryUnit {
  Monthly = 0,
  Daily = 1,
  Hourly = 2,
  PerSession = 3,
  PerShift = 4,
  Yearly = 5,
}

export enum AdCooperationType {
  FullTime = 0,
  PartTime = 1,
  ShiftWork = 2,
  NightShift = 3,
  FullDayNight = 4,
  Hourly = 5,
  DailyWage = 6,
  Shift12Hours = 7,
  Shift24Hours = 8,
  Contract = 9,
  Project = 10,
}

export enum AdCareRecipientType {
  Elderly = 0,
  Patient = 1,
  Child = 2,
  Disabled = 3,
  PostSurgery = 4,
  Other = 5,
}

export enum AdConsciousnessLevel {
  Alert = 0,
  Drowsy = 1,
  Confused = 2,
  Unconscious = 3,
}

export enum AdMobilityStatus {
  Independent = 0,
  NeedsAssistance = 1,
  Wheelchair = 2,
  Bedridden = 3,
}

export enum AdServicePlace {
  Home = 0,
  Center = 1,
  Clinic = 2,
  Hospital = 3,
  Online = 4,
}

export enum AdPaymentType {
  Negotiable = 0,
  Cash = 1,
  Card = 2,
  Online = 3,
  Installment = 4,
  Insurance = 5,
}

export enum AdEquipmentCondition {
  New = 0,
  Used = 1,
  Refurbished = 2,
}

export enum AdEquipmentTransactionType {
  Sale = 0,
  Purchase = 1,
  Rent = 2,
}

export enum AdDutyType {
  GeneralCare = 0,
  VitalSignsMonitoring = 1,
  BloodSugarMonitoring = 2,
  Injections = 3,
  WoundDressing = 4,
  Catheterization = 5,
  BathingAssistance = 6,
  FeedingAssistance = 7,
  MobilityAssistance = 8,
  PatientTransfer = 9,
  MedicationManagement = 10,
  Housekeeping = 11,
  Cooking = 12,
  ElderlyCompanionship = 13,
  Companionship = 14,
  NightCare = 15,
  DailyStatusReport = 16,
  Other = 17,
}

/* ============================ Labels ============================ */

export const AdStatusLabels: Record<AdStatus, string> = {
  [AdStatus.Draft]: 'پیش‌نویس',
  [AdStatus.PendingApproval]: 'در انتظار تأیید',
  [AdStatus.Approved]: 'تأییدشده',
  [AdStatus.Published]: 'منتشرشده',
  [AdStatus.Rejected]: 'ردشده',
  [AdStatus.Expired]: 'منقضی‌شده',
  [AdStatus.Archived]: 'بایگانی‌شده',
  [AdStatus.Cancelled]: 'لغوشده',
};

export const AdBaleStatusLabels: Record<AdBaleDeliveryStatus, string> = {
  [AdBaleDeliveryStatus.None]: 'بدون برنامه انتشار',
  [AdBaleDeliveryStatus.ReadyForSchedule]: 'آماده زمان‌بندی',
  [AdBaleDeliveryStatus.Scheduled]: 'زمان‌بندی‌شده',
  [AdBaleDeliveryStatus.Queued]: 'در صف ارسال',
  [AdBaleDeliveryStatus.Sending]: 'در حال ارسال',
  [AdBaleDeliveryStatus.Sent]: 'ارسال‌شده',
  [AdBaleDeliveryStatus.Failed]: 'ارسال ناموفق',
  [AdBaleDeliveryStatus.Cancelled]: 'لغوشده',
};

export const AdTypeLabels: Record<AdType, string> = {
  [AdType.Employment]: 'استخدام و فرصت‌های شغلی',
  [AdType.Care]: 'مراقبت و درخواست نیروی درمانی',
  [AdType.MedicalService]: 'خدمات پزشکی و پرستاری',
  [AdType.Equipment]: 'تجهیزات و ملزومات پزشکی',
  [AdType.Cooperation]: 'همکاری و مشارکت',
};

export const AdTypeShortLabels: Record<AdType, string> = {
  [AdType.Employment]: 'استخدام',
  [AdType.Care]: 'مراقبت',
  [AdType.MedicalService]: 'خدمات پزشکی',
  [AdType.Equipment]: 'تجهیزات پزشکی',
  [AdType.Cooperation]: 'همکاری',
};

export const AdTypeSlugs: Record<AdType, string> = {
  [AdType.Employment]: 'employment',
  [AdType.Care]: 'care',
  [AdType.MedicalService]: 'medical',
  [AdType.Equipment]: 'equipment',
  [AdType.Cooperation]: 'cooperation',
};

export const AdPublicationDestinationLabels: Record<AdPublicationDestination, string> = {
  [AdPublicationDestination.Channel]: 'کانال بله',
  [AdPublicationDestination.Group]: 'گروه بله',
};

export const AdContactRequestStatusLabels: Record<AdContactRequestStatus, string> = {
  [AdContactRequestStatus.New]: 'جدید',
  [AdContactRequestStatus.InProgress]: 'در حال پیگیری',
  [AdContactRequestStatus.Called]: 'تماس گرفته شد',
  [AdContactRequestStatus.Completed]: 'تکمیل‌شده',
  [AdContactRequestStatus.Cancelled]: 'لغوشده',
};

export const AdGenderRequirementLabels: Record<AdGenderRequirement, string> = {
  [AdGenderRequirement.Any]: 'بدون تفاوت',
  [AdGenderRequirement.Male]: 'آقا',
  [AdGenderRequirement.Female]: 'خانم',
};

export const AdSalaryTypeLabels: Record<AdSalaryType, string> = {
  [AdSalaryType.Negotiable]: 'توافقی',
  [AdSalaryType.Fixed]: 'مبلغ ثابت',
  [AdSalaryType.Range]: 'بازه مبلغ',
};

export const AdSalaryUnitLabels: Record<AdSalaryUnit, string> = {
  [AdSalaryUnit.Monthly]: 'ماهانه',
  [AdSalaryUnit.Daily]: 'روزانه',
  [AdSalaryUnit.Hourly]: 'ساعتی',
  [AdSalaryUnit.PerSession]: 'هر جلسه',
  [AdSalaryUnit.PerShift]: 'هر شیفت',
  [AdSalaryUnit.Yearly]: 'سالانه',
};

export const AdCooperationTypeLabels: Record<AdCooperationType, string> = {
  [AdCooperationType.FullTime]: 'تمام‌وقت',
  [AdCooperationType.PartTime]: 'پاره‌وقت',
  [AdCooperationType.ShiftWork]: 'شیفتی',
  [AdCooperationType.NightShift]: 'شبانه',
  [AdCooperationType.FullDayNight]: 'شبانه‌روزی',
  [AdCooperationType.Hourly]: 'ساعتی',
  [AdCooperationType.DailyWage]: 'روزمزد',
  [AdCooperationType.Shift12Hours]: 'شیفت ۱۲ ساعته',
  [AdCooperationType.Shift24Hours]: 'شیفت ۲۴ ساعته',
  [AdCooperationType.Contract]: 'قراردادی',
  [AdCooperationType.Project]: 'پروژه‌ای',
};

export const AdCareRecipientTypeLabels: Record<AdCareRecipientType, string> = {
  [AdCareRecipientType.Elderly]: 'سالمند',
  [AdCareRecipientType.Patient]: 'بیمار',
  [AdCareRecipientType.Child]: 'کودک',
  [AdCareRecipientType.Disabled]: 'فرد دارای معلولیت',
  [AdCareRecipientType.PostSurgery]: 'پس از جراحی',
  [AdCareRecipientType.Other]: 'سایر',
};

export const AdConsciousnessLevelLabels: Record<AdConsciousnessLevel, string> = {
  [AdConsciousnessLevel.Alert]: 'هوشیار',
  [AdConsciousnessLevel.Drowsy]: 'خواب‌آلود',
  [AdConsciousnessLevel.Confused]: 'گیج',
  [AdConsciousnessLevel.Unconscious]: 'بی‌هوش',
};

export const AdMobilityStatusLabels: Record<AdMobilityStatus, string> = {
  [AdMobilityStatus.Independent]: 'مستقل',
  [AdMobilityStatus.NeedsAssistance]: 'نیازمند کمک',
  [AdMobilityStatus.Wheelchair]: 'ویلچر',
  [AdMobilityStatus.Bedridden]: 'بستری در تخت',
};

export const AdServicePlaceLabels: Record<AdServicePlace, string> = {
  [AdServicePlace.Home]: 'در منزل',
  [AdServicePlace.Center]: 'مرکز درمانی',
  [AdServicePlace.Clinic]: 'کلینیک',
  [AdServicePlace.Hospital]: 'بیمارستان',
  [AdServicePlace.Online]: 'آنلاین',
};

export const AdPaymentTypeLabels: Record<AdPaymentType, string> = {
  [AdPaymentType.Negotiable]: 'توافقی',
  [AdPaymentType.Cash]: 'نقدی',
  [AdPaymentType.Card]: 'کارت به کارت',
  [AdPaymentType.Online]: 'آنلاین',
  [AdPaymentType.Installment]: 'اقساطی',
  [AdPaymentType.Insurance]: 'بیمه',
};

export const AdEquipmentConditionLabels: Record<AdEquipmentCondition, string> = {
  [AdEquipmentCondition.New]: 'نو',
  [AdEquipmentCondition.Used]: 'دست‌دوم',
  [AdEquipmentCondition.Refurbished]: 'بازسازی‌شده',
};

export const AdEquipmentTransactionTypeLabels: Record<AdEquipmentTransactionType, string> = {
  [AdEquipmentTransactionType.Sale]: 'فروش',
  [AdEquipmentTransactionType.Purchase]: 'خرید',
  [AdEquipmentTransactionType.Rent]: 'اجاره',
};

export const AdDutyTypeLabels: Record<AdDutyType, string> = {
  [AdDutyType.GeneralCare]: 'مراقبت عمومی',
  [AdDutyType.VitalSignsMonitoring]: 'کنترل علائم حیاتی',
  [AdDutyType.BloodSugarMonitoring]: 'کنترل قند خون',
  [AdDutyType.Injections]: 'تزریقات',
  [AdDutyType.WoundDressing]: 'پانسمان',
  [AdDutyType.Catheterization]: 'سونداژ',
  [AdDutyType.BathingAssistance]: 'کمک در استحمام',
  [AdDutyType.FeedingAssistance]: 'کمک در غذا خوردن',
  [AdDutyType.MobilityAssistance]: 'کمک در تحرک',
  [AdDutyType.PatientTransfer]: 'جابه‌جایی بیمار',
  [AdDutyType.MedicationManagement]: 'رسیدگی به داروها طبق نسخه',
  [AdDutyType.Housekeeping]: 'امور منزل',
  [AdDutyType.Cooking]: 'آشپزی',
  [AdDutyType.ElderlyCompanionship]: 'همراهی سالمند',
  [AdDutyType.Companionship]: 'همدمی',
  [AdDutyType.NightCare]: 'مراقبت شبانه',
  [AdDutyType.DailyStatusReport]: 'گزارش وضعیت روزانه',
  [AdDutyType.Other]: 'سایر موارد',
};

/* ============================ Helpers ============================ */

/** تبدیل Enum عددی به گزینه‌های Select. */
export function toOptions<T extends number>(
  labels: Record<T, string>,
): Array<{ value: T; label: string }> {
  return (Object.keys(labels) as unknown as T[])
    .filter((k) => !Number.isNaN(Number(k)))
    .map((k) => ({ value: Number(k) as T, label: labels[k] }));
}

/* ============================ DTOs ============================ */

export interface AdCategoryCityDto {
  cityId: number;
  cityName: string;
  citySlug: string;
  isActive: boolean;
  displayOrder: number;
}

/** نوع بلوک محتوایی صفحه فرود دسته. */
export type AdLandingBlockType =
  | 'text'
  | 'heading'
  | 'list'
  | 'table'
  | 'image'
  | 'callout'
  | 'cta';

export type AdLandingCalloutTone = 'info' | 'warning' | 'success';

/**
 * بلوک محتوایی صفحه فرود دسته. فیلدهای هر بلوک بسته به `type` معنا دارند و
 * بلوک‌های ناقص توسط بک‌اند نرمال‌سازی و فیلتر می‌شوند.
 */
export interface AdLandingBlockDto {
  type: AdLandingBlockType;
  title?: string | null;
  text?: string | null;
  /** سطح تیتر (۲ یا ۳)؛ فقط برای heading. */
  level?: number | null;
  /** آیتم‌های لیست؛ فقط برای list. */
  items?: string[] | null;
  /** لیست شماره‌دار؟ فقط برای list. */
  ordered?: boolean | null;
  /** سرستون‌های جدول؛ فقط برای table. */
  tableHeaders?: string[] | null;
  /** سطرهای جدول؛ فقط برای table. */
  tableRows?: string[][] | null;
  /** آدرس تصویر؛ فقط برای image. */
  imageUrl?: string | null;
  imageAlt?: string | null;
  caption?: string | null;
  /** لحن باکس نکات؛ فقط برای callout. */
  tone?: AdLandingCalloutTone | null;
  /** برچسب دکمه؛ فقط برای cta. */
  buttonLabel?: string | null;
  /** مقصد دکمه؛ فقط برای cta. */
  buttonHref?: string | null;
}

export interface AdCategoryDto {
  id: number;
  title: string;
  slug: string;
  description?: string | null;
  iconName?: string | null;
  parentId?: number | null;
  adType?: AdType | null;
  isPrimary: boolean;
  isActive: boolean;
  displayOrder: number;
  metaTitle?: string | null;
  metaDescription?: string | null;
  h1?: string | null;
  nameEn?: string | null;
  coverImageUrl?: string | null;
  coverImageAlt?: string | null;
  canonicalUrl?: string | null;
  primaryKeyword?: string | null;
  secondaryKeywords?: string[];
  schemaType?: string | null;
  isIndexable: boolean;
  isPublished: boolean;
  publishedAt?: string | null;
  reviewerName?: string | null;
  lastReviewedAt?: string | null;
  showInSitemap: boolean;
  activeListingCount: number;
  cities: AdCategoryCityDto[];
  children: AdCategoryDto[];
  landingBlocks: AdLandingBlockDto[];
  /* ------- محتوای اختصاصی صفحه و تنظیمات نمایش (Category CMS) ------- */
  introHtml?: string | null;
  contentHtml?: string | null;
  outroHtml?: string | null;
  faqSectionTitle?: string | null;
  ogTitle?: string | null;
  ogDescription?: string | null;
  ogImageUrl?: string | null;
  colorHex?: string | null;
  isFeatured: boolean;
  showInMenu: boolean;
  showSubCategories: boolean;
  showListingCount: boolean;
  showFilters: boolean;
  pageTemplate?: string | null;
}

export interface AdCategoryOptionDto {
  id: number;
  title: string;
  slug: string;
  parentId?: number | null;
  adType?: AdType | null;
}

export interface CreateAdCategoryPayload {
  title: string;
  slug: string;
  description?: string | null;
  iconName?: string | null;
  parentId?: number | null;
  adType?: AdType | null;
  isPrimary: boolean;
  isActive: boolean;
  displayOrder: number;
  metaTitle?: string | null;
  metaDescription?: string | null;
  h1?: string | null;
  nameEn?: string | null;
  coverImageUrl?: string | null;
  coverImageAlt?: string | null;
  canonicalUrl?: string | null;
  primaryKeyword?: string | null;
  secondaryKeywords?: string[] | null;
  schemaType?: string | null;
  isIndexable: boolean;
  isPublished: boolean;
  reviewerName?: string | null;
  lastReviewedAt?: string | null;
  showInSitemap: boolean;
  cityIds?: number[] | null;
  /** بلوک‌های محتوایی صفحه فرود (ترتیب همان ترتیب نمایش است). */
  landingBlocks?: AdLandingBlockDto[] | null;
  /* ------- محتوای اختصاصی صفحه و تنظیمات نمایش (Category CMS) ------- */
  introHtml?: string | null;
  contentHtml?: string | null;
  outroHtml?: string | null;
  faqSectionTitle?: string | null;
  ogTitle?: string | null;
  ogDescription?: string | null;
  ogImageUrl?: string | null;
  colorHex?: string | null;
  isFeatured: boolean;
  showInMenu: boolean;
  showSubCategories: boolean;
  showListingCount: boolean;
  showFilters: boolean;
  pageTemplate?: string | null;
}

/** سوال متداول صفحه فرود دسته آگهی (جدول FAQ ماژول محتوا). */
export interface AdCategoryFaqDto {
  id?: number;
  question: string;
  answer: string;
  displayOrder: number;
  isActive: boolean;
}

export interface ReorderAdCategoryPayload {
  id: number;
  displayOrder: number;
  parentId?: number | null;
}

export interface AdImageDto {
  id: string;
  url: string;
  alt?: string | null;
  displayOrder: number;
  isPrimary: boolean;
}

export interface AdImageInputDto {
  url: string;
  alt?: string | null;
  displayOrder: number;
  isPrimary: boolean;
}

export interface AdDutyDto {
  id: string;
  dutyType: AdDutyType;
  customText?: string | null;
}

export interface AdDutyInputDto {
  dutyType: AdDutyType;
  customText?: string | null;
}

export interface AdStatusHistoryDto {
  id: string;
  fromStatus?: AdStatus | null;
  toStatus: AdStatus;
  reason?: string | null;
  actorUserId?: string | null;
  actorName?: string | null;
  changedBy: number;
  changedAt: string;
}

export interface AdListingListItemDto {
  id: string;
  code: string;
  slug: string;
  title: string;
  summary?: string | null;
  type: AdType;
  categoryId: number;
  categoryTitle: string;
  subCategoryId?: number | null;
  subCategoryTitle?: string | null;
  status: AdStatus;
  isFeatured: boolean;
  featuredImageUrl?: string | null;
  province?: string | null;
  cityId?: number | null;
  cityName?: string | null;
  cityEnglishSlug?: string | null;
  region?: string | null;
  minSalary?: number | null;
  maxSalary?: number | null;
  salaryType?: AdSalaryType | null;
  salaryUnit?: AdSalaryUnit | null;
  price?: number | null;
  cooperationType?: AdCooperationType | null;
  genderRequirement?: AdGenderRequirement | null;
  requiredCount?: number | null;
  createdAt: string;
  publishedAt?: string | null;
  expiresAt?: string | null;
  viewCount: number;
  contactRequestCount: number;
  baleStatus: AdBaleDeliveryStatus;
  publicationCount: number;
}

export interface AdEmploymentDetailDto {
  jobTitle?: string | null;
  requiredCount?: number | null;
  genderRequirement: AdGenderRequirement;
  minAge?: number | null;
  maxAge?: number | null;
  educationLevel?: string | null;
  fieldOfStudy?: string | null;
  professionalCertificate?: string | null;
  workExperience?: string | null;
  skills?: string | null;
  cooperationType?: AdCooperationType | null;
  workingDays?: string | null;
  shiftStartTime?: string | null;
  shiftEndTime?: string | null;
  accommodationProvided: boolean;
  insuranceProvided: boolean;
  benefits?: string | null;
  salaryType: AdSalaryType;
  minSalary?: number | null;
  maxSalary?: number | null;
  salaryUnit?: AdSalaryUnit | null;
  extraNotes?: string | null;
}

export interface AdEmploymentDetailInputDto extends Partial<Omit<AdEmploymentDetailDto, 'genderRequirement' | 'salaryType'>> {
  genderRequirement?: AdGenderRequirement;
  salaryType?: AdSalaryType;
}

export interface AdCareRecipientDetailDto {
  recipientType: AdCareRecipientType;
  gender: AdGenderRequirement;
  approximateAge?: number | null;
  consciousnessLevel?: AdConsciousnessLevel | null;
  mobilityStatus?: AdMobilityStatus | null;
  canWalk: boolean;
  needsWheelchair: boolean;
  needsBedCare: boolean;
  needsDiaper: boolean;
  nutritionStatus?: string | null;
  cognitiveStatus?: string | null;
  hasAlzheimerOrDementia: boolean;
  needsNightCare: boolean;
  needsSpecializedCare: boolean;
  recipientCount?: number | null;
  extraNotes?: string | null;
}

export type AdCareRecipientDetailInputDto = Partial<Omit<AdCareRecipientDetailDto, 'recipientType' | 'gender'>> & {
  recipientType?: AdCareRecipientType;
  gender?: AdGenderRequirement;
};

export interface AdServiceDetailDto {
  serviceType?: string | null;
  servicePlace?: AdServicePlace | null;
  requiredDate?: string | null;
  requiredTime?: string | null;
  sessionCount?: number | null;
  patientStatus?: string | null;
  requiredEquipment?: string | null;
  paymentType?: AdPaymentType | null;
  extraNotes?: string | null;
}

export type AdServiceDetailInputDto = AdServiceDetailDto;

export interface AdEquipmentDetailDto {
  productName?: string | null;
  brand?: string | null;
  model?: string | null;
  condition: AdEquipmentCondition;
  transactionType: AdEquipmentTransactionType;
  price?: number | null;
  isRentable: boolean;
  rentDuration?: string | null;
  deliveryTerms?: string | null;
  extraNotes?: string | null;
}

export type AdEquipmentDetailInputDto = Partial<Omit<AdEquipmentDetailDto, 'condition' | 'transactionType'>> & {
  condition?: AdEquipmentCondition;
  transactionType?: AdEquipmentTransactionType;
};

export interface AdCooperationDetailDto {
  centerName?: string | null;
  centerType?: string | null;
  licenseNumber?: string | null;
  cooperationKind?: string | null;
  activityScope?: string | null;
  servicesOffered?: string | null;
  capacity?: number | null;
  contactPhone?: string | null;
  website?: string | null;
  extraNotes?: string | null;
}

export type AdCooperationDetailInputDto = AdCooperationDetailDto;

export interface AdListingDetailsDto {
  id: string;
  code: string;
  slug: string;
  title: string;
  summary?: string | null;
  description: string;
  type: AdType;
  categoryId: number;
  categoryTitle: string;
  subCategoryId?: number | null;
  subCategoryTitle?: string | null;
  serviceDefinitionId?: number | null;
  serviceDefinitionTitle?: string | null;
  featuredImageUrl?: string | null;
  status: AdStatus;
  isFeatured: boolean;
  isContactPhonePublic: boolean;
  rejectionReason?: string | null;
  validFrom?: string | null;
  expiresAt?: string | null;
  approvedAt?: string | null;
  publishedAt?: string | null;
  lastRenewedAt?: string | null;
  renewCount: number;
  province?: string | null;
  cityId?: number | null;
  cityName?: string | null;
  region?: string | null;
  neighborhood?: string | null;
  approximateAddress?: string | null;
  advertiserName?: string | null;
  publicPhone?: string | null;
  baleUsername?: string | null;
  internalContactName?: string | null;
  internalPhone?: string | null;
  internalFollowUpName?: string | null;
  internalExtension?: string | null;
  internalNotes?: string | null;
  viewCount: number;
  contactRequestCount: number;
  isDeleted: boolean;
  createdAt: string;
  updatedAt: string;
  createdByUserId?: string | null;
  employmentDetail?: AdEmploymentDetailDto | null;
  careRecipientDetail?: AdCareRecipientDetailDto | null;
  serviceDetail?: AdServiceDetailDto | null;
  equipmentDetail?: AdEquipmentDetailDto | null;
  cooperationDetail?: AdCooperationDetailDto | null;
  duties: AdDutyDto[];
  images: AdImageDto[];
  statusHistory: AdStatusHistoryDto[];
}

export interface AdPublicListingDetailDto {
  id: string;
  code: string;
  slug: string;
  title: string;
  summary?: string | null;
  description: string;
  type: AdType;
  categoryId: number;
  categoryTitle: string;
  categorySlug: string;
  subCategoryId?: number | null;
  subCategoryTitle?: string | null;
  featuredImageUrl?: string | null;
  isFeatured: boolean;
  isContactPhonePublic: boolean;
  /** آگهی راه تماس مستقیم دارد یا نه (مقدار واقعی تماس برای مهمان پنهان است). */
  hasDirectContact: boolean;
  publicPhone?: string | null;
  baleUsername?: string | null;
  advertiserName?: string | null;
  province?: string | null;
  cityId?: number | null;
  cityName?: string | null;
  cityEnglishSlug?: string | null;
  region?: string | null;
  neighborhood?: string | null;
  publishedAt?: string | null;
  expiresAt?: string | null;
  viewCount: number;
  employmentDetail?: AdEmploymentDetailDto | null;
  careRecipientDetail?: AdCareRecipientDetailDto | null;
  serviceDetail?: AdServiceDetailDto | null;
  equipmentDetail?: AdEquipmentDetailDto | null;
  cooperationDetail?: AdCooperationDetailDto | null;
  duties: AdDutyDto[];
  images: AdImageDto[];
  relatedListings: AdListingListItemDto[];
}

export interface CreateAdListingPayload {
  title: string;
  slug?: string | null;
  categoryId: number;
  subCategoryId?: number | null;
  type: AdType;
  serviceDefinitionId?: number | null;
  summary?: string | null;
  description: string;
  featuredImageUrl?: string | null;
  isFeatured: boolean;
  isContactPhonePublic: boolean;
  validFrom?: string | null;
  expiresAt?: string | null;
  province?: string | null;
  cityId?: number | null;
  region?: string | null;
  neighborhood?: string | null;
  approximateAddress?: string | null;
  advertiserName?: string | null;
  publicPhone?: string | null;
  baleUsername?: string | null;
  internalContactName?: string | null;
  internalPhone?: string | null;
  internalFollowUpName?: string | null;
  internalExtension?: string | null;
  internalNotes?: string | null;
  employmentDetail?: AdEmploymentDetailInputDto | null;
  careRecipientDetail?: AdCareRecipientDetailInputDto | null;
  serviceDetail?: AdServiceDetailInputDto | null;
  equipmentDetail?: AdEquipmentDetailInputDto | null;
  cooperationDetail?: AdCooperationDetailInputDto | null;
  duties: AdDutyInputDto[];
  images: AdImageInputDto[];
}

export type UpdateAdListingPayload = CreateAdListingPayload;

export interface AdListingQueryParams {
  pageNumber?: number;
  pageSize?: number;
  search?: string;
  categoryId?: number;
  subCategoryId?: number;
  type?: AdType;
  status?: AdStatus;
  province?: string;
  cityId?: number;
  region?: string;
  isFeatured?: boolean;
  baleStatus?: AdBaleDeliveryStatus;
  createdFrom?: string;
  createdTo?: string;
  serviceDefinitionId?: number;
  sortBy?: string;
  sortDescending?: boolean;
}

export interface AdPublicQueryParams {
  pageNumber?: number;
  pageSize?: number;
  search?: string;
  categoryId?: number;
  subCategoryId?: number;
  type?: AdType;
  province?: string;
  cityId?: number;
  region?: string;
  minSalary?: number;
  maxSalary?: number;
  cooperationType?: AdCooperationType;
  genderRequirement?: AdGenderRequirement;
  workExperience?: string;
  publishedFrom?: string;
  isFeatured?: boolean;
  sortBy?: string;
  sortDescending?: boolean;
}

/* ============================ Contact requests ============================ */

export interface AdContactRequestDto {
  id: string;
  adListingId: string;
  adCode: string;
  adTitle: string;
  fullName: string;
  phoneNumber: string;
  message?: string | null;
  status: AdContactRequestStatus;
  internalNote?: string | null;
  assignedToUserId?: string | null;
  assignedToUserName?: string | null;
  followedUpAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AdContactRequestQueryParams {
  pageNumber?: number;
  pageSize?: number;
  search?: string;
  adListingId?: string;
  status?: AdContactRequestStatus;
  createdFrom?: string;
  createdTo?: string;
  sortBy?: string;
  sortDescending?: boolean;
}

export interface CreateAdContactRequestPayload {
  adListingId: string;
  fullName: string;
  phoneNumber: string;
  message?: string | null;
  /** فیلد تله ضد اسپم؛ باید خالی بماند. */
  honeypot?: string | null;
}

export interface AdContactRequestCreatedDto {
  id: string;
  trackingCode: string;
}

export interface UpdateAdContactRequestPayload {
  status?: AdContactRequestStatus;
  internalNote?: string | null;
  assignedToUserId?: string | null;
}

/* ============================ Publications (Bale) ============================ */

export interface AdPublicationDto {
  id: string;
  adListingId: string;
  adCode: string;
  adTitle: string;
  destination: AdPublicationDestination;
  status: AdBaleDeliveryStatus;
  targetChatId?: string | null;
  messageText?: string | null;
  scheduledAtUtc?: string | null;
  sentAtUtc?: string | null;
  nextAttemptAtUtc?: string | null;
  attemptCount: number;
  maxAttempts: number;
  lastError?: string | null;
  externalMessageId?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AdPublicationQueryParams {
  pageNumber?: number;
  pageSize?: number;
  adListingId?: string;
  destination?: AdPublicationDestination;
  status?: AdBaleDeliveryStatus;
  scheduledFrom?: string;
  scheduledTo?: string;
  sortDescending?: boolean;
}

export interface ScheduleAdPublicationPayload {
  publishToChannel: boolean;
  publishToGroup: boolean;
  /** ساعت محلی ایران به شکل ISO محلی */
  scheduledAtLocal: string;
  messageText?: string | null;
}

/** انتشار فوری آگهی در بله (بدون زمان‌بندی). */
export interface PublishAdPublicationNowPayload {
  publishToChannel: boolean;
  publishToGroup: boolean;
  messageText?: string | null;
  templateId?: number | null;
}

export interface UpdateAdPublicationSchedulePayload {
  scheduledAtLocal?: string | null;
  messageText?: string | null;
}

export interface AdPublicationPreviewRequest {
  adListingId: string;
  templateId?: number | null;
  messageTextOverride?: string | null;
}

export interface AdPublicationPreviewDto {
  messageText: string;
  templateId?: number | null;
  templateTitle?: string | null;
}

/* ============================ Bale settings / templates ============================ */

export interface AdBaleSettingsDto {
  hasBotToken: boolean;
  botTokenMasked?: string | null;
  channelId?: string | null;
  groupId?: string | null;
  channelEnabled: boolean;
  groupEnabled: boolean;
  signature?: string | null;
  showPhoneNumber: boolean;
  showAdCode: boolean;
  showDetailsLink: boolean;
  sendFeaturedImage: boolean;
  publicSiteBaseUrl?: string | null;
  dryRun: boolean;
  updatedAt?: string | null;
}

export interface UpdateAdBaleSettingsPayload {
  botToken?: string | null;
  clearBotToken?: boolean;
  channelId?: string | null;
  groupId?: string | null;
  channelEnabled: boolean;
  groupEnabled: boolean;
  signature?: string | null;
  showPhoneNumber: boolean;
  showAdCode: boolean;
  showDetailsLink: boolean;
  sendFeaturedImage: boolean;
  publicSiteBaseUrl?: string | null;
  dryRun: boolean;
}

export interface AdBaleTemplateDto {
  id: number;
  title: string;
  categoryId?: number | null;
  categoryTitle?: string | null;
  adType?: AdType | null;
  body: string;
  isDefault: boolean;
  isActive: boolean;
  createdAt: string;
  updatedAt?: string | null;
}

export interface CreateAdBaleTemplatePayload {
  title: string;
  categoryId?: number | null;
  adType?: AdType | null;
  body: string;
  isDefault: boolean;
  isActive: boolean;
}

export type UpdateAdBaleTemplatePayload = CreateAdBaleTemplatePayload;

export interface AdBaleTestResultDto {
  success: boolean;
  botName?: string | null;
  botUsername?: string | null;
  error?: string | null;
}

/** مقصد کشف‌شده بله به‌همراه شناسه عددی معتبر. */
export interface AdBaleDiscoveredChatDto {
  chatId: string;
  title?: string | null;
  username?: string | null;
  type?: string | null;
}

export interface AdBaleDiscoverChatsResultDto {
  success: boolean;
  error?: string | null;
  chats: AdBaleDiscoveredChatDto[];
}

export interface AdBaleDestinationTestResultDto {
  destination: AdPublicationDestination;
  chatId?: string | null;
  success: boolean;
  error?: string | null;
}

export interface AdBaleTestSendResultDto {
  success: boolean;
  error?: string | null;
  message: string;
  successCount: number;
  failureCount: number;
  results: AdBaleDestinationTestResultDto[];
}

/* ============================ Dashboard ============================ */

export interface AdDashboardCategoryStatDto {
  categoryId: number;
  categoryTitle: string;
  count: number;
}

export interface AdDashboardTrendPointDto {
  date: string;
  createdCount: number;
  publishedCount: number;
}

export interface AdDashboardStatsDto {
  totalListings: number;
  draftCount: number;
  pendingApprovalCount: number;
  approvedCount: number;
  publishedCount: number;
  rejectedCount: number;
  expiredCount: number;
  archivedCount: number;
  scheduledForBaleCount: number;
  totalViews: number;
  totalContactRequests: number;
  newContactRequests: number;
  baleSentCount: number;
  baleFailedCount: number;
  publishedTodayCount: number;
  createdThisWeekCount: number;
  totalCategories: number;
  activeCategories: number;
  publishedCategoryPages: number;
  indexableCategoryPages: number;
  noindexCategoryPages: number;
  categoriesWithoutListings: number;
  categoriesWithoutMetaDescription: number;
  byCategory: AdDashboardCategoryStatDto[];
  trend: AdDashboardTrendPointDto[];
}

/* ============================ Sitemap ============================ */

/** آیتم Sitemap آگهی‌های منتشرشده؛ دقیقاً مطابق پاسخ «GET /api/public/ads/sitemap». */
export interface AdSitemapItemDto {
  slug: string;
  cityEnglishSlug?: string | null;
  updatedAt?: string | null;
  publishedAt?: string | null;
  isFeatured: boolean;
  type: AdType;
}

/* ============================ My listings (user) ============================ */

/**
 * ورودی محدود ثبت آگهی توسط کاربر عادی (درمانگر یا متقاضی خدمات).
 * فقط فیلدهای عمومی مجازند؛ وضعیت، نامک، SEO، «ویژه» و اطلاعات مدیریتی
 * کاملاً توسط سرور تعیین می‌شوند. دقیقاً مطابق «CreateMyAdListingDto» بک‌اند.
 */
export interface CreateMyAdListingPayload {
  title: string;
  categoryId: number;
  subCategoryId?: number | null;
  type: AdType;
  summary?: string | null;
  description?: string | null;
  isContactPhonePublic: boolean;
  province?: string | null;
  cityId?: number | null;
  region?: string | null;
  advertiserName?: string | null;
  publicPhone?: string | null;
  /** نام کاربری بله برای گفت‌وگوی مستقیم (بدون @). */
  baleUsername?: string | null;
  employmentDetail?: AdEmploymentDetailInputDto | null;
  careRecipientDetail?: AdCareRecipientDetailInputDto | null;
  serviceDetail?: AdServiceDetailInputDto | null;
}

/** فیلترهای فهرست «آگهی‌های من». */
export interface AdMyListingQueryParams {
  pageNumber?: number;
  pageSize?: number;
  status?: AdStatus;
}

/** کارت آگهی در بخش «آگهی‌های من» (فقط اطلاعات عمومی و مالکانه). */
export interface AdMyListingItemDto {
  id: string;
  code: string;
  slug: string;
  title: string;
  type: AdType;
  categoryId: number;
  categoryTitle: string;
  subCategoryId?: number | null;
  subCategoryTitle?: string | null;
  status: AdStatus;
  /** دلیل رد آگهی (در صورت رد شدن توسط ادمین). */
  rejectionReason?: string | null;
  /** نامک انگلیسی شهر (برای ساخت آدرس عمومی آگهی بدون ریدایرکت). */
  cityEnglishSlug?: string | null;
  createdAt: string;
  publishedAt?: string | null;
  expiresAt?: string | null;
}
