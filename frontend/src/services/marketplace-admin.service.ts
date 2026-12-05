import api from '@/lib/axios';
import type { PagedResponse } from '@/types/guest-request';
import type {
  CreateMarketplaceCategoryDto,
  MarketplaceCategoryDto,
  MarketplaceCategoryOptionDto,
  MarketplaceProviderDetailDto,
  MarketplaceProviderDto,
  MarketplaceProviderQueryParams,
  ReviewVerificationDto,
  ServiceListingDto,
  ServiceListingQueryParams,
  ServiceRequestDto,
  ServiceRequestQueryParams,
  UpdateMarketplaceCategoryDto,
  UpdateProviderStatusDto,
  UpdateServiceRequestStatusDto,
} from '@/types/marketplace';

/** سرویس مدیریت بازار در پنل ادمین (دسته‌بندی، ارائه‌دهندگان، اعتبارسنجی، خدمات و درخواست‌ها). */
export const marketplaceAdminService = {
  // ---------- Categories ----------
  getCategories: async (includeInactive = true) => {
    const response = await api.get<MarketplaceCategoryDto[]>('/admin/marketplace/categories', {
      params: { includeInactive },
    });
    return response.data;
  },

  getCategoryOptions: async () => {
    const response = await api.get<MarketplaceCategoryOptionDto[]>('/admin/marketplace/categories/options');
    return response.data;
  },

  getCategory: async (id: number) => {
    const response = await api.get<MarketplaceCategoryDto>(`/admin/marketplace/categories/${id}`);
    return response.data;
  },

  createCategory: async (payload: CreateMarketplaceCategoryDto) => {
    const response = await api.post<MarketplaceCategoryDto>('/admin/marketplace/categories', payload);
    return response.data;
  },

  updateCategory: async (id: number, payload: UpdateMarketplaceCategoryDto) => {
    const response = await api.put<MarketplaceCategoryDto>(`/admin/marketplace/categories/${id}`, payload);
    return response.data;
  },

  deleteCategory: async (id: number) => {
    await api.delete(`/admin/marketplace/categories/${id}`);
  },

  // ---------- Providers ----------
  getProviders: async (params: MarketplaceProviderQueryParams = {}) => {
    const response = await api.get<PagedResponse<MarketplaceProviderDto>>('/admin/marketplace/providers', {
      params,
    });
    return response.data;
  },

  getProvider: async (id: string) => {
    const response = await api.get<MarketplaceProviderDetailDto>(`/admin/marketplace/providers/${id}`);
    return response.data;
  },

  updateProviderStatus: async (id: string, payload: UpdateProviderStatusDto) => {
    const response = await api.post<MarketplaceProviderDto>(`/admin/marketplace/providers/${id}/status`, payload);
    return response.data;
  },

  reviewVerification: async (id: string, level: number, payload: ReviewVerificationDto) => {
    const response = await api.post<MarketplaceProviderDetailDto>(
      `/admin/marketplace/providers/${id}/verifications/${level}/review`,
      payload,
    );
    return response.data;
  },

  // ---------- Listings ----------
  getListings: async (params: ServiceListingQueryParams = {}) => {
    const response = await api.get<PagedResponse<ServiceListingDto>>('/admin/marketplace/listings', { params });
    return response.data;
  },

  getListing: async (id: string) => {
    const response = await api.get<ServiceListingDto>(`/admin/marketplace/listings/${id}`);
    return response.data;
  },

  reviewListing: async (id: string, approve: boolean, reason?: string | null) => {
    const response = await api.post<ServiceListingDto>(`/admin/marketplace/listings/${id}/review`, {
      approve,
      reason,
    });
    return response.data;
  },

  // ---------- Requests ----------
  getRequests: async (params: ServiceRequestQueryParams = {}) => {
    const response = await api.get<PagedResponse<ServiceRequestDto>>('/admin/marketplace/requests', { params });
    return response.data;
  },

  getRequest: async (id: string) => {
    const response = await api.get<ServiceRequestDto>(`/admin/marketplace/requests/${id}`);
    return response.data;
  },

  updateRequestStatus: async (id: string, payload: UpdateServiceRequestStatusDto) => {
    const response = await api.post<ServiceRequestDto>(`/admin/marketplace/requests/${id}/status`, payload);
    return response.data;
  },
};
