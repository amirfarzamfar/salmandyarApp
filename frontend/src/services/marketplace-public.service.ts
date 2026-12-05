import api from '@/lib/axios';
import type { PagedResponse } from '@/types/guest-request';
import type {
  MarketplaceCategoryDto,
  MarketplaceCategoryOptionDto,
  MarketplaceHomeDto,
  MarketplaceProviderPublicDto,
  MarketplacePublicQueryParams,
  MarketplaceSitemapItemDto,
  ServiceListingPublicDetailDto,
  ServiceListingPublicDto,
} from '@/types/marketplace';

/** سرویس عمومی ماژول بازار خدمات (نمایش خدمات منتشرشده برای کاربران مهمان). */
export const marketplacePublicService = {
  getHome: async () => {
    const response = await api.get<MarketplaceHomeDto>('/public/marketplace/home');
    return response.data;
  },

  getCategories: async () => {
    const response = await api.get<MarketplaceCategoryDto[]>('/public/marketplace/categories');
    return response.data;
  },

  getCategoryOptions: async () => {
    const response = await api.get<MarketplaceCategoryOptionDto[]>('/public/marketplace/categories/options');
    return response.data;
  },

  searchListings: async (params: MarketplacePublicQueryParams = {}) => {
    const response = await api.get<PagedResponse<ServiceListingPublicDto>>('/public/marketplace/listings', {
      params,
    });
    return response.data;
  },

  getListingBySlug: async (slug: string) => {
    const response = await api.get<ServiceListingPublicDetailDto>(`/public/marketplace/listings/${slug}`);
    return response.data;
  },

  registerListingView: async (id: string) => {
    await api.post(`/public/marketplace/listings/id/${id}/view`);
  },

  getProviderBySlug: async (slug: string) => {
    const response = await api.get<MarketplaceProviderPublicDto>(`/public/marketplace/providers/${slug}`);
    return response.data;
  },

  getSitemap: async (maxItems = 3000) => {
    const response = await api.get<MarketplaceSitemapItemDto[]>('/public/marketplace/sitemap', {
      params: { maxItems },
    });
    return response.data;
  },
};
