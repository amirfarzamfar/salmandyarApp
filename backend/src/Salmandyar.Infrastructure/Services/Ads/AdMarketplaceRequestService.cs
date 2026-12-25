using Microsoft.EntityFrameworkCore;
using Salmandyar.Application.DTOs.Ads;
using Salmandyar.Application.DTOs.Common;
using Salmandyar.Application.Services.Ads;
using Salmandyar.Application.Services.Notifications;
using Salmandyar.Domain.Constants;
using Salmandyar.Domain.Entities.Ads;
using Salmandyar.Domain.Enums;
using Salmandyar.Infrastructure.Persistence;

namespace Salmandyar.Infrastructure.Services.Ads;

/// <summary>
/// سرویس درخواست‌های گفت‌وگوی آگهی (سمت متقاضی و پاسخ‌دهنده).
/// کاملاً مستقل از <c>AdContactRequest</c> و بدون هیچ تغییری در منطق ثبت/انتشار آگهی.
/// </summary>
public class AdMarketplaceRequestService : IAdMarketplaceRequestService
{
    private readonly ApplicationDbContext _context;
    private readonly IUserNotificationService _notificationService;
    private readonly ISmsNotificationDispatcher _smsNotificationDispatcher;
    private readonly IAdMarketplaceRealtimeDispatcher _realtime;

    public AdMarketplaceRequestService(
        ApplicationDbContext context,
        IUserNotificationService notificationService,
        ISmsNotificationDispatcher smsNotificationDispatcher,
        IAdMarketplaceRealtimeDispatcher realtime)
    {
        _context = context;
        _notificationService = notificationService;
        _smsNotificationDispatcher = smsNotificationDispatcher;
        _realtime = realtime;
    }

    public async Task<AdMarketplaceRequestDetailsDto> CreateRequestAsync(string userId, CreateAdMarketplaceRequestDto dto, string? ipAddress)
    {
        // تله ضد اسپم
        if (!string.IsNullOrWhiteSpace(dto.Honeypot))
        {
            throw new InvalidOperationException("درخواست نامعتبر است.");
        }

        var message = (dto.Message ?? string.Empty).Trim();
        if (message.Length < 5)
        {
            throw new InvalidOperationException("متن درخواست را کامل وارد کنید.");
        }

        var now = DateTime.UtcNow;
        var settings = await GetOrCreateChatSettingsAsync();

        var listing = await _context.AdListings
            .FirstOrDefaultAsync(l => l.Id == dto.AdListingId &&
                                      !l.IsDeleted &&
                                      l.Status == AdStatus.Published &&
                                      (l.ExpiresAt == null || l.ExpiresAt > now))
            ?? throw new InvalidOperationException("آگهی موردنظر یافت نشد یا منقضی شده است.");

        var listingSetting = await _context.AdMarketplaceListingSettings
            .FirstOrDefaultAsync(s => s.AdListingId == listing.Id);

        var responderId = listingSetting?.ResponderUserId;
        if (!string.IsNullOrWhiteSpace(responderId) && responderId == userId)
        {
            responderId = null;
        }

        var request = new AdMarketplaceRequest
        {
            Code = AdMarketplaceMapping.BuildCode(),
            AdListingId = listing.Id,
            SenderUserId = userId,
            RequestType = dto.RequestType,
            Status = AdServiceRequestStatus.Submitted,
            Subject = string.IsNullOrWhiteSpace(dto.Subject) ? null : dto.Subject!.Trim(),
            Message = message,
            ContactPhone = NormalizePhone(dto.ContactPhone),
            CreatedAt = now,
            UpdatedAt = now,
            LastStatusChangedAt = now
        };

        request.TimelineEvents.Add(new AdMarketplaceTimelineEvent
        {
            EventType = AdMarketplaceTimelineEventType.RequestSubmitted,
            Title = "ثبت درخواست",
            Description = "درخواست شما با موفقیت ثبت شد و در صف بررسی قرار گرفت.",
            ActorUserId = userId,
            OccurredAt = now
        });

        if (!string.IsNullOrWhiteSpace(responderId))
        {
            request.AssignedResponderUserId = responderId;
            request.AssignedAt = now;
            request.TimelineEvents.Add(new AdMarketplaceTimelineEvent
            {
                EventType = AdMarketplaceTimelineEventType.ResponderAssigned,
                Title = "تعیین مسئول پاسخ‌گویی",
                Description = "این درخواست به مسئول پاسخ‌گویی آگهی ارجاع شد.",
                ActorUserId = userId,
                OccurredAt = now
            });
        }

        var chatEnabled = settings.ChatEnabled && (listingSetting?.IsChatEnabled ?? true);
        AdMarketplaceConversation? conversation = null;

        if (chatEnabled)
        {
            conversation = new AdMarketplaceConversation
            {
                RequestId = request.Id,
                Status = AdConversationStatus.Active,
                LastMessageAt = now,
                CreatedAt = now,
                UpdatedAt = now
            };

            conversation.Participants.Add(new AdMarketplaceConversationParticipant
            {
                UserId = userId,
                RoleLabel = "درخواست‌دهنده",
                JoinedAt = now
            });

            conversation.Messages.Add(new AdMarketplaceMessage
            {
                SenderUserId = null,
                MessageType = AdMarketplaceMessageType.System,
                Body = $"درخواست شما برای آگهی «{listing.Title}» ثبت شد. به‌زودی پاسخ‌گویی انجام می‌شود.",
                SentAt = now
            });

            // متن درخواست کاربر به‌عنوان اولین پیام گفت‌وگو ثبت می‌شود تا در چت همان آگهی نمایش داده شود.
            conversation.Messages.Add(new AdMarketplaceMessage
            {
                SenderUserId = userId,
                MessageType = AdMarketplaceMessageType.Text,
                Body = message,
                SentAt = now.AddMilliseconds(1)
            });

            if (!string.IsNullOrWhiteSpace(responderId))
            {
                conversation.Participants.Add(new AdMarketplaceConversationParticipant
                {
                    UserId = responderId!,
                    RoleLabel = "پاسخ‌دهنده",
                    JoinedAt = now
                });
            }

            if (!string.IsNullOrWhiteSpace(listingSetting?.AutoReplyMessage))
            {
                conversation.Messages.Add(new AdMarketplaceMessage
                {
                    SenderUserId = null,
                    MessageType = AdMarketplaceMessageType.System,
                    Body = listingSetting!.AutoReplyMessage!.Trim(),
                    SentAt = now.AddMilliseconds(2)
                });
            }

            request.Conversations.Add(conversation);
        }

        _context.AdMarketplaceRequests.Add(request);
        await _context.SaveChangesAsync();

        await SafeNotifyAsync(userId, "درخواست شما ثبت شد",
            $"کد پیگیری: {request.Code}", request.Id, conversation?.Id);

        if (!string.IsNullOrWhiteSpace(responderId))
        {
            await SafeNotifyAsync(responderId!, "درخواست جدید برای آگهی شما",
                $"کد پیگیری: {request.Code}", request.Id, conversation?.Id);
        }

        if (settings.SmsNotificationsEnabled)
        {
            await SafeDispatchAdminSmsAsync(listing, request, string.IsNullOrWhiteSpace(responderId));
        }

        if (conversation != null)
        {
            var recipients = conversation.Participants
                .Select(p => p.UserId)
                .Where(id => id != userId)
                .Distinct()
                .ToList();

            if (recipients.Count > 0)
            {
                await _realtime.RequestUpdatedAsync(recipients, request.Id, "AdMarketplaceRequestCreated", "درخواست جدید", conversation.Id);
            }
        }

        return (await GetRequestDetailsAsync(request.Id, userId, elevatedAccess: true))!;
    }

    public async Task<PagedResponse<AdMarketplaceRequestListItemDto>> GetMyRequestsAsync(string userId, AdMarketplaceRequestQueryDto query)
    {
        var baseQuery = _context.AdMarketplaceRequests.Where(r => r.SenderUserId == userId);
        return await BuildListAsync(baseQuery, query, userId);
    }

    public async Task<PagedResponse<AdMarketplaceRequestListItemDto>> GetInboxAsync(string actorUserId, AdMarketplaceRequestQueryDto query, bool elevatedAccess)
    {
        var baseQuery = _context.AdMarketplaceRequests.AsQueryable();

        if (elevatedAccess)
        {
            if (query.OnlyMineAsResponder)
            {
                baseQuery = baseQuery.Where(r => r.AssignedResponderUserId == actorUserId);
            }
        }
        else
        {
            baseQuery = baseQuery.Where(r => r.AssignedResponderUserId == actorUserId);
        }

        return await BuildListAsync(baseQuery, query, actorUserId);
    }

    public async Task<AdMarketplaceRequestDetailsDto?> GetRequestDetailsAsync(Guid requestId, string userId, bool elevatedAccess)
    {
        var request = await _context.AdMarketplaceRequests
            .Include(r => r.AdListing)
            .Include(r => r.SenderUser)
            .Include(r => r.AssignedResponderUser)
            .Include(r => r.TimelineEvents).ThenInclude(t => t.ActorUser)
            .Include(r => r.AdminNotes).ThenInclude(n => n.AuthorUser)
            .Include(r => r.Conversations).ThenInclude(c => c.Participants)
            .FirstOrDefaultAsync(r => r.Id == requestId);

        if (request == null)
        {
            return null;
        }

        var isSender = request.SenderUserId == userId;
        var isResponder = request.AssignedResponderUserId == userId;
        var isParticipant = request.Conversations.SelectMany(c => c.Participants).Any(p => p.UserId == userId);

        if (!isSender && !isResponder && !isParticipant && !elevatedAccess)
        {
            return null;
        }

        return await MapRequestDetailsAsync(request, userId, isSender, isParticipant);
    }

    public async Task<AdMarketplaceUnreadSummaryDto> GetUnreadSummaryAsync(string userId, bool includeInbox)
    {
        var counts = await _context.AdMarketplaceConversationParticipants
            .Where(p => p.UserId == userId)
            .Select(p => p.Conversation.Messages.Count(m =>
                m.SenderUserId != userId && (p.LastReadAt == null || m.SentAt > p.LastReadAt.Value)))
            .ToListAsync();

        var summary = new AdMarketplaceUnreadSummaryDto
        {
            TotalUnread = counts.Sum()
        };

        if (includeInbox)
        {
            summary.UnassignedInboxCount = await _context.AdMarketplaceRequests
                .CountAsync(r => r.AssignedResponderUserId == null);
        }

        return summary;
    }

    // ================= Helpers =================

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

    private async Task<PagedResponse<AdMarketplaceRequestListItemDto>> BuildListAsync(
        IQueryable<AdMarketplaceRequest> baseQuery,
        AdMarketplaceRequestQueryDto query,
        string viewerUserId)
    {
        var pageNumber = query.PageNumber < 1 ? 1 : query.PageNumber;
        var pageSize = query.PageSize is < 1 or > 100 ? 20 : query.PageSize;

        var q = baseQuery.AsNoTracking();

        if (query.Status.HasValue) q = q.Where(r => r.Status == query.Status.Value);
        if (query.RequestType.HasValue) q = q.Where(r => r.RequestType == query.RequestType.Value);
        if (query.AdListingId.HasValue) q = q.Where(r => r.AdListingId == query.AdListingId.Value);
        if (query.OnlyUnassigned) q = q.Where(r => r.AssignedResponderUserId == null);
        if (!string.IsNullOrWhiteSpace(query.AssignedResponderUserId))
        {
            q = q.Where(r => r.AssignedResponderUserId == query.AssignedResponderUserId);
        }
        if (query.CreatedFrom.HasValue) q = q.Where(r => r.CreatedAt >= query.CreatedFrom.Value);
        if (query.CreatedTo.HasValue) q = q.Where(r => r.CreatedAt <= query.CreatedTo.Value);
        if (query.OnlyReported)
        {
            q = q.Where(r => r.Conversations.Any(c => c.Reports.Any(rp => rp.Status == AdConversationReportStatus.Open)));
        }
        if (!string.IsNullOrWhiteSpace(query.Search))
        {
            var term = query.Search.Trim();
            q = q.Where(r => r.Code.Contains(term) ||
                             r.Message.Contains(term) ||
                             (r.Subject != null && r.Subject.Contains(term)) ||
                             r.AdListing.Title.Contains(term) ||
                             r.AdListing.Code.Contains(term));
        }

        var totalCount = await q.CountAsync();

        var items = await q
            .OrderByDescending(r => r.CreatedAt)
            .Skip((pageNumber - 1) * pageSize)
            .Take(pageSize)
            .Select(r => new AdMarketplaceRequestListItemDto
            {
                Id = r.Id,
                Code = r.Code,
                AdListingId = r.AdListingId,
                AdCode = r.AdListing.Code,
                AdTitle = r.AdListing.Title,
                AdSlug = r.AdListing.Slug,
                RequestType = r.RequestType,
                Status = r.Status,
                Subject = r.Subject,
                MessagePreview = r.Message,
                SenderUserId = r.SenderUserId,
                SenderName = (r.SenderUser.FirstName + " " + r.SenderUser.LastName).Trim(),
                AssignedResponderUserId = r.AssignedResponderUserId,
                AssignedResponderName = r.AssignedResponderUser == null
                    ? null
                    : (r.AssignedResponderUser.FirstName + " " + r.AssignedResponderUser.LastName).Trim(),
                IsUnassigned = r.AssignedResponderUserId == null,
                ConversationId = r.Conversations.Select(c => (Guid?)c.Id).FirstOrDefault(),
                LastMessageAt = r.Conversations.Select(c => c.LastMessageAt).FirstOrDefault(),
                MessageCount = r.Conversations.SelectMany(c => c.Messages).Count(),
                CreatedAt = r.CreatedAt,
                UpdatedAt = r.UpdatedAt,
                ClosedAt = r.ClosedAt
            })
            .ToListAsync();

        foreach (var item in items)
        {
            item.MessagePreview = AdMarketplaceMapping.Truncate(item.MessagePreview);
        }

        var convIds = items.Where(i => i.ConversationId.HasValue).Select(i => i.ConversationId!.Value).ToList();
        if (convIds.Count > 0)
        {
            var unreadRows = await _context.AdMarketplaceConversationParticipants
                .Where(p => p.UserId == viewerUserId && convIds.Contains(p.ConversationId))
                .Select(p => new
                {
                    p.ConversationId,
                    Count = p.Conversation.Messages.Count(m =>
                        m.SenderUserId != viewerUserId && (p.LastReadAt == null || m.SentAt > p.LastReadAt.Value))
                })
                .ToListAsync();

            var unreadMap = unreadRows
                .GroupBy(x => x.ConversationId)
                .ToDictionary(g => g.Key, g => g.Sum(x => x.Count));

            foreach (var item in items)
            {
                if (item.ConversationId.HasValue && unreadMap.TryGetValue(item.ConversationId.Value, out var unread))
                {
                    item.UnreadCount = unread;
                }
            }
        }

        return new PagedResponse<AdMarketplaceRequestListItemDto>
        {
            Items = items,
            TotalCount = totalCount,
            PageNumber = pageNumber,
            PageSize = pageSize
        };
    }

    private async Task<AdMarketplaceRequestDetailsDto> MapRequestDetailsAsync(
        AdMarketplaceRequest request,
        string userId,
        bool isSender,
        bool isParticipant)
    {
        var primaryConversation = request.Conversations
            .OrderByDescending(c => c.LastMessageAt ?? c.UpdatedAt)
            .FirstOrDefault();

        var unread = 0;
        if (primaryConversation != null)
        {
            var participant = await _context.AdMarketplaceConversationParticipants
                .FirstOrDefaultAsync(p => p.ConversationId == primaryConversation.Id && p.UserId == userId);

            var lastRead = participant?.LastReadAt;
            unread = await _context.AdMarketplaceMessages
                .CountAsync(m => m.ConversationId == primaryConversation.Id &&
                                 m.SenderUserId != userId &&
                                 (lastRead == null || m.SentAt > lastRead.Value));
        }

        var canRespond = request.AssignedResponderUserId == userId ||
                         (isParticipant && primaryConversation?.Status == AdConversationStatus.Active);

        return new AdMarketplaceRequestDetailsDto
        {
            Id = request.Id,
            Code = request.Code,
            AdListingId = request.AdListingId,
            AdCode = request.AdListing?.Code ?? string.Empty,
            AdTitle = request.AdListing?.Title ?? string.Empty,
            AdSlug = request.AdListing?.Slug ?? string.Empty,
            RequestType = request.RequestType,
            Status = request.Status,
            Subject = request.Subject,
            Message = request.Message,
            ContactPhone = request.ContactPhone,
            SenderUserId = request.SenderUserId,
            SenderName = AdMarketplaceMapping.BuildDisplayName(request.SenderUser),
            AssignedResponderUserId = request.AssignedResponderUserId,
            AssignedResponderName = AdMarketplaceMapping.BuildDisplayName(request.AssignedResponderUser),
            IsUnassigned = string.IsNullOrWhiteSpace(request.AssignedResponderUserId),
            ConversationId = primaryConversation?.Id,
            UnreadCount = unread,
            CanRespond = canRespond,
            CreatedAt = request.CreatedAt,
            UpdatedAt = request.UpdatedAt,
            LastStatusChangedAt = request.LastStatusChangedAt,
            ClosedAt = request.ClosedAt,
            Timeline = request.TimelineEvents
                .OrderBy(t => t.OccurredAt)
                .Select(t => new AdMarketplaceTimelineEventDto
                {
                    Id = t.Id,
                    EventType = t.EventType,
                    Title = t.Title,
                    Description = t.Description,
                    ActorName = AdMarketplaceMapping.BuildDisplayName(t.ActorUser),
                    OccurredAt = t.OccurredAt
                })
                .ToList(),
            AdminNotes = request.AdminNotes
                .OrderByDescending(n => n.CreatedAt)
                .Select(n => new AdMarketplaceAdminNoteDto
                {
                    Id = n.Id,
                    AuthorUserId = n.AuthorUserId,
                    AuthorName = AdMarketplaceMapping.BuildDisplayName(n.AuthorUser),
                    Note = n.Note,
                    CreatedAt = n.CreatedAt
                })
                .ToList()
        };
    }

    private async Task SafeNotifyAsync(string userId, string title, string message, Guid requestId, Guid? conversationId)
    {
        try
        {
            await _notificationService.CreateNotificationAsync(
                userId,
                title,
                message,
                NotificationType.System,
                referenceId: requestId.ToString(),
                link: conversationId.HasValue ? $"/messages/{conversationId.Value}" : "/my-requests",
                severity: null,
                context: new NotificationSendContext
                {
                    EventKey = NotificationEventKeys.AdMarketplaceRequestCreated,
                    ReferenceId = requestId.ToString()
                });
        }
        catch
        {
            // خطای اعلان نباید ثبت درخواست را متوقف کند.
        }
    }

    private async Task SafeDispatchAdminSmsAsync(AdListing listing, AdMarketplaceRequest request, bool unassigned)
    {
        try
        {
            var values = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase)
            {
                ["RequestCode"] = request.Code,
                ["AdTitle"] = listing.Title ?? string.Empty,
                ["AdCode"] = listing.Code ?? string.Empty,
                ["Message"] = request.Message ?? string.Empty,
                ["ContactPhone"] = request.ContactPhone ?? string.Empty,
                ["Assigned"] = unassigned ? "خیر (صندوق مدیریتی)" : "بله",
                ["RequestDate"] = ServiceNotificationFormatting.FormatJalaliDateTime(request.CreatedAt)
            };

            await _smsNotificationDispatcher.DispatchAsync(new SmsDispatchContext
            {
                EventKey = NotificationEventKeys.AdMarketplaceAdminAlert,
                ReferenceId = request.Id.ToString(),
                TemplateValues = values
            });
        }
        catch
        {
            // ماژول پیامک جانبی است و نباید ثبت درخواست را متوقف کند.
        }
    }

    private static string? NormalizePhone(string? value)
    {
        if (string.IsNullOrWhiteSpace(value))
        {
            return null;
        }

        var sb = new System.Text.StringBuilder(value.Length);
        foreach (var ch in value)
        {
            var digit = ch switch
            {
                >= '0' and <= '9' => ch,
                '۰' or '٠' => '0',
                '۱' or '١' => '1',
                '۲' or '٢' => '2',
                '۳' or '٣' => '3',
                '۴' or '٤' => '4',
                '۵' or '٥' => '5',
                '۶' or '٦' => '6',
                '۷' or '٧' => '7',
                '۸' or '٨' => '8',
                '۹' or '٩' => '9',
                _ => '\0'
            };

            if (digit != '\0')
            {
                sb.Append(digit);
            }
        }

        var normalized = sb.ToString();
        return string.IsNullOrWhiteSpace(normalized) ? null : normalized;
    }
}
