using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using Salmandyar.Application.DTOs.Notifications;
using Salmandyar.Application.Services.Ads;
using Salmandyar.Application.Services.Notifications;
using Salmandyar.Domain.Entities;
using Salmandyar.Domain.Enums;
using Salmandyar.Infrastructure.Persistence;

namespace Salmandyar.Infrastructure.Services.Notifications;

/// <summary>
/// مدیریت ربات بله در ماژول «مدیریت اعلان‌های پیامکی».
/// توکن ربات فقط در سمت سرور نگه‌داری و ماسک‌شده بازگردانده می‌شود.
/// ارسال به مقاصد فعال از طریق کلاینت Bot API بله انجام و هر ارسال در جدول
/// NotificationDeliveryLogs با کانال Bale ثبت می‌شود تا گزارش جداگانه داشته باشد.
/// </summary>
public class BaleNotificationService : IBaleNotificationService
{
    private const string ProviderName = "Bale";
    private const string DryRunProviderName = "Bale(DryRun)";
    private const string DefaultTestMessage = "✅ پیام آزمایشی از پنل مدیریت سالمندیار — اتصال بله با موفقیت برقرار است.";

    private readonly ApplicationDbContext _context;
    private readonly IAdBaleClient _baleClient;
    private readonly ILogger<BaleNotificationService> _logger;

    public BaleNotificationService(
        ApplicationDbContext context,
        IAdBaleClient baleClient,
        ILogger<BaleNotificationService> logger)
    {
        _context = context;
        _baleClient = baleClient;
        _logger = logger;
    }

    public async Task<BaleNotificationSettingsDto> GetSettingsAsync()
    {
        var settings = await GetOrCreateSettingsAsync();
        var destinations = await GetDestinationsAsync();
        return Map(settings, destinations);
    }

    public async Task<BaleNotificationSettingsDto> UpdateSettingsAsync(UpdateBaleNotificationSettingsDto dto)
    {
        var settings = await GetOrCreateSettingsAsync();

        if (dto.ClearBotToken)
        {
            settings.BotToken = null;
        }
        else if (!string.IsNullOrWhiteSpace(dto.BotToken))
        {
            settings.BotToken = dto.BotToken.Trim();
        }

        settings.DryRun = dto.DryRun;
        settings.UpdatedAt = DateTime.UtcNow;

        var incoming = dto.Destinations ?? new List<UpdateBaleNotificationDestinationDto>();
        var normalized = new List<UpdateBaleNotificationDestinationDto>();
        var seenChatIds = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        foreach (var destination in incoming)
        {
            var title = (destination.Title ?? string.Empty).Trim();
            var chatId = (destination.ChatId ?? string.Empty).Trim();

            if (string.IsNullOrWhiteSpace(title))
            {
                throw new InvalidOperationException("عنوان مقصد بله نمی‌تواند خالی باشد.");
            }

            if (string.IsNullOrWhiteSpace(chatId))
            {
                throw new InvalidOperationException($"شناسه (ChatId) مقصد «{title}» نمی‌تواند خالی باشد.");
            }

            if (!seenChatIds.Add(chatId))
            {
                throw new InvalidOperationException($"شناسه {chatId} به‌صورت تکراری در مقاصد بله ثبت شده است.");
            }

            normalized.Add(new UpdateBaleNotificationDestinationDto
            {
                Id = destination.Id,
                Title = title,
                ChatId = chatId,
                Type = destination.Type,
                IsEnabled = destination.IsEnabled
            });
        }

        // جایگزینی کامل مقاصد: حذف موارد قبلی و درج موارد جدید.
        var existing = await _context.BaleNotificationDestinations.ToListAsync();
        _context.BaleNotificationDestinations.RemoveRange(existing);
        _context.BaleNotificationDestinations.AddRange(normalized.Select(d => new BaleNotificationDestination
        {
            Title = d.Title,
            ChatId = d.ChatId,
            Type = d.Type,
            IsEnabled = d.IsEnabled,
            CreatedAt = DateTime.UtcNow
        }));

        await _context.SaveChangesAsync();

        var destinations = await GetDestinationsAsync();
        return Map(settings, destinations);
    }

    public async Task<BaleNotificationTestResultDto> TestConnectionAsync()
    {
        var settings = await GetOrCreateSettingsAsync();

        if (string.IsNullOrWhiteSpace(settings.BotToken))
        {
            return new BaleNotificationTestResultDto
            {
                Success = false,
                Error = "توکن ربات بله تنظیم نشده است."
            };
        }

        var info = await _baleClient.GetMeAsync(settings.BotToken!);

        return new BaleNotificationTestResultDto
        {
            Success = info.Success,
            BotName = info.FirstName,
            BotUsername = info.Username,
            Error = info.Error
        };
    }

    public async Task<BaleDiscoverChatsResultDto> DiscoverChatsAsync()
    {
        var settings = await GetOrCreateSettingsAsync();

        if (string.IsNullOrWhiteSpace(settings.BotToken))
        {
            return new BaleDiscoverChatsResultDto
            {
                Success = false,
                Error = "توکن ربات بله تنظیم نشده است."
            };
        }

        var result = await _baleClient.GetRecentChatsAsync(settings.BotToken!);

        return new BaleDiscoverChatsResultDto
        {
            Success = result.Success,
            Error = result.Error,
            Chats = result.Chats.Select(c => new BaleDiscoveredChatDto
            {
                ChatId = c.ChatId,
                Title = c.Title,
                Username = c.Username,
                Type = c.Type
            }).ToList()
        };
    }

    public async Task<BaleTestSendResultDto> SendTestAsync(SendBaleTestMessageDto dto)
    {
        var text = string.IsNullOrWhiteSpace(dto?.Message) ? DefaultTestMessage : dto!.Message!.Trim();
        var result = new BaleTestSendResultDto { Message = text };

        var settings = await GetOrCreateSettingsAsync();
        var destinations = (await GetDestinationsAsync()).Where(d => d.IsEnabled).ToList();

        if (destinations.Count == 0)
        {
            result.Error = "هیچ مقصد فعالی برای ارسال در بله تعریف نشده است.";
            return result;
        }

        if (string.IsNullOrWhiteSpace(settings.BotToken) && !settings.DryRun)
        {
            result.Error = "توکن ربات بله تنظیم نشده است.";
            return result;
        }

        foreach (var destination in destinations)
        {
            if (settings.DryRun)
            {
                result.Results.Add(new BaleDestinationTestResultDto
                {
                    Title = destination.Title,
                    ChatId = destination.ChatId,
                    Success = true
                });
                continue;
            }

            var send = await _baleClient.SendMessageAsync(settings.BotToken!, destination.ChatId, text);
            result.Results.Add(new BaleDestinationTestResultDto
            {
                Title = destination.Title,
                ChatId = destination.ChatId,
                Success = send.Success,
                Error = send.Success ? null : (send.Error ?? "ارسال ناموفق بود")
            });
        }

        result.SuccessCount = result.Results.Count(r => r.Success);
        result.FailureCount = result.Results.Count - result.SuccessCount;
        result.Success = result.SuccessCount > 0 && result.FailureCount == 0;
        return result;
    }

    public async Task<int> SendEventMessageAsync(BaleNotificationMessage message, CancellationToken cancellationToken = default)
    {
        if (message == null || string.IsNullOrWhiteSpace(message.Message))
        {
            return 0;
        }

        try
        {
            var settings = await GetOrCreateSettingsAsync();
            var destinations = (await GetDestinationsAsync()).Where(d => d.IsEnabled).ToList();

            if (string.IsNullOrWhiteSpace(settings.BotToken) && !settings.DryRun)
            {
                await LogAsync(message, NotificationDeliveryStatus.Skipped, "بله",
                    "توکن ربات بله تنظیم نشده است.", null, null, cancellationToken);
                return 0;
            }

            if (destinations.Count == 0)
            {
                await LogAsync(message, NotificationDeliveryStatus.Skipped, "بله",
                    "هیچ مقصد فعالی برای ارسال در بله تعریف نشده است.", null, null, cancellationToken);
                return 0;
            }

            var alreadySent = await GetAlreadySentDestinationsAsync(message.EventKey, message.ReferenceId, cancellationToken);

            var sentCount = 0;
            foreach (var destination in destinations)
            {
                if (alreadySent.Contains(destination.ChatId))
                {
                    continue;
                }

                if (settings.DryRun)
                {
                    await LogAsync(message, NotificationDeliveryStatus.Succeeded, DryRunProviderName,
                        null, destination.ChatId, destination.Title, cancellationToken);
                    sentCount++;
                    continue;
                }

                var result = await _baleClient.SendMessageAsync(settings.BotToken!, destination.ChatId, message.Message, cancellationToken);
                if (result.Success)
                {
                    await LogAsync(message, NotificationDeliveryStatus.Succeeded, ProviderName,
                        null, destination.ChatId, destination.Title, cancellationToken);
                    sentCount++;
                }
                else
                {
                    await LogAsync(message, NotificationDeliveryStatus.Failed, ProviderName,
                        result.Error ?? "ارسال به بله ناموفق بود.", destination.ChatId, destination.Title, cancellationToken);
                }
            }

            return sentCount;
        }
        catch (Exception ex)
        {
            // خطای بله هرگز نباید به رویداد اصلی یا ارسال پیامک منتقل شود.
            _logger.LogError(ex, "Bale dispatch failed for {EventKey}.", message.EventKey);
            return 0;
        }
    }

    /// <summary>مقاصدی که قبلاً برای همین رویداد و همین شناسه مرجع با موفقیت ارسال شده‌اند.</summary>
    private async Task<HashSet<string>> GetAlreadySentDestinationsAsync(
        string eventKey,
        string? referenceId,
        CancellationToken cancellationToken)
    {
        var result = new HashSet<string>(StringComparer.OrdinalIgnoreCase);

        if (string.IsNullOrWhiteSpace(referenceId))
        {
            return result;
        }

        var existing = await _context.NotificationDeliveryLogs
            .AsNoTracking()
            .Where(x => x.Channel == NotificationDeliveryChannel.Bale &&
                        x.EventKey == eventKey &&
                        x.ReferenceId == referenceId &&
                        (x.Status == NotificationDeliveryStatus.Succeeded ||
                         x.Status == NotificationDeliveryStatus.Pending))
            .Select(x => x.Recipient)
            .ToListAsync(cancellationToken);

        foreach (var chatId in existing)
        {
            if (!string.IsNullOrWhiteSpace(chatId))
            {
                result.Add(chatId);
            }
        }

        return result;
    }

    private async Task<List<BaleNotificationDestination>> GetDestinationsAsync()
    {
        return await _context.BaleNotificationDestinations
            .AsNoTracking()
            .OrderBy(d => d.Id)
            .ToListAsync();
    }

    private async Task<BaleNotificationSettings> GetOrCreateSettingsAsync()
    {
        var settings = await _context.BaleNotificationSettings.FirstOrDefaultAsync();
        if (settings == null)
        {
            settings = new BaleNotificationSettings { Id = 1, CreatedAt = DateTime.UtcNow };
            _context.BaleNotificationSettings.Add(settings);
            await _context.SaveChangesAsync();
        }

        return settings;
    }

    private async Task LogAsync(
        BaleNotificationMessage message,
        NotificationDeliveryStatus status,
        string provider,
        string? errorMessage,
        string? recipient,
        string? recipientName,
        CancellationToken cancellationToken)
    {
        _context.NotificationDeliveryLogs.Add(new NotificationDeliveryLog
        {
            CreatedAtUtc = DateTime.UtcNow,
            EventKey = string.IsNullOrWhiteSpace(message.EventKey) ? "generic" : message.EventKey,
            EventDisplayName = string.IsNullOrWhiteSpace(message.EventDisplayName) ? "رویداد اعلان" : message.EventDisplayName,
            Channel = NotificationDeliveryChannel.Bale,
            Status = status,
            Provider = provider,
            Recipient = string.IsNullOrWhiteSpace(recipient) ? "بله" : recipient,
            RecipientName = recipientName,
            Message = message.Message ?? string.Empty,
            ErrorMessage = errorMessage,
            PatientId = message.PatientId,
            ReferenceId = message.ReferenceId,
            Link = message.Link
        });

        await _context.SaveChangesAsync(cancellationToken);
    }

    private static BaleNotificationSettingsDto Map(BaleNotificationSettings settings, List<BaleNotificationDestination> destinations) => new()
    {
        HasBotToken = !string.IsNullOrWhiteSpace(settings.BotToken),
        BotTokenMasked = MaskToken(settings.BotToken),
        DryRun = settings.DryRun,
        Destinations = destinations.Select(d => new BaleNotificationDestinationDto
        {
            Id = d.Id,
            Title = d.Title,
            ChatId = d.ChatId,
            Type = d.Type,
            IsEnabled = d.IsEnabled
        }).ToList(),
        UpdatedAt = settings.UpdatedAt
    };

    private static string? MaskToken(string? token)
    {
        if (string.IsNullOrWhiteSpace(token))
        {
            return null;
        }

        var value = token.Trim();
        return value.Length <= 8 ? "****" : $"{value[..4]}****{value[^4..]}";
    }
}
