// انواع داده‌های پلتفرم چندسازمانی (Multi-Tenant SaaS) — مطابق DTOهای Backend.

export interface PagedResponse<T> {
  items: T[];
  totalCount: number;
  pageNumber: number;
  pageSize: number;
  totalPages: number;
  hasPreviousPage: boolean;
  hasNextPage: boolean;
}

// ===================== Enums (مقدار عددی منطبق با Backend) =====================

export enum OrganizationType {
  NursingInstitute = 1,
  HomeCareCompany = 2,
  Hospital = 3,
  Pharmacy = 4,
  Laboratory = 5,
  NursingHome = 6,
  RehabilitationCenter = 7,
  MedicalCenter = 8,
  Other = 99,
}

export enum OrganizationStatus {
  PendingApproval = 0,
  Active = 1,
  Suspended = 2,
  Rejected = 3,
  Inactive = 4,
}

export enum OrganizationMemberStatus {
  Pending = 0,
  Active = 1,
  Suspended = 2,
  Removed = 3,
}

export enum OrganizationInvitationStatus {
  Pending = 0,
  Accepted = 1,
  Revoked = 2,
  Expired = 3,
}

export enum SubscriptionStatus {
  Trial = 0,
  PendingPayment = 1,
  Active = 2,
  Expired = 3,
  Suspended = 4,
  Cancelled = 5,
}

export enum BillingPeriod {
  Monthly = 1,
  Quarterly = 2,
  SemiAnnual = 3,
  Annual = 4,
  Custom = 9,
}

export enum SubscriptionPaymentStatus {
  Pending = 0,
  Paid = 1,
  Failed = 2,
  Refunded = 3,
}

export enum SubscriptionRequestStatus {
  Pending = 0,
  Approved = 1,
  Rejected = 2,
  Cancelled = 3,
}

export enum CommissionSettlementStatus {
  Unsettled = 0,
  PartiallySettled = 1,
  Settled = 2,
}

export enum OrganizationTransactionType {
  SubscriptionPayment = 1,
  SubscriptionRefund = 2,
  ModuleAddOn = 3,
  CapacityAddOn = 4,
  CommissionCharge = 5,
  Adjustment = 6,
}

export enum TransactionDirection {
  Credit = 1,
  Debit = 2,
}

export enum PatientOrganizationStatus {
  Active = 1,
  Pending = 2,
  Suspended = 3,
  Discharged = 4,
}

export enum PatientRecordAccessLevel {
  ReadOnly = 1,
  Full = 2,
}

export enum EmployeeCollaborationStatus {
  Active = 1,
  OnLeave = 2,
  Suspended = 3,
  Terminated = 4,
}

export const ORGANIZATION_TYPE_TITLES: Record<number, string> = {
  1: 'مؤسسه خدمات پرستاری',
  2: 'شرکت مراقبت در منزل',
  3: 'بیمارستان',
  4: 'داروخانه',
  5: 'آزمایشگاه',
  6: 'خانه سالمندان',
  7: 'مرکز توانبخشی',
  8: 'مرکز درمانی',
  99: 'سایر',
};

export const ORGANIZATION_STATUS_TITLES: Record<number, string> = {
  0: 'در انتظار تأیید',
  1: 'فعال',
  2: 'تعلیق‌شده',
  3: 'ردشده',
  4: 'غیرفعال',
};

export const SUBSCRIPTION_STATUS_TITLES: Record<number, string> = {
  0: 'دوره آزمایشی',
  1: 'در انتظار پرداخت',
  2: 'فعال',
  3: 'منقضی‌شده',
  4: 'تعلیق‌شده',
  5: 'لغو‌شده',
};

export const BILLING_PERIOD_TITLES: Record<number, string> = {
  1: 'ماهانه',
  2: 'سه‌ماهه',
  3: 'شش‌ماهه',
  4: 'سالانه',
  9: 'سفارشی',
};

export const MEMBER_STATUS_TITLES: Record<number, string> = {
  0: 'در انتظار پذیرش',
  1: 'فعال',
  2: 'تعلیق‌شده',
  3: 'حذف‌شده',
};

export const TRANSACTION_TYPE_TITLES: Record<number, string> = {
  1: 'پرداخت اشتراک',
  2: 'بازگشت وجه اشتراک',
  3: 'خرید ماژول',
  4: 'خرید ظرفیت',
  5: 'کمیسیون خدمات',
  6: 'اصلاحیه',
};

export const SETTLEMENT_STATUS_TITLES: Record<number, string> = {
  0: 'تسویه‌نشده',
  1: 'تسویه جزئی',
  2: 'تسویه‌شده',
};

export const SUBSCRIPTION_REQUEST_STATUS_TITLES: Record<number, string> = {
  0: 'در انتظار بررسی',
  1: 'تأییدشده',
  2: 'ردشده',
  3: 'لغو‌شده',
};

// ===================== Organization =====================

export interface OrganizationQueryFilter {
  pageNumber?: number;
  pageSize?: number;
  name?: string;
  type?: OrganizationType;
  status?: OrganizationStatus;
  city?: string;
  subscriptionPlanId?: number;
  createdFrom?: string;
  createdTo?: string;
  subscriptionExpiringSoon?: boolean;
  sortBy?: string;
  sortDescending?: boolean;
}

export interface OrganizationListItemDto {
  id: number;
  name: string;
  slug: string;
  type: OrganizationType;
  typeTitle: string;
  status: OrganizationStatus;
  statusTitle: string;
  city?: string | null;
  province?: string | null;
  contactEmail?: string | null;
  contactPhone?: string | null;
  isActive: boolean;
  createdAt: string;
  ownerUserId?: string | null;
  ownerName?: string | null;
  logoUrl?: string | null;
  primaryColor?: string | null;
  subscriptionPlanName?: string | null;
  subscriptionPlanId?: number | null;
  subscriptionStatus?: SubscriptionStatus | null;
  subscriptionEndDate?: string | null;
  patientCount: number;
  employeeCount: number;
}

export interface OrganizationLookupDto {
  id: number;
  name: string;
  slug: string;
  type: OrganizationType;
  typeTitle: string;
}

export interface OrganizationOwnerDto {
  userId: string;
  fullName: string;
  email?: string | null;
  phoneNumber?: string | null;
}

export interface OrganizationDetailDto {
  id: number;
  name: string;
  slug: string;
  type: OrganizationType;
  typeTitle: string;
  status: OrganizationStatus;
  statusTitle: string;
  city?: string | null;
  province?: string | null;
  address?: string | null;
  contactEmail?: string | null;
  contactPhone?: string | null;
  description?: string | null;
  registrationNumber?: string | null;
  ownerUserId?: string | null;
  owner?: OrganizationOwnerDto | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  approvedAt?: string | null;
  suspendedAt?: string | null;
  suspensionReason?: string | null;
  rejectedAt?: string | null;
  rejectionReason?: string | null;
  branding: OrganizationBrandingDto;
  settings: OrganizationSettingsDto;
  subscription?: OrganizationSubscriptionSummaryDto | null;
  usage: OrganizationUsageSummaryDto;
  memberCount: number;
  patientCount: number;
  employeeCount: number;
}

export interface CreateOrganizationDto {
  name: string;
  slug?: string | null;
  type: OrganizationType;
  city?: string | null;
  province?: string | null;
  address?: string | null;
  contactEmail?: string | null;
  contactPhone?: string | null;
  description?: string | null;
  registrationNumber?: string | null;
  ownerUserId?: string | null;
  subscriptionPlanId?: number | null;
  activateImmediately?: boolean;
}

export interface UpdateOrganizationDto {
  name: string;
  type: OrganizationType;
  city?: string | null;
  province?: string | null;
  address?: string | null;
  contactEmail?: string | null;
  contactPhone?: string | null;
  description?: string | null;
  registrationNumber?: string | null;
  isActive: boolean;
}

export interface OrganizationActionDto {
  reason?: string | null;
}

export interface OrganizationBrandingDto {
  displayName?: string | null;
  logoUrl?: string | null;
  faviconUrl?: string | null;
  loginBackgroundUrl?: string | null;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  supportPhone?: string | null;
  supportEmail?: string | null;
  websiteUrl?: string | null;
}

export interface OrganizationSettingsDto {
  defaultCulture: string;
  timeZone: string;
  allowPublicRegistration: boolean;
  autoApprovePatients: boolean;
  enforceTwoFactorForAdmins: boolean;
  defaultAppointmentDurationMinutes: number;
}

export interface OrganizationUsageSummaryDto {
  patientCount: number;
  maxPatients: number;
  employeeCount: number;
  maxEmployees: number;
  managerCount: number;
  maxManagers: number;
  storageUsedBytes: number;
  maxStorageMb: number;
}

// ===================== Sidebar modules =====================

/// وضعیت یک زیرآیتم (زیرمنو) ماژول برای یک سازمان.
export interface OrganizationSidebarSubItemStateDto {
  key: string;
  displayName: string;
  sortOrder: number;
  isEnabled: boolean;
  isDefaultEnabled: boolean;
}

/// وضعیت یک ماژول (آیتم نوار ابزار کناری) به همراه زیرمنوهای آن برای یک سازمان.
export interface OrganizationSidebarItemStateDto {
  key: string;
  displayName: string;
  group: string;
  sortOrder: number;
  isEnabled: boolean;
  isDefaultEnabled: boolean;
  subItems: OrganizationSidebarSubItemStateDto[];
}

export interface SetSidebarItemStateDto {
  isEnabled: boolean;
}

// ===================== Tenant / Branding =====================

export interface TenantBrandingDto {
  organizationId: number;
  organizationName: string;
  organizationSlug: string;
  displayName: string;
  logoUrl?: string | null;
  faviconUrl?: string | null;
  loginBackgroundUrl?: string | null;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  supportPhone?: string | null;
  supportEmail?: string | null;
  websiteUrl?: string | null;
  organizationType: string;
  subscriptionStatus: string;
}

export interface MyOrganizationDto {
  organizationId: number;
  name: string;
  slug: string;
  type: OrganizationType;
  logoUrl?: string | null;
  primaryColor?: string | null;
  roleName?: string | null;
  jobTitle?: string | null;
  isOwner: boolean;
  isDefault: boolean;
  isCurrent: boolean;
  status: OrganizationMemberStatus;
  organizationStatus: OrganizationStatus;
}

export interface SwitchOrganizationDto {
  organizationId: number;
  impersonate?: boolean;
  reason?: string | null;
}

export interface SwitchOrganizationResultDto {
  token: string;
  organizationId: number;
  organizationName: string;
  organizationSlug: string;
  roleName?: string | null;
  branding: TenantBrandingDto;
}

// ===================== Members =====================

export interface OrganizationMemberQueryFilter {
  pageNumber?: number;
  pageSize?: number;
  search?: string;
  status?: OrganizationMemberStatus;
  organizationRoleId?: number;
  onlyOwners?: boolean;
}

export interface OrganizationMemberDto {
  id: number;
  userId: string;
  fullName: string;
  email?: string | null;
  phoneNumber?: string | null;
  nationalCode?: string | null;
  organizationRoleId?: number | null;
  roleName?: string | null;
  roleDisplayName?: string | null;
  jobTitle?: string | null;
  status: OrganizationMemberStatus;
  statusTitle: string;
  isOwner: boolean;
  isDefault: boolean;
  isUserActive: boolean;
  joinedAt: string;
  removedAt?: string | null;
  permissions: string[];
}

export interface AddOrganizationMemberDto {
  userId?: string | null;
  identifier?: string | null;
  fullName?: string | null;
  firstName?: string | null;
  lastName?: string | null;
  jobTitle?: string | null;
  organizationRoleId?: number | null;
  department?: string | null;
  employeeCode?: string | null;
  setAsDefault?: boolean;
  sendInvitationIfNotFound?: boolean;
  password?: string | null;
  /** در صورت نبود کاربر، یک حساب کاربری جدید با رمز عبور ساخته شود (برای ایجاد «کاربر ادمین سازمان»). */
  createUserIfNotFound?: boolean;
  /** آیا کاربر مالک سازمان شود؟ (فقط Super Admin / مالک سازمان مجاز است) */
  isOwner?: boolean;
}

export interface AddOrganizationMemberResultDto {
  createdInvitation: boolean;
  /** آیا حساب کاربری جدید ساخته شد؟ */
  createdUser: boolean;
  memberId?: number | null;
  userId?: string | null;
  invitationId?: number | null;
  invitationToken?: string | null;
  message: string;
}

/** تخصیص یا انتقال کاربر (همراه با نقش سازمانی) به سازمان دلخواه؛ فقط برای Super Admin. */
export interface AssignOrganizationToUserDto {
  organizationId: number;
  organizationRoleId?: number | null;
  jobTitle?: string | null;
  /** حذف عضویت از سایر سازمان‌ها (انتقال کامل). */
  removeFromOtherOrganizations?: boolean;
  /** تنظیم سازمان مقصد به‌عنوان سازمان پیش‌فرض کاربر. */
  setAsDefault?: boolean;
}

export interface UpdateOrganizationMemberDto {
  organizationRoleId?: number | null;
  jobTitle?: string | null;
  status?: OrganizationMemberStatus | null;
  isDefault?: boolean | null;
  isOwner?: boolean | null;
  directPermissionKeysCsv?: string | null;
}

export interface OrganizationInvitationQueryFilter {
  pageNumber?: number;
  pageSize?: number;
  status?: OrganizationInvitationStatus;
  search?: string;
}

export interface OrganizationInvitationDto {
  id: number;
  identifier: string;
  fullName?: string | null;
  organizationRoleId?: number | null;
  roleDisplayName?: string | null;
  jobTitle?: string | null;
  status: OrganizationInvitationStatus;
  statusTitle: string;
  token: string;
  createdAt: string;
  expiresAt: string;
  acceptedAt?: string | null;
  revokedAt?: string | null;
}

export interface AcceptInvitationDto {
  token: string;
  password?: string | null;
  firstName?: string | null;
  lastName?: string | null;
}

// ===================== Roles & Permissions =====================

export interface OrganizationRoleDto {
  id: number;
  name: string;
  displayName: string;
  description?: string | null;
  isSystem: boolean;
  isDefault: boolean;
  isActive: boolean;
  sortOrder: number;
  memberCount: number;
  permissions: string[];
}

export interface UpsertOrganizationRoleDto {
  name: string;
  displayName?: string | null;
  description?: string | null;
  isDefault: boolean;
  isActive: boolean;
  sortOrder: number;
  permissions: string[];
}

export interface PermissionItemDto {
  key: string;
  displayName: string;
}

export interface PermissionGroupDto {
  group: string;
  displayName: string;
  description?: string | null;
  permissions: PermissionItemDto[];
}

export interface PermissionCatalogDto {
  groups: PermissionGroupDto[];
}

// ===================== Subscription Plans =====================

export interface SubscriptionPlanModuleDto {
  moduleKey: string;
  displayName: string;
  isIncluded: boolean;
}

export interface SubscriptionPlanDto {
  id: number;
  name: string;
  code: string;
  description?: string | null;
  price: number;
  billingPeriod: BillingPeriod;
  billingPeriodTitle: string;
  maxPatients: number;
  maxEmployees: number;
  maxManagers: number;
  maxStorageMb: number;
  trialDays: number;
  renewalGraceDays: number;
  isCustom: boolean;
  isActive: boolean;
  supportTier?: string | null;
  featureHighlights?: string | null;
  sortOrder: number;
  subscriberCount: number;
  modules: SubscriptionPlanModuleDto[];
}

export interface UpsertSubscriptionPlanDto {
  name: string;
  code: string;
  description?: string | null;
  price: number;
  billingPeriod: BillingPeriod;
  maxPatients: number;
  maxEmployees: number;
  maxManagers: number;
  maxStorageMb: number;
  trialDays: number;
  renewalGraceDays: number;
  isCustom: boolean;
  isActive: boolean;
  supportTier?: string | null;
  featureHighlights?: string | null;
  sortOrder: number;
  includedModules?: string[] | null;
}

// ===================== Organization Subscription =====================

export interface SubscriptionPaymentDto {
  id: number;
  amount: number;
  discountAmount: number;
  netAmount: number;
  currency: string;
  status: SubscriptionPaymentStatus;
  statusTitle: string;
  method: string;
  referenceNumber?: string | null;
  periodStart: string;
  periodEnd: string;
  paymentDate: string;
  notes?: string | null;
}

export interface OrganizationSubscriptionSummaryDto {
  id?: number | null;
  subscriptionPlanId?: number | null;
  planName?: string | null;
  status: SubscriptionStatus;
  statusTitle: string;
  startDate?: string | null;
  endDate?: string | null;
  trialEndDate?: string | null;
  graceEndDate?: string | null;
  autoRenew: boolean;
  discountPercent: number;
  couponCode?: string | null;
  priceOverride?: number | null;
  effectivePrice: number;
  extraPatientCapacity: number;
  extraEmployeeCapacity: number;
  daysRemaining: number;
  isExpired: boolean;
  inGracePeriod: boolean;
}

export interface OrganizationSubscriptionDto extends OrganizationSubscriptionSummaryDto {
  organizationId: number;
  organizationName: string;
  payments: SubscriptionPaymentDto[];
}

export interface CreateOrganizationSubscriptionDto {
  subscriptionPlanId: number;
  startDate?: string | null;
  startWithTrial: boolean;
  discountPercent: number;
  couponCode?: string | null;
  priceOverride?: number | null;
  autoRenew: boolean;
}

export interface RenewSubscriptionDto {
  billingPeriod?: number | null;
  discountPercent: number;
  couponCode?: string | null;
  amountOverride?: number | null;
  notes?: string | null;
}

// ===================== Organization Subscription Requests =====================

export interface SubscriptionRequestDto {
  id: number;
  organizationId: number;
  organizationName: string;
  subscriptionPlanId: number;
  planName: string;
  status: SubscriptionRequestStatus;
  statusTitle: string;
  requestedByUserId: string;
  requestedByName?: string | null;
  note?: string | null;
  reviewNote?: string | null;
  reviewedAt?: string | null;
  createdAt: string;
}

export interface CreateSubscriptionRequestDto {
  subscriptionPlanId: number;
  note?: string | null;
}

export interface SubscriptionRequestQueryFilter {
  pageNumber?: number;
  pageSize?: number;
  organizationId?: number;
  status?: SubscriptionRequestStatus;
}

export interface ReviewSubscriptionRequestDto {
  reviewNote?: string | null;
  activateSubscription: boolean;
  startWithTrial: boolean;
}

export interface ChangeSubscriptionPlanDto {
  newPlanId: number;
  prorate?: boolean;
  discountPercent: number;
  reason?: string | null;
}

export interface RecordSubscriptionPaymentDto {
  amount: number;
  discountAmount: number;
  currency: string;
  method: string;
  referenceNumber?: string | null;
  couponCode?: string | null;
  paymentDate?: string | null;
  notes?: string | null;
  idempotencyKey?: string | null;
}

export interface AddCapacityDto {
  extraPatientCapacity: number;
  extraEmployeeCapacity: number;
  chargedAmount?: number | null;
  notes?: string | null;
}

export interface CapacityCheckResultDto {
  allowed: boolean;
  metricKey: string;
  current: number;
  limit: number;
  remaining: number;
  message: string;
  canPurchaseMore: boolean;
}

// ===================== Finance =====================

export interface OrganizationTransactionDto {
  id: number;
  organizationId: number;
  organizationName: string;
  type: OrganizationTransactionType;
  typeTitle: string;
  direction: TransactionDirection;
  amount: number;
  currency: string;
  description?: string | null;
  occurredAt: string;
}

export interface OrganizationTransactionQueryFilter {
  pageNumber?: number;
  pageSize?: number;
  organizationId?: number;
  type?: OrganizationTransactionType;
  from?: string;
  to?: string;
}

export interface OrganizationCommissionDto {
  id: number;
  organizationId: number;
  organizationName: string;
  title: string;
  commissionPercent: number;
  calculationBase: string;
  applicableServiceKeysCsv?: string | null;
  startDate: string;
  endDate?: string | null;
  isActive: boolean;
  settlementStatus: CommissionSettlementStatus;
  settlementStatusTitle: string;
  accruedAmount: number;
  settledAmount: number;
  outstandingAmount: number;
  notes?: string | null;
}

export interface UpsertOrganizationCommissionDto {
  title: string;
  commissionPercent: number;
  calculationBase: string;
  applicableServiceKeysCsv?: string | null;
  startDate?: string | null;
  endDate?: string | null;
  isActive: boolean;
  notes?: string | null;
}

export interface OrganizationFinancialSummaryDto {
  organizationId: number;
  organizationName: string;
  totalSubscriptionRevenue: number;
  totalCommissionAccrued: number;
  totalCommissionSettled: number;
  outstandingCommission: number;
  outstandingDebt: number;
  paymentCount: number;
  lastPaymentDate?: string | null;
}

// ===================== Audit =====================

export interface OrganizationAuditQueryFilter {
  pageNumber?: number;
  pageSize?: number;
  action?: string;
  entityName?: string;
  userId?: string;
  from?: string;
  to?: string;
}

export interface OrganizationAuditLogDto {
  id: number;
  organizationId?: number | null;
  organizationName?: string | null;
  userId?: string | null;
  userDisplayName?: string | null;
  action: string;
  entityName?: string | null;
  entityId?: string | null;
  description?: string | null;
  isImpersonation: boolean;
  impersonationReason?: string | null;
  ipAddress?: string | null;
  occurredAt: string;
}

// ===================== Super Admin Dashboard =====================

export interface OrganizationGrowthPointDto {
  period: string;
  count: number;
}

export interface OrganizationTypeBreakdownDto {
  type: OrganizationType;
  typeTitle: string;
  count: number;
}

export interface SuperAdminDashboardDto {
  totalOrganizations: number;
  activeOrganizations: number;
  pendingOrganizations: number;
  suspendedOrganizations: number;
  activeSubscriptions: number;
  expiredSubscriptions: number;
  trialSubscriptions: number;
  totalPatients: number;
  totalEmployees: number;
  activeUsers: number;
  subscriptionRevenue: number;
  commissionRevenue: number;
  outstandingDebt: number;
  newOrganizationsLast30Days: number;
  growth: OrganizationGrowthPointDto[];
  typeBreakdown: OrganizationTypeBreakdownDto[];
}

export interface OrganizationPerformanceDto {
  organizationId: number;
  patientCount: number;
  activePatientCount: number;
  employeeCount: number;
  memberCount: number;
  nursingReportCount: number;
  serviceRequestCount: number;
  vitalSignCount: number;
  lastActivityAt?: string | null;
}

// ===================== Global directory =====================

export interface GlobalPatientQueryFilter {
  pageNumber?: number;
  pageSize?: number;
  search?: string;
  organizationId?: number;
  organizationType?: OrganizationType;
  linkStatus?: PatientOrganizationStatus;
  multiOrganizationOnly?: boolean;
}

export interface GlobalPatientOrganizationLinkDto {
  organizationId: number;
  organizationName: string;
  organizationType: OrganizationType;
  organizationTypeTitle: string;
  organizationPatientCode?: string | null;
  status: PatientOrganizationStatus;
  statusTitle: string;
  isPrimary: boolean;
  accessLevel: PatientRecordAccessLevel;
  linkedAt: string;
}

export interface GlobalPatientListItemDto {
  careRecipientId: number;
  fullName: string;
  nationalCode?: string | null;
  phoneNumber?: string | null;
  dateOfBirth: string;
  age?: number | null;
  currentStatus: string;
  primaryDiagnosis: string;
  isRemovedFromPatientsList: boolean;
  createdAt: string;
  organizationCount: number;
  organizations: GlobalPatientOrganizationLinkDto[];
}

export interface GlobalPatientDetailDto extends GlobalPatientListItemDto {
  medicalHistory: string;
  needs: string;
  address: string;
  familyMemberName?: string | null;
  responsibleNurseName?: string | null;
  vitalSignCount: number;
  nursingReportCount: number;
}

export interface GlobalEmployeeQueryFilter {
  pageNumber?: number;
  pageSize?: number;
  search?: string;
  organizationId?: number;
  jobTitle?: string;
  collaborationStatus?: EmployeeCollaborationStatus;
  roleName?: string;
}

export interface GlobalEmployeeOrganizationLinkDto {
  organizationId: number;
  organizationName: string;
  organizationType: OrganizationType;
  organizationTypeTitle: string;
  jobTitle?: string | null;
  department?: string | null;
  employeeCode?: string | null;
  roleName?: string | null;
  status: EmployeeCollaborationStatus;
  statusTitle: string;
  joinedAt: string;
  leftAt?: string | null;
}

export interface GlobalEmployeeListItemDto {
  userId: string;
  fullName: string;
  nationalCode?: string | null;
  phoneNumber?: string | null;
  email?: string | null;
  isActive: boolean;
  identityRoles: string[];
  organizationCount: number;
  firstJoinedAt?: string | null;
  organizations: GlobalEmployeeOrganizationLinkDto[];
}

// ===================== Organization Managers (Super Admin) =====================

export interface OrganizationManagerQueryFilter {
  pageNumber?: number;
  pageSize?: number;
  search?: string;
  organizationId?: number;
  isActive?: boolean;
  onlyOwners?: boolean;
  roleName?: string;
}

export interface OrganizationManagerLinkDto {
  memberId: number;
  organizationId: number;
  organizationName: string;
  organizationType: OrganizationType;
  organizationTypeTitle: string;
  organizationRoleId?: number | null;
  roleName?: string | null;
  roleDisplayName?: string | null;
  jobTitle?: string | null;
  isOwner: boolean;
  status: OrganizationMemberStatus;
  statusTitle: string;
  joinedAt: string;
  permissions: string[];
}

export interface OrganizationManagerListItemDto {
  userId: string;
  fullName: string;
  nationalCode?: string | null;
  phoneNumber?: string | null;
  email?: string | null;
  isActive: boolean;
  isLocked: boolean;
  lastLoginDate?: string | null;
  identityRoles: string[];
  managerOrganizationCount: number;
  organizations: OrganizationManagerLinkDto[];
}

export type OrganizationManagerDetailDto = OrganizationManagerListItemDto;

export interface UpdateOrganizationManagerAccountDto {
  isActive: boolean;
  reason?: string | null;
}

export interface UpdateOrganizationManagerProfileDto {
  firstName: string;
  lastName: string;
  nationalCode?: string | null;
  phoneNumber?: string | null;
  email?: string | null;
}

export interface ResetOrganizationManagerPasswordDto {
  newPassword: string;
}

export interface UpdateOrganizationManagerAccessDto {
  organizationRoleId?: number | null;
  isOwner?: boolean | null;
  directPermissionKeysCsv?: string | null;
}
