/**
 * تایپ‌ها، Enumها، برچسب‌ها و DTOهای «کسب‌وکار و درآمدزایی» بازار سالمندیار (فاز ۴).
 * مقادیر Enumها عددی و مطابق بک‌اند است؛ نام فیلدها camelCase و مطابق
 * DTOهای بک‌اند (MarketplaceBusinessDtos) هستند.
 */

/* ============================ Enums ============================ */

/** دامنهٔ اعمال قاعدهٔ کمیسیون پلتفرم. */
export enum MarketplaceCommissionScope {
  Global = 0,
  Category = 1,
  Provider = 2,
}

/** روش پرداخت بازار. */
export enum MarketplacePaymentMethod {
  Online = 1,
  Cash = 2,
  CardToCard = 3,
  Wallet = 4,
  Installment = 5,
}

/** وضعیت پرداخت یک رزرو. */
export enum MarketplacePaymentStatus {
  Pending = 0,
  Paid = 1,
  Failed = 2,
  Refunded = 3,
  PartiallyRefunded = 4,
}

/** وضعیت تسویهٔ مالی ارائه‌دهنده. */
export enum MarketplaceSettlementStatus {
  Requested = 0,
  Processing = 1,
  Paid = 2,
  Rejected = 3,
  Cancelled = 4,
}

/** وضعیت قرارداد بازار بین متقاضی و ارائه‌دهنده. */
export enum MarketplaceContractStatus {
  Draft = 0,
  AwaitingSeekerSignature = 1,
  AwaitingProviderSignature = 2,
  Active = 3,
  Completed = 4,
  Cancelled = 5,
}

/** وضعیت اشتراک ارائه‌دهنده (مطابق Salmandyar.Domain.Enums.SubscriptionStatus). */
export enum SubscriptionStatus {
  Trial = 0,
  PendingPayment = 1,
  Active = 2,
  Expired = 3,
  Suspended = 4,
  Cancelled = 5,
}

/** دورهٔ پرداخت پلن اشتراک (مطابق Salmandyar.Domain.Enums.BillingPeriod). */
export enum BillingPeriod {
  Monthly = 1,
  Quarterly = 2,
  SemiAnnual = 3,
  Annual = 4,
  Custom = 9,
}

/* ============================ Labels ============================ */

export const MarketplaceCommissionScopeLabels: Record<MarketplaceCommissionScope, string> = {
  [MarketplaceCommissionScope.Global]: 'سراسری',
  [MarketplaceCommissionScope.Category]: 'دستهٔ خدمت',
  [MarketplaceCommissionScope.Provider]: 'ارائه‌دهنده',
};

export const MarketplacePaymentMethodLabels: Record<MarketplacePaymentMethod, string> = {
  [MarketplacePaymentMethod.Online]: 'آنلاین',
  [MarketplacePaymentMethod.Cash]: 'نقدی',
  [MarketplacePaymentMethod.CardToCard]: 'کارت به کارت',
  [MarketplacePaymentMethod.Wallet]: 'کیف پول',
  [MarketplacePaymentMethod.Installment]: 'اقساطی',
};

export const MarketplacePaymentStatusLabels: Record<MarketplacePaymentStatus, string> = {
  [MarketplacePaymentStatus.Pending]: 'در انتظار پرداخت',
  [MarketplacePaymentStatus.Paid]: 'پرداخت‌شده',
  [MarketplacePaymentStatus.Failed]: 'ناموفق',
  [MarketplacePaymentStatus.Refunded]: 'بازگشت‌داده‌شده',
  [MarketplacePaymentStatus.PartiallyRefunded]: 'بازگشت جزئی',
};

export const MarketplaceSettlementStatusLabels: Record<MarketplaceSettlementStatus, string> = {
  [MarketplaceSettlementStatus.Requested]: 'درخواست‌شده',
  [MarketplaceSettlementStatus.Processing]: 'در حال پردازش',
  [MarketplaceSettlementStatus.Paid]: 'پرداخت‌شده',
  [MarketplaceSettlementStatus.Rejected]: 'رد‌شده',
  [MarketplaceSettlementStatus.Cancelled]: 'لغو‌شده',
};

export const MarketplaceContractStatusLabels: Record<MarketplaceContractStatus, string> = {
  [MarketplaceContractStatus.Draft]: 'پیش‌نویس',
  [MarketplaceContractStatus.AwaitingSeekerSignature]: 'در انتظار امضای متقاضی',
  [MarketplaceContractStatus.AwaitingProviderSignature]: 'در انتظار امضای ارائه‌دهنده',
  [MarketplaceContractStatus.Active]: 'فعال',
  [MarketplaceContractStatus.Completed]: 'تکمیل‌شده',
  [MarketplaceContractStatus.Cancelled]: 'لغو‌شده',
};

export const SubscriptionStatusLabels: Record<SubscriptionStatus, string> = {
  [SubscriptionStatus.Trial]: 'دورهٔ آزمایشی',
  [SubscriptionStatus.PendingPayment]: 'در انتظار پرداخت',
  [SubscriptionStatus.Active]: 'فعال',
  [SubscriptionStatus.Expired]: 'منقضی‌شده',
  [SubscriptionStatus.Suspended]: 'تعلیق‌شده',
  [SubscriptionStatus.Cancelled]: 'لغو‌شده',
};

export const BillingPeriodLabels: Record<BillingPeriod, string> = {
  [BillingPeriod.Monthly]: 'ماهانه',
  [BillingPeriod.Quarterly]: 'سه‌ماهه',
  [BillingPeriod.SemiAnnual]: 'شش‌ماهه',
  [BillingPeriod.Annual]: 'سالانه',
  [BillingPeriod.Custom]: 'سفارشی',
};

/* ==================== Commission Rules ==================== */

export interface MarketplaceCommissionRuleDto {
  id: number;
  title: string;
  scope: MarketplaceCommissionScope;
  scopeTitle: string;
  categoryId?: number | null;
  categoryTitle?: string | null;
  providerProfileId?: string | null;
  providerDisplayName?: string | null;
  commissionPercent: number;
  fixedAmount: number;
  priority: number;
  isActive: boolean;
  startDate: string;
  endDate?: string | null;
  notes?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface UpsertMarketplaceCommissionRuleDto {
  title: string;
  scope: MarketplaceCommissionScope;
  categoryId?: number | null;
  providerProfileId?: string | null;
  commissionPercent: number;
  fixedAmount: number;
  priority: number;
  isActive: boolean;
  startDate?: string | null;
  endDate?: string | null;
  notes?: string | null;
}

export interface MarketplaceCommissionRuleQueryParams {
  scope?: MarketplaceCommissionScope;
  isActive?: boolean;
  pageNumber?: number;
  pageSize?: number;
}

/* ==================== Payments ==================== */

export interface MarketplacePaymentDto {
  id: string;
  code: string;
  bookingId: string;
  bookingCode: string;
  bookingTitle: string;
  providerProfileId: string;
  providerDisplayName: string;
  payerUserId: string;
  payerName?: string | null;
  amount: number;
  commissionAmount: number;
  netProviderAmount: number;
  currency: string;
  method: MarketplacePaymentMethod;
  methodTitle: string;
  status: MarketplacePaymentStatus;
  statusTitle: string;
  reference?: string | null;
  refundedAmount: number;
  paidAt?: string | null;
  refundedAt?: string | null;
  createdAt: string;
}

export interface RecordMarketplacePaymentDto {
  bookingId: string;
  method: MarketplacePaymentMethod;
  reference?: string | null;
  idempotencyKey?: string | null;
  markAsPaid: boolean;
}

export interface RefundMarketplacePaymentDto {
  amount: number;
  reason?: string | null;
}

export interface MarketplacePaymentQueryParams {
  search?: string;
  status?: MarketplacePaymentStatus;
  providerProfileId?: string;
  fromDate?: string;
  toDate?: string;
  pageNumber?: number;
  pageSize?: number;
}

export interface ProviderEarningsDto {
  providerProfileId: string;
  providerDisplayName: string;
  grossEarned: number;
  commissionPaid: number;
  netEarned: number;
  settledAmount: number;
  unsettledBalance: number;
  paidBookingsCount: number;
  effectiveCommissionPercent: number;
}

/* ==================== Settlements ==================== */

export interface MarketplaceSettlementDto {
  id: string;
  code: string;
  providerProfileId: string;
  providerDisplayName: string;
  amount: number;
  currency: string;
  status: MarketplaceSettlementStatus;
  statusTitle: string;
  method?: MarketplacePaymentMethod | null;
  reference?: string | null;
  note?: string | null;
  periodStart?: string | null;
  periodEnd?: string | null;
  ledgerEntryCount: number;
  requestedAt: string;
  processedAt?: string | null;
}

export interface RequestSettlementDto {
  note?: string | null;
  periodStart?: string | null;
  periodEnd?: string | null;
}

export interface ProcessSettlementDto {
  approve: boolean;
  method?: MarketplacePaymentMethod | null;
  reference?: string | null;
  note?: string | null;
}

export interface MarketplaceSettlementQueryParams {
  search?: string;
  status?: MarketplaceSettlementStatus;
  providerProfileId?: string;
  pageNumber?: number;
  pageSize?: number;
}

/* ==================== Provider Plans & Subscriptions ==================== */

export interface MarketplaceProviderPlanDto {
  id: number;
  name: string;
  code: string;
  description?: string | null;
  price: number;
  billingPeriod: BillingPeriod;
  billingPeriodTitle: string;
  commissionDiscountPercent: number;
  trialDays: number;
  featureHighlights?: string | null;
  sortOrder: number;
  isActive: boolean;
  isFeatured: boolean;
  activeSubscriptionsCount: number;
}

export interface UpsertMarketplaceProviderPlanDto {
  name: string;
  code?: string | null;
  description?: string | null;
  price: number;
  billingPeriod: BillingPeriod;
  commissionDiscountPercent: number;
  trialDays: number;
  featureHighlights?: string | null;
  sortOrder: number;
  isActive: boolean;
  isFeatured: boolean;
}

export interface MarketplaceProviderSubscriptionDto {
  id: number;
  providerProfileId: string;
  providerDisplayName: string;
  planId: number;
  planName: string;
  status: SubscriptionStatus;
  statusTitle: string;
  startDate: string;
  endDate?: string | null;
  trialEndDate?: string | null;
  graceEndDate?: string | null;
  autoRenew: boolean;
  discountPercent: number;
  priceOverride?: number | null;
  effectivePrice: number;
  cancelledAt?: string | null;
  cancellationReason?: string | null;
}

export interface SubscribeProviderDto {
  planId: number;
  discountPercent: number;
  priceOverride?: number | null;
  useTrial: boolean;
  autoRenew: boolean;
}

export interface ChangeProviderPlanDto {
  planId: number;
}

export interface MarketplaceProviderSubscriptionQueryParams {
  search?: string;
  status?: SubscriptionStatus;
  planId?: number;
  pageNumber?: number;
  pageSize?: number;
}

/* ==================== Contracts ==================== */

export interface MarketplaceContractDto {
  id: string;
  code: string;
  bookingId: string;
  bookingCode: string;
  providerProfileId: string;
  providerDisplayName: string;
  seekerUserId: string;
  seekerName?: string | null;
  title: string;
  terms: string;
  amount: number;
  currency: string;
  status: MarketplaceContractStatus;
  statusTitle: string;
  seekerSignedAt?: string | null;
  seekerSignatureName?: string | null;
  providerSignedAt?: string | null;
  providerSignatureName?: string | null;
  cancelledAt?: string | null;
  cancelReason?: string | null;
  createdAt: string;
}

export interface UpsertMarketplaceContractDto {
  bookingId: string;
  title: string;
  terms: string;
  amount?: number | null;
}

export interface SignMarketplaceContractDto {
  signatureName: string;
}

export interface CancelMarketplaceContractDto {
  reason: string;
}

export interface MarketplaceContractQueryParams {
  search?: string;
  status?: MarketplaceContractStatus;
  providerProfileId?: string;
  bookingId?: string;
  pageNumber?: number;
  pageSize?: number;
}

/* ==================== Business Reports ==================== */

export interface MarketplaceBusinessSummaryDto {
  totalGrossRevenue: number;
  totalCommissionRevenue: number;
  totalProviderNet: number;
  totalRefunded: number;
  paidPaymentsCount: number;
  pendingPaymentsCount: number;
  totalContracts: number;
  activeContracts: number;
  outstandingSettlement: number;
  settledAmount: number;
  activeProviderSubscriptions: number;
  monthlyRecurringRevenue: number;
  generatedAt: string;
}

export interface MarketplaceRevenueBreakdownDto {
  summary: MarketplaceBusinessSummaryDto;
  byCategory: RevenueByCategoryDto[];
  byProvider: RevenueByProviderDto[];
  monthly: MonthlyRevenueDto[];
}

export interface RevenueByCategoryDto {
  categoryId: number;
  categoryTitle: string;
  gross: number;
  commission: number;
  net: number;
  bookings: number;
}

export interface RevenueByProviderDto {
  providerProfileId: string;
  providerDisplayName: string;
  gross: number;
  commission: number;
  net: number;
  bookings: number;
  unsettled: number;
}

export interface MonthlyRevenueDto {
  year: number;
  month: number;
  gross: number;
  commission: number;
  net: number;
  bookings: number;
}

export interface MarketplaceBusinessReportQueryParams {
  fromDate?: string;
  toDate?: string;
  topProviders?: number;
}

/* ============================ Helpers ============================ */

/** تبدیل دیکشنری برچسب عددی به گزینه‌های `{ value, label }` برای انتخابگرها. */
export function toMarketplaceBusinessOptions<T extends number>(
  labels: Record<number, string>,
): { value: T; label: string }[] {
  return Object.entries(labels).map(([value, label]) => ({ value: Number(value) as T, label }));
}
