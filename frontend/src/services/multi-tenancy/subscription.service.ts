import api from '@/lib/axios';
import {
  AddCapacityDto,
  AddOrganizationMemberDto,
  AddOrganizationMemberResultDto,
  CapacityCheckResultDto,
  ChangeSubscriptionPlanDto,
  CreateOrganizationSubscriptionDto,
  CreateSubscriptionRequestDto,
  OrganizationSubscriptionDto,
  OrganizationSubscriptionSummaryDto,
  OrganizationUsageSummaryDto,
  PagedResponse,
  RecordSubscriptionPaymentDto,
  RenewSubscriptionDto,
  ReviewSubscriptionRequestDto,
  SubscriptionPaymentDto,
  SubscriptionRequestDto,
  SubscriptionRequestQueryFilter,
  UpsertSubscriptionPlanDto,
  SubscriptionPlanDto,
  SubscriptionPlanModuleDto,
} from '@/types/multi-tenancy';

function buildQuery(params: Record<string, unknown>): string {
  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value === undefined || value === null || value === '') {
      return;
    }
    search.append(key, String(value));
  });
  const qs = search.toString();
  return qs ? `?${qs}` : '';
}

// ===================== اشتراک سازمان =====================

export const organizationSubscriptionService = {
  getCurrent: async (organizationId: number) => {
    const response = await api.get<OrganizationSubscriptionDto | null>(
      `/admin/organizations/${organizationId}/subscription`
    );
    return response.data;
  },
  getUsage: async (organizationId: number) => {
    const response = await api.get<OrganizationUsageSummaryDto>(
      `/admin/organizations/${organizationId}/subscription/usage`
    );
    return response.data;
  },
  checkCapacity: async (organizationId: number, metricKey: string, additional = 1) => {
    const response = await api.get<CapacityCheckResultDto>(
      `/admin/organizations/${organizationId}/subscription/capacity/${metricKey}${buildQuery({ additional })}`
    );
    return response.data;
  },
  create: async (organizationId: number, dto: CreateOrganizationSubscriptionDto) => {
    const response = await api.post<OrganizationSubscriptionDto>(
      `/admin/organizations/${organizationId}/subscription`,
      dto
    );
    return response.data;
  },
  renew: async (organizationId: number, dto: RenewSubscriptionDto) => {
    const response = await api.post<OrganizationSubscriptionDto>(
      `/admin/organizations/${organizationId}/subscription/renew`,
      dto
    );
    return response.data;
  },
  changePlan: async (organizationId: number, dto: ChangeSubscriptionPlanDto) => {
    const response = await api.post<OrganizationSubscriptionDto>(
      `/admin/organizations/${organizationId}/subscription/change-plan`,
      dto
    );
    return response.data;
  },
  suspend: async (organizationId: number, reason: string) => {
    const response = await api.post<OrganizationSubscriptionDto>(
      `/admin/organizations/${organizationId}/subscription/suspend`,
      { reason }
    );
    return response.data;
  },
  cancel: async (organizationId: number, reason: string) => {
    const response = await api.post<OrganizationSubscriptionDto>(
      `/admin/organizations/${organizationId}/subscription/cancel`,
      { reason }
    );
    return response.data;
  },
  addCapacity: async (organizationId: number, dto: AddCapacityDto) => {
    const response = await api.post<OrganizationSubscriptionDto>(
      `/admin/organizations/${organizationId}/subscription/capacity`,
      dto
    );
    return response.data;
  },
  recordPayment: async (organizationId: number, dto: RecordSubscriptionPaymentDto) => {
    const response = await api.post<SubscriptionPaymentDto>(
      `/admin/organizations/${organizationId}/subscription/payments`,
      dto
    );
    return response.data;
  },
};

export type { OrganizationSubscriptionSummaryDto };

// ===================== پلن‌های اشتراک =====================

export const subscriptionPlanService = {
  getAll: async (includeInactive = false) => {
    const response = await api.get<SubscriptionPlanDto[]>(
      `/admin/subscription-plans${buildQuery({ includeInactive })}`
    );
    return response.data;
  },
  getById: async (id: number) => {
    const response = await api.get<SubscriptionPlanDto>(`/admin/subscription-plans/${id}`);
    return response.data;
  },
  create: async (dto: UpsertSubscriptionPlanDto) => {
    const response = await api.post<SubscriptionPlanDto>('/admin/subscription-plans', dto);
    return response.data;
  },
  update: async (id: number, dto: UpsertSubscriptionPlanDto) => {
    const response = await api.put<SubscriptionPlanDto>(`/admin/subscription-plans/${id}`, dto);
    return response.data;
  },
  remove: async (id: number) => {
    await api.delete(`/admin/subscription-plans/${id}`);
  },
  getModuleCatalog: async () => {
    const response = await api.get<SubscriptionPlanModuleDto[]>(
      '/admin/subscription-plans/modules/catalog'
    );
    return response.data;
  },
};

export { buildQuery };
export type { PagedResponse };

// ===================== درخواست‌های اشتراک (Super Admin) =====================

export const subscriptionRequestService = {
  getAll: async (filter: SubscriptionRequestQueryFilter = {}) => {
    const response = await api.get<PagedResponse<SubscriptionRequestDto>>(
      `/admin/subscription-requests${buildQuery({ ...filter })}`
    );
    return response.data;
  },
  approve: async (id: number, dto: ReviewSubscriptionRequestDto) => {
    const response = await api.post<SubscriptionRequestDto>(
      `/admin/subscription-requests/${id}/approve`,
      dto
    );
    return response.data;
  },
  reject: async (id: number, dto: ReviewSubscriptionRequestDto) => {
    const response = await api.post<SubscriptionRequestDto>(
      `/admin/subscription-requests/${id}/reject`,
      dto
    );
    return response.data;
  },
};

// ===================== درخواست اشتراک در پنل سازمان =====================

export const tenantSubscriptionService = {
  getRequestablePlans: async () => {
    const response = await api.get<SubscriptionPlanDto[]>('/tenant/subscription-requests/plans');
    return response.data;
  },
  getRequests: async (filter: SubscriptionRequestQueryFilter = {}) => {
    const response = await api.get<PagedResponse<SubscriptionRequestDto>>(
      `/tenant/subscription-requests${buildQuery({ ...filter })}`
    );
    return response.data;
  },
  create: async (dto: CreateSubscriptionRequestDto) => {
    const response = await api.post<SubscriptionRequestDto>('/tenant/subscription-requests', dto);
    return response.data;
  },
  cancel: async (id: number) => {
    const response = await api.delete<SubscriptionRequestDto>(`/tenant/subscription-requests/${id}`);
    return response.data;
  },
};
