import api from '@/lib/axios';
import type {
  CapacityForecastDto,
  GeographicDemandAnalysisDto,
  MarketplaceGrowthStatsDto,
  PriceSuggestionDto,
  PriceSuggestionQueryParams,
  ProviderPerformanceDto,
  ProviderPerformanceQueryParams,
  RecommendProvidersQueryParams,
  RecommendedProviderDto,
} from '@/types/marketplace-intelligence';

/**
 * سرویس هوش بازار (فاز ۵): تطبیق هوشمند ارائه‌دهنده، تحلیل تقاضای جغرافیایی،
 * پیش‌بینی ظرفیت، بهینه‌سازی قیمت، تحلیل عملکرد و آمار گسترش.
 * مسیرها نسبت به baseURL (که `/api` را پیشوند می‌کند) نوشته شده‌اند.
 */
export const marketplaceIntelligenceService = {
  /* ---------- Seeker / Provider ---------- */
  recommendProviders: async (params: RecommendProvidersQueryParams) => {
    const response = await api.get<RecommendedProviderDto[]>('/marketplace/intelligence/recommend', { params });
    return response.data;
  },
  getPriceSuggestion: async (params: PriceSuggestionQueryParams) => {
    const response = await api.get<PriceSuggestionDto>('/marketplace/intelligence/price-suggestion', { params });
    return response.data;
  },
  getCapacityForecast: async (providerProfileId: string, days = 14, fromDate?: string) => {
    const response = await api.get<CapacityForecastDto>(
      `/marketplace/intelligence/capacity-forecast/${providerProfileId}`,
      { params: { days, fromDate } },
    );
    return response.data;
  },

  /* ---------- Admin ---------- */
  adminGetGeographicDemand: async () => {
    const response = await api.get<GeographicDemandAnalysisDto>('/admin/marketplace/intelligence/geographic-demand');
    return response.data;
  },
  adminGetProviderPerformance: async (params: ProviderPerformanceQueryParams = {}) => {
    const response = await api.get<ProviderPerformanceDto[]>(
      '/admin/marketplace/intelligence/provider-performance',
      { params },
    );
    return response.data;
  },
  adminGetGrowthStats: async () => {
    const response = await api.get<MarketplaceGrowthStatsDto>('/admin/marketplace/intelligence/growth-stats');
    return response.data;
  },
  adminGetPriceSuggestion: async (params: PriceSuggestionQueryParams) => {
    const response = await api.get<PriceSuggestionDto>('/admin/marketplace/intelligence/price-suggestion', {
      params,
    });
    return response.data;
  },
  adminGetCapacityForecast: async (providerProfileId: string, days = 14, fromDate?: string) => {
    const response = await api.get<CapacityForecastDto>(
      `/admin/marketplace/intelligence/capacity-forecast/${providerProfileId}`,
      { params: { days, fromDate } },
    );
    return response.data;
  },
};
