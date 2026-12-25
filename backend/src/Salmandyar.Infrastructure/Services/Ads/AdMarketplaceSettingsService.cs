using Microsoft.EntityFrameworkCore;
using Salmandyar.Application.DTOs.Ads;
using Salmandyar.Application.Services.Ads;
using Salmandyar.Infrastructure.Persistence;

namespace Salmandyar.Infrastructure.Services.Ads;

/// <summary>
/// تنظیمات سراسری ماژول گفت‌وگوی آگهی (تک‌سطری).
/// پیامک به‌صورت پیش‌فرض غیرفعال است (تصمیم کاربر).
/// </summary>
public class AdMarketplaceSettingsService : IAdMarketplaceSettingsService
{
    private readonly ApplicationDbContext _context;

    public AdMarketplaceSettingsService(ApplicationDbContext context)
    {
        _context = context;
    }

    public async Task<AdMarketplaceChatSettingsDto> GetAsync()
    {
        var settings = await GetOrCreateAsync();
        return Map(settings);
    }

    public async Task<AdMarketplaceChatSettingsDto> UpdateAsync(UpdateAdMarketplaceChatSettingsDto dto, string actorUserId)
    {
        var settings = await GetOrCreateAsync();

        settings.ChatEnabled = dto.ChatEnabled;
        settings.SmsNotificationsEnabled = dto.SmsNotificationsEnabled;
        settings.AllowAttachments = dto.AllowAttachments;
        settings.MaxMessageLength = dto.MaxMessageLength is < 1 or > 10000 ? 2000 : dto.MaxMessageLength;
        settings.UpdatedAt = DateTime.UtcNow;
        settings.UpdatedByUserId = actorUserId;

        await _context.SaveChangesAsync();

        return Map(settings);
    }

    private async Task<Domain.Entities.Ads.AdMarketplaceChatSettings> GetOrCreateAsync()
    {
        var settings = await _context.AdMarketplaceChatSettings.FirstOrDefaultAsync(s => s.Id == 1);
        if (settings == null)
        {
            settings = new Domain.Entities.Ads.AdMarketplaceChatSettings { Id = 1 };
            _context.AdMarketplaceChatSettings.Add(settings);
            await _context.SaveChangesAsync();
        }

        return settings;
    }

    private static AdMarketplaceChatSettingsDto Map(Domain.Entities.Ads.AdMarketplaceChatSettings settings) => new()
    {
        ChatEnabled = settings.ChatEnabled,
        SmsNotificationsEnabled = settings.SmsNotificationsEnabled,
        AllowAttachments = settings.AllowAttachments,
        MaxMessageLength = settings.MaxMessageLength,
        UpdatedAt = settings.UpdatedAt,
        UpdatedByUserId = settings.UpdatedByUserId
    };
}
