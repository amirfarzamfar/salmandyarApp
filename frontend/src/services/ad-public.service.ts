import api from '@/lib/axios';
import { PagedResponse } from '@/types/guest-request';
import {
  AdCategoryDto,
  AdContactRequestCreatedDto,
  AdListingListItemDto,
  AdPublicListingDetailDto,
  AdPublicQueryParams,
  AdSitemapItemDto,
  CreateAdContactRequestPayload,
} from '@/types/ad';

/** سرویس عمومی ماژول نیازمندی‌ها (نمایش آگهی‌های منتشرشده به کاربران). */
export const adPublicService = {
  getListings: async (params: AdPublicQueryParams = {}, options?: { signal?: AbortSignal }) => {
    const response = await api.get<PagedResponse<AdListingListItemDto>>('/public/ads', {
      params,
      signal: options?.signal,
    });
    return response.data;
  },

  getCategories: async () => {
    const response = await api.get<AdCategoryDto[]>('/public/ads/categories');
    return response.data;
  },

  getBySlug: async (slug: string) => {
    const response = await api.get<AdPublicListingDetailDto>(`/public/ads/${slug}`);
    return response.data;
  },

  getById: async (id: string) => {
    const response = await api.get<AdPublicListingDetailDto>(`/public/ads/id/${id}`);
    return response.data;
  },

  registerView: async (id: string) => {
    await api.post(`/public/ads/id/${id}/view`);
  },

  submitContactRequest: async (data: CreateAdContactRequestPayload) => {
    const response = await api.post<AdContactRequestCreatedDto>('/public/ads/contact-requests', data);
    return response.data;
  },

  getSitemap: async (maxItems = 5000) => {
    const response = await api.get<AdSitemapItemDto[]>('/public/ads/sitemap', { params: { maxItems } });
    return response.data;
  },
};
