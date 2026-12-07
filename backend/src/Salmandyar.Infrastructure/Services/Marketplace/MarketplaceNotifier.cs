using Salmandyar.Application.Services.Notifications;
using Salmandyar.Domain.Enums;

namespace Salmandyar.Infrastructure.Services.Marketplace;

/// <summary>
/// ارسال اعلان‌های ماژول بازار از طریق سیستم اعلان و SignalR موجود.
/// خطای اعلان هرگز نباید عملیات اصلی را متوقف کند.
/// </summary>
internal static class MarketplaceNotifier
{
    public static async Task SendAsync(
        IUserNotificationService notifications,
        string? userId,
        string title,
        string message,
        string? referenceId = null,
        NotificationType type = NotificationType.System)
    {
        if (string.IsNullOrWhiteSpace(userId))
        {
            return;
        }

        try
        {
            await notifications.CreateNotificationAsync(userId!, title, message, type, referenceId);
        }
        catch
        {
            // نادیده گرفتن خطای اعلان؛ عملیات اصلی باید موفق بماند.
        }
    }

    public static async Task SendManyAsync(
        IUserNotificationService notifications,
        IEnumerable<string?> userIds,
        string title,
        string message,
        string? referenceId = null,
        NotificationType type = NotificationType.System)
    {
        foreach (var userId in userIds.Where(x => !string.IsNullOrWhiteSpace(x)).Distinct())
        {
            await SendAsync(notifications, userId, title, message, referenceId, type);
        }
    }
}
