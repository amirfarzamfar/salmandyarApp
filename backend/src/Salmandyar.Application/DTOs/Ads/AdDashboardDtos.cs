namespace Salmandyar.Application.DTOs.Ads;

public class AdDashboardStatsDto
{
    public int TotalListings { get; set; }
    public int DraftCount { get; set; }
    public int PendingApprovalCount { get; set; }
    public int ApprovedCount { get; set; }
    public int PublishedCount { get; set; }
    public int RejectedCount { get; set; }
    public int ExpiredCount { get; set; }
    public int ArchivedCount { get; set; }
    public int ScheduledForBaleCount { get; set; }
    public int TotalViews { get; set; }
    public int TotalContactRequests { get; set; }
    public int NewContactRequests { get; set; }
    public int BaleSentCount { get; set; }
    public int BaleFailedCount { get; set; }
    public int PublishedTodayCount { get; set; }
    public int CreatedThisWeekCount { get; set; }

    // آمار سئو و صفحات دسته‌بندی (بر پایهٔ فیلدهای انتشار/ایندکس در CMS).
    public int TotalCategories { get; set; }
    public int ActiveCategories { get; set; }
    public int PublishedCategoryPages { get; set; }
    public int IndexableCategoryPages { get; set; }
    public int NoindexCategoryPages { get; set; }
    public int CategoriesWithoutListings { get; set; }
    public int CategoriesWithoutMetaDescription { get; set; }

    public List<AdDashboardCategoryStatDto> ByCategory { get; set; } = new();
    public List<AdDashboardTrendPointDto> Trend { get; set; } = new();
}

public class AdDashboardCategoryStatDto
{
    public int CategoryId { get; set; }
    public string CategoryTitle { get; set; } = string.Empty;
    public int Count { get; set; }
}

public class AdDashboardTrendPointDto
{
    public string Date { get; set; } = string.Empty;
    public int CreatedCount { get; set; }
    public int PublishedCount { get; set; }
}
