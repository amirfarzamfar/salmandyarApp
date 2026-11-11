using Microsoft.EntityFrameworkCore;
using Salmandyar.Application.DTOs.Settings;
using Salmandyar.Application.Services.Settings;
using Salmandyar.Domain.Entities;
using Salmandyar.Infrastructure.Persistence;

namespace Salmandyar.Infrastructure.Services.Settings;

public class SocialLinksSettingsService : ISocialLinksSettingsService
{
    private readonly ApplicationDbContext _context;

    public SocialLinksSettingsService(ApplicationDbContext context)
    {
        _context = context;
    }

    public async Task<SocialLinksSettingsDto> GetSettingsAsync()
    {
        var settings = await GetSettingsEntityAsync();
        return MapToDto(settings);
    }

    public async Task<SocialLinksSettingsDto> UpdateSettingsAsync(UpdateSocialLinksSettingsDto dto)
    {
        var settings = await GetSettingsEntityAsync();

        settings.InstagramUrl = Normalize(dto.InstagramUrl);
        settings.YoutubeUrl = Normalize(dto.YoutubeUrl);
        settings.BaleUrl = Normalize(dto.BaleUrl);
        settings.TelegramUrl = Normalize(dto.TelegramUrl);
        settings.WhatsappUrl = Normalize(dto.WhatsappUrl);
        settings.AparatUrl = Normalize(dto.AparatUrl);

        await _context.SaveChangesAsync();
        return MapToDto(settings);
    }

    private async Task<SocialLinksSettings> GetSettingsEntityAsync()
    {
        var settings = await _context.SocialLinksSettings.FirstOrDefaultAsync();

        if (settings == null)
        {
            settings = new SocialLinksSettings();
            _context.SocialLinksSettings.Add(settings);
            await _context.SaveChangesAsync();
        }

        return settings;
    }

    /// <summary>
    /// حذف فاصله‌های اضافی و تبدیل مقدار خالی به null تا در سایت آیکونِ بدون لینک نمایش داده نشود.
    /// </summary>
    private static string? Normalize(string? value)
    {
        var trimmed = value?.Trim();
        return string.IsNullOrWhiteSpace(trimmed) ? null : trimmed;
    }

    private static SocialLinksSettingsDto MapToDto(SocialLinksSettings settings)
    {
        return new SocialLinksSettingsDto
        {
            InstagramUrl = settings.InstagramUrl,
            YoutubeUrl = settings.YoutubeUrl,
            BaleUrl = settings.BaleUrl,
            TelegramUrl = settings.TelegramUrl,
            WhatsappUrl = settings.WhatsappUrl,
            AparatUrl = settings.AparatUrl
        };
    }
}
