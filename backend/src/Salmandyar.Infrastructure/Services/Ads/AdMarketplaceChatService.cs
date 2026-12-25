using Microsoft.AspNetCore.Hosting;
using Microsoft.EntityFrameworkCore;
using Salmandyar.Application.DTOs.Ads;
using Salmandyar.Application.Services.Ads;
using Salmandyar.Application.Services.Notifications;
using Salmandyar.Application.Services.Users;
using Salmandyar.Domain.Constants;
using Salmandyar.Domain.Entities.Ads;
using Salmandyar.Domain.Enums;
using Salmandyar.Infrastructure.Persistence;

namespace Salmandyar.Infrastructure.Services.Ads;

/// <summary>
/// سرویس چت واقعی ماژول گفت‌وگوی آگهی: ذخیرهٔ پیام، تاریخچه، پیام خوانده‌نشده، گزارش تخلف.
/// </summary>
public class AdMarketplaceChatService : IAdMarketplaceChatService
{
    private readonly ApplicationDbContext _context;
    private readonly IWebHostEnvironment _environment;
    private readonly IUserNotificationService _notificationService;
    private readonly ISmsNotificationDispatcher _smsNotificationDispatcher;
    private readonly IAdMarketplaceRealtimeDispatcher _realtime;
    private readonly IUserPresenceTracker _presenceTracker;

    public AdMarketplaceChatService(
        ApplicationDbContext context,
        IWebHostEnvironment environment,
        IUserNotificationService notificationService,
        ISmsNotificationDispatcher smsNotificationDispatcher,
        IAdMarketplaceRealtimeDispatcher realtime,
        IUserPresenceTracker presenceTracker)
    {
        _context = context;
        _environment = environment;
        _notificationService = notificationService;
        _smsNotificationDispatcher = smsNotificationDispatcher;
        _realtime = realtime;
        _presenceTracker = presenceTracker;
    }

    public async Task<List<AdMarketplaceConversationDto>> GetMyConversationsAsync(string userId)
    {
        var conversations = await _context.AdMarketplaceConversations
            .AsNoTracking()
            .Where(c => c.Participants.Any(p => p.UserId == userId))
            .Include(c => c.Request).ThenInclude(r => r.AdListing)
            .Include(c => c.Participants).ThenInclude(p => p.User)
            .OrderByDescending(c => c.LastMessageAt ?? c.UpdatedAt)
            .ToListAsync();

        var ids = conversations.Select(c => c.Id).ToList();
        var unreadMap = await BuildUnreadMapAsync(ids, userId);

        return conversations.Select(c => MapConversation(c, userId, unreadMap.GetValueOrDefault(c.Id))).ToList();
    }

    public async Task<AdMarketplaceConversationDto?> GetConversationAsync(Guid conversationId, string userId, bool elevatedAccess)
    {
        var conversation = await _context.AdMarketplaceConversations
            .AsNoTracking()
            .Include(c => c.Request).ThenInclude(r => r.AdListing)
            .Include(c => c.Participants).ThenInclude(p => p.User)
            .FirstOrDefaultAsync(c => c.Id == conversationId);

        if (conversation == null)
        {
            return null;
        }

        var isParticipant = conversation.Participants.Any(p => p.UserId == userId);
        if (!isParticipant && !elevatedAccess)
        {
            return null;
        }

        var unreadMap = await BuildUnreadMapAsync(new List<Guid> { conversation.Id }, userId);
        return MapConversation(conversation, userId, unreadMap.GetValueOrDefault(conversation.Id));
    }

    public async Task<List<AdMarketplaceMessageDto>> GetMessagesAsync(Guid conversationId, string userId, bool elevatedAccess, int take = 50, Guid? beforeMessageId = null)
    {
        if (!await CanAccessConversationAsync(conversationId, userId, elevatedAccess))
        {
            throw new UnauthorizedAccessException("شما به این گفت‌وگو دسترسی ندارید.");
        }

        var query = _context.AdMarketplaceMessages
            .AsNoTracking()
            .Where(m => m.ConversationId == conversationId);

        if (beforeMessageId.HasValue)
        {
            var beforeSent = await _context.AdMarketplaceMessages
                .Where(m => m.Id == beforeMessageId.Value)
                .Select(m => (DateTime?)m.SentAt)
                .FirstOrDefaultAsync();

            if (beforeSent.HasValue)
            {
                query = query.Where(m => m.SentAt < beforeSent.Value);
            }
        }

        take = take is < 1 or > 200 ? 50 : take;

        var messages = await query
            .OrderByDescending(m => m.SentAt)
            .Take(take)
            .Include(m => m.SenderUser)
            .Include(m => m.Attachments)
            .ToListAsync();

        messages.Reverse();

        var roleMap = await GetParticipantRoleMapAsync(conversationId);
        var canReply = await CanReplyAsync(conversationId, userId, elevatedAccess);

        return messages.Select(m => AdMarketplaceMapping.MapMessage(
            m,
            userId,
            m.SenderUserId != null ? roleMap.GetValueOrDefault(m.SenderUserId) : null,
            canReply)).ToList();
    }

    public async Task<AdMarketplaceMessageDto> SendMessageAsync(string userId, SendAdMarketplaceMessageDto dto, IReadOnlyCollection<AdMarketplaceUploadedFilePayload>? files, bool elevatedAccess)
    {
        var now = DateTime.UtcNow;

        var conversation = await _context.AdMarketplaceConversations
            .Include(c => c.Participants)
            .Include(c => c.Request)
            .FirstOrDefaultAsync(c => c.Id == dto.ConversationId)
            ?? throw new InvalidOperationException("گفت‌وگو یافت نشد.");

        var settings = await GetOrCreateChatSettingsAsync();
        if (!settings.ChatEnabled)
        {
            throw new InvalidOperationException("گفت‌وگو در حال حاضر غیرفعال است.");
        }

        if (conversation.Status != AdConversationStatus.Active)
        {
            throw new InvalidOperationException("این گفت‌وگو بسته شده است و امکان ارسال پیام وجود ندارد.");
        }

        var participant = conversation.Participants.FirstOrDefault(p => p.UserId == userId);
        if (participant == null)
        {
            if (conversation.Request.AssignedResponderUserId == userId)
            {
                participant = new AdMarketplaceConversationParticipant { ConversationId = conversation.Id, UserId = userId, RoleLabel = "پاسخ‌دهنده", JoinedAt = now };
                _context.AdMarketplaceConversationParticipants.Add(participant);
            }
            else if (elevatedAccess)
            {
                participant = new AdMarketplaceConversationParticipant { ConversationId = conversation.Id, UserId = userId, RoleLabel = "مدیر", JoinedAt = now };
                _context.AdMarketplaceConversationParticipants.Add(participant);
            }
            else
            {
                throw new UnauthorizedAccessException("شما عضو این گفت‌وگو نیستید.");
            }
        }

        var body = (dto.Body ?? string.Empty).Trim();
        var fileList = files?.Where(f => f.Length > 0).ToList() ?? new List<AdMarketplaceUploadedFilePayload>();

        if (body.Length == 0 && fileList.Count == 0)
        {
            throw new InvalidOperationException("متن پیام نمی‌تواند خالی باشد.");
        }

        if (settings.MaxMessageLength > 0 && body.Length > settings.MaxMessageLength)
        {
            throw new InvalidOperationException($"طول پیام نباید بیشتر از {settings.MaxMessageLength} کاراکتر باشد.");
        }

        if (fileList.Count > 0 && !settings.AllowAttachments)
        {
            throw new InvalidOperationException("ارسال پیوست در حال حاضر غیرفعال است.");
        }

        var message = new AdMarketplaceMessage
        {
            ConversationId = conversation.Id,
            SenderUserId = userId,
            MessageType = fileList.Count > 0 ? AdMarketplaceMessageType.Attachment : AdMarketplaceMessageType.Text,
            Body = body,
            SentAt = now
        };

        foreach (var file in fileList)
        {
            var saved = await SaveFileAsync(file, "messages");
            message.Attachments.Add(new AdMarketplaceMessageAttachment
            {
                OriginalFileName = file.FileName,
                StoredFileName = saved.StoredFileName,
                ContentType = file.ContentType,
                FileUrl = saved.FileUrl,
                FileSizeBytes = file.Length
            });
        }

        conversation.LastMessageAt = now;
        conversation.UpdatedAt = now;
        _context.AdMarketplaceMessages.Add(message);
        await _context.SaveChangesAsync();

        var savedMessage = await _context.AdMarketplaceMessages
            .Include(m => m.SenderUser)
            .Include(m => m.Attachments)
            .FirstAsync(m => m.Id == message.Id);

        var dtoResult = AdMarketplaceMapping.MapMessage(savedMessage, userId, participant.RoleLabel, canReply: true);

        var recipients = conversation.Participants
            .Select(p => p.UserId)
            .Where(id => id != userId)
            .Distinct()
            .ToList();

        await SafeNotifyRecipientsAsync(recipients, conversation.RequestId, conversation.Id, body);
        await _realtime.MessageReceivedAsync(recipients, conversation.Id, conversation.RequestId, dtoResult);

        if (settings.SmsNotificationsEnabled && recipients.Count > 0)
        {
            await SafeDispatchMessageSmsAsync(recipients, conversation.Request.AdListingId, body);
        }

        return dtoResult;
    }

    public async Task MarkReadAsync(Guid conversationId, string userId, bool elevatedAccess)
    {
        var participant = await _context.AdMarketplaceConversationParticipants
            .FirstOrDefaultAsync(p => p.ConversationId == conversationId && p.UserId == userId);

        if (participant == null)
        {
            return;
        }

        var now = DateTime.UtcNow;
        participant.LastReadAt = now;
        await _context.SaveChangesAsync();

        var otherParticipants = await _context.AdMarketplaceConversationParticipants
            .Where(p => p.ConversationId == conversationId && p.UserId != userId)
            .Select(p => p.UserId)
            .ToListAsync();

        if (otherParticipants.Count > 0)
        {
            await _realtime.ConversationReadAsync(otherParticipants, conversationId, userId, now);
        }
    }

    public async Task<AdMarketplaceReportDto> ReportConversationAsync(string userId, CreateAdMarketplaceReportDto dto)
    {
        var conversation = await _context.AdMarketplaceConversations
            .Include(c => c.Request).ThenInclude(r => r.AdListing)
            .Include(c => c.Participants)
            .FirstOrDefaultAsync(c => c.Id == dto.ConversationId)
            ?? throw new InvalidOperationException("گفت‌وگو یافت نشد.");

        if (conversation.Participants.All(p => p.UserId != userId))
        {
            throw new UnauthorizedAccessException("شما عضو این گفت‌وگو نیستید.");
        }

        var reason = (dto.Reason ?? string.Empty).Trim();
        if (reason.Length < 3)
        {
            throw new InvalidOperationException("دلیل گزارش را وارد کنید.");
        }

        var now = DateTime.UtcNow;
        var report = new AdMarketplaceReport
        {
            ConversationId = conversation.Id,
            ReporterUserId = userId,
            Reason = reason,
            Description = string.IsNullOrWhiteSpace(dto.Description) ? null : dto.Description!.Trim(),
            Status = AdConversationReportStatus.Open,
            CreatedAt = now
        };

        _context.AdMarketplaceReports.Add(report);

        _context.AdMarketplaceTimelineEvents.Add(new AdMarketplaceTimelineEvent
        {
            RequestId = conversation.RequestId,
            EventType = AdMarketplaceTimelineEventType.ReportSubmitted,
            Title = "ثبت گزارش تخلف",
            Description = reason,
            ActorUserId = userId,
            OccurredAt = now
        });

        await _context.SaveChangesAsync();

        var reporter = await _context.Users.FirstOrDefaultAsync(u => u.Id == userId);

        return new AdMarketplaceReportDto
        {
            Id = report.Id,
            ConversationId = conversation.Id,
            RequestId = conversation.RequestId,
            RequestCode = conversation.Request?.Code ?? string.Empty,
            AdTitle = conversation.Request?.AdListing?.Title ?? string.Empty,
            ReporterUserId = userId,
            ReporterName = AdMarketplaceMapping.BuildDisplayName(reporter),
            Reason = report.Reason,
            Description = report.Description,
            Status = report.Status,
            CreatedAt = report.CreatedAt
        };
    }

    public async Task<bool> IsParticipantAsync(Guid conversationId, string userId)
    {
        return await _context.AdMarketplaceConversationParticipants
            .AnyAsync(p => p.ConversationId == conversationId && p.UserId == userId);
    }

    // ================= Helpers =================

    private async Task<Dictionary<Guid, int>> BuildUnreadMapAsync(List<Guid> conversationIds, string userId)
    {
        if (conversationIds.Count == 0)
        {
            return new Dictionary<Guid, int>();
        }

        var rows = await _context.AdMarketplaceConversationParticipants
            .Where(p => p.UserId == userId && conversationIds.Contains(p.ConversationId))
            .Select(p => new
            {
                p.ConversationId,
                Count = p.Conversation.Messages.Count(m =>
                    m.SenderUserId != userId && (p.LastReadAt == null || m.SentAt > p.LastReadAt.Value))
            })
            .ToListAsync();

        return rows.GroupBy(x => x.ConversationId)
            .ToDictionary(g => g.Key, g => g.Sum(x => x.Count));
    }

    private async Task<Dictionary<string, string>> GetParticipantRoleMapAsync(Guid conversationId)
    {
        var rows = await _context.AdMarketplaceConversationParticipants
            .Where(p => p.ConversationId == conversationId)
            .Select(p => new { p.UserId, p.RoleLabel })
            .ToListAsync();

        return rows.ToDictionary(r => r.UserId, r => r.RoleLabel);
    }

    private async Task<bool> CanAccessConversationAsync(Guid conversationId, string userId, bool elevatedAccess)
    {
        if (elevatedAccess)
        {
            return await _context.AdMarketplaceConversations.AnyAsync(c => c.Id == conversationId);
        }

        return await _context.AdMarketplaceConversationParticipants
            .AnyAsync(p => p.ConversationId == conversationId && p.UserId == userId);
    }

    private async Task<bool> CanReplyAsync(Guid conversationId, string userId, bool elevatedAccess)
    {
        var conversation = await _context.AdMarketplaceConversations
            .AsNoTracking()
            .Include(c => c.Request)
            .Include(c => c.Participants)
            .FirstOrDefaultAsync(c => c.Id == conversationId);

        if (conversation == null || conversation.Status != AdConversationStatus.Active)
        {
            return false;
        }

        var settings = await _context.AdMarketplaceChatSettings.AsNoTracking().FirstOrDefaultAsync(s => s.Id == 1);
        if (settings != null && !settings.ChatEnabled)
        {
            return false;
        }

        return conversation.Participants.Any(p => p.UserId == userId)
            || conversation.Request.AssignedResponderUserId == userId
            || elevatedAccess;
    }

    private AdMarketplaceConversationDto MapConversation(AdMarketplaceConversation c, string userId, int unread)
    {
        return new AdMarketplaceConversationDto
        {
            Id = c.Id,
            RequestId = c.RequestId,
            RequestCode = c.Request?.Code ?? string.Empty,
            Status = c.Status,
            AdListingId = c.Request?.AdListingId ?? Guid.Empty,
            AdTitle = c.Request?.AdListing?.Title ?? string.Empty,
            LastMessageAt = c.LastMessageAt,
            UnreadCount = unread,
            CreatedAt = c.CreatedAt,
            UpdatedAt = c.UpdatedAt,
            Participants = c.Participants.Select(p => new AdMarketplaceConversationParticipantDto
            {
                UserId = p.UserId,
                DisplayName = AdMarketplaceMapping.BuildDisplayName(p.User),
                RoleLabel = p.RoleLabel,
                LastReadAt = p.LastReadAt,
                IsOnline = _presenceTracker.IsOnline(p.UserId)
            }).ToList()
        };
    }

    private async Task<AdMarketplaceChatSettings> GetOrCreateChatSettingsAsync()
    {
        var settings = await _context.AdMarketplaceChatSettings.FirstOrDefaultAsync(s => s.Id == 1);
        if (settings == null)
        {
            settings = new AdMarketplaceChatSettings { Id = 1 };
            _context.AdMarketplaceChatSettings.Add(settings);
            await _context.SaveChangesAsync();
        }

        return settings;
    }

    private async Task<(string StoredFileName, string FileUrl)> SaveFileAsync(AdMarketplaceUploadedFilePayload file, string section)
    {
        var uploadsRoot = Path.Combine(
            _environment.WebRootPath ?? Path.Combine(_environment.ContentRootPath, "wwwroot"),
            "uploads", "ad-marketplace", section);
        Directory.CreateDirectory(uploadsRoot);

        var extension = Path.GetExtension(file.FileName);
        var storedFileName = $"{Guid.NewGuid():N}{extension}";
        var fullPath = Path.Combine(uploadsRoot, storedFileName);

        await File.WriteAllBytesAsync(fullPath, file.Content);

        return (storedFileName, $"/uploads/ad-marketplace/{section}/{storedFileName}");
    }

    private async Task SafeNotifyRecipientsAsync(List<string> recipients, Guid requestId, Guid conversationId, string body)
    {
        var preview = AdMarketplaceMapping.Truncate(body, 80);
        foreach (var recipient in recipients)
        {
            try
            {
                await _notificationService.CreateNotificationAsync(
                    recipient,
                    "پیام جدید در گفت‌وگوی آگهی",
                    string.IsNullOrWhiteSpace(preview) ? "یک پیام جدید دریافت کردید." : preview,
                    NotificationType.System,
                    referenceId: conversationId.ToString(),
                    link: $"/messages/{conversationId}",
                    severity: null,
                    context: new NotificationSendContext
                    {
                        EventKey = NotificationEventKeys.AdMarketplaceNewMessage,
                        ReferenceId = conversationId.ToString()
                    });
            }
            catch
            {
                // خطای اعلان نباید ارسال پیام را متوقف کند.
            }
        }

        await Task.CompletedTask;
    }

    private async Task SafeDispatchMessageSmsAsync(List<string> recipients, Guid adListingId, string body)
    {
        try
        {
            var phones = await _context.Users
                .Where(u => recipients.Contains(u.Id) && u.PhoneNumber != null)
                .Select(u => u.PhoneNumber!)
                .ToListAsync();

            var values = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase)
            {
                ["AdListingId"] = adListingId.ToString(),
                ["Preview"] = AdMarketplaceMapping.Truncate(body, 80)
            };

            await _smsNotificationDispatcher.DispatchAsync(new SmsDispatchContext
            {
                EventKey = NotificationEventKeys.AdMarketplaceNewMessage,
                ReferenceId = adListingId.ToString(),
                TemplateValues = values
            });
        }
        catch
        {
            // ماژول پیامک جانبی است.
        }
    }
}
