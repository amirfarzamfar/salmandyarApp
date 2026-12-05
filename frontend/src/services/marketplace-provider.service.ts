import api from '@/lib/axios';
import type {
  CreateServiceListingDto,
  CreateServiceRequestDto,
  MarketplaceMatchDto,
  MarketplaceProviderDto,
  ServiceListingDto,
  ServiceRequestDto,
  UpdateServiceListingDto,
  UpdateServiceRequestDto,
  UpsertMarketplaceProviderDto,
} from '@/types/marketplace';

/**
 * سرویس پنل ارائه‌دهندهٔ بازار (پرستار/مراقب): پروفایل، اعتبارسنجی، خدمات و درخواست‌ها.
 * همین درخواست‌ها برای «متقاضی خدمت» (بیمار) هم قابل استفاده است؛ کنترلر بازار تنها
 * به احراز هویت نیاز دارد و نقش خاصی را الزام نمی‌کند.
 */
export const marketplaceProviderService = {
  // ---------- Provider profile ----------
  getMyProvider: async () => {
    const response = await api.get<MarketplaceProviderDto>('/marketplace/provider/me');
    return response.data;
  },

  upsertMyProvider: async (payload: UpsertMarketplaceProviderDto) => {
    const response = await api.put<MarketplaceProviderDto>('/marketplace/provider/me', payload);
    return response.data;
  },

  submitMyProvider: async () => {
    const response = await api.post<MarketplaceProviderDto>('/marketplace/provider/me/submit');
    return response.data;
  },

  uploadVerificationDocument: async (
    level: number,
    documentType: string,
    expiresAt: string | null,
    file: File,
  ) => {
    const form = new FormData();
    form.append('level', String(level));
    form.append('documentType', documentType);
    if (expiresAt) form.append('expiresAt', expiresAt);
    form.append('file', file);
    const response = await api.post('/marketplace/provider/me/documents', form);
    return response.data;
  },

  // ---------- Listings ----------
  getMyListings: async () => {
    const response = await api.get<ServiceListingDto[]>('/marketplace/provider/listings');
    return response.data;
  },

  createListing: async (payload: CreateServiceListingDto) => {
    const response = await api.post<ServiceListingDto>('/marketplace/provider/listings', payload);
    return response.data;
  },

  updateListing: async (id: string, payload: UpdateServiceListingDto) => {
    const response = await api.put<ServiceListingDto>(`/marketplace/provider/listings/${id}`, payload);
    return response.data;
  },

  submitListing: async (id: string) => {
    const response = await api.post<ServiceListingDto>(`/marketplace/provider/listings/${id}/submit`);
    return response.data;
  },

  deleteListing: async (id: string) => {
    await api.delete(`/marketplace/provider/listings/${id}`);
  },

  // ---------- Service requests (as seeker) ----------
  getMyRequests: async () => {
    const response = await api.get<ServiceRequestDto[]>('/marketplace/provider/requests');
    return response.data;
  },

  createRequest: async (payload: CreateServiceRequestDto) => {
    const response = await api.post<ServiceRequestDto>('/marketplace/provider/requests', payload);
    return response.data;
  },

  updateRequest: async (id: string, payload: UpdateServiceRequestDto) => {
    const response = await api.put<ServiceRequestDto>(`/marketplace/provider/requests/${id}`, payload);
    return response.data;
  },

  submitRequest: async (id: string) => {
    const response = await api.post<ServiceRequestDto>(`/marketplace/provider/requests/${id}/submit`);
    return response.data;
  },

  cancelRequest: async (id: string) => {
    const response = await api.post<ServiceRequestDto>(`/marketplace/provider/requests/${id}/cancel`);
    return response.data;
  },

  getMatches: async (id: string, max = 10) => {
    const response = await api.get<MarketplaceMatchDto[]>(`/marketplace/provider/requests/${id}/matches`, {
      params: { max },
    });
    return response.data;
  },
};
