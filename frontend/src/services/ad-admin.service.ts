import api from '@/lib/axios';
import { PagedResponse } from '@/types/guest-request';
import {
  AdBaleDiscoverChatsResultDto,
  AdBaleSettingsDto,
  AdBaleTemplateDto,
  AdBaleTestSendResultDto,
  AdCategoryDto,
  AdCategoryFaqDto,
  AdCategoryOptionDto,
  AdContactRequestDto,
  AdContactRequestQueryParams,
  AdDashboardStatsDto,
  AdListingDetailsDto,
  AdListingListItemDto,
  AdListingQueryParams,
  AdPublicationDto,
  AdPublicationPreviewDto,
  AdPublicationPreviewRequest,
  AdPublicationQueryParams,
  AdStatus,
  AdType,
  CreateAdBaleTemplatePayload,
  CreateAdCategoryPayload,
  CreateAdListingPayload,
  PublishAdPublicationNowPayload,
  ReorderAdCategoryPayload,
  ScheduleAdPublicationPayload,
  UpdateAdBaleSettingsPayload,
  UpdateAdBaleTemplatePayload,
  UpdateAdContactRequestPayload,
  UpdateAdListingPayload,
  UpdateAdPublicationSchedulePayload,
} from '@/types/ad';

/** سرویس پنل ادمین ماژول نیازمندی‌ها (آگهی، دسته‌بندی، درخواست ارتباط، انتشار بله، تنظیمات). */
export const adAdminService = {
  /* ---------------------------- Dashboard ---------------------------- */
  getDashboard: async (params: { from?: string; to?: string } = {}) => {
    const response = await api.get<AdDashboardStatsDto>('/admin/ads/dashboard', { params });
    return response.data;
  },

  /* ---------------------------- Categories ---------------------------- */
  getCategories: async (params: { includeInactive?: boolean; adTypeFilter?: AdType } = {}) => {
    const response = await api.get<AdCategoryDto[]>('/admin/ads/categories', { params });
    return response.data;
  },

  getCategoryOptions: async () => {
    const response = await api.get<AdCategoryOptionDto[]>('/admin/ads/categories/options');
    return response.data;
  },

  getCategory: async (id: number) => {
    const response = await api.get<AdCategoryDto>(`/admin/ads/categories/${id}`);
    return response.data;
  },

  createCategory: async (data: CreateAdCategoryPayload) => {
    const response = await api.post<AdCategoryDto>('/admin/ads/categories', data);
    return response.data;
  },

  updateCategory: async (id: number, data: CreateAdCategoryPayload) => {
    const response = await api.put<AdCategoryDto>(`/admin/ads/categories/${id}`, data);
    return response.data;
  },

  deleteCategory: async (id: number) => {
    await api.delete(`/admin/ads/categories/${id}`);
  },

  reorderCategory: async (data: ReorderAdCategoryPayload) => {
    const response = await api.patch<AdCategoryDto[]>('/admin/ads/categories/reorder', data);
    return response.data;
  },

  /** سوالات متداول صفحه فرود دسته (از جدول FAQ ماژول محتوا). */
  getCategoryFaqs: async (categoryId: number) => {
    const response = await api.get<AdCategoryFaqDto[]>(`/admin/ads/categories/${categoryId}/faqs`);
    return response.data;
  },

  saveCategoryFaqs: async (categoryId: number, items: AdCategoryFaqDto[]) => {
    await api.put(`/admin/ads/categories/${categoryId}/faqs`, items);
  },

  /** فهرست شهرهای فعال برای انتخاب شهرهای هدف دسته (از CMS موجود). */
  getCityOptions: async () => {
    const response = await api.get<Array<{ id: number; name: string; slug: string; province?: string | null; isActive: boolean }>>(
      '/public/content/cities',
    );
    return response.data;
  },

  /* ---------------------------- Listings ---------------------------- */
  getListings: async (params: AdListingQueryParams = {}) => {
    const response = await api.get<PagedResponse<AdListingListItemDto>>('/admin/ads/listings', { params });
    return response.data;
  },

  getListing: async (id: string) => {
    const response = await api.get<AdListingDetailsDto>(`/admin/ads/listings/${id}`);
    return response.data;
  },

  createListing: async (data: CreateAdListingPayload) => {
    const response = await api.post<AdListingDetailsDto>('/admin/ads/listings', data);
    return response.data;
  },

  updateListing: async (id: string, data: UpdateAdListingPayload) => {
    const response = await api.put<AdListingDetailsDto>(`/admin/ads/listings/${id}`, data);
    return response.data;
  },

  deleteListing: async (id: string) => {
    await api.delete(`/admin/ads/listings/${id}`);
  },

  submitForApproval: async (id: string) => {
    const response = await api.post<AdListingDetailsDto>(`/admin/ads/listings/${id}/submit-approval`);
    return response.data;
  },

  approveListing: async (id: string) => {
    const response = await api.post<AdListingDetailsDto>(`/admin/ads/listings/${id}/approve`);
    return response.data;
  },

  rejectListing: async (id: string, reason: string) => {
    const response = await api.post<AdListingDetailsDto>(`/admin/ads/listings/${id}/reject`, { reason });
    return response.data;
  },

  changeStatus: async (id: string, status: AdStatus, reason?: string) => {
    const response = await api.post<AdListingDetailsDto>(`/admin/ads/listings/${id}/status`, { status, reason });
    return response.data;
  },

  publishListing: async (id: string) => {
    const response = await api.post<AdListingDetailsDto>(`/admin/ads/listings/${id}/publish`);
    return response.data;
  },

  unpublishListing: async (id: string) => {
    const response = await api.post<AdListingDetailsDto>(`/admin/ads/listings/${id}/unpublish`);
    return response.data;
  },

  renewListing: async (id: string, data: { newExpiresAt?: string; extendDays?: number }) => {
    const response = await api.post<AdListingDetailsDto>(`/admin/ads/listings/${id}/renew`, data);
    return response.data;
  },

  duplicateListing: async (id: string, newTitle?: string) => {
    const response = await api.post<AdListingDetailsDto>(`/admin/ads/listings/${id}/duplicate`, { newTitle });
    return response.data;
  },

  disableListing: async (id: string, reason?: string) => {
    const response = await api.post<AdListingDetailsDto>(`/admin/ads/listings/${id}/disable`, { reason });
    return response.data;
  },

  expireDue: async () => {
    const response = await api.post<{ expiredCount: number }>('/admin/ads/listings/expire-due');
    return response.data;
  },

  /* ---------------------------- Contact requests ---------------------------- */
  getContactRequests: async (params: AdContactRequestQueryParams = {}) => {
    const response = await api.get<PagedResponse<AdContactRequestDto>>('/admin/ads/contact-requests', { params });
    return response.data;
  },

  getContactRequest: async (id: string) => {
    const response = await api.get<AdContactRequestDto>(`/admin/ads/contact-requests/${id}`);
    return response.data;
  },

  getContactRequestsForListing: async (adListingId: string) => {
    const response = await api.get<AdContactRequestDto[]>(`/admin/ads/contact-requests/by-listing/${adListingId}`);
    return response.data;
  },

  updateContactRequest: async (id: string, data: UpdateAdContactRequestPayload) => {
    const response = await api.patch<AdContactRequestDto>(`/admin/ads/contact-requests/${id}`, data);
    return response.data;
  },

  deleteContactRequest: async (id: string) => {
    await api.delete(`/admin/ads/contact-requests/${id}`);
  },

  /* ---------------------------- Publications (Bale) ---------------------------- */
  getPublications: async (params: AdPublicationQueryParams = {}) => {
    const response = await api.get<PagedResponse<AdPublicationDto>>('/admin/ads/publications', { params });
    return response.data;
  },

  getPublicationsForListing: async (adListingId: string) => {
    const response = await api.get<AdPublicationDto[]>(`/admin/ads/publications/by-listing/${adListingId}`);
    return response.data;
  },

  schedulePublication: async (adListingId: string, data: ScheduleAdPublicationPayload) => {
    const response = await api.post<AdPublicationDto[]>(`/admin/ads/publications/schedule/${adListingId}`, data);
    return response.data;
  },

  /** انتشار فوری آگهی در کانال/گروه بله. */
  publishNow: async (adListingId: string, data: PublishAdPublicationNowPayload) => {
    const response = await api.post<AdPublicationDto[]>(`/admin/ads/publications/publish-now/${adListingId}`, data);
    return response.data;
  },

  updatePublicationSchedule: async (publicationId: string, data: UpdateAdPublicationSchedulePayload) => {
    const response = await api.put<AdPublicationDto>(`/admin/ads/publications/${publicationId}/schedule`, data);
    return response.data;
  },

  cancelPublication: async (publicationId: string, reason?: string) => {
    const response = await api.post<AdPublicationDto>(`/admin/ads/publications/${publicationId}/cancel`, { reason });
    return response.data;
  },

  retryPublication: async (publicationId: string) => {
    const response = await api.post<AdPublicationDto>(`/admin/ads/publications/${publicationId}/retry`);
    return response.data;
  },

  sendPublicationNow: async (publicationId: string) => {
    const response = await api.post<AdPublicationDto>(`/admin/ads/publications/${publicationId}/send-now`);
    return response.data;
  },

  previewPublication: async (data: AdPublicationPreviewRequest) => {
    const response = await api.post<AdPublicationPreviewDto>('/admin/ads/publications/preview', data);
    return response.data;
  },

  /* ---------------------------- Bale settings ---------------------------- */
  getBaleSettings: async () => {
    const response = await api.get<AdBaleSettingsDto>('/admin/ads/bale-settings');
    return response.data;
  },

  updateBaleSettings: async (data: UpdateAdBaleSettingsPayload) => {
    const response = await api.put<AdBaleSettingsDto>('/admin/ads/bale-settings', data);
    return response.data;
  },

  testBaleConnection: async () => {
    const response = await api.post<{ success: boolean; botName?: string | null; botUsername?: string | null; error?: string | null }>(
      '/admin/ads/bale-settings/test',
    );
    return response.data;
  },

  discoverBaleChats: async () => {
    const response = await api.post<AdBaleDiscoverChatsResultDto>('/admin/ads/bale-settings/discover-chats');
    return response.data;
  },

  sendBaleTest: async (message?: string) => {
    const response = await api.post<AdBaleTestSendResultDto>('/admin/ads/bale-settings/send-test', { message });
    return response.data;
  },

  /* ---------------------------- Bale templates ---------------------------- */
  getBaleTemplates: async () => {
    const response = await api.get<AdBaleTemplateDto[]>('/admin/ads/bale-templates');
    return response.data;
  },

  getBaleTemplate: async (id: number) => {
    const response = await api.get<AdBaleTemplateDto>(`/admin/ads/bale-templates/${id}`);
    return response.data;
  },

  createBaleTemplate: async (data: CreateAdBaleTemplatePayload) => {
    const response = await api.post<AdBaleTemplateDto>('/admin/ads/bale-templates', data);
    return response.data;
  },

  updateBaleTemplate: async (id: number, data: UpdateAdBaleTemplatePayload) => {
    const response = await api.put<AdBaleTemplateDto>(`/admin/ads/bale-templates/${id}`, data);
    return response.data;
  },

  deleteBaleTemplate: async (id: number) => {
    await api.delete(`/admin/ads/bale-templates/${id}`);
  },
};
