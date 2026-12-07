using Salmandyar.Application.DTOs.Marketplace;

namespace Salmandyar.Application.Services.Marketplace;

/// <summary>
/// موتور هوشمند و تحلیلی بازار (فاز ۵): تطبیق هوشمند، پیشنهاد خودکار ارائه‌دهنده،
/// تحلیل تقاضای جغرافیایی، پیش‌بینی ظرفیت، بهینه‌سازی قیمت، تحلیل عملکرد و آمار گسترش.
/// همهٔ خروجی‌ها از داده‌های واقعی رزرو/درخواست/ارائه‌دهنده محاسبه می‌شوند.
/// </summary>
public interface IMarketplaceIntelligenceService
{
    Task<List<RecommendedProviderDto>> RecommendProvidersForRequestAsync(RecommendProvidersQueryDto query);
    Task<GeographicDemandAnalysisDto> GetGeographicDemandAsync();
    Task<CapacityForecastDto> GetCapacityForecastAsync(CapacityForecastQueryDto query);
    Task<PriceSuggestionDto> GetPriceSuggestionAsync(PriceSuggestionQueryDto query);
    Task<List<ProviderPerformanceDto>> GetProviderPerformanceAsync(ProviderPerformanceQueryDto query);
    Task<MarketplaceGrowthStatsDto> GetGrowthStatsAsync();
}
