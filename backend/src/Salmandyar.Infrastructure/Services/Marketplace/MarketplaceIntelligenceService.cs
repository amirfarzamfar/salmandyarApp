using Microsoft.EntityFrameworkCore;
using Salmandyar.Application.DTOs.Marketplace;
using Salmandyar.Application.Services.Marketplace;
using Salmandyar.Domain.Enums;
using Salmandyar.Infrastructure.Persistence;

namespace Salmandyar.Infrastructure.Services.Marketplace;

/// <summary>
/// پیاده‌سازی موتور هوشمند بازار (فاز ۵): تطبیق هوشمند، تحلیل تقاضا، پیش‌بینی ظرفیت،
/// بهینه‌سازی قیمت، تحلیل عملکرد و آمار گسترش. همهٔ محاسبات بر داده‌های واقعی انجام می‌شود.
/// </summary>
public class MarketplaceIntelligenceService : IMarketplaceIntelligenceService
{
    private readonly ApplicationDbContext _context;

    public MarketplaceIntelligenceService(ApplicationDbContext context)
    {
        _context = context;
    }

    // ==================== Smart Matching ====================

    public async Task<List<RecommendedProviderDto>> RecommendProvidersForRequestAsync(RecommendProvidersQueryDto query)
    {
        var request = await _context.MarketplaceServiceRequests.AsNoTracking()
            .FirstOrDefaultAsync(r => r.Id == query.RequestId)
            ?? throw new KeyNotFoundException("درخواست خدمت یافت نشد.");

        // ارائه‌دهندگانی که خدمت منتشرشده در همان دسته دارند.
        var categoryProviderIds = await _context.ServiceListings.AsNoTracking()
            .Where(l => !l.IsDeleted && l.Status == ServiceListingStatus.Published && l.CategoryId == request.CategoryId)
            .Select(l => l.ProviderProfileId)
            .Distinct()
            .ToListAsync();

        var providerQuery = _context.MarketplaceProviderProfiles.AsNoTracking()
            .Where(p => p.Status == MarketplaceProviderStatus.Verified || p.Status == MarketplaceProviderStatus.PendingReview);

        if (categoryProviderIds.Count > 0)
        {
            providerQuery = providerQuery.Where(p => categoryProviderIds.Contains(p.Id));
        }

        var providers = await providerQuery.Take(200).ToListAsync();
        if (providers.Count == 0) return new List<RecommendedProviderDto>();

        var providerIds = providers.Select(p => p.Id).ToList();

        // قیمت پایهٔ خدمات همان دسته به تفکیک ارائه‌دهنده.
        var listingPrices = await _context.ServiceListings.AsNoTracking()
            .Where(l => !l.IsDeleted && l.Status == ServiceListingStatus.Published
                && l.CategoryId == request.CategoryId && providerIds.Contains(l.ProviderProfileId))
            .Select(l => new { l.ProviderProfileId, l.BaseAmount })
            .ToListAsync();

        var availabilityProviderIds = (await _context.MarketplaceProviderAvailabilities.AsNoTracking()
            .Where(a => a.IsActive && providerIds.Contains(a.ProviderProfileId))
            .Select(a => a.ProviderProfileId)
            .Distinct()
            .ToListAsync()).ToHashSet();

        var timeOffProviderIds = new HashSet<Guid>();
        if (request.PreferredStartAt.HasValue)
        {
            var preferred = request.PreferredStartAt.Value;
            timeOffProviderIds = (await _context.MarketplaceProviderTimeOffs.AsNoTracking()
                .Where(t => providerIds.Contains(t.ProviderProfileId) && t.StartAt <= preferred && t.EndAt >= preferred)
                .Select(t => t.ProviderProfileId)
                .Distinct()
                .ToListAsync()).ToHashSet();
        }

        var results = new List<RecommendedProviderDto>();

        foreach (var provider in providers)
        {
            var reasons = new List<string>();
            var fit = 0;
            var reputation = 0;
            var availability = 0;

            if (categoryProviderIds.Contains(provider.Id))
            {
                fit += 40;
                reasons.Add("خدمت منتشرشده در همین دسته");
            }

            if (!string.IsNullOrWhiteSpace(request.City) &&
                !string.IsNullOrWhiteSpace(provider.City) &&
                string.Equals(request.City, provider.City, StringComparison.Ordinal))
            {
                fit += 20;
                reasons.Add("هم‌شهری با متقاضی");
            }

            var providerPrice = listingPrices
                .Where(l => l.ProviderProfileId == provider.Id && l.BaseAmount.HasValue)
                .Select(l => l.BaseAmount!.Value)
                .DefaultIfEmpty(0)
                .Min();

            if (providerPrice > 0 && request.BudgetAmount.HasValue)
            {
                if (providerPrice <= request.BudgetAmount.Value)
                {
                    fit += 15;
                    reasons.Add("در محدودهٔ بودجهٔ متقاضی");
                }
                else
                {
                    fit -= 10;
                    reasons.Add("بیش از بودجهٔ اعلام‌شده");
                }
            }

            if (provider.Status == MarketplaceProviderStatus.Verified)
            {
                reputation += 10;
                reasons.Add("ارائه‌دهندهٔ تأییدشده");
            }

            if (provider.RatingAverage > 0)
            {
                var ratingBonus = (int)Math.Round(provider.RatingAverage / 100.0 * 25);
                reputation += ratingBonus;
                if (ratingBonus > 5) reasons.Add("امتیاز بالای کاربران");
            }

            if (provider.CompletedBookingsCount > 0)
            {
                reputation += Math.Min(15, provider.CompletedBookingsCount / 2);
                reasons.Add("سابقهٔ خدمات تکمیل‌شده");
            }

            if (availabilityProviderIds.Contains(provider.Id))
            {
                availability += 20;
                reasons.Add("دارای تقویم کاری فعال");
            }

            if (timeOffProviderIds.Contains(provider.Id))
            {
                availability -= 40;
                reasons.Add("در زمان درخواستی مرخصی دارد");
            }

            var total = fit + reputation + availability;
            if (total <= 0) continue;

            results.Add(new RecommendedProviderDto
            {
                ProviderProfileId = provider.Id,
                DisplayName = provider.DisplayName,
                City = provider.City,
                Verified = provider.Status == MarketplaceProviderStatus.Verified,
                RatingAverage = provider.RatingAverage,
                RatingCount = provider.RatingCount,
                CompletedBookings = provider.CompletedBookingsCount,
                Score = total,
                FitScore = fit,
                ReputationScore = reputation,
                AvailabilityScore = availability,
                PriceEstimate = providerPrice > 0 ? providerPrice : null,
                Reasons = reasons
            });
        }

        var max = query.Max is < 1 or > 50 ? 10 : query.Max;
        return results
            .OrderByDescending(r => r.Score)
            .ThenByDescending(r => r.RatingAverage)
            .Take(max)
            .ToList();
    }

    // ==================== Geographic Demand ====================

    public async Task<GeographicDemandAnalysisDto> GetGeographicDemandAsync()
    {
        var requests = await _context.MarketplaceServiceRequests.AsNoTracking()
            .Where(r => !r.IsDeleted && r.City != null && r.City != "")
            .Select(r => new { r.City, r.Province, r.CategoryId, r.BudgetAmount })
            .ToListAsync();

        var bookings = await _context.MarketplaceBookings.AsNoTracking()
            .Where(b => !b.IsDeleted && b.City != null && b.City != "")
            .Select(b => new { b.City, b.Status, b.CategoryId, b.AgreedAmount })
            .ToListAsync();

        var providers = await _context.MarketplaceProviderProfiles.AsNoTracking()
            .Where(p => p.City != null && p.City != "")
            .Select(p => new { p.City })
            .ToListAsync();

        var categoryTitles = await _context.MarketplaceCategories.AsNoTracking()
            .Select(c => new { c.Id, c.Title })
            .ToDictionaryAsync(c => c.Id, c => c.Title);

        var cities = requests.Select(r => r.City!)
            .Concat(bookings.Select(b => b.City!))
            .Where(c => !string.IsNullOrWhiteSpace(c))
            .Distinct()
            .ToList();

        var cityList = new List<CityDemandDto>();
        foreach (var city in cities)
        {
            var cityRequests = requests.Where(r => string.Equals(r.City, city, StringComparison.Ordinal)).ToList();
            var cityBookings = bookings.Where(b => string.Equals(b.City, city, StringComparison.Ordinal)).ToList();
            var providerCount = providers.Count(p => string.Equals(p.City, city, StringComparison.Ordinal));

            var topCategories = cityRequests.Select(r => r.CategoryId)
                .Concat(cityBookings.Select(b => b.CategoryId))
                .Distinct()
                .Select(cid => new CategoryDemandDto
                {
                    CategoryId = cid,
                    CategoryTitle = categoryTitles.TryGetValue(cid, out var t) ? t : string.Empty,
                    RequestCount = cityRequests.Count(r => r.CategoryId == cid),
                    BookingCount = cityBookings.Count(b => b.CategoryId == cid),
                    GrossRevenue = cityBookings.Where(b => b.CategoryId == cid && b.AgreedAmount.HasValue).Sum(b => b.AgreedAmount!.Value)
                })
                .OrderByDescending(c => c.RequestCount + c.BookingCount)
                .Take(3)
                .ToList();

            cityList.Add(new CityDemandDto
            {
                City = city,
                Province = cityRequests.Select(r => r.Province).FirstOrDefault(p => !string.IsNullOrWhiteSpace(p)),
                RequestCount = cityRequests.Count,
                BookingCount = cityBookings.Count,
                CompletedBookings = cityBookings.Count(b => b.Status == MarketplaceBookingStatus.Completed),
                AverageBudget = cityRequests.Where(r => r.BudgetAmount.HasValue).Select(r => r.BudgetAmount!.Value).DefaultIfEmpty(0).Average(),
                ProviderCount = providerCount,
                DemandSupplyRatio = providerCount == 0
                    ? cityRequests.Count
                    : Math.Round((decimal)cityRequests.Count / providerCount, 2),
                TopCategories = topCategories
            });
        }

        return new GeographicDemandAnalysisDto
        {
            GeneratedAt = DateTime.UtcNow,
            TotalRequests = requests.Count,
            TotalBookings = bookings.Count,
            Cities = cityList.OrderByDescending(c => c.RequestCount + c.BookingCount).ToList()
        };
    }

    // ==================== Capacity Forecast ====================

    public async Task<CapacityForecastDto> GetCapacityForecastAsync(CapacityForecastQueryDto query)
    {
        var provider = await _context.MarketplaceProviderProfiles.AsNoTracking()
            .FirstOrDefaultAsync(p => p.Id == query.ProviderProfileId)
            ?? throw new KeyNotFoundException("ارائه‌دهنده یافت نشد.");

        var from = (query.FromDate?.Date ?? DateTime.UtcNow.Date);
        var days = query.Days is < 1 or > 90 ? 14 : query.Days;
        var to = from.AddDays(days);

        var availability = await _context.MarketplaceProviderAvailabilities.AsNoTracking()
            .Where(a => a.ProviderProfileId == provider.Id && a.IsActive)
            .ToListAsync();

        var timeOffs = await _context.MarketplaceProviderTimeOffs.AsNoTracking()
            .Where(t => t.ProviderProfileId == provider.Id && t.StartAt < to && t.EndAt > from)
            .ToListAsync();

        var bookings = await _context.MarketplaceBookings.AsNoTracking()
            .Where(b => !b.IsDeleted && b.ProviderProfileId == provider.Id
                && b.ScheduledStartAt != null && b.ScheduledStartAt >= from && b.ScheduledStartAt < to
                && b.Status != MarketplaceBookingStatus.Cancelled && b.Status != MarketplaceBookingStatus.NoShow)
            .Select(b => new { ScheduledAt = b.ScheduledStartAt!.Value, b.DurationMinutes })
            .ToListAsync();

        var dayList = new List<DayCapacityDto>();
        var totalAvailable = 0;
        var totalBooked = 0;

        for (var i = 0; i < days; i++)
        {
            var date = from.AddDays(i);
            var weekDay = (MarketplaceWeekDay)(((int)date.DayOfWeek + 1) % 7); // شنبه=0

            var dayTimeOff = timeOffs.Any(t => t.StartAt.Date <= date && t.EndAt.Date >= date);
            var daySlots = dayTimeOff
                ? new List<Salmandyar.Domain.Entities.Marketplace.ProviderAvailability>()
                : availability.Where(a => a.WeekDay == weekDay).ToList();

            var available = daySlots.Sum(s => Math.Max(0, s.Capacity));
            var booked = bookings.Count(b => b.ScheduledAt.Date == date);
            var remaining = Math.Max(0, available - booked);

            totalAvailable += available;
            totalBooked += booked;

            dayList.Add(new DayCapacityDto
            {
                Date = date,
                AvailableSlots = available,
                BookedSlots = booked,
                Remaining = remaining,
                UtilizationPercent = available > 0 ? Math.Round((decimal)booked / available * 100m, 2) : 0
            });
        }

        return new CapacityForecastDto
        {
            ProviderProfileId = provider.Id,
            ProviderDisplayName = provider.DisplayName,
            TotalAvailableSlots = totalAvailable,
            TotalBookedSlots = totalBooked,
            TotalRemaining = Math.Max(0, totalAvailable - totalBooked),
            UtilizationPercent = totalAvailable > 0 ? Math.Round((decimal)totalBooked / totalAvailable * 100m, 2) : 0,
            Days = dayList
        };
    }

    // ==================== Price Optimization ====================

    public async Task<PriceSuggestionDto> GetPriceSuggestionAsync(PriceSuggestionQueryDto query)
    {
        var category = await _context.MarketplaceCategories.AsNoTracking()
            .FirstOrDefaultAsync(c => c.Id == query.CategoryId)
            ?? throw new KeyNotFoundException("دستهٔ خدمت یافت نشد.");

        var bookingAmounts = await _context.MarketplaceBookings.AsNoTracking()
            .Where(b => !b.IsDeleted && b.CategoryId == query.CategoryId
                && b.AgreedAmount != null && b.AgreedAmount > 0
                && (query.City == null || b.City == query.City))
            .Select(b => b.AgreedAmount!.Value)
            .ToListAsync();

        var listingAmounts = await _context.ServiceListings.AsNoTracking()
            .Where(l => !l.IsDeleted && l.Status == ServiceListingStatus.Published
                && l.CategoryId == query.CategoryId && l.BaseAmount != null && l.BaseAmount > 0
                && (query.City == null || l.ProviderProfile.City == query.City))
            .Select(l => l.BaseAmount!.Value)
            .ToListAsync();

        var samples = bookingAmounts.Count > 0 ? bookingAmounts : listingAmounts;
        var source = bookingAmounts.Count > 0 ? "رزروهای قطعی" : "قیمت خدمات منتشرشده";

        if (samples.Count == 0)
        {
            return new PriceSuggestionDto
            {
                CategoryId = category.Id,
                CategoryTitle = category.Title,
                City = query.City,
                SampleSize = 0,
                Note = "دادهٔ کافی برای پیشنهاد قیمت در این دسته ثبت نشده است."
            };
        }

        var ordered = samples.OrderBy(x => x).ToList();
        var avg = Math.Round(ordered.Average(), 2);
        var median = ComputeMedian(ordered);

        return new PriceSuggestionDto
        {
            CategoryId = category.Id,
            CategoryTitle = category.Title,
            City = query.City,
            SampleSize = samples.Count,
            MinAmount = ordered.First(),
            MaxAmount = ordered.Last(),
            AverageAmount = avg,
            MedianAmount = median,
            SuggestedAmount = median,
            SuggestedMin = Math.Round(median * 0.85m, 2),
            SuggestedMax = Math.Round(median * 1.15m, 2),
            Note = $"بر پایهٔ {samples.Count} نمونه از {source}."
        };
    }

    // ==================== Provider Performance ====================

    public async Task<List<ProviderPerformanceDto>> GetProviderPerformanceAsync(ProviderPerformanceQueryDto query)
    {
        var providersQuery = _context.MarketplaceProviderProfiles.AsNoTracking().AsQueryable();
        if (!string.IsNullOrWhiteSpace(query.City)) providersQuery = providersQuery.Where(p => p.City == query.City);
        if (!string.IsNullOrWhiteSpace(query.Search)) providersQuery = providersQuery.Where(p => p.DisplayName.Contains(query.Search.Trim()));
        if (query.CategoryId.HasValue)
        {
            var ids = await _context.ServiceListings.AsNoTracking()
                .Where(l => !l.IsDeleted && l.CategoryId == query.CategoryId.Value)
                .Select(l => l.ProviderProfileId).Distinct().ToListAsync();
            providersQuery = providersQuery.Where(p => ids.Contains(p.Id));
        }

        var providers = await providersQuery.Take(query.Top is < 1 or > 500 ? 200 : query.Top).ToListAsync();
        if (providers.Count == 0) return new List<ProviderPerformanceDto>();

        var providerIds = providers.Select(p => p.Id).ToList();

        var bookingAgg = await _context.MarketplaceBookings.AsNoTracking()
            .Where(b => !b.IsDeleted && providerIds.Contains(b.ProviderProfileId))
            .GroupBy(b => b.ProviderProfileId)
            .Select(g => new
            {
                ProviderProfileId = g.Key,
                Total = g.Count(),
                Completed = g.Count(b => b.Status == MarketplaceBookingStatus.Completed),
                Cancelled = g.Count(b => b.Status == MarketplaceBookingStatus.Cancelled || b.Status == MarketplaceBookingStatus.NoShow)
            })
            .ToListAsync();

        var complaintAgg = await _context.MarketplaceComplaints.AsNoTracking()
            .Where(c => c.AgainstProviderProfileId != null && providerIds.Contains(c.AgainstProviderProfileId!.Value))
            .GroupBy(c => c.AgainstProviderProfileId!.Value)
            .Select(g => new { ProviderProfileId = g.Key, Count = g.Count() })
            .ToListAsync();

        var reportAgg = await _context.MarketplaceExecutionReports.AsNoTracking()
            .Where(r => providerIds.Contains(r.Booking.ProviderProfileId))
            .GroupBy(r => r.Booking.ProviderProfileId)
            .Select(g => new { ProviderProfileId = g.Key, Count = g.Count() })
            .ToListAsync();

        var paymentAgg = await _context.MarketplacePayments.AsNoTracking()
            .Where(p => providerIds.Contains(p.ProviderProfileId)
                && (p.Status == MarketplacePaymentStatus.Paid || p.Status == MarketplacePaymentStatus.PartiallyRefunded))
            .GroupBy(p => p.ProviderProfileId)
            .Select(g => new
            {
                ProviderProfileId = g.Key,
                Gross = g.Sum(x => x.Amount),
                Net = g.Sum(x => x.NetProviderAmount)
            })
            .ToListAsync();

        var list = new List<ProviderPerformanceDto>();
        foreach (var p in providers)
        {
            var b = bookingAgg.FirstOrDefault(x => x.ProviderProfileId == p.Id);
            var total = b?.Total ?? 0;
            var completed = b?.Completed ?? 0;
            var cancelled = b?.Cancelled ?? 0;
            var complaints = complaintAgg.FirstOrDefault(x => x.ProviderProfileId == p.Id)?.Count ?? 0;
            var reports = reportAgg.FirstOrDefault(x => x.ProviderProfileId == p.Id)?.Count ?? 0;
            var gross = paymentAgg.FirstOrDefault(x => x.ProviderProfileId == p.Id)?.Gross ?? 0;
            var net = paymentAgg.FirstOrDefault(x => x.ProviderProfileId == p.Id)?.Net ?? 0;
            var completionRate = total > 0 ? Math.Round((decimal)completed / total * 100m, 2) : 0;

            var ratingScore = (int)Math.Round(p.RatingAverage / 100.0 * 40);
            var completionScore = (int)Math.Round(completionRate / 100m * 30m);
            var volumeScore = Math.Min(15, completed / 2);
            var penalty = complaints * 5 + cancelled * 2;
            var score = Math.Max(0, ratingScore + completionScore + volumeScore + (p.Status == MarketplaceProviderStatus.Verified ? 10 : 0) - penalty);

            list.Add(new ProviderPerformanceDto
            {
                ProviderProfileId = p.Id,
                DisplayName = p.DisplayName,
                City = p.City,
                Verified = p.Status == MarketplaceProviderStatus.Verified,
                RatingAverage = p.RatingAverage,
                RatingCount = p.RatingCount,
                TotalBookings = total,
                CompletedBookings = completed,
                CancelledBookings = cancelled,
                CompletionRate = completionRate,
                ComplaintsCount = complaints,
                ExecutionReportsCount = reports,
                GrossRevenue = gross,
                NetRevenue = net,
                ResponseCount = p.CompletedBookingsCount,
                Score = score
            });
        }

        return query.SortBy?.ToLowerInvariant() switch
        {
            "revenue" => list.OrderByDescending(x => x.GrossRevenue).ToList(),
            "rating" => list.OrderByDescending(x => x.RatingAverage).ThenByDescending(x => x.RatingCount).ToList(),
            "bookings" => list.OrderByDescending(x => x.CompletedBookings).ToList(),
            _ => list.OrderByDescending(x => x.Score).ThenByDescending(x => x.RatingAverage).ToList()
        };
    }

    // ==================== Growth / Expansion ====================

    public async Task<MarketplaceGrowthStatsDto> GetGrowthStatsAsync()
    {
        var since = DateTime.UtcNow.AddDays(-30);

        var providers = await _context.MarketplaceProviderProfiles.AsNoTracking()
            .Select(p => new { p.Id, p.City, p.Status })
            .ToListAsync();

        var cities = providers.Select(p => p.City).Where(c => !string.IsNullOrWhiteSpace(c)).Distinct().Count();

        var categoriesCount = await _context.MarketplaceCategories.AsNoTracking().CountAsync(c => c.IsActive);
        var activeListings = await _context.ServiceListings.AsNoTracking()
            .CountAsync(l => !l.IsDeleted && l.Status == ServiceListingStatus.Published);

        var requests30 = await _context.MarketplaceServiceRequests.AsNoTracking()
            .CountAsync(r => !r.IsDeleted && r.CreatedAt >= since);

        var bookings30 = await _context.MarketplaceBookings.AsNoTracking()
            .Where(b => !b.IsDeleted && b.CreatedAt >= since)
            .Select(b => b.Status)
            .ToListAsync();

        var revenue30 = await _context.MarketplacePayments.AsNoTracking()
            .Where(p => p.PaidAt != null && p.PaidAt >= since
                && (p.Status == MarketplacePaymentStatus.Paid || p.Status == MarketplacePaymentStatus.PartiallyRefunded))
            .SumAsync(p => (decimal?)p.Amount) ?? 0m;

        var bookingsByCity = await _context.MarketplaceBookings.AsNoTracking()
            .Where(b => !b.IsDeleted && b.City != null)
            .GroupBy(b => b.City!)
            .Select(g => new { City = g.Key, Count = g.Count() })
            .OrderByDescending(x => x.Count)
            .Take(10)
            .ToListAsync();

        var listingsByCity = await _context.ServiceListings.AsNoTracking()
            .Where(l => !l.IsDeleted && l.Status == ServiceListingStatus.Published && l.ProviderProfile.City != null)
            .GroupBy(l => l.ProviderProfile.City!)
            .Select(g => new { City = g.Key, Count = g.Count() })
            .ToListAsync();

        var topCities = bookingsByCity
            .GroupBy(x => x.City)
            .Select(g => new CityCoverageDto
            {
                City = g.Key,
                ProvidersCount = providers.Count(p => string.Equals(p.City, g.Key, StringComparison.Ordinal)),
                ListingsCount = listingsByCity.FirstOrDefault(x => x.City == g.Key)?.Count ?? 0,
                BookingsCount = g.Sum(x => x.Count)
            })
            .ToList();

        var listingsByCategory = await _context.ServiceListings.AsNoTracking()
            .Where(l => !l.IsDeleted && l.Status == ServiceListingStatus.Published)
            .GroupBy(l => l.CategoryId)
            .Select(g => new { CategoryId = g.Key, Count = g.Count() })
            .ToListAsync();

        var requestsByCategory = await _context.MarketplaceServiceRequests.AsNoTracking()
            .Where(r => !r.IsDeleted)
            .GroupBy(r => r.CategoryId)
            .Select(g => new { CategoryId = g.Key, Count = g.Count() })
            .ToListAsync();

        var bookingsByCategory = await _context.MarketplaceBookings.AsNoTracking()
            .Where(b => !b.IsDeleted)
            .GroupBy(b => b.CategoryId)
            .Select(g => new { CategoryId = g.Key, Count = g.Count() })
            .ToListAsync();

        var categoryTitles = await _context.MarketplaceCategories.AsNoTracking()
            .Select(c => new { c.Id, c.Title })
            .ToDictionaryAsync(c => c.Id, c => c.Title);

        var topCategories = listingsByCategory
            .Select(x => new CategoryCoverageDto
            {
                CategoryId = x.CategoryId,
                CategoryTitle = categoryTitles.TryGetValue(x.CategoryId, out var t) ? t : string.Empty,
                ListingsCount = x.Count,
                RequestsCount = requestsByCategory.FirstOrDefault(r => r.CategoryId == x.CategoryId)?.Count ?? 0,
                BookingsCount = bookingsByCategory.FirstOrDefault(b => b.CategoryId == x.CategoryId)?.Count ?? 0
            })
            .OrderByDescending(c => c.BookingsCount + c.RequestsCount)
            .Take(10)
            .ToList();

        return new MarketplaceGrowthStatsDto
        {
            GeneratedAt = DateTime.UtcNow,
            CitiesCount = cities,
            ActiveProvidersCount = providers.Count(p => p.Status == MarketplaceProviderStatus.Verified || p.Status == MarketplaceProviderStatus.PendingReview),
            VerifiedProvidersCount = providers.Count(p => p.Status == MarketplaceProviderStatus.Verified),
            CategoriesCount = categoriesCount,
            ActiveListingsCount = activeListings,
            RequestsLast30Days = requests30,
            BookingsLast30Days = bookings30.Count,
            CompletedBookingsLast30Days = bookings30.Count(s => s == MarketplaceBookingStatus.Completed),
            RevenueLast30Days = revenue30,
            TopCities = topCities,
            TopCategories = topCategories
        };
    }

    private static decimal ComputeMedian(List<decimal> ordered)
    {
        if (ordered.Count == 0) return 0;
        var mid = ordered.Count / 2;
        return ordered.Count % 2 == 0
            ? Math.Round((ordered[mid - 1] + ordered[mid]) / 2m, 2)
            : Math.Round(ordered[mid], 2);
    }
}
