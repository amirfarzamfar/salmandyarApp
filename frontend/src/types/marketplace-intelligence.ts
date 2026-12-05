/**
 * تایپ‌ها و DTOهای «هوش بازار» سالمندیار (فاز ۵): تطبیق هوشمند، تحلیل تقاضای جغرافیایی،
 * پیش‌بینی ظرفیت، بهینه‌سازی قیمت، تحلیل عملکرد ارائه‌دهنده و آمار گسترش.
 * نام فیلدها camelCase و مطابق DTOهای بک‌اند (MarketplaceIntelligenceDtos) هستند.
 */

/* ==================== Smart Matching & Recommendations ==================== */

export interface RecommendedProviderDto {
  providerProfileId: string;
  displayName: string;
  city?: string | null;
  verified: boolean;
  ratingAverage: number;
  ratingCount: number;
  completedBookings: number;
  score: number;
  availabilityScore: number;
  reputationScore: number;
  fitScore: number;
  priceEstimate?: number | null;
  reasons: string[];
}

export interface RecommendProvidersQueryParams {
  requestId: string;
  max?: number;
}

/* ==================== Geographic Demand ==================== */

export interface GeographicDemandAnalysisDto {
  generatedAt: string;
  totalRequests: number;
  totalBookings: number;
  cities: CityDemandDto[];
}

export interface CityDemandDto {
  city: string;
  province?: string | null;
  requestCount: number;
  bookingCount: number;
  completedBookings: number;
  averageBudget?: number | null;
  providerCount: number;
  demandSupplyRatio: number;
  topCategories: CategoryDemandDto[];
}

export interface CategoryDemandDto {
  categoryId: number;
  categoryTitle: string;
  requestCount: number;
  bookingCount: number;
  grossRevenue: number;
}

/* ==================== Capacity Forecast ==================== */

export interface CapacityForecastQueryParams {
  providerProfileId: string;
  fromDate?: string;
  days?: number;
}

export interface CapacityForecastDto {
  providerProfileId: string;
  providerDisplayName: string;
  totalAvailableSlots: number;
  totalBookedSlots: number;
  totalRemaining: number;
  utilizationPercent: number;
  days: DayCapacityDto[];
}

export interface DayCapacityDto {
  date: string;
  availableSlots: number;
  bookedSlots: number;
  remaining: number;
  utilizationPercent: number;
}

/* ==================== Price Optimization ==================== */

export interface PriceSuggestionQueryParams {
  categoryId: number;
  city?: string;
  providerProfileId?: string;
}

export interface PriceSuggestionDto {
  categoryId: number;
  categoryTitle: string;
  city?: string | null;
  sampleSize: number;
  minAmount?: number | null;
  maxAmount?: number | null;
  averageAmount?: number | null;
  medianAmount?: number | null;
  suggestedAmount?: number | null;
  suggestedMin?: number | null;
  suggestedMax?: number | null;
  note: string;
}

/* ==================== Provider Performance ==================== */

export interface ProviderPerformanceQueryParams {
  search?: string;
  city?: string;
  categoryId?: number;
  top?: number;
  sortBy?: string;
}

export interface ProviderPerformanceDto {
  providerProfileId: string;
  displayName: string;
  city?: string | null;
  verified: boolean;
  ratingAverage: number;
  ratingCount: number;
  totalBookings: number;
  completedBookings: number;
  cancelledBookings: number;
  completionRate: number;
  complaintsCount: number;
  executionReportsCount: number;
  grossRevenue: number;
  netRevenue: number;
  responseCount: number;
  score: number;
}

/* ==================== Growth / Expansion ==================== */

export interface MarketplaceGrowthStatsDto {
  generatedAt: string;
  citiesCount: number;
  activeProvidersCount: number;
  verifiedProvidersCount: number;
  categoriesCount: number;
  activeListingsCount: number;
  requestsLast30Days: number;
  bookingsLast30Days: number;
  completedBookingsLast30Days: number;
  revenueLast30Days: number;
  topCities: CityCoverageDto[];
  topCategories: CategoryCoverageDto[];
}

export interface CityCoverageDto {
  city: string;
  providersCount: number;
  listingsCount: number;
  bookingsCount: number;
}

export interface CategoryCoverageDto {
  categoryId: number;
  categoryTitle: string;
  listingsCount: number;
  requestsCount: number;
  bookingsCount: number;
}
