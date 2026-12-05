/**
 * تایپ‌ها و DTOهای «یکپارچگی مراقبتی رزرو» بازار سالمندیار (فاز ۳).
 * مقادیر Enumها عددی و مطابق بک‌اند (Salmandyar.Domain.Enums) است و نام فیلدها camelCase
 * و مطابق DTOهای بک‌اند (MarketplaceCareIntegrationDtos) هستند.
 */
import type { CarePlanStatus, CareTaskPriority, CareTaskRecurrenceType } from '@/types/care-plan';
import type { MarketplaceBookingStatus } from '@/types/marketplace-operations';

/* ==================== Booking Care Integration (نمای ۳۶۰ درجه) ==================== */

export interface BookingCareIntegrationDto {
  bookingId: string;
  bookingCode: string;
  bookingTitle: string;
  bookingStatus: MarketplaceBookingStatus;
  scheduledStartAt?: string | null;

  careRecipientId?: number | null;
  careRecipientName?: string | null;

  linkedCarePlanId?: number | null;
  linkedCarePlanTitle?: string | null;
  linkedCarePlanStatus?: CarePlanStatus | null;

  assignedNurseUserId?: string | null;
  assignedNurseName?: string | null;

  taskCount: number;
  tasks: CareIntegrationTaskDto[];

  nursingReportCount: number;
  nursingReports: CareIntegrationNursingReportDto[];

  hasSupervisorReview: boolean;
  supervisorUserId?: string | null;
  supervisorApproved?: boolean | null;
  supervisorNote?: string | null;
  supervisorReviewedAt?: string | null;
}

export interface CareIntegrationTaskDto {
  id: number;
  title: string;
  categoryTitle: string;
  priority: CareTaskPriority;
  recurrenceType: CareTaskRecurrenceType;
  scheduledTime: string;
  taskStartDate: string;
  taskEndDate?: string | null;
  assignedToUserId?: string | null;
  isActive: boolean;
  pendingOccurrences: number;
  completedOccurrences: number;
}

export interface CareIntegrationNursingReportDto {
  id: number;
  shift: string;
  authorUserId: string;
  reportDate: string;
  content: string;
  detailCount: number;
  createdAt: string;
}

/* ==================== Requests ==================== */

export interface LinkBookingCareRecipientDto {
  careRecipientId: number;
  note?: string | null;
}

export interface AssignBookingNurseDto {
  nurseUserId: string;
  shiftSlot?: number | null;
  note?: string | null;
}

export interface LinkBookingCarePlanDto {
  carePlanId: number;
  note?: string | null;
}

export interface CreateBookingCarePlanDto {
  title: string;
  description?: string | null;
  startDate?: string | null;
  endDate?: string | null;
}

export interface GenerateBookingTaskDto {
  title: string;
  instructions?: string | null;
  categoryId?: number | null;
  priority: CareTaskPriority;
  recurrenceType: CareTaskRecurrenceType;
  taskStartDate?: string | null;
  taskEndDate?: string | null;
  scheduledTime?: string | null;
  requiresSupervisorApproval: boolean;
}

export interface RecordNursingReportFromBookingDto {
  content: string;
  shift?: string | null;
  useExecutionReport: boolean;
}

/* ==================== Supervision (پنل ادمین) ==================== */

export interface CareIntegrationSupervisionQueryParams {
  search?: string;
  status?: MarketplaceBookingStatus;
  pendingOnly?: boolean;
  pageNumber?: number;
  pageSize?: number;
}

export interface CareIntegrationSupervisionItemDto {
  bookingId: string;
  bookingCode: string;
  bookingTitle: string;
  bookingStatus: MarketplaceBookingStatus;
  careRecipientId?: number | null;
  careRecipientName?: string | null;
  linkedCarePlanId?: number | null;
  assignedNurseUserId?: string | null;
  assignedNurseName?: string | null;
  hasExecutionReport: boolean;
  hasSupervisorReview: boolean;
  scheduledStartAt?: string | null;
  createdAt: string;
}

export interface CareIntegrationSupervisorReviewDto {
  approve: boolean;
  note?: string | null;
}

/* ==================== Family Summary (پورتال بیمار/خانواده) ==================== */

export interface FamilyCareSummaryDto {
  careRecipientId: number;
  careRecipientName: string;
  careLevel: string;
  currentStatus: string;

  activeBookingsCount: number;
  completedBookingsCount: number;

  activeCarePlanId?: number | null;
  activeCarePlanTitle?: string | null;

  responsibleNurseUserId?: string | null;
  responsibleNurseName?: string | null;

  recentBookings: FamilyCareBookingDto[];
  recentNursingReports: CareIntegrationNursingReportDto[];
}

export interface FamilyCareBookingDto {
  bookingId: string;
  code: string;
  title: string;
  status: MarketplaceBookingStatus;
  scheduledStartAt?: string | null;
  providerDisplayName?: string | null;
  assignedNurseUserId?: string | null;
  hasExecutionReport: boolean;
}
