using Salmandyar.Application.DTOs.Ads;
using Salmandyar.Application.DTOs.Common;

namespace Salmandyar.Application.Services.Ads;

/// <summary>فایل آپلودی پیام/پیوست در ماژول گفت‌وگوی آگهی.</summary>
public class AdMarketplaceUploadedFilePayload
{
    public string FileName { get; set; } = string.Empty;
    public string ContentType { get; set; } = string.Empty;
    public long Length { get; set; }
    public byte[] Content { get; set; } = Array.Empty<byte>();
}

/// <summary>سرویس درخواست‌های گفت‌وگوی آگهی (سمت کاربر و پاسخ‌دهنده).</summary>
public interface IAdMarketplaceRequestService
{
    Task<AdMarketplaceRequestDetailsDto> CreateRequestAsync(string userId, CreateAdMarketplaceRequestDto dto, string? ipAddress);
    Task<PagedResponse<AdMarketplaceRequestListItemDto>> GetMyRequestsAsync(string userId, AdMarketplaceRequestQueryDto query);
    /// <summary>فهرست درخواست‌های قابل مشاهده برای پاسخ‌دهنده/مدیر. در حالت <paramref name="elevatedAccess"/>=true کل (صندوق مدیریتی) دیده می‌شود.</summary>
    Task<PagedResponse<AdMarketplaceRequestListItemDto>> GetInboxAsync(string actorUserId, AdMarketplaceRequestQueryDto query, bool elevatedAccess);
    Task<AdMarketplaceRequestDetailsDto?> GetRequestDetailsAsync(Guid requestId, string userId, bool elevatedAccess);
    Task<AdMarketplaceUnreadSummaryDto> GetUnreadSummaryAsync(string userId, bool includeInbox);
}

/// <summary>سرویس مکالمه/پیام (چت واقعی با ذخیره‌سازی).</summary>
public interface IAdMarketplaceChatService
{
    Task<List<AdMarketplaceConversationDto>> GetMyConversationsAsync(string userId);
    Task<AdMarketplaceConversationDto?> GetConversationAsync(Guid conversationId, string userId, bool elevatedAccess);
    Task<List<AdMarketplaceMessageDto>> GetMessagesAsync(Guid conversationId, string userId, bool elevatedAccess, int take = 50, Guid? beforeMessageId = null);
    Task<AdMarketplaceMessageDto> SendMessageAsync(string userId, SendAdMarketplaceMessageDto dto, IReadOnlyCollection<AdMarketplaceUploadedFilePayload>? files, bool elevatedAccess);
    Task MarkReadAsync(Guid conversationId, string userId, bool elevatedAccess);
    Task<AdMarketplaceReportDto> ReportConversationAsync(string userId, CreateAdMarketplaceReportDto dto);
    /// <summary>آیا کاربر عضو مکالمه است؟ (برای اعتبارسنجی اتصال به گروه SignalR)</summary>
    Task<bool> IsParticipantAsync(Guid conversationId, string userId);
}

/// <summary>سرویس مدیریت صندوق درخواست‌ها و مسئول پاسخ‌گویی (ادمین/سوپرادمین).</summary>
public interface IAdMarketplaceAdminService
{
    Task<AdMarketplaceRequestDetailsDto> AssignResponderAsync(Guid requestId, AssignAdMarketplaceResponderDto dto, string actorUserId, string? ipAddress);
    Task<AdMarketplaceRequestDetailsDto> UpdateStatusAsync(Guid requestId, UpdateAdMarketplaceRequestStatusDto dto, string actorUserId, string? ipAddress);
    Task<AdMarketplaceAdminNoteDto> AddNoteAsync(Guid requestId, AddAdMarketplaceNoteDto dto, string actorUserId);
    Task<AdMarketplaceListingSettingDto> SetListingSettingAsync(Guid adListingId, UpdateAdMarketplaceListingSettingDto dto, string actorUserId);
    Task<AdMarketplaceListingSettingDto?> GetListingSettingAsync(Guid adListingId);
}

/// <summary>سرویس نظارت سوپرادمین (همراه با ثبت AuditLog).</summary>
public interface IAdMarketplaceMonitorService
{
    Task<PagedResponse<AdMarketplaceConversationDto>> GetConversationsAsync(AdMarketplaceMonitorQueryDto query, string actorUserId, string? ipAddress);
    Task<List<AdMarketplaceMessageDto>?> GetConversationMessagesAsync(Guid conversationId, string actorUserId, string? ipAddress);
    Task<PagedResponse<AdMarketplaceReportDto>> GetReportsAsync(AdMarketplaceRequestQueryDto query);
    Task<AdMarketplaceReportDto> ReviewReportAsync(Guid reportId, ReviewAdMarketplaceReportDto dto, string actorUserId, string? ipAddress);
}

/// <summary>تنظیمات سراسری ماژول گفت‌وگوی آگهی.</summary>
public interface IAdMarketplaceSettingsService
{
    Task<AdMarketplaceChatSettingsDto> GetAsync();
    Task<AdMarketplaceChatSettingsDto> UpdateAsync(UpdateAdMarketplaceChatSettingsDto dto, string actorUserId);
}

/// <summary>دیسپچر اعلان بلادرنگ ماژول گفت‌وگوی آگهی (SignalR).</summary>
public interface IAdMarketplaceRealtimeDispatcher
{
    Task MessageReceivedAsync(IReadOnlyCollection<string> recipientUserIds, Guid conversationId, Guid requestId, AdMarketplaceMessageDto message);
    Task ConversationReadAsync(IReadOnlyCollection<string> recipientUserIds, Guid conversationId, string readerUserId, DateTime readAt);
    Task RequestUpdatedAsync(IReadOnlyCollection<string> recipientUserIds, Guid requestId, string eventName, string title, Guid? conversationId);
}
