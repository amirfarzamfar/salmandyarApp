using Microsoft.EntityFrameworkCore;
using Salmandyar.Application.DTOs.Marketplace;
using Salmandyar.Application.Services.Marketplace;
using Salmandyar.Domain.Enums;
using Salmandyar.Infrastructure.Persistence;

namespace Salmandyar.Infrastructure.Services.Marketplace;

/// <summary>
/// موتور تطبیق اولیهٔ درخواست خدمت با خدمات منتشرشده.
/// امتیازدهی بر پایهٔ تطابق دسته، شهر، بودجه، شهرت ارائه‌دهنده و اعتبارسنجی انجام می‌شود.
/// </summary>
public class MarketplaceMatchingService : IMarketplaceMatchingService
{
    private readonly ApplicationDbContext _context;

    public MarketplaceMatchingService(ApplicationDbContext context)
    {
        _context = context;
    }

    public async Task<List<MarketplaceMatchDto>> RecommendForRequestAsync(Guid requestId, int max = 10)
    {
        var request = await _context.MarketplaceServiceRequests
            .AsNoTracking()
            .FirstOrDefaultAsync(r => r.Id == requestId)
            ?? throw new KeyNotFoundException("درخواست خدمت یافت نشد.");

        var candidates = await _context.ServiceListings
            .AsNoTracking()
            .Include(l => l.ProviderProfile)
            .Where(l => !l.IsDeleted && l.Status == ServiceListingStatus.Published)
            .Take(200)
            .ToListAsync();

        var matches = new List<MarketplaceMatchDto>();

        foreach (var listing in candidates)
        {
            var score = 0;
            var reasons = new List<string>();

            if (listing.CategoryId == request.CategoryId)
            {
                score += 40;
                reasons.Add("تطابق دسته‌بندی");
            }

            if (request.ServiceListingId.HasValue && request.ServiceListingId.Value == listing.Id)
            {
                score += 30;
                reasons.Add("مطابق خدمت درخواست‌شده");
            }

            if (!string.IsNullOrWhiteSpace(request.City) &&
                !string.IsNullOrWhiteSpace(listing.ProviderProfile?.City) &&
                string.Equals(request.City, listing.ProviderProfile!.City, StringComparison.Ordinal))
            {
                score += 20;
                reasons.Add("هم‌شهری با متقاضی");
            }

            if (listing.ProviderProfile?.Status == MarketplaceProviderStatus.Verified)
            {
                score += 15;
                reasons.Add("ارائه‌دهندهٔ تأییدشده");
            }

            if (listing.ProviderProfile is { RatingAverage: > 0 })
            {
                var ratingBonus = (int)Math.Round(listing.ProviderProfile.RatingAverage / 100.0 * 15);
                score += ratingBonus;
                if (ratingBonus > 0)
                {
                    reasons.Add("امتیاز کاربران");
                }
            }

            if (request.BudgetAmount.HasValue && listing.BaseAmount.HasValue)
            {
                if (listing.BaseAmount.Value <= request.BudgetAmount.Value)
                {
                    score += 10;
                    reasons.Add("در محدودهٔ بودجهٔ متقاضی");
                }
                else
                {
                    score -= 10;
                }
            }

            if (score <= 0)
            {
                continue;
            }

            matches.Add(new MarketplaceMatchDto
            {
                ListingId = listing.Id,
                ListingTitle = listing.Title,
                ListingSlug = listing.Slug,
                ProviderProfileId = listing.ProviderProfileId,
                ProviderDisplayName = listing.ProviderProfile?.DisplayName ?? string.Empty,
                ProviderVerified = listing.ProviderProfile?.Status == MarketplaceProviderStatus.Verified,
                ProviderRatingAverage = listing.ProviderProfile?.RatingAverage ?? 0,
                BaseAmount = listing.BaseAmount,
                PriceUnit = listing.PriceUnit,
                Score = score,
                Reasons = reasons
            });
        }

        return matches
            .OrderByDescending(m => m.Score)
            .ThenByDescending(m => m.ProviderRatingAverage)
            .Take(max < 1 ? 10 : max)
            .ToList();
    }

    public async Task<List<MarketplaceMatchDto>> RecommendForMyRequestAsync(string userId, Guid requestId, int max = 10)
    {
        var owns = await _context.MarketplaceServiceRequests
            .AsNoTracking()
            .AnyAsync(r => r.Id == requestId && r.ServiceSeekerUserId == userId);

        if (!owns)
        {
            throw new UnauthorizedAccessException("شما مجاز به مشاهدهٔ پیشنهادهای این درخواست نیستید.");
        }

        return await RecommendForRequestAsync(requestId, max);
    }
}
