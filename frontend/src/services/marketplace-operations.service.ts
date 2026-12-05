import api from '@/lib/axios';
import type { PagedResponse } from '@/types/guest-request';
import type {
  AddSupportMessageDto,
  AdminBookingStatusDto,
  CancelBookingDto,
  ComplaintQueryParams,
  CreateBookingFromProposalDto,
  CreateComplaintDto,
  CreateProviderAvailabilityDto,
  CreateProviderTimeOffDto,
  CreateReplacementRequestDto,
  CreateServiceProposalDto,
  CreateServiceReviewDto,
  CreateSupportTicketDto,
  ExecutionSupervisorReviewDto,
  ExpireStaleResultDto,
  MarketplaceComplaintDto,
  ProviderAvailabilityDto,
  ProviderCalendarDto,
  ProviderComplaintResponseDto,
  ProviderRatingSummaryDto,
  ProviderReplacementRequestDto,
  ProviderSlotCheckDto,
  ProviderSlotCheckResultDto,
  ProviderTimeOffDto,
  ProposalDecisionDto,
  RateSupportTicketDto,
  ReplacementQueryParams,
  ResolveComplaintDto,
  ResolveReplacementDto,
  ReviewModerationDto,
  SaveExecutionReportDto,
  ServiceBookingDto,
  ServiceBookingQueryParams,
  ServiceExecutionReportDto,
  ServiceProposalDto,
  ServiceProposalQueryParams,
  ServiceReviewDto,
  ServiceReviewQueryParams,
  SupportTicketDto,
  SupportTicketQueryParams,
  UpdateBookingScheduleDto,
  UpdateProviderAvailabilityDto,
  UpdateServiceProposalDto,
  UpdateSupportTicketDto,
} from '@/types/marketplace-operations';

/**
 * سرویس عملیات بازار (فاز ۲): پیشنهاد، رزرو، تقویم ارائه‌دهنده، گزارش اجرا،
 * نظر، شکایت، پشتیبانی، جایگزینی و عملیات ادمین/سازمان.
 * همهٔ مسیرها نسبت به baseURL (که خودش `/api` را پیشوند می‌کند) نوشته شده‌اند.
 */
export const marketplaceOperationsService = {
  /* ---------- Proposals ---------- */
  createProposal: async (payload: CreateServiceProposalDto) => {
    const response = await api.post<ServiceProposalDto>('/marketplace/proposals', payload);
    return response.data;
  },
  getMyProposals: async () => {
    const response = await api.get<ServiceProposalDto[]>('/marketplace/proposals/mine');
    return response.data;
  },
  getProposalsForRequest: async (requestId: string) => {
    const response = await api.get<ServiceProposalDto[]>(`/marketplace/proposals/request/${requestId}`);
    return response.data;
  },
  getProposal: async (id: string) => {
    const response = await api.get<ServiceProposalDto>(`/marketplace/proposals/${id}`);
    return response.data;
  },
  updateProposal: async (id: string, payload: UpdateServiceProposalDto) => {
    const response = await api.put<ServiceProposalDto>(`/marketplace/proposals/${id}`, payload);
    return response.data;
  },
  withdrawProposal: async (id: string) => {
    const response = await api.post<ServiceProposalDto>(`/marketplace/proposals/${id}/withdraw`);
    return response.data;
  },
  decideProposal: async (id: string, payload: ProposalDecisionDto) => {
    const response = await api.post<ServiceProposalDto>(`/marketplace/proposals/${id}/decide`, payload);
    return response.data;
  },

  /* ---------- Bookings ---------- */
  createBooking: async (payload: CreateBookingFromProposalDto) => {
    const response = await api.post<ServiceBookingDto>('/marketplace/bookings', payload);
    return response.data;
  },
  getMyBookings: async () => {
    const response = await api.get<ServiceBookingDto[]>('/marketplace/bookings/mine');
    return response.data;
  },
  getProviderBookings: async () => {
    const response = await api.get<ServiceBookingDto[]>('/marketplace/bookings/provider');
    return response.data;
  },
  getBooking: async (id: string) => {
    const response = await api.get<ServiceBookingDto>(`/marketplace/bookings/${id}`);
    return response.data;
  },
  updateBookingSchedule: async (id: string, payload: UpdateBookingScheduleDto) => {
    const response = await api.put<ServiceBookingDto>(`/marketplace/bookings/${id}/schedule`, payload);
    return response.data;
  },
  confirmBooking: async (id: string) => {
    const response = await api.post<ServiceBookingDto>(`/marketplace/bookings/${id}/confirm`);
    return response.data;
  },
  startBooking: async (id: string) => {
    const response = await api.post<ServiceBookingDto>(`/marketplace/bookings/${id}/start`);
    return response.data;
  },
  completeBooking: async (id: string) => {
    const response = await api.post<ServiceBookingDto>(`/marketplace/bookings/${id}/complete`);
    return response.data;
  },
  cancelBooking: async (id: string, payload: CancelBookingDto) => {
    const response = await api.post<ServiceBookingDto>(`/marketplace/bookings/${id}/cancel`, payload);
    return response.data;
  },

  /* ---------- Availability ---------- */
  getMyAvailability: async () => {
    const response = await api.get<ProviderAvailabilityDto[]>('/marketplace/provider/availability');
    return response.data;
  },
  addAvailability: async (payload: CreateProviderAvailabilityDto) => {
    const response = await api.post<ProviderAvailabilityDto>('/marketplace/provider/availability', payload);
    return response.data;
  },
  updateAvailability: async (id: string, payload: UpdateProviderAvailabilityDto) => {
    const response = await api.put<ProviderAvailabilityDto>(`/marketplace/provider/availability/${id}`, payload);
    return response.data;
  },
  deleteAvailability: async (id: string) => {
    await api.delete(`/marketplace/provider/availability/${id}`);
  },
  getTimeOffs: async () => {
    const response = await api.get<ProviderTimeOffDto[]>('/marketplace/provider/availability/timeoffs');
    return response.data;
  },
  addTimeOff: async (payload: CreateProviderTimeOffDto) => {
    const response = await api.post<ProviderTimeOffDto>('/marketplace/provider/availability/timeoffs', payload);
    return response.data;
  },
  deleteTimeOff: async (id: string) => {
    await api.delete(`/marketplace/provider/availability/timeoffs/${id}`);
  },
  getCalendar: async () => {
    const response = await api.get<ProviderCalendarDto>('/marketplace/provider/availability/calendar');
    return response.data;
  },
  checkSlot: async (providerProfileId: string, payload: ProviderSlotCheckDto) => {
    const response = await api.post<ProviderSlotCheckResultDto>(
      `/marketplace/provider/availability/slot-check/${providerProfileId}`,
      payload,
    );
    return response.data;
  },

  /* ---------- Execution reports ---------- */
  getExecutionReport: async (bookingId: string) => {
    const response = await api.get<ServiceExecutionReportDto | null>(`/marketplace/executions/booking/${bookingId}`);
    return response.data;
  },
  saveExecutionReport: async (bookingId: string, payload: SaveExecutionReportDto) => {
    const response = await api.post<ServiceExecutionReportDto>(`/marketplace/executions/booking/${bookingId}`, payload);
    return response.data;
  },
  superviseExecution: async (bookingId: string, payload: ExecutionSupervisorReviewDto) => {
    const response = await api.post<ServiceExecutionReportDto>(
      `/marketplace/executions/booking/${bookingId}/supervise`,
      payload,
    );
    return response.data;
  },

  /* ---------- Reviews ---------- */
  createReview: async (payload: CreateServiceReviewDto) => {
    const response = await api.post<ServiceReviewDto>('/marketplace/reviews', payload);
    return response.data;
  },
  getMyReviews: async () => {
    const response = await api.get<ServiceReviewDto[]>('/marketplace/reviews/mine');
    return response.data;
  },
  getReviewByBooking: async (bookingId: string) => {
    const response = await api.get<ServiceReviewDto | null>(`/marketplace/reviews/booking/${bookingId}`);
    return response.data;
  },
  getProviderReviews: async (providerProfileId: string) => {
    const response = await api.get<ServiceReviewDto[]>(`/marketplace/reviews/provider/${providerProfileId}`);
    return response.data;
  },
  getProviderReviewSummary: async (providerProfileId: string) => {
    const response = await api.get<ProviderRatingSummaryDto>(
      `/marketplace/reviews/provider/${providerProfileId}/summary`,
    );
    return response.data;
  },
  replyToReview: async (id: string, reply: string) => {
    const response = await api.post<ServiceReviewDto>(`/marketplace/reviews/${id}/reply`, { reply });
    return response.data;
  },
  reportReview: async (id: string) => {
    const response = await api.post<ServiceReviewDto>(`/marketplace/reviews/${id}/report`);
    return response.data;
  },

  /* ---------- Complaints ---------- */
  createComplaint: async (payload: CreateComplaintDto) => {
    const response = await api.post<MarketplaceComplaintDto>('/marketplace/complaints', payload);
    return response.data;
  },
  getMyComplaints: async () => {
    const response = await api.get<MarketplaceComplaintDto[]>('/marketplace/complaints/mine');
    return response.data;
  },
  getComplaint: async (id: string) => {
    const response = await api.get<MarketplaceComplaintDto>(`/marketplace/complaints/${id}`);
    return response.data;
  },
  respondToComplaint: async (id: string, response: string) => {
    const payload: ProviderComplaintResponseDto = { response };
    const result = await api.post<MarketplaceComplaintDto>(`/marketplace/complaints/${id}/provider-response`, payload);
    return result.data;
  },
  deleteComplaint: async (id: string) => {
    await api.delete(`/marketplace/complaints/${id}`);
  },

  /* ---------- Support ---------- */
  createTicket: async (payload: CreateSupportTicketDto) => {
    const response = await api.post<SupportTicketDto>('/marketplace/support', payload);
    return response.data;
  },
  getMyTickets: async () => {
    const response = await api.get<SupportTicketDto[]>('/marketplace/support/mine');
    return response.data;
  },
  getTicket: async (id: string) => {
    const response = await api.get<SupportTicketDto>(`/marketplace/support/${id}`);
    return response.data;
  },
  addTicketMessage: async (id: string, payload: AddSupportMessageDto) => {
    const response = await api.post<SupportTicketDto>(`/marketplace/support/${id}/messages`, payload);
    return response.data;
  },
  rateTicket: async (id: string, satisfactionRating: number) => {
    const payload: RateSupportTicketDto = { satisfactionRating };
    const response = await api.post<SupportTicketDto>(`/marketplace/support/${id}/rate`, payload);
    return response.data;
  },
  deleteTicket: async (id: string) => {
    await api.delete(`/marketplace/support/${id}`);
  },

  /* ---------- Replacements ---------- */
  createReplacement: async (payload: CreateReplacementRequestDto) => {
    const response = await api.post<ProviderReplacementRequestDto>('/marketplace/replacements', payload);
    return response.data;
  },
  getReplacementByBooking: async (bookingId: string) => {
    const response = await api.get<ProviderReplacementRequestDto | null>(
      `/marketplace/replacements/booking/${bookingId}`,
    );
    return response.data;
  },
  getReplacement: async (id: string) => {
    const response = await api.get<ProviderReplacementRequestDto>(`/marketplace/replacements/${id}`);
    return response.data;
  },

  /* ---------- Admin Ops ---------- */
  adminGetProposals: async (params: ServiceProposalQueryParams = {}) => {
    const response = await api.get<PagedResponse<ServiceProposalDto>>('/admin/marketplace/ops/proposals', { params });
    return response.data;
  },
  adminExpireStaleProposals: async () => {
    const response = await api.post<ExpireStaleResultDto>('/admin/marketplace/ops/proposals/expire-stale');
    return response.data;
  },
  adminGetBookings: async (params: ServiceBookingQueryParams = {}) => {
    const response = await api.get<PagedResponse<ServiceBookingDto>>('/admin/marketplace/ops/bookings', { params });
    return response.data;
  },
  adminGetBooking: async (id: string) => {
    const response = await api.get<ServiceBookingDto>(`/admin/marketplace/ops/bookings/${id}`);
    return response.data;
  },
  adminUpdateBookingStatus: async (id: string, payload: AdminBookingStatusDto) => {
    const response = await api.post<ServiceBookingDto>(`/admin/marketplace/ops/bookings/${id}/status`, payload);
    return response.data;
  },
  adminGetReviews: async (params: ServiceReviewQueryParams = {}) => {
    const response = await api.get<PagedResponse<ServiceReviewDto>>('/admin/marketplace/ops/reviews', { params });
    return response.data;
  },
  adminModerateReview: async (id: string, payload: ReviewModerationDto) => {
    const response = await api.post<ServiceReviewDto>(`/admin/marketplace/ops/reviews/${id}/moderate`, payload);
    return response.data;
  },
  adminGetProviderReviewSummary: async (providerProfileId: string) => {
    const response = await api.get<ProviderRatingSummaryDto>(
      `/admin/marketplace/ops/reviews/providers/${providerProfileId}/summary`,
    );
    return response.data;
  },
  adminGetComplaints: async (params: ComplaintQueryParams = {}) => {
    const response = await api.get<PagedResponse<MarketplaceComplaintDto>>('/admin/marketplace/ops/complaints', {
      params,
    });
    return response.data;
  },
  adminGetComplaint: async (id: string) => {
    const response = await api.get<MarketplaceComplaintDto>(`/admin/marketplace/ops/complaints/${id}`);
    return response.data;
  },
  adminResolveComplaint: async (id: string, payload: ResolveComplaintDto) => {
    const response = await api.post<MarketplaceComplaintDto>(`/admin/marketplace/ops/complaints/${id}/resolve`, payload);
    return response.data;
  },
  adminGetTickets: async (params: SupportTicketQueryParams = {}) => {
    const response = await api.get<PagedResponse<SupportTicketDto>>('/admin/marketplace/ops/support', { params });
    return response.data;
  },
  adminGetTicket: async (id: string) => {
    const response = await api.get<SupportTicketDto>(`/admin/marketplace/ops/support/${id}`);
    return response.data;
  },
  adminAddTicketMessage: async (id: string, payload: AddSupportMessageDto) => {
    const response = await api.post<SupportTicketDto>(`/admin/marketplace/ops/support/${id}/messages`, payload);
    return response.data;
  },
  adminUpdateTicket: async (id: string, payload: UpdateSupportTicketDto) => {
    const response = await api.put<SupportTicketDto>(`/admin/marketplace/ops/support/${id}`, payload);
    return response.data;
  },
  adminGetReplacements: async (params: ReplacementQueryParams = {}) => {
    const response = await api.get<PagedResponse<ProviderReplacementRequestDto>>('/admin/marketplace/ops/replacements', {
      params,
    });
    return response.data;
  },
  adminGetReplacement: async (id: string) => {
    const response = await api.get<ProviderReplacementRequestDto>(`/admin/marketplace/ops/replacements/${id}`);
    return response.data;
  },
  adminResolveReplacement: async (id: string, payload: ResolveReplacementDto) => {
    const response = await api.post<ProviderReplacementRequestDto>(
      `/admin/marketplace/ops/replacements/${id}/resolve`,
      payload,
    );
    return response.data;
  },

  /* ---------- Organization ---------- */
  orgGetProposals: async (params: ServiceProposalQueryParams = {}) => {
    const response = await api.get<PagedResponse<ServiceProposalDto>>('/organization/marketplace/proposals', {
      params,
    });
    return response.data;
  },
  orgGetBookings: async (params: ServiceBookingQueryParams = {}) => {
    const response = await api.get<PagedResponse<ServiceBookingDto>>('/organization/marketplace/bookings', {
      params,
    });
    return response.data;
  },
  orgGetBooking: async (id: string) => {
    const response = await api.get<ServiceBookingDto>(`/organization/marketplace/bookings/${id}`);
    return response.data;
  },
};
