import api from '@/lib/axios';
import type { PagedResponse } from '@/types/guest-request';
import type {
  AdMarketplaceAdminNoteDto,
  AdMarketplaceChatSettingsDto,
  AdMarketplaceConversationDto,
  AdMarketplaceListingSettingDto,
  AdMarketplaceMessageDto,
  AdMarketplaceMonitorQueryParams,
  AdMarketplaceReportDto,
  AdMarketplaceRequestDetailsDto,
  AdMarketplaceRequestListItemDto,
  AdMarketplaceRequestQueryParams,
  AssignAdMarketplaceResponderPayload,
  UpdateAdMarketplaceChatSettingsPayload,
  UpdateAdMarketplaceListingSettingPayload,
  UpdateAdMarketplaceRequestStatusPayload,
} from '@/types/ad-marketplace';

/**
 * سرویس مدیریت صندوق درخواست‌ها و نظارت سوپرادمین روی گفت‌وگوی آگهی.
 * مسیرهای API: «/admin/ads/marketplace/*».
 */
export const adMarketplaceAdminService = {
  /* ---------------------------- صندوق درخواست‌ها ---------------------------- */
  getInbox: async (params: AdMarketplaceRequestQueryParams = {}) => {
    const response = await api.get<PagedResponse<AdMarketplaceRequestListItemDto>>('/admin/ads/marketplace/inbox', { params });
    return response.data;
  },

  getRequestDetails: async (requestId: string) => {
    const response = await api.get<AdMarketplaceRequestDetailsDto>(`/admin/ads/marketplace/requests/${requestId}`);
    return response.data;
  },

  /** تعیین/تغییر مسئول پاسخ‌گویی؛ برای خروج از «صندوق مدیریتی» مقدار userId لازم است. */
  assignResponder: async (requestId: string, data: AssignAdMarketplaceResponderPayload) => {
    const response = await api.post<AdMarketplaceRequestDetailsDto>(
      `/admin/ads/marketplace/requests/${requestId}/assign`,
      data,
    );
    return response.data;
  },

  updateStatus: async (requestId: string, data: UpdateAdMarketplaceRequestStatusPayload) => {
    const response = await api.patch<AdMarketplaceRequestDetailsDto>(
      `/admin/ads/marketplace/requests/${requestId}/status`,
      data,
    );
    return response.data;
  },

  addNote: async (requestId: string, note: string) => {
    const response = await api.post<AdMarketplaceAdminNoteDto>(`/admin/ads/marketplace/requests/${requestId}/notes`, { note });
    return response.data;
  },

  /* ---------------------------- مسئول پاسخ‌گویی آگهی ---------------------------- */
  getListingSetting: async (adListingId: string) => {
    const response = await api.get<AdMarketplaceListingSettingDto>(`/admin/ads/marketplace/listings/${adListingId}/setting`);
    return response.data;
  },

  setListingSetting: async (adListingId: string, data: UpdateAdMarketplaceListingSettingPayload) => {
    const response = await api.put<AdMarketplaceListingSettingDto>(
      `/admin/ads/marketplace/listings/${adListingId}/setting`,
      data,
    );
    return response.data;
  },

  /* ---------------------------- تنظیمات سراسری ---------------------------- */
  getSettings: async () => {
    const response = await api.get<AdMarketplaceChatSettingsDto>('/admin/ads/marketplace/settings');
    return response.data;
  },

  updateSettings: async (data: UpdateAdMarketplaceChatSettingsPayload) => {
    const response = await api.put<AdMarketplaceChatSettingsDto>('/admin/ads/marketplace/settings', data);
    return response.data;
  },

  /* ---------------------------- گزارش‌های تخلف ---------------------------- */
  getReports: async (params: AdMarketplaceRequestQueryParams = {}) => {
    const response = await api.get<PagedResponse<AdMarketplaceReportDto>>('/admin/ads/marketplace/reports', { params });
    return response.data;
  },

  reviewReport: async (reportId: string, status: number, note?: string) => {
    const response = await api.patch<AdMarketplaceReportDto>(`/admin/ads/marketplace/reports/${reportId}`, { status, note });
    return response.data;
  },

  /* ---------------------------- نظارت اختصاصی سوپرادمین ---------------------------- */
  monitorConversations: async (params: AdMarketplaceMonitorQueryParams = {}) => {
    const response = await api.get<PagedResponse<AdMarketplaceConversationDto>>(
      '/admin/ads/marketplace/monitor/conversations',
      { params },
    );
    return response.data;
  },

  monitorConversationMessages: async (conversationId: string) => {
    const response = await api.get<AdMarketplaceMessageDto[]>(
      `/admin/ads/marketplace/monitor/conversations/${conversationId}/messages`,
    );
    return response.data;
  },
};
