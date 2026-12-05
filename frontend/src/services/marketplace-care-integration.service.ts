import api from '@/lib/axios';
import type { PagedResponse } from '@/types/guest-request';
import type {
  AssignBookingNurseDto,
  BookingCareIntegrationDto,
  CareIntegrationSupervisionItemDto,
  CareIntegrationSupervisionQueryParams,
  CareIntegrationSupervisorReviewDto,
  CareIntegrationNursingReportDto,
  CreateBookingCarePlanDto,
  FamilyCareSummaryDto,
  GenerateBookingTaskDto,
  LinkBookingCarePlanDto,
  LinkBookingCareRecipientDto,
  RecordNursingReportFromBookingDto,
} from '@/types/marketplace-care-integration';

/**
 * سرویس یکپارچگی مراقبتی بازار (فاز ۳): اتصال رزرو به پروندهٔ بیمار، برنامهٔ مراقبتی،
 * وظایف، تخصیص پرستار، گزارش پرستاری، نظارت سوپروایزر و خلاصهٔ خانواده.
 * مسیرها نسبت به baseURL (که `/api` را پیشوند می‌کند) نوشته شده‌اند.
 */
export const marketplaceCareIntegrationService = {
  /* ---------- Provider / Seeker / Nurse ---------- */
  getBookingIntegration: async (bookingId: string) => {
    const response = await api.get<BookingCareIntegrationDto>(`/marketplace/care-integration/booking/${bookingId}`);
    return response.data;
  },
  linkCareRecipient: async (bookingId: string, payload: LinkBookingCareRecipientDto) => {
    const response = await api.post<BookingCareIntegrationDto>(
      `/marketplace/care-integration/booking/${bookingId}/link-recipient`,
      payload,
    );
    return response.data;
  },
  assignNurse: async (bookingId: string, payload: AssignBookingNurseDto) => {
    const response = await api.post<BookingCareIntegrationDto>(
      `/marketplace/care-integration/booking/${bookingId}/assign-nurse`,
      payload,
    );
    return response.data;
  },
  linkCarePlan: async (bookingId: string, payload: LinkBookingCarePlanDto) => {
    const response = await api.post<BookingCareIntegrationDto>(
      `/marketplace/care-integration/booking/${bookingId}/link-care-plan`,
      payload,
    );
    return response.data;
  },
  createCarePlan: async (bookingId: string, payload: CreateBookingCarePlanDto) => {
    const response = await api.post<BookingCareIntegrationDto>(
      `/marketplace/care-integration/booking/${bookingId}/create-care-plan`,
      payload,
    );
    return response.data;
  },
  generateTask: async (bookingId: string, payload: GenerateBookingTaskDto) => {
    const response = await api.post<BookingCareIntegrationDto>(
      `/marketplace/care-integration/booking/${bookingId}/generate-task`,
      payload,
    );
    return response.data;
  },
  recordNursingReport: async (bookingId: string, payload: RecordNursingReportFromBookingDto) => {
    const response = await api.post<CareIntegrationNursingReportDto>(
      `/marketplace/care-integration/booking/${bookingId}/nursing-report`,
      payload,
    );
    return response.data;
  },
  getCareRecipientBookings: async (careRecipientId: number) => {
    const response = await api.get<BookingCareIntegrationDto[]>(
      `/marketplace/care-integration/care-recipient/${careRecipientId}/bookings`,
    );
    return response.data;
  },
  getFamilySummary: async (careRecipientId: number) => {
    const response = await api.get<FamilyCareSummaryDto>(
      `/marketplace/care-integration/care-recipient/${careRecipientId}/family-summary`,
    );
    return response.data;
  },
  getMyAssigned: async () => {
    const response = await api.get<BookingCareIntegrationDto[]>('/marketplace/care-integration/my-assigned');
    return response.data;
  },

  /* ---------- Admin Supervision ---------- */
  adminGetSupervisionQueue: async (params: CareIntegrationSupervisionQueryParams = {}) => {
    const response = await api.get<PagedResponse<CareIntegrationSupervisionItemDto>>(
      '/admin/marketplace/care-integration/supervision-queue',
      { params },
    );
    return response.data;
  },
  adminSupervise: async (bookingId: string, payload: CareIntegrationSupervisorReviewDto) => {
    const response = await api.post<BookingCareIntegrationDto>(
      `/admin/marketplace/care-integration/booking/${bookingId}/supervise`,
      payload,
    );
    return response.data;
  },
  adminGetBookingIntegration: async (bookingId: string) => {
    const response = await api.get<BookingCareIntegrationDto>(
      `/admin/marketplace/care-integration/booking/${bookingId}`,
    );
    return response.data;
  },
  adminGetCareRecipientBookings: async (careRecipientId: number) => {
    const response = await api.get<BookingCareIntegrationDto[]>(
      `/admin/marketplace/care-integration/care-recipient/${careRecipientId}/bookings`,
    );
    return response.data;
  },
};
