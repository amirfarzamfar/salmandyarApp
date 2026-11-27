using Salmandyar.Application.DTOs.Ads;

namespace Salmandyar.Application.Services.Ads;

public interface IAdBaleSettingsService
{
    Task<AdBaleSettingsDto> GetAsync();
    Task<AdBaleSettingsDto> UpdateAsync(UpdateAdBaleSettingsDto dto);
    Task<AdBaleTestResultDto> TestConnectionAsync();

    /// <summary>کشف شناسه عددی گروه‌ها/کانال‌های بله (شامل کانال‌های خصوصی بدون یوزرنیم).</summary>
    Task<AdBaleDiscoverChatsResultDto> DiscoverChatsAsync();

    /// <summary>ارسال پیام آزمایشی به مقاصد فعال (کانال/گروه) و گزارش نتیجه هر مقصد.</summary>
    Task<AdBaleTestSendResultDto> SendTestAsync(SendAdBaleTestMessageDto dto);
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
