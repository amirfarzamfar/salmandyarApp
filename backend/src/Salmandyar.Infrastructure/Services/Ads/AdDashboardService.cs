using Microsoft.EntityFrameworkCore;
using Salmandyar.Application.DTOs.Ads;
using Salmandyar.Application.Services.Ads;
using Salmandyar.Domain.Enums;
using Salmandyar.Infrastructure.Persistence;

namespace Salmandyar.Infrastructure.Services.Ads;

/// <summary>داشبورد آماری ماژول نیازمندی‌ها.</summary>
public class AdDashboardService : IAdDashboardService
{
    private readonly ApplicationDbContext _context;

    public AdDashboardService(ApplicationDbContext context)
    {
        _context = context;
    }

    public async Task<AdDashboardStatsDto> GetStatsAsync(DateTime? from = null, DateTime? to = null)
    {
        var now = DateTime.UtcNow;
        var todayStart = now.Date;
        var weekStart = todayStart.AddDays(-6);
        var trendStart = todayStart.AddDays(-13);

        var listings = _context.AdListings.AsNoTracking().Where(l => !l.IsDeleted);

        var stats = new AdDashboardStatsDto
        {
            TotalListings = await listings.CountAsync(),
            DraftCount = await listings.CountAsync(l => l.Status == AdStatus.Draft),
            PendingApprovalCount = await listings.CountAsync(l => l.Status == AdStatus.PendingApproval),
            ApprovedCount = await listings.CountAsync(l => l.Status == AdStatus.Approved),
            PublishedCount = await listings.CountAsync(l => l.Status == AdStatus.Published),
            RejectedCount = await listings.CountAsync(l => l.Status == AdStatus.Rejected),
            ExpiredCount = await listings.CountAsync(l => l.Status == AdStatus.Expired),
            ArchivedCount = await listings.CountAsync(l => l.Status == AdStatus.Archived),
            TotalViews = await listings.SumAsync(l => (int?)l.ViewCount) ?? 0,
            TotalContactRequests = await listings.SumAsync(l => (int?)l.ContactRequestCount) ?? 0,
            PublishedTodayCount = await listings.CountAsync(l => l.PublishedAt != null && l.PublishedAt >= todayStart),
            CreatedThisWeekCount = await listings.CountAsync(l => l.CreatedAt >= weekStart)
        };

        stats.NewContactRequests = await _context.AdContactRequests
            .AsNoTracking()
            .CountAsync(r => r.Status == AdContactRequestStatus.New);

        stats.ScheduledForBaleCount = await _context.AdPublications
            .AsNoTracking()
            .CountAsync(p => p.Status == AdBaleDeliveryStatus.Scheduled ||
                             p.Status == AdBaleDeliveryStatus.Queued ||
                             p.Status == AdBaleDeliveryStatus.Sending);

        stats.BaleSentCount = await _context.AdPublications
            .AsNoTracking()
            .CountAsync(p => p.Status == AdBaleDeliveryStatus.Sent);

        stats.BaleFailedCount = await _context.AdPublications
            .AsNoTracking()
            .CountAsync(p => p.Status == AdBaleDeliveryStatus.Failed);

        stats.ByCategory = await _context.AdListings
            .AsNoTracking()
            .Where(l => !l.IsDeleted)
            .GroupBy(l => l.CategoryId)
            .Select(g => new AdDashboardCategoryStatDto
            {
                CategoryId = g.Key,
                Count = g.Count()
            })
            .OrderByDescending(x => x.Count)
            .Take(10)
            .ToListAsync();

        var categoryTitles = await _context.AdCategories
            .AsNoTracking()
            .Select(c => new { c.Id, c.Title })
            .ToDictionaryAsync(c => c.Id, c => c.Title);

        foreach (var row in stats.ByCategory)
        {
            row.CategoryTitle = categoryTitles.GetValueOrDefault(row.CategoryId, string.Empty);
        }

        // آمار سئو و انتشار صفحات دسته‌بندی (بر پایهٔ فیلدهای CMS).
        var categories = _context.AdCategories.AsNoTracking();
        stats.TotalCategories = await categories.CountAsync();
        stats.ActiveCategories = await categories.CountAsync(c => c.IsActive);
        stats.PublishedCategoryPages = await categories.CountAsync(c => c.IsActive && c.IsPublished);
        stats.IndexableCategoryPages = await categories.CountAsync(c => c.IsActive && c.IsPublished && c.IsIndexable);
        stats.NoindexCategoryPages = await categories.CountAsync(c => c.IsActive && !c.IsIndexable);
        stats.CategoriesWithoutMetaDescription = await categories.CountAsync(
            c => c.IsActive && (c.MetaDescription == null || c.MetaDescription == string.Empty));

        var categoryIdsWithListings = await _context.AdListings
            .AsNoTracking()
            .Where(l => !l.IsDeleted)
            .Select(l => l.CategoryId)
            .Distinct()
            .ToListAsync();
        stats.CategoriesWithoutListings = await categories
            .CountAsync(c => c.IsActive && !categoryIdsWithListings.Contains(c.Id));

        var createdRows = await _context.AdListings
            .AsNoTracking()
            .Where(l => !l.IsDeleted && l.CreatedAt >= trendStart)
            .Select(l => new { l.CreatedAt, l.PublishedAt })
            .ToListAsync();

        var trend = new List<AdDashboardTrendPointDto>();
        for (var day = trendStart; day <= todayStart; day = day.AddDays(1))
        {
            var dayEnd = day.AddDays(1);
            trend.Add(new AdDashboardTrendPointDto
            {
                Date = day.ToString("yyyy-MM-dd"),
                CreatedCount = createdRows.Count(r => r.CreatedAt >= day && r.CreatedAt < dayEnd),
                PublishedCount = createdRows.Count(r => r.PublishedAt.HasValue && r.PublishedAt.Value >= day && r.PublishedAt.Value < dayEnd)
            });
        }

        stats.Trend = trend;

        return stats;
    }
}
