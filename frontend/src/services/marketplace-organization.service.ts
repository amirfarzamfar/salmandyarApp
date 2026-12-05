import api from '@/lib/axios';
import type { PagedResponse } from '@/types/guest-request';
import type {
  MarketplaceProviderDto,
  ServiceListingDto,
  ServiceListingQueryParams,
  ServiceRequestDto,
  ServiceRequestQueryParams,
  UpdateServiceRequestStatusDto,
} from '@/types/marketplace';

/** سرویس بازار خدمات در پنل سازمان (ارائه‌دهندهٔ حقوقی). */
export const marketplaceOrganizationService = {
  getProvider: async () => {
    const response = await api.get<MarketplaceProviderDto>('/organization/marketplace/provider');
    return response.data;
  },

  syncProvider: async () => {
    const response = await api.post<MarketplaceProviderDto>('/organization/marketplace/provider/sync');
    return response.data;
  },

  getListings: async (params: ServiceListingQueryParams = {}) => {
    const response = await api.get<PagedResponse<ServiceListingDto>>('/organization/marketplace/listings', {
      params,
    });
    return response.data;
  },

  getRequests: async (params: ServiceRequestQueryParams = {}) => {
    const response = await api.get<PagedResponse<ServiceRequestDto>>('/organization/marketplace/requests', {
      params,
    });
    return response.data;
  },

  getRequest: async (id: string) => {
    const response = await api.get<ServiceRequestDto>(`/organization/marketplace/requests/${id}`);
    return response.data;
  },

  updateRequestStatus: async (id: string, payload: UpdateServiceRequestStatusDto) => {
    const response = await api.post<ServiceRequestDto>(`/organization/marketplace/requests/${id}/status`, payload);
    return response.data;
  },
};
