import api from '@/lib/axios';
import type { PagedResponse } from '@/types/guest-request';
import type { City } from '@/lib/types/content';
import type {
  AdCategoryDto,
  AdMyListingItemDto,
  AdMyListingQueryParams,
  CreateMyAdListingPayload,
} from '@/types/ad';

/**
 * سرویس «آگهی‌های من» برای کاربران عادی (درمانگر و متقاضی خدمات).
 * مالک آگهی در سمت سرور از توکنِ احراز هویت تعیین می‌شود؛ هیچ شناسه‌ای ارسال نمی‌گردد.
 */
export const myAdService = {
  /** ثبت آگهی جدید؛ پس از ثبت، آگهی در وضعیت «در انتظار تأیید» قابل مشاهده است. */
  createMyListing: async (data: CreateMyAdListingPayload) => {
    const response = await api.post<AdMyListingItemDto>('/ads/my-listings', data);
    return response.data;
  },

  /** فهرست آگهی‌های ثبت‌شده توسط خودِ کاربر جاری. */
  getMyListings: async (params: AdMyListingQueryParams = {}) => {
    const response = await api.get<PagedResponse<AdMyListingItemDto>>('/ads/my-listings', { params });
    return response.data;
  },

  /** دسته‌بندی‌های عمومی آگهی (درخت والد/فرزند) برای فرم ثبت. */
  getCategories: async () => {
    const response = await api.get<AdCategoryDto[]>('/public/ads/categories');
    return response.data;
  },

  /** فهرست شهرهای فعال (همان منبع CMS موجود). */
  getCities: async () => {
    const response = await api.get<City[]>('/public/content/cities');
    return response.data;
  },
};
