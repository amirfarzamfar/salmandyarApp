using Microsoft.EntityFrameworkCore;
using Salmandyar.Application.DTOs.Settings;
using Salmandyar.Application.Services.Settings;
using Salmandyar.Domain.Entities;
using Salmandyar.Infrastructure.Persistence;

namespace Salmandyar.Infrastructure.Services.Settings;

public class MarketplaceSettingsService : IMarketplaceSettingsService
{
    private readonly ApplicationDbContext _context;

    public MarketplaceSettingsService(ApplicationDbContext context)
    {
        _context = context;
    }

    public async Task<MarketplaceSettingsDto> GetSettingsAsync()
    {
        var settings = await GetSettingsEntityAsync();
        return MapToDto(settings);
    }

    public async Task<bool> IsHiddenInNurseAndPatientPanelsAsync()
    {
        var settings = await GetSettingsEntityAsync();
        return settings.IsHiddenInNurseAndPatientPanels;
    }

    public async Task<MarketplaceSettingsDto> UpdateSettingsAsync(UpdateMarketplaceSettingsDto dto)
    {
        var settings = await GetSettingsEntityAsync();

        settings.IsHiddenInNurseAndPatientPanels = dto.IsHiddenInNurseAndPatientPanels;
        settings.UpdatedAt = DateTime.UtcNow;

        await _context.SaveChangesAsync();
        return MapToDto(settings);
    }

    private async Task<MarketplaceSettings> GetSettingsEntityAsync()
    {
        var settings = await _context.MarketplaceSettings.FirstOrDefaultAsync();

        if (settings == null)
        {
            settings = new MarketplaceSettings();
            _context.MarketplaceSettings.Add(settings);
            await _context.SaveChangesAsync();
        }

        return settings;
    }

    private static MarketplaceSettingsDto MapToDto(MarketplaceSettings settings)
    {
        return new MarketplaceSettingsDto
        {
            IsHiddenInNurseAndPatientPanels = settings.IsHiddenInNurseAndPatientPanels,
            UpdatedAt = settings.UpdatedAt
        };
    }
}
