using Microsoft.EntityFrameworkCore;
using Salmandyar.Application.DTOs.Ads;
using Salmandyar.Application.Services.Ads;
using Salmandyar.Application.Services.Notifications;
using Salmandyar.Domain.Entities.Ads;
using Salmandyar.Domain.Enums;
using Salmandyar.Infrastructure.Persistence;

namespace Salmandyar.Infrastructure.Services.Ads;

/// <summary>
/// سرویس مدیریت صندوق درخواست‌ها و مسئول پاسخ‌گویی (ادمین/سوپرادمین).
/// منطق ثبت/انتشار آگهی را لمس نمی‌کند و کاملاً مستقل است.
/// </summary>
public class AdMarketplaceAdminService : IAdMarketplaceAdminService
{
    private readonly ApplicationDbContext _context;
    private readonly IAdMarketplaceRequestService _requestService;
    private readonly IUserNotificationService _notificationService;
    private readonly IAdMarketplaceRealtimeDispatcher _realtime;

    public AdMarketplaceAdminService(
        ApplicationDbContext context,
        IAdMarketplaceRequestService requestService,
        IUserNotificationService notificationService,
        IAdMarketplaceRealtimeDispatcher realtime)
    {
        _context = context;
        _requestService = requestService;
        _notificationService = notificationService;
        _realtime = realtime;
    }

    public async Task<AdMarketplaceRequestDetailsDto> AssignResponderAsync(Guid requestId, AssignAdMarketplaceResponderDto dto, string actorUserId, string? ipAddress)
    {
        var request = await _context.AdMarketplaceRequests
            .Include(r => r.Conversations).ThenInclude(c => c.Participants)
            .FirstOrDefaultAsync(r => r.Id == requestId)
            ?? throw new KeyNotFoundException("درخواست یافت نشد.");

        var responderUserId = string.IsNullOrWhiteSpace(dto.ResponderUserId) ? null : dto.ResponderUserId!.Trim();
        var now = DateTime.UtcNow;

        if (responderUserId != null)
        {
            var responderExists = await _context.Users.AnyAsync(u => u.Id == responderUserId && u.IsActive);
            if (!responderExists)
            {
                throw new InvalidOperationException("کاربر مسئول پاسخ‌گویی یافت نشد.");
            }
        }

        request.AssignedResponderUserId = responderUserId;
        request.AssignedAt = responderUserId == null ? null : now;
        request.UpdatedAt = now;

        _context.AdMarketplaceTimelineEvents.Add(new AdMarketplaceTimelineEvent
        {
            RequestId = request.Id,
            EventType = AdMarketplaceTimelineEventType.ResponderAssigned,
            Title = responderUserId == null ? "لغو تخصیص مسئول" : "تخصیص مسئول پاسخ‌گویی",
            Description = responderUserId == null
                ? "درخواست به صندوق مدیریتی بازگردانده شد."
                : "این درخواست به کارشناس پاسخ‌گویی تخصیص یافت.",
            ActorUserId = actorUserId,
            OccurredAt = now
        });

        if (responderUserId != null)
        {
            var primaryConversation = request.Conversations.FirstOrDefault();
            if (primaryConversation != null &&
                primaryConversation.Participants.All(p => p.UserId != responderUserId))
            {
                _context.AdMarketplaceConversationParticipants.Add(new AdMarketplaceConversationParticipant
                {
                    ConversationId = primaryConversation.Id,
                    UserId = responderUserId,
                    RoleLabel = "پاسخ‌دهنده",
                    JoinedAt = now
                });
            }
        }

        await _context.SaveChangesAsync();

        if (responderUserId != null)
        {
            await SafeNotifyAsync(responderUserId, "درخواست جدید تخصیص یافت",
                $"کد پیگیری: {request.Code}", request.Id, request.Conversations.FirstOrDefault()?.Id);
        }

        return (await _requestService.GetRequestDetailsAsync(requestId, actorUserId, elevatedAccess: true))!;
    }

    public async Task<AdMarketplaceRequestDetailsDto> UpdateStatusAsync(Guid requestId, UpdateAdMarketplaceRequestStatusDto dto, string actorUserId, string? ipAddress)
    {
        var request = await _context.AdMarketplaceRequests
            .Include(r => r.Conversations)
            .FirstOrDefaultAsync(r => r.Id == requestId)
            ?? throw new KeyNotFoundException("درخواست یافت نشد.");

        var now = DateTime.UtcNow;
        request.Status = dto.Status;
        request.LastStatusChangedAt = now;
        request.UpdatedAt = now;

        var isTerminal = dto.Status is AdServiceRequestStatus.Completed
            or AdServiceRequestStatus.Rejected
            or AdServiceRequestStatus.Cancelled;

        if (isTerminal)
        {
            request.ClosedAt ??= now;
            foreach (var conversation in request.Conversations)
            {
                conversation.Status = AdConversationStatus.Closed;
                conversation.UpdatedAt = now;
            }
        }

        _context.AdMarketplaceTimelineEvents.Add(new AdMarketplaceTimelineEvent
        {
            RequestId = request.Id,
            EventType = AdMarketplaceTimelineEventType.StatusChanged,
            Title = AdMarketplaceMapping.GetRequestStatusTitle(dto.Status),
            Description = string.IsNullOrWhiteSpace(dto.Note) ? "وضعیت درخواست به‌روزرسانی شد." : dto.Note!.Trim(),
            ActorUserId = actorUserId,
            OccurredAt = now
        });

        await _context.SaveChangesAsync();

        await SafeNotifyAsync(request.SenderUserId, "به‌روزرسانی وضعیت درخواست",
            $"وضعیت درخواست {request.Code}: {AdMarketplaceMapping.GetRequestStatusTitle(dto.Status)}",
            request.Id, request.Conversations.FirstOrDefault()?.Id);

        var recipients = request.Conversations
            .SelectMany(c => c.Participants)
            .Select(p => p.UserId)
            .Where(id => id != actorUserId)
            .Distinct()
            .ToList();

        if (recipients.Count > 0)
        {
            await _realtime.RequestUpdatedAsync(recipients, request.Id, "AdMarketplaceRequestStatusChanged",
                AdMarketplaceMapping.GetRequestStatusTitle(dto.Status), request.Conversations.FirstOrDefault()?.Id);
        }

        return (await _requestService.GetRequestDetailsAsync(requestId, actorUserId, elevatedAccess: true))!;
    }

    public async Task<AdMarketplaceAdminNoteDto> AddNoteAsync(Guid requestId, AddAdMarketplaceNoteDto dto, string actorUserId)
    {
        var request = await _context.AdMarketplaceRequests.FirstOrDefaultAsync(r => r.Id == requestId)
            ?? throw new KeyNotFoundException("درخواست یافت نشد.");

        var note = (dto.Note ?? string.Empty).Trim();
        if (note.Length < 2)
        {
            throw new InvalidOperationException("متن یادداشت را وارد کنید.");
        }

        var now = DateTime.UtcNow;
        var adminNote = new AdMarketplaceAdminNote
        {
            RequestId = request.Id,
            AuthorUserId = actorUserId,
            Note = note,
            CreatedAt = now
        };

        _context.AdMarketplaceAdminNotes.Add(adminNote);

        _context.AdMarketplaceTimelineEvents.Add(new AdMarketplaceTimelineEvent
        {
            RequestId = request.Id,
            EventType = AdMarketplaceTimelineEventType.NoteAdded,
            Title = "یادداشت مدیریتی",
            Description = note,
            ActorUserId = actorUserId,
            OccurredAt = now
        });

        await _context.SaveChangesAsync();

        var author = await _context.Users.FirstOrDefaultAsync(u => u.Id == actorUserId);

        return new AdMarketplaceAdminNoteDto
        {
            Id = adminNote.Id,
            AuthorUserId = actorUserId,
            AuthorName = AdMarketplaceMapping.BuildDisplayName(author),
            Note = adminNote.Note,
            CreatedAt = adminNote.CreatedAt
        };
    }

    public async Task<AdMarketplaceListingSettingDto> SetListingSettingAsync(Guid adListingId, UpdateAdMarketplaceListingSettingDto dto, string actorUserId)
    {
        var listing = await _context.AdListings.FirstOrDefaultAsync(l => l.Id == adListingId)
            ?? throw new KeyNotFoundException("آگهی یافت نشد.");

        var responderUserId = string.IsNullOrWhiteSpace(dto.ResponderUserId) ? null : dto.ResponderUserId!.Trim();
        if (responderUserId != null)
        {
            var exists = await _context.Users.AnyAsync(u => u.Id == responderUserId && u.IsActive);
            if (!exists)
            {
                throw new InvalidOperationException("کاربر مسئول پاسخ‌گویی یافت نشد.");
            }
        }

        var now = DateTime.UtcNow;
        var setting = await _context.AdMarketplaceListingSettings
            .FirstOrDefaultAsync(s => s.AdListingId == adListingId);

        if (setting == null)
        {
            setting = new AdMarketplaceListingSetting
            {
                AdListingId = adListingId,
                CreatedAt = now
            };
            _context.AdMarketplaceListingSettings.Add(setting);
        }

        setting.ResponderUserId = responderUserId;
        setting.IsChatEnabled = dto.IsChatEnabled;
        setting.AutoReplyMessage = string.IsNullOrWhiteSpace(dto.AutoReplyMessage) ? null : dto.AutoReplyMessage!.Trim();
        setting.UpdatedAt = now;

        await _context.SaveChangesAsync();

        var responder = responderUserId == null
            ? null
            : await _context.Users.FirstOrDefaultAsync(u => u.Id == responderUserId);

        return new AdMarketplaceListingSettingDto
        {
            AdListingId = listing.Id,
            AdCode = listing.Code,
            AdTitle = listing.Title,
            ResponderUserId = setting.ResponderUserId,
            ResponderName = AdMarketplaceMapping.BuildDisplayName(responder),
            IsChatEnabled = setting.IsChatEnabled,
            AutoReplyMessage = setting.AutoReplyMessage,
            UpdatedAt = setting.UpdatedAt
        };
    }

    public async Task<AdMarketplaceListingSettingDto?> GetListingSettingAsync(Guid adListingId)
    {
        var listing = await _context.AdListings
            .AsNoTracking()
            .FirstOrDefaultAsync(l => l.Id == adListingId);

        if (listing == null)
        {
            return null;
        }

        var setting = await _context.AdMarketplaceListingSettings
            .AsNoTracking()
            .Include(s => s.ResponderUser)
            .FirstOrDefaultAsync(s => s.AdListingId == adListingId);

        return new AdMarketplaceListingSettingDto
        {
            AdListingId = listing.Id,
            AdCode = listing.Code,
            AdTitle = listing.Title,
            ResponderUserId = setting?.ResponderUserId,
            ResponderName = AdMarketplaceMapping.BuildDisplayName(setting?.ResponderUser),
            IsChatEnabled = setting?.IsChatEnabled ?? true,
            AutoReplyMessage = setting?.AutoReplyMessage,
            UpdatedAt = setting?.UpdatedAt ?? listing.UpdatedAt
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
                link: conversationId.HasValue ? $"/messages/{conversationId.Value}" : "/my-requests");
        }
        catch
        {
            // خطای اعلان نباید عملیات مدیریت را متوقف کند.
        }
    }
}
