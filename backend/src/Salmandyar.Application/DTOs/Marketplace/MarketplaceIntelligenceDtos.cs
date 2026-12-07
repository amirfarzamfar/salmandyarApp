using System.ComponentModel.DataAnnotations;

namespace Salmandyar.Application.DTOs.Marketplace;

// ==================== Smart Matching & Recommendations (فاز ۵) ====================

/// <summary>پیشنهاد هوشمند ارائه‌دهنده برای یک درخواست خدمت.</summary>
public class RecommendedProviderDto
{
    public Guid ProviderProfileId { get; set; }
    public string DisplayName { get; set; } = string.Empty;
    public string? City { get; set; }
    public bool Verified { get; set; }
    public int RatingAverage { get; set; }
    public int RatingCount { get; set; }
    public int CompletedBookings { get; set; }
    public int Score { get; set; }
    public int AvailabilityScore { get; set; }
    public int ReputationScore { get; set; }
    public int FitScore { get; set; }
    public decimal? PriceEstimate { get; set; }
    public List<string> Reasons { get; set; } = new();
}

public class RecommendProvidersQueryDto
{
    public Guid RequestId { get; set; }

    [Range(1, 50)]
    public int Max { get; set; } = 10;
}

// ==================== Geographic Demand (تحلیل تقاضای جغرافیایی) ====================

public class GeographicDemandAnalysisDto
{
    public DateTime GeneratedAt { get; set; }
    public int TotalRequests { get; set; }
    public int TotalBookings { get; set; }
    public List<CityDemandDto> Cities { get; set; } = new();
}

public class CityDemandDto
{
    public string City { get; set; } = string.Empty;
    public string? Province { get; set; }
    public int RequestCount { get; set; }
    public int BookingCount { get; set; }
    public int CompletedBookings { get; set; }
    public decimal? AverageBudget { get; set; }
    public int ProviderCount { get; set; }
    /// <summary>نسبت تقاضا به عرضه؛ عدد بزرگ‌تر یعنی کمبود ارائه‌دهنده.</summary>
    public decimal DemandSupplyRatio { get; set; }
    public List<CategoryDemandDto> TopCategories { get; set; } = new();
}

public class CategoryDemandDto
{
    public int CategoryId { get; set; }
    public string CategoryTitle { get; set; } = string.Empty;
    public int RequestCount { get; set; }
    public int BookingCount { get; set; }
    public decimal GrossRevenue { get; set; }
}

// ==================== Capacity Forecast (پیش‌بینی ظرفیت) ====================

public class CapacityForecastQueryDto
{
    public Guid ProviderProfileId { get; set; }
    public DateTime? FromDate { get; set; }

    [Range(1, 90)]
    public int Days { get; set; } = 14;
}

public class CapacityForecastDto
{
    public Guid ProviderProfileId { get; set; }
    public string ProviderDisplayName { get; set; } = string.Empty;
    public int TotalAvailableSlots { get; set; }
    public int TotalBookedSlots { get; set; }
    public int TotalRemaining { get; set; }
    public decimal UtilizationPercent { get; set; }
    public List<DayCapacityDto> Days { get; set; } = new();
}

public class DayCapacityDto
{
    public DateTime Date { get; set; }
    public int AvailableSlots { get; set; }
    public int BookedSlots { get; set; }
    public int Remaining { get; set; }
    public decimal UtilizationPercent { get; set; }
}

// ==================== Price Optimization (بهینه‌سازی قیمت) ====================

public class PriceSuggestionQueryDto
{
    public int CategoryId { get; set; }
    public string? City { get; set; }
    public Guid? ProviderProfileId { get; set; }
}

public class PriceSuggestionDto
{
    public int CategoryId { get; set; }
    public string CategoryTitle { get; set; } = string.Empty;
    public string? City { get; set; }
    public int SampleSize { get; set; }
    public decimal? MinAmount { get; set; }
    public decimal? MaxAmount { get; set; }
    public decimal? AverageAmount { get; set; }
    public decimal? MedianAmount { get; set; }
    public decimal? SuggestedAmount { get; set; }
    public decimal? SuggestedMin { get; set; }
    public decimal? SuggestedMax { get; set; }
    public string Note { get; set; } = string.Empty;
}

// ==================== Provider Performance (تحلیل عملکرد) ====================

public class ProviderPerformanceQueryDto
{
    public string? Search { get; set; }
    public string? City { get; set; }
    public int? CategoryId { get; set; }
    public int Top { get; set; } = 50;
    public string SortBy { get; set; } = "score";
}

public class ProviderPerformanceDto
{
    public Guid ProviderProfileId { get; set; }
    public string DisplayName { get; set; } = string.Empty;
    public string? City { get; set; }
    public bool Verified { get; set; }
    public int RatingAverage { get; set; }
    public int RatingCount { get; set; }
    public int TotalBookings { get; set; }
    public int CompletedBookings { get; set; }
    public int CancelledBookings { get; set; }
    public decimal CompletionRate { get; set; }
    public int ComplaintsCount { get; set; }
    public int ExecutionReportsCount { get; set; }
    public decimal GrossRevenue { get; set; }
    public decimal NetRevenue { get; set; }
    public int ResponseCount { get; set; }
    public int Score { get; set; }
}

// ==================== Marketplace Growth / Expansion (گسترش) ====================

public class MarketplaceGrowthStatsDto
{
    public DateTime GeneratedAt { get; set; }
    public int CitiesCount { get; set; }
    public int ActiveProvidersCount { get; set; }
    public int VerifiedProvidersCount { get; set; }
    public int CategoriesCount { get; set; }
    public int ActiveListingsCount { get; set; }
    public int RequestsLast30Days { get; set; }
    public int BookingsLast30Days { get; set; }
    public int CompletedBookingsLast30Days { get; set; }
    public decimal RevenueLast30Days { get; set; }
    public List<CityCoverageDto> TopCities { get; set; } = new();
    public List<CategoryCoverageDto> TopCategories { get; set; } = new();
}

public class CityCoverageDto
{
    public string City { get; set; } = string.Empty;
    public int ProvidersCount { get; set; }
    public int ListingsCount { get; set; }
    public int BookingsCount { get; set; }
}

public class CategoryCoverageDto
{
    public int CategoryId { get; set; }
    public string CategoryTitle { get; set; } = string.Empty;
    public int ListingsCount { get; set; }
    public int RequestsCount { get; set; }
    public int BookingsCount { get; set; }
}
