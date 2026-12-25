import api from '@/lib/axios';
import type { PagedResponse } from '@/types/guest-request';
import type {
  AdMarketplaceConversationDto,
  AdMarketplaceMessageDto,
  AdMarketplaceReportDto,
  AdMarketplaceRequestDetailsDto,
  AdMarketplaceRequestListItemDto,
  AdMarketplaceRequestQueryParams,
  AdMarketplaceUnreadSummaryDto,
  CreateAdMarketplaceReportPayload,
  CreateAdMarketplaceRequestPayload,
} from '@/types/ad-marketplace';

/**
 * سرویس سیستم درخواست و گفت‌وگوی داخلی آگهی (سمت کاربر و پاسخ‌دهنده).
 * مسیرهای API: «/ads/marketplace/*».
 */
export const adMarketplaceService = {
  /** ثبت درخواست جدید روی یک آگهیِ منتشرشده؛ مکالمهٔ اختصاصی نیز ایجاد می‌شود. */
  createRequest: async (data: CreateAdMarketplaceRequestPayload) => {
    const response = await api.post<AdMarketplaceRequestDetailsDto>('/ads/marketplace/requests', data);
    return response.data;
  },

  /** فهرست درخواست‌های ثبت‌شده توسط کاربر جاری. */
  getMyRequests: async (params: AdMarketplaceRequestQueryParams = {}) => {
    const response = await api.get<PagedResponse<AdMarketplaceRequestListItemDto>>('/ads/marketplace/requests', { params });
    return response.data;
  },

  /** جزئیات یک درخواست (در صورت دسترسی پاسخ‌دهنده/مدیر). */
  getRequestDetails: async (requestId: string) => {
    const response = await api.get<AdMarketplaceRequestDetailsDto>(`/ads/marketplace/requests/${requestId}`);
    return response.data;
  },

  /** خلاصهٔ پیام‌های خوانده‌نشده و تعداد صندوق مدیریتی. */
  getUnreadSummary: async () => {
    const response = await api.get<AdMarketplaceUnreadSummaryDto>('/ads/marketplace/unread-summary');
    return response.data;
  },

  /** فهرست مکالمه‌های کاربر جاری. */
  getConversations: async () => {
    const response = await api.get<AdMarketplaceConversationDto[]>('/ads/marketplace/conversations');
    return response.data;
  },

  getConversation: async (conversationId: string) => {
    const response = await api.get<AdMarketplaceConversationDto>(`/ads/marketplace/conversations/${conversationId}`);
    return response.data;
  },

  /** تاریخچهٔ پیام‌ها؛ برای صفحه‌بندی معکوس از beforeMessageId استفاده می‌شود. */
  getMessages: async (conversationId: string, take = 50, beforeMessageId?: string) => {
    const response = await api.get<AdMarketplaceMessageDto[]>(`/ads/marketplace/conversations/${conversationId}/messages`, {
      params: { take, beforeMessageId: beforeMessageId || undefined },
    });
    return response.data;
  },

  /** ارسال پیام (متنی و/یا پیوست) در مکالمه. */
  sendMessage: async (conversationId: string, body: string, files?: File[]) => {
    const formData = new FormData();
    formData.append('body', body ?? '');
    (files ?? []).forEach((file) => formData.append('files', file));

    const response = await api.post<AdMarketplaceMessageDto>(
      `/ads/marketplace/conversations/${conversationId}/messages`,
      formData,
    );
    return response.data;
  },

  /** علامت‌گذاری مکالمه به‌عنوان خوانده‌شده. */
  markRead: async (conversationId: string) => {
    await api.post(`/ads/marketplace/conversations/${conversationId}/read`);
  },

  /** ثبت گزارش تخلف روی مکالمه. */
  reportConversation: async (conversationId: string, data: CreateAdMarketplaceReportPayload) => {
    const response = await api.post<AdMarketplaceReportDto>(`/ads/marketplace/conversations/${conversationId}/report`, data);
    return response.data;
  },
};
