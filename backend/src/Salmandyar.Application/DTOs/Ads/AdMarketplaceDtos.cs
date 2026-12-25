using Salmandyar.Domain.Enums;

namespace Salmandyar.Application.DTOs.Ads;

/// <summary>
/// DTOهای سیستم درخواست و گفت‌وگوی داخلی آگهی (مارکت‌پلیس آگهی).
/// کاملاً مستقل از DTOهای <c>AdContactRequest</c> هستند.
/// </summary>
public class CreateAdMarketplaceRequestDto
{
    public Guid AdListingId { get; set; }
    public AdServiceRequestType RequestType { get; set; } = AdServiceRequestType.General;
    public string? Subject { get; set; }
    public string Message { get; set; } = string.Empty;
    public string? ContactPhone { get; set; }
    /// <summary>تلهٔ ضد اسپم؛ در صورت پر بودن، درخواست بی‌سر و صدا رد می‌شود.</summary>
    public string? Honeypot { get; set; }
}

public class AdMarketplaceRequestQueryDto
{
    public int PageNumber { get; set; } = 1;
    public int PageSize { get; set; } = 20;
    public AdServiceRequestStatus? Status { get; set; }
    public AdServiceRequestType? RequestType { get; set; }
    public Guid? AdListingId { get; set; }
    public string? AssignedResponderUserId { get; set; }
    /// <summary>فقط درخواست‌های بدون مسئول (صندوق مدیریتی).</summary>
    public bool OnlyUnassigned { get; set; }
    /// <summary>فقط درخواست‌های در محدودهٔ مسئولیت کاربر فعلی.</summary>
    public bool OnlyMineAsResponder { get; set; }
    public bool OnlyReported { get; set; }
    public string? Search { get; set; }
    public DateTime? CreatedFrom { get; set; }
    public DateTime? CreatedTo { get; set; }
    public string? SortBy { get; set; }
    public bool SortDescending { get; set; } = true;
}

public class AdMarketplaceRequestListItemDto
{
    public Guid Id { get; set; }
    public string Code { get; set; } = string.Empty;
    public Guid AdListingId { get; set; }
    public string AdCode { get; set; } = string.Empty;
    public string AdTitle { get; set; } = string.Empty;
    public string AdSlug { get; set; } = string.Empty;
    public AdServiceRequestType RequestType { get; set; }
    public AdServiceRequestStatus Status { get; set; }
    public string? Subject { get; set; }
    public string MessagePreview { get; set; } = string.Empty;
    public string SenderUserId { get; set; } = string.Empty;
    public string SenderName { get; set; } = string.Empty;
    public string? AssignedResponderUserId { get; set; }
    public string? AssignedResponderName { get; set; }
    public bool IsUnassigned { get; set; }
    public Guid? ConversationId { get; set; }
    public int UnreadCount { get; set; }
    public int MessageCount { get; set; }
    public DateTime? LastMessageAt { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }
    public DateTime? ClosedAt { get; set; }
}

public class AdMarketplaceTimelineEventDto
{
    public Guid Id { get; set; }
    public AdMarketplaceTimelineEventType EventType { get; set; }
    public string Title { get; set; } = string.Empty;
    public string? Description { get; set; }
    public string? ActorName { get; set; }
    public DateTime OccurredAt { get; set; }
}

public class AdMarketplaceAdminNoteDto
{
    public Guid Id { get; set; }
    public string AuthorUserId { get; set; } = string.Empty;
    public string AuthorName { get; set; } = string.Empty;
    public string Note { get; set; } = string.Empty;
    public DateTime CreatedAt { get; set; }
}

public class AdMarketplaceRequestDetailsDto
{
    public Guid Id { get; set; }
    public string Code { get; set; } = string.Empty;
    public Guid AdListingId { get; set; }
    public string AdCode { get; set; } = string.Empty;
    public string AdTitle { get; set; } = string.Empty;
    public string AdSlug { get; set; } = string.Empty;
    public AdServiceRequestType RequestType { get; set; }
    public AdServiceRequestStatus Status { get; set; }
    public string? Subject { get; set; }
    public string Message { get; set; } = string.Empty;
    public string? ContactPhone { get; set; }
    public string SenderUserId { get; set; } = string.Empty;
    public string SenderName { get; set; } = string.Empty;
    public string? AssignedResponderUserId { get; set; }
    public string? AssignedResponderName { get; set; }
    public bool IsUnassigned { get; set; }
    public Guid? ConversationId { get; set; }
    public int UnreadCount { get; set; }
    public bool CanRespond { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }
    public DateTime LastStatusChangedAt { get; set; }
    public DateTime? ClosedAt { get; set; }
    public List<AdMarketplaceTimelineEventDto> Timeline { get; set; } = new();
    public List<AdMarketplaceAdminNoteDto> AdminNotes { get; set; } = new();
}

public class UpdateAdMarketplaceRequestStatusDto
{
    public AdServiceRequestStatus Status { get; set; }
    public string? Note { get; set; }
}

public class AssignAdMarketplaceResponderDto
{
    public string? ResponderUserId { get; set; }
}

public class AddAdMarketplaceNoteDto
{
    public string Note { get; set; } = string.Empty;
}

public class AdMarketplaceConversationParticipantDto
{
    public string UserId { get; set; } = string.Empty;
    public string DisplayName { get; set; } = string.Empty;
    public string RoleLabel { get; set; } = string.Empty;
    public DateTime? LastReadAt { get; set; }
    public bool IsOnline { get; set; }
}

public class AdMarketplaceConversationDto
{
    public Guid Id { get; set; }
    public Guid RequestId { get; set; }
    public string RequestCode { get; set; } = string.Empty;
    public AdConversationStatus Status { get; set; }
    public Guid AdListingId { get; set; }
    public string AdTitle { get; set; } = string.Empty;
    public DateTime? LastMessageAt { get; set; }
    public int UnreadCount { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }
    public List<AdMarketplaceConversationParticipantDto> Participants { get; set; } = new();
}

public class AdMarketplaceMessageAttachmentDto
{
    public Guid Id { get; set; }
    public string OriginalFileName { get; set; } = string.Empty;
    public string ContentType { get; set; } = string.Empty;
    public string FileUrl { get; set; } = string.Empty;
    public long FileSizeBytes { get; set; }
}

public class AdMarketplaceMessageDto
{
    public Guid Id { get; set; }
    public Guid ConversationId { get; set; }
    public string? SenderUserId { get; set; }
    public string SenderName { get; set; } = string.Empty;
    public string SenderRoleLabel { get; set; } = string.Empty;
    public AdMarketplaceMessageType MessageType { get; set; }
    public bool IsSystem { get; set; }
    public string Body { get; set; } = string.Empty;
    public DateTime SentAt { get; set; }
    public List<AdMarketplaceMessageAttachmentDto> Attachments { get; set; } = new();
    /// <summary>آیا ارسال پیام در این لحظه برای درخواست‌کننده مجاز است؟</summary>
    public bool CanReply { get; set; }
}

public class SendAdMarketplaceMessageDto
{
    public Guid ConversationId { get; set; }
    public string Body { get; set; } = string.Empty;
}

public class CreateAdMarketplaceReportDto
{
    public Guid ConversationId { get; set; }
    public string Reason { get; set; } = string.Empty;
    public string? Description { get; set; }
}

public class AdMarketplaceReportDto
{
    public Guid Id { get; set; }
    public Guid ConversationId { get; set; }
    public Guid RequestId { get; set; }
    public string RequestCode { get; set; } = string.Empty;
    public string AdTitle { get; set; } = string.Empty;
    public string ReporterUserId { get; set; } = string.Empty;
    public string ReporterName { get; set; } = string.Empty;
    public string Reason { get; set; } = string.Empty;
    public string? Description { get; set; }
    public AdConversationReportStatus Status { get; set; }
    public string? ReviewedByName { get; set; }
    public DateTime? ReviewedAt { get; set; }
    public DateTime CreatedAt { get; set; }
}

public class ReviewAdMarketplaceReportDto
{
    public AdConversationReportStatus Status { get; set; }
    public string? Note { get; set; }
}

public class AdMarketplaceMonitorQueryDto
{
    public int PageNumber { get; set; } = 1;
    public int PageSize { get; set; } = 20;
    public AdConversationStatus? ConversationStatus { get; set; }
    public string? Search { get; set; }
    public bool OnlyReported { get; set; }
}

public class AdMarketplaceListingSettingDto
{
    public Guid AdListingId { get; set; }
    public string AdCode { get; set; } = string.Empty;
    public string AdTitle { get; set; } = string.Empty;
    public string? ResponderUserId { get; set; }
    public string? ResponderName { get; set; }
    public bool IsChatEnabled { get; set; }
    public string? AutoReplyMessage { get; set; }
    public DateTime UpdatedAt { get; set; }
}

public class UpdateAdMarketplaceListingSettingDto
{
    public string? ResponderUserId { get; set; }
    public bool IsChatEnabled { get; set; } = true;
    public string? AutoReplyMessage { get; set; }
}

public class AdMarketplaceChatSettingsDto
{
    public bool ChatEnabled { get; set; }
    public bool SmsNotificationsEnabled { get; set; }
    public bool AllowAttachments { get; set; }
    public int MaxMessageLength { get; set; }
    public DateTime UpdatedAt { get; set; }
    public string? UpdatedByUserId { get; set; }
}

public class UpdateAdMarketplaceChatSettingsDto
{
    public bool ChatEnabled { get; set; } = true;
    public bool SmsNotificationsEnabled { get; set; }
    public bool AllowAttachments { get; set; } = true;
    public int MaxMessageLength { get; set; } = 2000;
}

public class AdMarketplaceUnreadSummaryDto
{
    public int TotalUnread { get; set; }
    public int UnassignedInboxCount { get; set; }
}
