using Microsoft.EntityFrameworkCore;
using Salmandyar.Application.DTOs.Common;
using Salmandyar.Application.DTOs.Marketplace;
using Salmandyar.Application.Services.Marketplace;
using Salmandyar.Application.Services.Notifications;
using Salmandyar.Domain.Entities.Marketplace;
using Salmandyar.Domain.Enums;
using Salmandyar.Infrastructure.Persistence;

namespace Salmandyar.Infrastructure.Services.Marketplace;

/// <summary>مدیریت امتیازدهی و کیفیت خدمات بازار.</summary>
public class ServiceReviewService : IServiceReviewService
{
    private readonly ApplicationDbContext _context;
    private readonly IUserNotificationService _notifications;

    public ServiceReviewService(ApplicationDbContext context, IUserNotificationService notifications)
    {
        _context = context;
        _notifications = notifications;
    }

    public async Task<PagedResponse<ServiceReviewDto>> GetPagedAsync(ServiceReviewQueryDto query)
    {
        var pageNumber = query.PageNumber < 1 ? 1 : query.PageNumber;
        var pageSize = query.PageSize is < 1 or > 100 ? 20 : query.PageSize;

        var q = _context.MarketplaceServiceReviews.AsNoTracking().AsQueryable();
        if (query.ProviderProfileId.HasValue) q = q.Where(r => r.ProviderProfileId == query.ProviderProfileId.Value);
        if (query.Status.HasValue) q = q.Where(r => r.Status == query.Status.Value);
        if (query.ReportedOnly == true) q = q.Where(r => r.IsReported);

        var total = await q.CountAsync();
        var ids = await q.OrderByDescending(r => r.CreatedAt)
            .Skip((pageNumber - 1) * pageSize).Take(pageSize)
            .Select(r => r.Id).ToListAsync();

        var items = await LoadManyAsync(ids);
        return new PagedResponse<ServiceReviewDto>
        {
            Items = items.Select(Map).ToList(),
            TotalCount = total,
            PageNumber = pageNumber,
            PageSize = pageSize
        };
    }

    public async Task<List<ServiceReviewDto>> GetForProviderAsync(Guid providerProfileId)
    {
        var ids = await _context.MarketplaceServiceReviews.AsNoTracking()
            .Where(r => r.ProviderProfileId == providerProfileId && r.Status == MarketplaceReviewStatus.Published)
            .OrderByDescending(r => r.CreatedAt)
            .Select(r => r.Id).ToListAsync();
        var items = await LoadManyAsync(ids);
        return items.Select(Map).ToList();
    }

    public async Task<List<ServiceReviewDto>> GetMineAsync(string userId)
    {
        var ids = await _context.MarketplaceServiceReviews.AsNoTracking()
            .Where(r => r.ReviewerUserId == userId)
            .OrderByDescending(r => r.CreatedAt)
            .Select(r => r.Id).ToListAsync();
        var items = await LoadManyAsync(ids);
        return items.Select(Map).ToList();
    }

    public async Task<ServiceReviewDto?> GetByBookingAsync(Guid bookingId)
    {
        var review = await _context.MarketplaceServiceReviews.AsNoTracking()
            .Include(r => r.Booking).Include(r => r.ProviderProfile)
            .FirstOrDefaultAsync(r => r.BookingId == bookingId);
        return review == null ? null : Map(review);
    }

    public async Task<ServiceReviewDto> CreateAsync(string userId, CreateServiceReviewDto dto)
    {
        var booking = await _context.MarketplaceBookings
            .Include(b => b.ServiceSeekerUser)
            .FirstOrDefaultAsync(b => b.Id == dto.BookingId)
            ?? throw new KeyNotFoundException("رزرو یافت نشد.");

        if (!string.Equals(booking.ServiceSeekerUserId, userId, StringComparison.Ordinal))
        {
            throw new UnauthorizedAccessException("تنها متقاضی خدمت می‌تواند نظر ثبت کند.");
        }

        if (booking.Status != MarketplaceBookingStatus.Completed)
        {
            throw new InvalidOperationException("ثبت نظر تنها پس از تکمیل خدمت مجاز است.");
        }

        if (await _context.MarketplaceServiceReviews.AnyAsync(r => r.BookingId == dto.BookingId))
        {
            throw new InvalidOperationException("برای این رزرو قبلاً نظر ثبت شده است.");
        }

        var overall = (int)Math.Round(new[]
        {
            dto.PunctualityRating, dto.ProfessionalismRating, dto.QualityRating,
            dto.CommitmentRating, dto.CommunicationRating
        }.Average());

        var now = DateTime.UtcNow;
        var reviewerName = booking.ServiceSeekerUser == null
            ? null
            : string.Join(" ", new[] { booking.ServiceSeekerUser.FirstName, booking.ServiceSeekerUser.LastName }
                .Where(x => !string.IsNullOrWhiteSpace(x)));

        var review = new ServiceReview
        {
            Id = Guid.NewGuid(),
            BookingId = booking.Id,
            ProviderProfileId = booking.ProviderProfileId,
            ReviewerUserId = userId,
            ReviewerName = reviewerName,
            PunctualityRating = dto.PunctualityRating,
            ProfessionalismRating = dto.ProfessionalismRating,
            QualityRating = dto.QualityRating,
            CommitmentRating = dto.CommitmentRating,
            CommunicationRating = dto.CommunicationRating,
            OverallRating = overall,
            Comment = dto.Comment,
            Status = MarketplaceReviewStatus.Published,
            CreatedAt = now,
            UpdatedAt = now
        };

        _context.MarketplaceServiceReviews.Add(review);
        await _context.SaveChangesAsync();

        await RecalculateProviderRatingAsync(booking.ProviderProfileId);

        await MarketplaceNotifier.SendAsync(_notifications, booking.ProviderUserId,
            "نظر جدید ثبت شد",
            $"برای خدمت «{booking.Title}» یک نظر جدید ثبت شد.",
            booking.Id.ToString());

        var created = await LoadAsync(review.Id);
        return Map(created!);
    }

    public async Task<ServiceReviewDto> ReplyAsync(string userId, Guid id, ProviderReplyDto dto)
    {
        var review = await _context.MarketplaceServiceReviews
            .Include(r => r.Booking)
            .FirstOrDefaultAsync(r => r.Id == id)
            ?? throw new KeyNotFoundException("نظر یافت نشد.");

        var isProvider = await _context.MarketplaceProviderProfiles
            .AnyAsync(p => p.Id == review.ProviderProfileId && p.UserId == userId);
        if (!isProvider)
        {
            throw new UnauthorizedAccessException("تنها ارائه‌دهنده می‌تواند پاسخ ثبت کند.");
        }

        review.ProviderReply = dto.Reply;
        review.ProviderRepliedAt = DateTime.UtcNow;
        review.UpdatedAt = DateTime.UtcNow;

        await _context.SaveChangesAsync();

        await MarketplaceNotifier.SendAsync(_notifications, review.ReviewerUserId,
            "پاسخ ارائه‌دهنده به نظر شما",
            "ارائه‌دهنده به نظر شما پاسخ داد.",
            review.BookingId.ToString());

        var updated = await LoadAsync(review.Id);
        return Map(updated!);
    }

    public async Task<ServiceReviewDto> ReportAsync(string userId, Guid id)
    {
        var review = await _context.MarketplaceServiceReviews
            .Include(r => r.Booking)
            .FirstOrDefaultAsync(r => r.Id == id)
            ?? throw new KeyNotFoundException("نظر یافت نشد.");

        var isProvider = await _context.MarketplaceProviderProfiles
            .AnyAsync(p => p.Id == review.ProviderProfileId && p.UserId == userId);
        if (!isProvider && !string.Equals(review.ReviewerUserId, userId, StringComparison.Ordinal))
        {
            throw new UnauthorizedAccessException("شما مجاز به گزارش این نظر نیستید.");
        }

        review.IsReported = true;
        review.Status = MarketplaceReviewStatus.PendingModeration;
        review.UpdatedAt = DateTime.UtcNow;

        await _context.SaveChangesAsync();
        var updated = await LoadAsync(review.Id);
        return Map(updated!);
    }

    public async Task<ServiceReviewDto> ModerateAsync(Guid id, ReviewModerationDto dto, string actorUserId)
    {
        var review = await _context.MarketplaceServiceReviews
            .Include(r => r.Booking)
            .FirstOrDefaultAsync(r => r.Id == id)
            ?? throw new KeyNotFoundException("نظر یافت نشد.");

        review.Status = dto.Status;
        review.ModerationNote = dto.Note;
        review.UpdatedAt = DateTime.UtcNow;
        await _context.SaveChangesAsync();

        await RecalculateProviderRatingAsync(review.ProviderProfileId);

        var updated = await LoadAsync(review.Id);
        return Map(updated!);
    }

    public async Task<ProviderRatingSummaryDto> GetProviderRatingSummaryAsync(Guid providerProfileId)
    {
        var reviews = await _context.MarketplaceServiceReviews.AsNoTracking()
            .Where(r => r.ProviderProfileId == providerProfileId && r.Status == MarketplaceReviewStatus.Published)
            .ToListAsync();

        var summary = new ProviderRatingSummaryDto
        {
            ProviderProfileId = providerProfileId,
            ReviewCount = reviews.Count,
            Distribution = Enumerable.Range(1, 5).ToDictionary(k => k, _ => 0)
        };

        if (reviews.Count == 0)
        {
            return summary;
        }

        summary.OverallAverage = (int)Math.Round(reviews.Average(r => r.OverallRating) * 20);
        summary.PunctualityAverage = (int)Math.Round(reviews.Average(r => r.PunctualityRating) * 20);
        summary.ProfessionalismAverage = (int)Math.Round(reviews.Average(r => r.ProfessionalismRating) * 20);
        summary.QualityAverage = (int)Math.Round(reviews.Average(r => r.QualityRating) * 20);
        summary.CommitmentAverage = (int)Math.Round(reviews.Average(r => r.CommitmentRating) * 20);
        summary.CommunicationAverage = (int)Math.Round(reviews.Average(r => r.CommunicationRating) * 20);

        foreach (var group in reviews.GroupBy(r => r.OverallRating))
        {
            summary.Distribution[group.Key] = group.Count();
        }

        return summary;
    }

    public async Task RecalculateProviderRatingAsync(Guid providerProfileId)
    {
        var provider = await _context.MarketplaceProviderProfiles.FirstOrDefaultAsync(p => p.Id == providerProfileId);
        if (provider == null) return;

        var reviews = await _context.MarketplaceServiceReviews.AsNoTracking()
            .Where(r => r.ProviderProfileId == providerProfileId && r.Status == MarketplaceReviewStatus.Published)
            .Select(r => r.OverallRating)
            .ToListAsync();

        provider.RatingCount = reviews.Count;
        provider.RatingAverage = reviews.Count == 0 ? 0 : (int)Math.Round(reviews.Average() * 20);
        provider.UpdatedAt = DateTime.UtcNow;
        await _context.SaveChangesAsync();
    }

    // ================= Helpers =================

    private Task<ServiceReview?> LoadAsync(Guid id) =>
        _context.MarketplaceServiceReviews
            .Include(r => r.Booking)
            .Include(r => r.ProviderProfile)
            .FirstOrDefaultAsync(r => r.Id == id);

    private async Task<List<ServiceReview>> LoadManyAsync(List<Guid> ids)
    {
        if (ids.Count == 0) return new List<ServiceReview>();
        return await _context.MarketplaceServiceReviews
            .AsNoTracking()
            .Include(r => r.Booking)
            .Include(r => r.ProviderProfile)
            .Where(r => ids.Contains(r.Id))
            .OrderByDescending(r => r.CreatedAt)
            .ToListAsync();
    }

    private static ServiceReviewDto Map(ServiceReview r) => new()
    {
        Id = r.Id,
        BookingId = r.BookingId,
        BookingCode = r.Booking?.Code ?? string.Empty,
        ProviderProfileId = r.ProviderProfileId,
        ProviderDisplayName = r.ProviderProfile?.DisplayName ?? string.Empty,
        ReviewerUserId = r.ReviewerUserId,
        ReviewerName = r.ReviewerName,
        PunctualityRating = r.PunctualityRating,
        ProfessionalismRating = r.ProfessionalismRating,
        QualityRating = r.QualityRating,
        CommitmentRating = r.CommitmentRating,
        CommunicationRating = r.CommunicationRating,
        OverallRating = r.OverallRating,
        Comment = r.Comment,
        ProviderReply = r.ProviderReply,
        ProviderRepliedAt = r.ProviderRepliedAt,
        Status = r.Status,
        IsReported = r.IsReported,
        ModerationNote = r.ModerationNote,
        CreatedAt = r.CreatedAt
    };
}
