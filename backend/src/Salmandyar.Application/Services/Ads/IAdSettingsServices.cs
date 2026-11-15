using Salmandyar.Application.DTOs.Ads;

namespace Salmandyar.Application.Services.Ads;

public interface IAdBaleSettingsService
{
    Task<AdBaleSettingsDto> GetAsync();
    Task<AdBaleSettingsDto> UpdateAsync(UpdateAdBaleSettingsDto dto);
    Task<AdBaleTestResultDto> TestConnectionAsync();
}

public interface IAdBaleTemplateService
{
    Task<List<AdBaleTemplateDto>> GetAllAsync();
    Task<AdBaleTemplateDto?> GetByIdAsync(int id);
    Task<AdBaleTemplateDto> CreateAsync(CreateAdBaleTemplateDto dto);
    Task<AdBaleTemplateDto> UpdateAsync(int id, UpdateAdBaleTemplateDto dto);
    Task DeleteAsync(int id);
}

public interface IAdDashboardService
{
    Task<AdDashboardStatsDto> GetStatsAsync(DateTime? from = null, DateTime? to = null);
}
