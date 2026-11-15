using Microsoft.EntityFrameworkCore;
using Salmandyar.Application.DTOs.Ads;
using Salmandyar.Application.Services.Ads;
using Salmandyar.Domain.Entities.Ads;
using Salmandyar.Infrastructure.Persistence;

namespace Salmandyar.Infrastructure.Services.Ads;

/// <summary>
/// تنظیمات اتصال به پیام‌رسان بله (تک‌رکوردی).
/// توکن ربات فقط در سمت سرور نگهداری و هرگز کامل بازگردانده نمی‌شود.
/// </summary>
public class AdBaleSettingsService : IAdBaleSettingsService
{
    private readonly ApplicationDbContext _context;
    private readonly IAdBaleClient _baleClient;

    public AdBaleSettingsService(ApplicationDbContext context, IAdBaleClient baleClient)
    {
        _context = context;
        _baleClient = baleClient;
    }

    public async Task<AdBaleSettingsDto> GetAsync()
    {
        var settings = await GetEntityAsync();
        return Map(settings);
    }

    public async Task<AdBaleSettingsDto> UpdateAsync(UpdateAdBaleSettingsDto dto)
    {
        var settings = await GetEntityAsync();

        if (dto.ClearBotToken)
        {
            settings.BotToken = null;
        }
        else if (!string.IsNullOrWhiteSpace(dto.BotToken))
        {
            settings.BotToken = dto.BotToken.Trim();
        }

        settings.ChannelId = Normalize(dto.ChannelId);
        settings.GroupId = Normalize(dto.GroupId);
        settings.ChannelEnabled = dto.ChannelEnabled;
        settings.GroupEnabled = dto.GroupEnabled;
        settings.Signature = Normalize(dto.Signature);
        settings.ShowPhoneNumber = dto.ShowPhoneNumber;
        settings.ShowAdCode = dto.ShowAdCode;
        settings.ShowDetailsLink = dto.ShowDetailsLink;
        settings.SendFeaturedImage = dto.SendFeaturedImage;
        settings.PublicSiteBaseUrl = Normalize(dto.PublicSiteBaseUrl);
        settings.DryRun = dto.DryRun;
        settings.UpdatedAt = DateTime.UtcNow;

        await _context.SaveChangesAsync();
        return Map(settings);
    }

    public async Task<AdBaleTestResultDto> TestConnectionAsync()
    {
        var settings = await GetEntityAsync();

        if (string.IsNullOrWhiteSpace(settings.BotToken))
        {
            return new AdBaleTestResultDto
            {
                Success = false,
                Error = "توکن ربات بله تنظیم نشده است."
            };
        }

        var info = await _baleClient.GetMeAsync(settings.BotToken!);

        return new AdBaleTestResultDto
        {
            Success = info.Success,
            BotName = info.FirstName,
            BotUsername = info.Username,
            Error = info.Error
        };
    }

    private async Task<AdBaleSettings> GetEntityAsync()
    {
        var settings = await _context.AdBaleSettings.FirstOrDefaultAsync();
        if (settings == null)
        {
            settings = new AdBaleSettings { Id = 1, CreatedAt = DateTime.UtcNow };
            _context.AdBaleSettings.Add(settings);
            await _context.SaveChangesAsync();
        }

        return settings;
    }

    private static AdBaleSettingsDto Map(AdBaleSettings settings) => new()
    {
        HasBotToken = !string.IsNullOrWhiteSpace(settings.BotToken),
        BotTokenMasked = MaskToken(settings.BotToken),
        ChannelId = settings.ChannelId,
        GroupId = settings.GroupId,
        ChannelEnabled = settings.ChannelEnabled,
        GroupEnabled = settings.GroupEnabled,
        Signature = settings.Signature,
        ShowPhoneNumber = settings.ShowPhoneNumber,
        ShowAdCode = settings.ShowAdCode,
        ShowDetailsLink = settings.ShowDetailsLink,
        SendFeaturedImage = settings.SendFeaturedImage,
        PublicSiteBaseUrl = settings.PublicSiteBaseUrl,
        DryRun = settings.DryRun,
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

    private static string? Normalize(string? value)
    {
        var trimmed = value?.Trim();
        return string.IsNullOrWhiteSpace(trimmed) ? null : trimmed;
    }
}
