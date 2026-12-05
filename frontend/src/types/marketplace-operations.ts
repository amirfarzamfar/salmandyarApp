/**
 * تایپ‌ها، Enumها، برچسب‌ها و DTOهای «عملیات بازار» سالمندیار (فاز ۲).
 * مقادیر عددی Enumها دقیقاً مطابق بک‌اند (Salmandyar.Domain.Enums.MarketplaceEnums) است؛
 * چون API در حالت پیش‌فرض Enumها را به شکل عدد سریالایز می‌کند. نام فیلدها نیز camelCase
 * و مطابق DTOهای بک‌اند (MarketplaceOperationsDtos) هستند.
 */

/* ============================ Enums ============================ */

/** وضعیت پیشنهاد قیمت ارائه‌دهنده. */
export enum MarketplaceProposalStatus {
  Submitted = 0,
  UnderReview = 1,
  Accepted = 2,
  Rejected = 3,
  Expired = 4,
  Withdrawn = 5,
}

/** وضعیت رزرو قطعی خدمت. */
export enum MarketplaceBookingStatus {
  PendingConfirmation = 0,
  Confirmed = 1,
  Scheduled = 2,
  InProgress = 3,
  Completed = 4,
  Cancelled = 5,
  Disputed = 6,
  NoShow = 7,
}

/** دلیل لغو رزرو یا درخواست. */
export enum MarketplaceCancellationReason {
  None = 0,
  SeekerWithdrew = 1,
  ProviderWithdrew = 2,
  NoShow = 3,
  ConditionsChanged = 4,
  OrganizationIssue = 5,
  Emergency = 6,
}

/** وضعیت حضور ارائه‌دهنده در اجرای خدمت. */
export enum MarketplaceAttendanceStatus {
  Unknown = 0,
  OnTime = 1,
  Late = 2,
  Absent = 3,
}

/** وضعیت گزارش اجرای خدمت. */
export enum MarketplaceExecutionReportStatus {
  Running = 0,
  Submitted = 1,
  Confirmed = 2,
  Disputed = 3,
}

/** وضعیت نظر/امتیاز ثبت‌شده. */
export enum MarketplaceReviewStatus {
  Published = 0,
  PendingModeration = 1,
  Hidden = 2,
  Rejected = 3,
}

/** موضوع شکایت / اختلاف. */
export enum MarketplaceComplaintType {
  ServiceQuality = 0,
  ProviderDelay = 1,
  NoShow = 2,
  FinancialDispute = 3,
  BookingIssue = 4,
  ReplacementRequest = 5,
  ProviderComplaint = 6,
  Other = 7,
}

/** وضعیت شکایت / اختلاف. */
export enum MarketplaceComplaintStatus {
  Open = 0,
  UnderReview = 1,
  AwaitingProvider = 2,
  Resolved = 3,
  Rejected = 4,
  Closed = 5,
}

/** دستهٔ موضوع تیکت پشتیبانی. */
export enum MarketplaceSupportCategory {
  RequestSubmission = 0,
  ProviderDelay = 1,
  NoShow = 2,
  QualityDissatisfaction = 3,
  FinancialIssue = 4,
  BookingProblem = 5,
  ReplacementRequest = 6,
  ProviderComplaint = 7,
  Technical = 8,
  Other = 9,
}

/** وضعیت تیکت پشتیبانی. */
export enum MarketplaceSupportStatus {
  Open = 0,
  InProgress = 1,
  WaitingForCustomer = 2,
  WaitingForSupport = 3,
  Resolved = 4,
  Closed = 5,
}

/** اولویت تیکت پشتیبانی. */
export enum MarketplaceSupportPriority {
  Low = 0,
  Normal = 1,
  High = 2,
  Urgent = 3,
}

/** وضعیت فرایند جایگزینی نیرو برای یک رزرو. */
export enum MarketplaceReplacementStatus {
  Requested = 0,
  Searching = 1,
  Proposed = 2,
  Approved = 3,
  Rejected = 4,
  Cancelled = 5,
}

/** روزهای هفته برای تقویم ارائه‌دهنده (0=شنبه … 6=جمعه). */
export enum MarketplaceWeekDay {
  Saturday = 0,
  Sunday = 1,
  Monday = 2,
  Tuesday = 3,
  Wednesday = 4,
  Thursday = 5,
  Friday = 6,
}

/* ============================ Labels ============================ */

export const MarketplaceProposalStatusLabels: Record<MarketplaceProposalStatus, string> = {
  [MarketplaceProposalStatus.Submitted]: 'ثبت‌شده',
  [MarketplaceProposalStatus.UnderReview]: 'در حال بررسی',
  [MarketplaceProposalStatus.Accepted]: 'پذیرفته‌شده',
  [MarketplaceProposalStatus.Rejected]: 'رد‌شده',
  [MarketplaceProposalStatus.Expired]: 'منقضی‌شده',
  [MarketplaceProposalStatus.Withdrawn]: 'پس‌گرفته‌شده',
};

export const MarketplaceBookingStatusLabels: Record<MarketplaceBookingStatus, string> = {
  [MarketplaceBookingStatus.PendingConfirmation]: 'در انتظار تأیید',
  [MarketplaceBookingStatus.Confirmed]: 'تأییدشده',
  [MarketplaceBookingStatus.Scheduled]: 'زمان‌بندی‌شده',
  [MarketplaceBookingStatus.InProgress]: 'در حال اجرا',
  [MarketplaceBookingStatus.Completed]: 'تکمیل‌شده',
  [MarketplaceBookingStatus.Cancelled]: 'لغو‌شده',
  [MarketplaceBookingStatus.Disputed]: 'دارای اختلاف',
  [MarketplaceBookingStatus.NoShow]: 'عدم حضور',
};

export const MarketplaceCancellationReasonLabels: Record<MarketplaceCancellationReason, string> = {
  [MarketplaceCancellationReason.None]: 'نامشخص',
  [MarketplaceCancellationReason.SeekerWithdrew]: 'انصراف متقاضی',
  [MarketplaceCancellationReason.ProviderWithdrew]: 'انصراف ارائه‌دهنده',
  [MarketplaceCancellationReason.NoShow]: 'عدم حضور',
  [MarketplaceCancellationReason.ConditionsChanged]: 'تغییر شرایط',
  [MarketplaceCancellationReason.OrganizationIssue]: 'مشکل سازمان',
  [MarketplaceCancellationReason.Emergency]: 'اضطرار',
};

export const MarketplaceAttendanceStatusLabels: Record<MarketplaceAttendanceStatus, string> = {
  [MarketplaceAttendanceStatus.Unknown]: 'نامشخص',
  [MarketplaceAttendanceStatus.OnTime]: 'به‌موقع',
  [MarketplaceAttendanceStatus.Late]: 'با تأخیر',
  [MarketplaceAttendanceStatus.Absent]: 'غایب',
};

export const MarketplaceExecutionReportStatusLabels: Record<MarketplaceExecutionReportStatus, string> = {
  [MarketplaceExecutionReportStatus.Running]: 'در حال اجرا',
  [MarketplaceExecutionReportStatus.Submitted]: 'ثبت‌شده',
  [MarketplaceExecutionReportStatus.Confirmed]: 'تأییدشده',
  [MarketplaceExecutionReportStatus.Disputed]: 'دارای اختلاف',
};

export const MarketplaceReviewStatusLabels: Record<MarketplaceReviewStatus, string> = {
  [MarketplaceReviewStatus.Published]: 'منتشرشده',
  [MarketplaceReviewStatus.PendingModeration]: 'در انتظار بازبینی',
  [MarketplaceReviewStatus.Hidden]: 'پنهان‌شده',
  [MarketplaceReviewStatus.Rejected]: 'رد‌شده',
};

export const MarketplaceComplaintTypeLabels: Record<MarketplaceComplaintType, string> = {
  [MarketplaceComplaintType.ServiceQuality]: 'کیفیت خدمت',
  [MarketplaceComplaintType.ProviderDelay]: 'تأخیر ارائه‌دهنده',
  [MarketplaceComplaintType.NoShow]: 'عدم حضور',
  [MarketplaceComplaintType.FinancialDispute]: 'اختلاف مالی',
  [MarketplaceComplaintType.BookingIssue]: 'مشکل رزرو',
  [MarketplaceComplaintType.ReplacementRequest]: 'درخواست جایگزینی',
  [MarketplaceComplaintType.ProviderComplaint]: 'شکایت از ارائه‌دهنده',
  [MarketplaceComplaintType.Other]: 'سایر',
};

export const MarketplaceComplaintStatusLabels: Record<MarketplaceComplaintStatus, string> = {
  [MarketplaceComplaintStatus.Open]: 'باز',
  [MarketplaceComplaintStatus.UnderReview]: 'در حال بررسی',
  [MarketplaceComplaintStatus.AwaitingProvider]: 'در انتظار ارائه‌دهنده',
  [MarketplaceComplaintStatus.Resolved]: 'حل‌شده',
  [MarketplaceComplaintStatus.Rejected]: 'رد‌شده',
  [MarketplaceComplaintStatus.Closed]: 'بسته‌شده',
};

export const MarketplaceSupportCategoryLabels: Record<MarketplaceSupportCategory, string> = {
  [MarketplaceSupportCategory.RequestSubmission]: 'ثبت درخواست',
  [MarketplaceSupportCategory.ProviderDelay]: 'تأخیر ارائه‌دهنده',
  [MarketplaceSupportCategory.NoShow]: 'عدم حضور',
  [MarketplaceSupportCategory.QualityDissatisfaction]: 'نارضایتی از کیفیت',
  [MarketplaceSupportCategory.FinancialIssue]: 'مسئلهٔ مالی',
  [MarketplaceSupportCategory.BookingProblem]: 'مشکل رزرو',
  [MarketplaceSupportCategory.ReplacementRequest]: 'درخواست جایگزینی',
  [MarketplaceSupportCategory.ProviderComplaint]: 'شکایت از ارائه‌دهنده',
  [MarketplaceSupportCategory.Technical]: 'مشکل فنی',
  [MarketplaceSupportCategory.Other]: 'سایر',
};

export const MarketplaceSupportStatusLabels: Record<MarketplaceSupportStatus, string> = {
  [MarketplaceSupportStatus.Open]: 'باز',
  [MarketplaceSupportStatus.InProgress]: 'در حال پیگیری',
  [MarketplaceSupportStatus.WaitingForCustomer]: 'در انتظار مشتری',
  [MarketplaceSupportStatus.WaitingForSupport]: 'در انتظار پشتیبانی',
  [MarketplaceSupportStatus.Resolved]: 'حل‌شده',
  [MarketplaceSupportStatus.Closed]: 'بسته‌شده',
};

export const MarketplaceSupportPriorityLabels: Record<MarketplaceSupportPriority, string> = {
  [MarketplaceSupportPriority.Low]: 'کم',
  [MarketplaceSupportPriority.Normal]: 'عادی',
  [MarketplaceSupportPriority.High]: 'زیاد',
  [MarketplaceSupportPriority.Urgent]: 'فوری',
};

export const MarketplaceReplacementStatusLabels: Record<MarketplaceReplacementStatus, string> = {
  [MarketplaceReplacementStatus.Requested]: 'درخواست‌شده',
  [MarketplaceReplacementStatus.Searching]: 'در حال جست‌وجو',
  [MarketplaceReplacementStatus.Proposed]: 'پیشنهاد جایگزین',
  [MarketplaceReplacementStatus.Approved]: 'تأییدشده',
  [MarketplaceReplacementStatus.Rejected]: 'رد‌شده',
  [MarketplaceReplacementStatus.Cancelled]: 'لغو‌شده',
};

export const MarketplaceWeekDayLabels: Record<MarketplaceWeekDay, string> = {
  [MarketplaceWeekDay.Saturday]: 'شنبه',
  [MarketplaceWeekDay.Sunday]: 'یک‌شنبه',
  [MarketplaceWeekDay.Monday]: 'دوشنبه',
  [MarketplaceWeekDay.Tuesday]: 'سه‌شنبه',
  [MarketplaceWeekDay.Wednesday]: 'چهارشنبه',
  [MarketplaceWeekDay.Thursday]: 'پنج‌شنبه',
  [MarketplaceWeekDay.Friday]: 'جمعه',
};

/* ==================== Proposal (پیشنهاد) ==================== */

export interface ServiceProposalDto {
  id: string;
  code: string;
  serviceRequestId: string;
  requestCode: string;
  requestTitle: string;
  serviceListingId?: string | null;
  listingTitle?: string | null;
  providerProfileId: string;
  providerDisplayName: string;
  providerVerified: boolean;
  providerRatingAverage: number;
  providerUserId?: string | null;
  amount: number;
  currency: string;
  durationMinutes?: number | null;
  proposedStartAt?: string | null;
  terms?: string | null;
  description?: string | null;
  includedServices: string[];
  additionalFees?: number | null;
  expiresAt?: string | null;
  status: MarketplaceProposalStatus;
  rejectionReason?: string | null;
  decidedAt?: string | null;
  createdAt: string;
}

export interface CreateServiceProposalDto {
  serviceRequestId: string;
  serviceListingId?: string | null;
  providerProfileId?: string | null;
  amount: number;
  durationMinutes?: number | null;
  proposedStartAt?: string | null;
  terms?: string | null;
  description?: string | null;
  includedServices: string[];
  additionalFees?: number | null;
  expiresAt?: string | null;
}

export interface UpdateServiceProposalDto {
  amount: number;
  durationMinutes?: number | null;
  proposedStartAt?: string | null;
  terms?: string | null;
  description?: string | null;
  includedServices: string[];
  additionalFees?: number | null;
  expiresAt?: string | null;
}

export interface ProposalDecisionDto {
  accept: boolean;
  reason?: string | null;
}

export interface ServiceProposalQueryParams {
  serviceRequestId?: string;
  providerProfileId?: string;
  status?: MarketplaceProposalStatus;
  pageNumber?: number;
  pageSize?: number;
}

export interface ExpireStaleResultDto {
  expired: number;
}

/* ==================== Booking (رزرو) ==================== */

export interface ServiceBookingDto {
  id: string;
  code: string;
  serviceRequestId: string;
  requestCode: string;
  acceptedProposalId?: string | null;
  providerProfileId: string;
  providerDisplayName: string;
  providerUserId?: string | null;
  serviceSeekerUserId: string;
  serviceSeekerName?: string | null;
  careRecipientId?: number | null;
  careRecipientName?: string | null;
  categoryId: number;
  categoryTitle: string;
  serviceListingId?: string | null;
  title: string;
  province?: string | null;
  city?: string | null;
  address?: string | null;
  scheduledStartAt?: string | null;
  durationMinutes?: number | null;
  agreedAmount?: number | null;
  currency: string;
  status: MarketplaceBookingStatus;
  cancellationReason: MarketplaceCancellationReason;
  cancellationNote?: string | null;
  cancelledByUserId?: string | null;
  confirmedAt?: string | null;
  startedAt?: string | null;
  completedAt?: string | null;
  cancelledAt?: string | null;
  linkedCarePlanId?: number | null;
  assignedNurseUserId?: string | null;
  agreementTerms?: string | null;
  hasReview: boolean;
  hasExecutionReport: boolean;
  createdAt: string;
}

export interface CreateBookingFromProposalDto {
  proposalId: string;
  scheduledStartAt?: string | null;
  agreementTerms?: string | null;
}

export interface UpdateBookingScheduleDto {
  scheduledStartAt?: string | null;
  durationMinutes?: number | null;
  agreementTerms?: string | null;
}

export interface CancelBookingDto {
  reason: MarketplaceCancellationReason;
  note?: string | null;
}

export interface ServiceBookingQueryParams {
  search?: string;
  status?: MarketplaceBookingStatus;
  providerProfileId?: string;
  serviceRequestId?: string;
  city?: string;
  fromDate?: string;
  toDate?: string;
  pageNumber?: number;
  pageSize?: number;
}

export interface AdminBookingStatusDto {
  status: MarketplaceBookingStatus;
  note?: string | null;
}

/* ============ Availability & Calendar (تقویم) ============ */

/** زمان‌ها به شکل رشتهٔ TimeSpan (مثلاً «09:00:00») سریالایز می‌شوند. */
export interface ProviderAvailabilityDto {
  id: string;
  providerProfileId: string;
  weekDay: MarketplaceWeekDay;
  startTime: string;
  endTime: string;
  capacity: number;
  isActive: boolean;
}

export interface CreateProviderAvailabilityDto {
  weekDay: MarketplaceWeekDay;
  startTime: string;
  endTime: string;
  capacity: number;
  isActive: boolean;
}

export type UpdateProviderAvailabilityDto = CreateProviderAvailabilityDto;

export interface ProviderTimeOffDto {
  id: string;
  providerProfileId: string;
  startAt: string;
  endAt: string;
  reason?: string | null;
  createdAt: string;
}

export interface CreateProviderTimeOffDto {
  startAt: string;
  endAt: string;
  reason?: string | null;
}

export interface ProviderCalendarDto {
  providerProfileId: string;
  weeklySlots: ProviderAvailabilityDto[];
  timeOffs: ProviderTimeOffDto[];
  upcomingBookings: ProviderCalendarBookingDto[];
}

export interface ProviderCalendarBookingDto {
  bookingId: string;
  code: string;
  title: string;
  scheduledStartAt?: string | null;
  durationMinutes?: number | null;
  status: MarketplaceBookingStatus;
}

export interface ProviderSlotCheckDto {
  startAt: string;
  durationMinutes: number;
}

export interface ProviderSlotCheckResultDto {
  isAvailable: boolean;
  reason?: string | null;
  suggestedSlots: ProviderSlotDto[];
}

export interface ProviderSlotDto {
  startAt: string;
  endAt: string;
}

/* ============ Execution Report (اجرا) ============ */

export interface ServiceExecutionReportDto {
  id: string;
  bookingId: string;
  bookingCode: string;
  status: MarketplaceExecutionReportStatus;
  startedAt?: string | null;
  endedAt?: string | null;
  attendance: MarketplaceAttendanceStatus;
  summary?: string | null;
  issues?: string | null;
  reportContent?: string | null;
  vitalSignsJson?: string | null;
  submittedByUserId?: string | null;
  supervisorUserId?: string | null;
  supervisorConfirmedAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface SaveExecutionReportDto {
  attendance: MarketplaceAttendanceStatus;
  startedAt?: string | null;
  endedAt?: string | null;
  summary?: string | null;
  issues?: string | null;
  reportContent?: string | null;
  vitalSignsJson?: string | null;
  submit: boolean;
}

export interface ExecutionSupervisorReviewDto {
  confirm: boolean;
  note?: string | null;
}

/* ==================== Review (نظر) ==================== */

export interface ServiceReviewDto {
  id: string;
  bookingId: string;
  bookingCode: string;
  providerProfileId: string;
  providerDisplayName: string;
  reviewerUserId: string;
  reviewerName?: string | null;
  punctualityRating: number;
  professionalismRating: number;
  qualityRating: number;
  commitmentRating: number;
  communicationRating: number;
  overallRating: number;
  comment?: string | null;
  providerReply?: string | null;
  providerRepliedAt?: string | null;
  status: MarketplaceReviewStatus;
  isReported: boolean;
  moderationNote?: string | null;
  createdAt: string;
}

export interface CreateServiceReviewDto {
  bookingId: string;
  punctualityRating: number;
  professionalismRating: number;
  qualityRating: number;
  commitmentRating: number;
  communicationRating: number;
  overallRating: number;
  comment?: string | null;
}

export interface ProviderReplyDto {
  reply: string;
}

export interface ReviewModerationDto {
  status: MarketplaceReviewStatus;
  note?: string | null;
}

export interface ServiceReviewQueryParams {
  providerProfileId?: string;
  status?: MarketplaceReviewStatus;
  reportedOnly?: boolean;
  pageNumber?: number;
  pageSize?: number;
}

export interface ProviderRatingSummaryDto {
  providerProfileId: string;
  reviewCount: number;
  overallAverage: number;
  punctualityAverage: number;
  professionalismAverage: number;
  qualityAverage: number;
  commitmentAverage: number;
  communicationAverage: number;
  distribution: Record<number, number>;
}

/* ==================== Complaint (شکایت) ==================== */

export interface MarketplaceComplaintDto {
  id: string;
  code: string;
  complainantUserId: string;
  complainantName?: string | null;
  bookingId?: string | null;
  bookingCode?: string | null;
  serviceRequestId?: string | null;
  againstProviderProfileId?: string | null;
  againstProviderDisplayName?: string | null;
  type: MarketplaceComplaintType;
  title: string;
  description?: string | null;
  attachments: string[];
  status: MarketplaceComplaintStatus;
  providerResponse?: string | null;
  providerRespondedAt?: string | null;
  resolutionNote?: string | null;
  resolvedByUserId?: string | null;
  resolvedAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateComplaintDto {
  bookingId?: string | null;
  serviceRequestId?: string | null;
  againstProviderProfileId?: string | null;
  type: MarketplaceComplaintType;
  title: string;
  description?: string | null;
  attachmentPaths: string[];
}

export interface ProviderComplaintResponseDto {
  response: string;
}

export interface ResolveComplaintDto {
  status: MarketplaceComplaintStatus;
  resolutionNote?: string | null;
}

export interface ComplaintQueryParams {
  search?: string;
  status?: MarketplaceComplaintStatus;
  type?: MarketplaceComplaintType;
  againstProviderProfileId?: string;
  pageNumber?: number;
  pageSize?: number;
}

/* ==================== Support (پشتیبانی) ==================== */

export interface SupportMessageDto {
  id: string;
  authorUserId: string;
  authorName?: string | null;
  isStaff: boolean;
  body: string;
  attachments: string[];
  createdAt: string;
}

export interface SupportTicketDto {
  id: string;
  code: string;
  createdByUserId: string;
  createdByName?: string | null;
  bookingId?: string | null;
  serviceRequestId?: string | null;
  category: MarketplaceSupportCategory;
  status: MarketplaceSupportStatus;
  priority: MarketplaceSupportPriority;
  subject: string;
  assignedToUserId?: string | null;
  resolutionNote?: string | null;
  firstRespondedAt?: string | null;
  resolvedAt?: string | null;
  closedAt?: string | null;
  satisfactionRating?: number | null;
  messageCount: number;
  createdAt: string;
  updatedAt: string;
  messages: SupportMessageDto[];
}

export interface CreateSupportTicketDto {
  bookingId?: string | null;
  serviceRequestId?: string | null;
  category: MarketplaceSupportCategory;
  priority: MarketplaceSupportPriority;
  subject: string;
  firstMessage?: string | null;
}

export interface AddSupportMessageDto {
  body: string;
  attachmentPaths: string[];
}

export interface UpdateSupportTicketDto {
  status?: MarketplaceSupportStatus;
  priority?: MarketplaceSupportPriority;
  assignedToUserId?: string | null;
  resolutionNote?: string | null;
}

export interface RateSupportTicketDto {
  satisfactionRating: number;
}

export interface SupportTicketQueryParams {
  search?: string;
  status?: MarketplaceSupportStatus;
  category?: MarketplaceSupportCategory;
  priority?: MarketplaceSupportPriority;
  assignedToUserId?: string;
  mineOnly?: boolean;
  pageNumber?: number;
  pageSize?: number;
}

/* ==================== Replacement (جایگزینی) ==================== */

export interface ProviderReplacementRequestDto {
  id: string;
  bookingId: string;
  bookingCode: string;
  requestedByUserId: string;
  reason?: string | null;
  status: MarketplaceReplacementStatus;
  proposedProviderProfileId?: string | null;
  proposedProviderDisplayName?: string | null;
  decisionNote?: string | null;
  decidedByUserId?: string | null;
  decidedAt?: string | null;
  createdAt: string;
  candidates: ProviderReplacementCandidateDto[];
}

export interface ProviderReplacementCandidateDto {
  providerProfileId: string;
  displayName: string;
  verified: boolean;
  ratingAverage: number;
  available: boolean;
  reason?: string | null;
}

export interface CreateReplacementRequestDto {
  bookingId: string;
  reason?: string | null;
}

export interface ResolveReplacementDto {
  approve: boolean;
  proposedProviderProfileId?: string | null;
  note?: string | null;
}

export interface ReplacementQueryParams {
  bookingId?: string;
  status?: MarketplaceReplacementStatus;
  pageNumber?: number;
  pageSize?: number;
}

/* ============================ Helpers ============================ */

/** تبدیل دیکشنری برچسب عددی به گزینه‌های `{ value, label }` برای انتخابگرها. */
export function toMarketplaceOperationsOptions<T extends number>(
  labels: Record<number, string>,
): { value: T; label: string }[] {
  return Object.entries(labels).map(([value, label]) => ({ value: Number(value) as T, label }));
}
