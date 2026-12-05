import api from '@/lib/axios';
import type { PagedResponse } from '@/types/guest-request';
import type {
  CancelMarketplaceContractDto,
  ChangeProviderPlanDto,
  MarketplaceBusinessReportQueryParams,
  MarketplaceBusinessSummaryDto,
  MarketplaceCommissionRuleDto,
  MarketplaceCommissionRuleQueryParams,
  MarketplaceContractDto,
  MarketplaceContractQueryParams,
  MarketplacePaymentDto,
  MarketplacePaymentQueryParams,
  MarketplaceProviderPlanDto,
  MarketplaceProviderSubscriptionDto,
  MarketplaceProviderSubscriptionQueryParams,
  MarketplaceRevenueBreakdownDto,
  MarketplaceSettlementDto,
  MarketplaceSettlementQueryParams,
  ProcessSettlementDto,
  ProviderEarningsDto,
  RecordMarketplacePaymentDto,
  RefundMarketplacePaymentDto,
  RequestSettlementDto,
  SignMarketplaceContractDto,
  SubscribeProviderDto,
  SubscriptionStatus,
  UpsertMarketplaceCommissionRuleDto,
  UpsertMarketplaceContractDto,
  UpsertMarketplaceProviderPlanDto,
} from '@/types/marketplace-business';

/**
 * سرویس کسب‌وکار و درآمدزایی بازار (فاز ۴): کمیسیون، پرداخت، تسویه، اشتراک ارائه‌دهنده،
 * قرارداد و گزارش‌های تجاری. مسیرها نسبت به baseURL (که `/api` را پیشوند می‌کند) نوشته شده‌اند.
 */
export const marketplaceBusinessService = {
  /* ---------- Commission Rules (ادمین) ---------- */
  adminGetCommissionRules: async (params: MarketplaceCommissionRuleQueryParams = {}) => {
    const response = await api.get<PagedResponse<MarketplaceCommissionRuleDto>>(
      '/admin/marketplace/business/commission-rules',
      { params },
    );
    return response.data;
  },
  adminCreateCommissionRule: async (payload: UpsertMarketplaceCommissionRuleDto) => {
    const response = await api.post<MarketplaceCommissionRuleDto>(
      '/admin/marketplace/business/commission-rules',
      payload,
    );
    return response.data;
  },
  adminUpdateCommissionRule: async (id: number, payload: UpsertMarketplaceCommissionRuleDto) => {
    const response = await api.put<MarketplaceCommissionRuleDto>(
      `/admin/marketplace/business/commission-rules/${id}`,
      payload,
    );
    return response.data;
  },
  adminDeleteCommissionRule: async (id: number) => {
    await api.delete(`/admin/marketplace/business/commission-rules/${id}`);
  },

  /* ---------- Payments ---------- */
  adminGetPayments: async (params: MarketplacePaymentQueryParams = {}) => {
    const response = await api.get<PagedResponse<MarketplacePaymentDto>>('/admin/marketplace/business/payments', {
      params,
    });
    return response.data;
  },
  adminGetPayment: async (id: string) => {
    const response = await api.get<MarketplacePaymentDto>(`/admin/marketplace/business/payments/${id}`);
    return response.data;
  },
  adminMarkPaymentPaid: async (id: string) => {
    const response = await api.post<MarketplacePaymentDto>(`/admin/marketplace/business/payments/${id}/mark-paid`);
    return response.data;
  },
  adminRefundPayment: async (id: string, payload: RefundMarketplacePaymentDto) => {
    const response = await api.post<MarketplacePaymentDto>(
      `/admin/marketplace/business/payments/${id}/refund`,
      payload,
    );
    return response.data;
  },
  adminGetProviderEarnings: async (providerProfileId: string) => {
    const response = await api.get<ProviderEarningsDto>(
      `/admin/marketplace/business/providers/${providerProfileId}/earnings`,
    );
    return response.data;
  },

  /* ---------- Settlements ---------- */
  adminGetSettlements: async (params: MarketplaceSettlementQueryParams = {}) => {
    const response = await api.get<PagedResponse<MarketplaceSettlementDto>>(
      '/admin/marketplace/business/settlements',
      { params },
    );
    return response.data;
  },
  adminGetSettlement: async (id: string) => {
    const response = await api.get<MarketplaceSettlementDto>(`/admin/marketplace/business/settlements/${id}`);
    return response.data;
  },
  adminProcessSettlement: async (id: string, payload: ProcessSettlementDto) => {
    const response = await api.post<MarketplaceSettlementDto>(
      `/admin/marketplace/business/settlements/${id}/process`,
      payload,
    );
    return response.data;
  },
  adminCancelSettlement: async (id: string) => {
    const response = await api.post<MarketplaceSettlementDto>(`/admin/marketplace/business/settlements/${id}/cancel`);
    return response.data;
  },

  /* ---------- Provider Plans (ادمین) ---------- */
  adminGetPlans: async (includeInactive = true) => {
    const response = await api.get<MarketplaceProviderPlanDto[]>('/admin/marketplace/business/plans', {
      params: { includeInactive },
    });
    return response.data;
  },
  adminCreatePlan: async (payload: UpsertMarketplaceProviderPlanDto) => {
    const response = await api.post<MarketplaceProviderPlanDto>('/admin/marketplace/business/plans', payload);
    return response.data;
  },
  adminUpdatePlan: async (id: number, payload: UpsertMarketplaceProviderPlanDto) => {
    const response = await api.put<MarketplaceProviderPlanDto>(`/admin/marketplace/business/plans/${id}`, payload);
    return response.data;
  },
  adminDeletePlan: async (id: number) => {
    await api.delete(`/admin/marketplace/business/plans/${id}`);
  },

  /* ---------- Provider Subscriptions ---------- */
  adminGetSubscriptions: async (params: MarketplaceProviderSubscriptionQueryParams = {}) => {
    const response = await api.get<PagedResponse<MarketplaceProviderSubscriptionDto>>(
      '/admin/marketplace/business/subscriptions',
      { params },
    );
    return response.data;
  },
  adminGetProviderSubscription: async (providerProfileId: string) => {
    const response = await api.get<MarketplaceProviderSubscriptionDto | null>(
      `/admin/marketplace/business/providers/${providerProfileId}/subscription`,
    );
    return response.data;
  },
  adminSetSubscriptionStatus: async (subscriptionId: number, status: SubscriptionStatus) => {
    const response = await api.post<MarketplaceProviderSubscriptionDto>(
      `/admin/marketplace/business/subscriptions/${subscriptionId}/status`,
      { status },
    );
    return response.data;
  },

  /* ---------- Contracts ---------- */
  adminGetContracts: async (params: MarketplaceContractQueryParams = {}) => {
    const response = await api.get<PagedResponse<MarketplaceContractDto>>('/admin/marketplace/business/contracts', {
      params,
    });
    return response.data;
  },
  adminGetContract: async (id: string) => {
    const response = await api.get<MarketplaceContractDto>(`/admin/marketplace/business/contracts/${id}`);
    return response.data;
  },

  /* ---------- Business Reports ---------- */
  adminGetBusinessSummary: async (params: MarketplaceBusinessReportQueryParams = {}) => {
    const response = await api.get<MarketplaceBusinessSummaryDto>(
      '/admin/marketplace/business/reports/summary',
      { params },
    );
    return response.data;
  },
  adminGetRevenueBreakdown: async (params: MarketplaceBusinessReportQueryParams = {}) => {
    const response = await api.get<MarketplaceRevenueBreakdownDto>(
      '/admin/marketplace/business/reports/revenue-breakdown',
      { params },
    );
    return response.data;
  },

  /* ---------- Provider / Seeker (خودکاربر) ---------- */
  getMyPayments: async () => {
    const response = await api.get<MarketplacePaymentDto[]>('/marketplace/business/my-payments');
    return response.data;
  },
  getProviderPayments: async () => {
    const response = await api.get<MarketplacePaymentDto[]>('/marketplace/business/provider-payments');
    return response.data;
  },
  getMyEarnings: async () => {
    const response = await api.get<ProviderEarningsDto>('/marketplace/business/my-earnings');
    return response.data;
  },
  getPayment: async (id: string) => {
    const response = await api.get<MarketplacePaymentDto>(`/marketplace/business/payments/${id}`);
    return response.data;
  },
  getPaymentByBooking: async (bookingId: string) => {
    const response = await api.get<MarketplacePaymentDto | null>(`/marketplace/business/payments/booking/${bookingId}`);
    return response.data;
  },
  recordPayment: async (payload: RecordMarketplacePaymentDto) => {
    const response = await api.post<MarketplacePaymentDto>('/marketplace/business/payments', payload);
    return response.data;
  },
  getMySettlements: async () => {
    const response = await api.get<MarketplaceSettlementDto[]>('/marketplace/business/my-settlements');
    return response.data;
  },
  getSettlement: async (id: string) => {
    const response = await api.get<MarketplaceSettlementDto>(`/marketplace/business/settlements/${id}`);
    return response.data;
  },
  requestSettlement: async (payload: RequestSettlementDto) => {
    const response = await api.post<MarketplaceSettlementDto>('/marketplace/business/settlements', payload);
    return response.data;
  },
  getPlans: async () => {
    const response = await api.get<MarketplaceProviderPlanDto[]>('/marketplace/business/plans');
    return response.data;
  },
  getMySubscription: async () => {
    const response = await api.get<MarketplaceProviderSubscriptionDto | null>(
      '/marketplace/business/my-subscription',
    );
    return response.data;
  },
  subscribe: async (payload: SubscribeProviderDto) => {
    const response = await api.post<MarketplaceProviderSubscriptionDto>('/marketplace/business/subscribe', payload);
    return response.data;
  },
  changePlan: async (payload: ChangeProviderPlanDto) => {
    const response = await api.post<MarketplaceProviderSubscriptionDto>(
      '/marketplace/business/change-plan',
      payload,
    );
    return response.data;
  },
  cancelSubscription: async (reason?: string) => {
    const response = await api.post<MarketplaceProviderSubscriptionDto>(
      '/marketplace/business/cancel-subscription',
      { reason: reason ?? null },
    );
    return response.data;
  },
  getMyContracts: async () => {
    const response = await api.get<MarketplaceContractDto[]>('/marketplace/business/my-contracts');
    return response.data;
  },
  getContract: async (id: string) => {
    const response = await api.get<MarketplaceContractDto>(`/marketplace/business/contracts/${id}`);
    return response.data;
  },
  getContractByBooking: async (bookingId: string) => {
    const response = await api.get<MarketplaceContractDto | null>(
      `/marketplace/business/contracts/booking/${bookingId}`,
    );
    return response.data;
  },
  createOrUpdateContract: async (payload: UpsertMarketplaceContractDto) => {
    const response = await api.post<MarketplaceContractDto>('/marketplace/business/contracts', payload);
    return response.data;
  },
  signContract: async (id: string, payload: SignMarketplaceContractDto) => {
    const response = await api.post<MarketplaceContractDto>(`/marketplace/business/contracts/${id}/sign`, payload);
    return response.data;
  },
  cancelContract: async (id: string, payload: CancelMarketplaceContractDto) => {
    const response = await api.post<MarketplaceContractDto>(`/marketplace/business/contracts/${id}/cancel`, payload);
    return response.data;
  },
};
