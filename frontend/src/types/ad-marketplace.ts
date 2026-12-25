/**
 * تایپ‌ها و Enumهای سیستم درخواست و گفت‌وگوی داخلی آگهی (مارکت‌پلیس آگهی).
 * کاملاً مستقل از ماژول «درخواست‌های ارتباط» (AdContactRequest) است.
 * مقادیر عددی دقیقاً مطابق Enumهای بک‌اند (Salmandyar.Domain.Enums) هستند؛
 * چون API به‌صورت پیش‌فرض Enumها را عددی سریالایز می‌کند.
 */

/* ============================ Enums ============================ */

/** وضعیت درخواست کاربر روی آگهی. */
export enum AdServiceRequestStatus {
  Submitted = 0,
  Viewed = 1,
  Negotiating = 2,
  Accepted = 3,
  Rejected = 4,
  Cancelled = 5,
  Completed = 6,
}

/** نوع اقدام متقاضی بر اساس نوع آگهی. */
export enum AdServiceRequestType {
  Cooperation = 0,
  ServiceRequest = 1,
  CaregiverRequest = 2,
  Purchase = 3,
  Inquiry = 4,
  OrganizationalCooperation = 5,
  General = 6,
}

/** وضعیت مکالمهٔ اختصاصی مرتبط با درخواست. */
export enum AdConversationStatus {
  Active = 0,
  Blocked = 1,
  Closed = 2,
}

/** وضعیت بررسی گزارش تخلف مکالمه. */
export enum AdConversationReportStatus {
  Open = 0,
  Reviewed = 1,
  Dismissed = 2,
}

/** نوع پیام در مکالمهٔ مارکت‌پلیس آگهی. */
export enum AdMarketplaceMessageType {
  Text = 0,
  System = 1,
  Attachment = 2,
}

/** نوع رویداد تایم‌لاین درخواست. */
export enum AdMarketplaceTimelineEventType {
  RequestSubmitted = 0,
  ResponderAssigned = 1,
  StatusChanged = 2,
  NoteAdded = 3,
  ReportSubmitted = 4,
  ReportReviewed = 5,
  ConversationClosed = 6,
}

/* ============================ Labels ============================ */

export const AdServiceRequestStatusLabels: Record<AdServiceRequestStatus, string> = {
  [AdServiceRequestStatus.Submitted]: 'ثبت‌شده',
  [AdServiceRequestStatus.Viewed]: 'مشاهده‌شده',
  [AdServiceRequestStatus.Negotiating]: 'در حال مذاکره',
  [AdServiceRequestStatus.Accepted]: 'پذیرفته‌شده',
  [AdServiceRequestStatus.Rejected]: 'ردشده',
  [AdServiceRequestStatus.Cancelled]: 'لغوشده',
  [AdServiceRequestStatus.Completed]: 'تکمیل‌شده',
};

export const AdServiceRequestTypeLabels: Record<AdServiceRequestType, string> = {
  [AdServiceRequestType.Cooperation]: 'همکاری / استخدام',
  [AdServiceRequestType.ServiceRequest]: 'دریافت خدمت',
  [AdServiceRequestType.CaregiverRequest]: 'درخواست مراقب',
  [AdServiceRequestType.Purchase]: 'خرید / استعلام تجهیزات',
  [AdServiceRequestType.Inquiry]: 'استعلام عمومی',
  [AdServiceRequestType.OrganizationalCooperation]: 'همکاری سازمانی',
  [AdServiceRequestType.General]: 'عمومی',
};

export const AdConversationStatusLabels: Record<AdConversationStatus, string> = {
  [AdConversationStatus.Active]: 'فعال',
  [AdConversationStatus.Blocked]: 'مسدود',
  [AdConversationStatus.Closed]: 'بسته‌شده',
};

export const AdConversationReportStatusLabels: Record<AdConversationReportStatus, string> = {
  [AdConversationReportStatus.Open]: 'باز',
  [AdConversationReportStatus.Reviewed]: 'بررسی‌شده',
  [AdConversationReportStatus.Dismissed]: 'رد‌شده',
};

/* ============================ DTOs ============================ */

export interface CreateAdMarketplaceRequestPayload {
  adListingId: string;
  requestType: AdServiceRequestType;
  subject?: string | null;
  message: string;
  contactPhone?: string | null;
  /** تلهٔ ضد اسپم؛ اگر پر باشد درخواست بی‌سر و صدا رد می‌شود. */
  honeypot?: string | null;
}

export interface AdMarketplaceRequestQueryParams {
  pageNumber?: number;
  pageSize?: number;
  status?: AdServiceRequestStatus;
  requestType?: AdServiceRequestType;
  adListingId?: string;
  assignedResponderUserId?: string;
  onlyUnassigned?: boolean;
  onlyMineAsResponder?: boolean;
  onlyReported?: boolean;
  search?: string;
  createdFrom?: string;
  createdTo?: string;
  sortBy?: string;
  sortDescending?: boolean;
}

export interface AdMarketplaceRequestListItemDto {
  id: string;
  code: string;
  adListingId: string;
  adCode: string;
  adTitle: string;
  adSlug: string;
  requestType: AdServiceRequestType;
  status: AdServiceRequestStatus;
  subject?: string | null;
  messagePreview: string;
  senderUserId: string;
  senderName: string;
  assignedResponderUserId?: string | null;
  assignedResponderName?: string | null;
  isUnassigned: boolean;
  conversationId?: string | null;
  unreadCount: number;
  messageCount: number;
  lastMessageAt?: string | null;
  createdAt: string;
  updatedAt: string;
  closedAt?: string | null;
}

export interface AdMarketplaceTimelineEventDto {
  id: string;
  eventType: AdMarketplaceTimelineEventType;
  title: string;
  description?: string | null;
  actorName?: string | null;
  occurredAt: string;
}

export interface AdMarketplaceAdminNoteDto {
  id: string;
  authorUserId: string;
  authorName: string;
  note: string;
  createdAt: string;
}

export interface AdMarketplaceRequestDetailsDto {
  id: string;
  code: string;
  adListingId: string;
  adCode: string;
  adTitle: string;
  adSlug: string;
  requestType: AdServiceRequestType;
  status: AdServiceRequestStatus;
  subject?: string | null;
  message: string;
  contactPhone?: string | null;
  senderUserId: string;
  senderName: string;
  assignedResponderUserId?: string | null;
  assignedResponderName?: string | null;
  isUnassigned: boolean;
  conversationId?: string | null;
  unreadCount: number;
  canRespond: boolean;
  createdAt: string;
  updatedAt: string;
  lastStatusChangedAt: string;
  closedAt?: string | null;
  timeline: AdMarketplaceTimelineEventDto[];
  adminNotes: AdMarketplaceAdminNoteDto[];
}

export interface AdMarketplaceConversationParticipantDto {
  userId: string;
  displayName: string;
  roleLabel: string;
  lastReadAt?: string | null;
  isOnline: boolean;
}

export interface AdMarketplaceConversationDto {
  id: string;
  requestId: string;
  requestCode: string;
  status: AdConversationStatus;
  adListingId: string;
  adTitle: string;
  lastMessageAt?: string | null;
  unreadCount: number;
  createdAt: string;
  updatedAt: string;
  participants: AdMarketplaceConversationParticipantDto[];
}

export interface AdMarketplaceMessageAttachmentDto {
  id: string;
  originalFileName: string;
  contentType: string;
  fileUrl: string;
  fileSizeBytes: number;
}

export interface AdMarketplaceMessageDto {
  id: string;
  conversationId: string;
  senderUserId?: string | null;
  senderName: string;
  senderRoleLabel: string;
  messageType: AdMarketplaceMessageType;
  isSystem: boolean;
  body: string;
  sentAt: string;
  attachments: AdMarketplaceMessageAttachmentDto[];
  canReply: boolean;
}

export interface CreateAdMarketplaceReportPayload {
  reason: string;
  description?: string | null;
}

export interface AdMarketplaceReportDto {
  id: string;
  conversationId: string;
  requestId: string;
  requestCode: string;
  adTitle: string;
  reporterUserId: string;
  reporterName: string;
  reason: string;
  description?: string | null;
  status: AdConversationReportStatus;
  reviewedByName?: string | null;
  reviewedAt?: string | null;
  createdAt: string;
}

export interface AdMarketplaceListingSettingDto {
  adListingId: string;
  adCode: string;
  adTitle: string;
  responderUserId?: string | null;
  responderName?: string | null;
  isChatEnabled: boolean;
  autoReplyMessage?: string | null;
  updatedAt: string;
}

export interface UpdateAdMarketplaceListingSettingPayload {
  responderUserId?: string | null;
  isChatEnabled: boolean;
  autoReplyMessage?: string | null;
}

export interface AdMarketplaceChatSettingsDto {
  chatEnabled: boolean;
  smsNotificationsEnabled: boolean;
  allowAttachments: boolean;
  maxMessageLength: number;
  updatedAt: string;
  updatedByUserId?: string | null;
}

export interface UpdateAdMarketplaceChatSettingsPayload {
  chatEnabled: boolean;
  smsNotificationsEnabled: boolean;
  allowAttachments: boolean;
  maxMessageLength: number;
}

export interface AdMarketplaceUnreadSummaryDto {
  totalUnread: number;
  unassignedInboxCount: number;
}

export interface AssignAdMarketplaceResponderPayload {
  responderUserId?: string | null;
}

export interface UpdateAdMarketplaceRequestStatusPayload {
  status: AdServiceRequestStatus;
  note?: string | null;
}

export interface AdMarketplaceMonitorQueryParams {
  pageNumber?: number;
  pageSize?: number;
  conversationStatus?: AdConversationStatus;
  search?: string;
  onlyReported?: boolean;
}

/* ============================ Realtime payloads ============================ */

/** رویداد SignalR دریافت پیام جدید («ReceiveAdMarketplaceMessage»). */
export interface AdMarketplaceIncomingMessage {
  conversationId: string;
  requestId: string;
  message: AdMarketplaceMessageDto;
}

/** رویداد SignalR علامت‌گذاری خوانده‌شده («ReceiveAdMarketplaceRead»). */
export interface AdMarketplaceReadReceipt {
  conversationId: string;
  readerUserId: string;
  readAt: string;
}

/** رویداد SignalR به‌روزرسانی درخواست («ReceiveAdMarketplaceRequestUpdate»). */
export interface AdMarketplaceRequestUpdate {
  requestId: string;
  eventName: string;
  title: string;
  conversationId?: string | null;
}
