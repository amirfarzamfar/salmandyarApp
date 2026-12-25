using Microsoft.AspNetCore.SignalR;
using Salmandyar.API.Hubs;
using Salmandyar.Application.DTOs.Ads;
using Salmandyar.Application.Services.Ads;

namespace Salmandyar.API.Services;

/// <summary>
/// پیاده‌سازی بلادرنگ ماژول گفت‌وگوی آگهی (SignalR) در لایه API
/// تا وابستگی به Hub در لایه Infrastructure ایجاد نشود.
/// </summary>
public class AdMarketplaceRealtimeDispatcher : IAdMarketplaceRealtimeDispatcher
{
    private readonly IHubContext<AdChatHub> _hub;

    public AdMarketplaceRealtimeDispatcher(IHubContext<AdChatHub> hub)
    {
        _hub = hub;
    }

    public async Task MessageReceivedAsync(IReadOnlyCollection<string> recipientUserIds, Guid conversationId, Guid requestId, AdMarketplaceMessageDto message)
    {
        foreach (var userId in recipientUserIds.Distinct())
        {
            await _hub.Clients.Group($"User_{userId}").SendAsync("ReceiveAdMarketplaceMessage", new
            {
                conversationId,
                requestId,
                message
            });
        }
    }

    public async Task ConversationReadAsync(IReadOnlyCollection<string> recipientUserIds, Guid conversationId, string readerUserId, DateTime readAt)
    {
        foreach (var userId in recipientUserIds.Distinct())
        {
            await _hub.Clients.Group($"User_{userId}").SendAsync("ReceiveAdMarketplaceRead", new
            {
                conversationId,
                readerUserId,
                readAt
            });
        }
    }

    public async Task RequestUpdatedAsync(IReadOnlyCollection<string> recipientUserIds, Guid requestId, string eventName, string title, Guid? conversationId)
    {
        foreach (var userId in recipientUserIds.Distinct())
        {
            await _hub.Clients.Group($"User_{userId}").SendAsync("ReceiveAdMarketplaceRequestUpdate", new
            {
                requestId,
                eventName,
                title,
                conversationId
            });
        }
    }
}
