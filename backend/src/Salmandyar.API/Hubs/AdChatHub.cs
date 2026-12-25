using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.SignalR;
using Salmandyar.Application.Services.Ads;
using System.Security.Claims;

namespace Salmandyar.API.Hubs;

/// <summary>
/// Hub گفت‌وگوی آگهی برای ارسال بلادرنگ پیام‌ها و رویدادهای درخواست.
/// گروه‌ها: <c>User_{userId}</c> و <c>AdConversation_{conversationId}</c>.
/// عضویت در گروه مکالمه سمت سرور اعتبارسنجی می‌شود.
/// </summary>
[Authorize]
public class AdChatHub : Hub
{
    private readonly IAdMarketplaceChatService _chatService;

    public AdChatHub(IAdMarketplaceChatService chatService)
    {
        _chatService = chatService;
    }

    private string? UserId => Context.User?.FindFirstValue(ClaimTypes.NameIdentifier);

    public override async Task OnConnectedAsync()
    {
        var userId = UserId;
        if (!string.IsNullOrWhiteSpace(userId))
        {
            await Groups.AddToGroupAsync(Context.ConnectionId, $"User_{userId}");
        }

        await base.OnConnectedAsync();
    }

    public async Task JoinMyGroup()
    {
        var userId = UserId;
        if (string.IsNullOrWhiteSpace(userId))
        {
            return;
        }

        await Groups.AddToGroupAsync(Context.ConnectionId, $"User_{userId}");
    }

    public async Task JoinConversation(Guid conversationId)
    {
        var userId = UserId;
        if (string.IsNullOrWhiteSpace(userId))
        {
            return;
        }

        if (await _chatService.IsParticipantAsync(conversationId, userId))
        {
            await Groups.AddToGroupAsync(Context.ConnectionId, $"AdConversation_{conversationId}");
        }
    }

    public async Task LeaveConversation(Guid conversationId)
    {
        await Groups.RemoveFromGroupAsync(Context.ConnectionId, $"AdConversation_{conversationId}");
    }
}
