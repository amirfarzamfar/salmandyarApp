using Microsoft.EntityFrameworkCore;
using Salmandyar.Application.DTOs.Common;
using Salmandyar.Application.DTOs.Marketplace;
using Salmandyar.Application.Services.Marketplace;
using Salmandyar.Domain.Entities.Marketplace;
using Salmandyar.Domain.Enums;
using Salmandyar.Infrastructure.Persistence;

namespace Salmandyar.Infrastructure.Services.Marketplace;

/// <summary>مدیریت خدمات منتشرشده در بازار توسط ارائه‌دهندگان و بازبینی مدیر.</summary>
public class ServiceListingService : IServiceListingService
{
    private readonly ApplicationDbContext _context;

    public ServiceListingService(ApplicationDbContext context)
    {
        _context = context;
    }

    public async Task<PagedResponse<ServiceListingDto>> GetPagedAsync(ServiceListingQueryDto query, string? ownerUserId)
    {
        var pageNumber = query.PageNumber < 1 ? 1 : query.PageNumber;
        var pageSize = query.PageSize is < 1 or > 100 ? 20 : query.PageSize;

        var q = _context.ServiceListings
            .AsNoTracking()
            .Include(l => l.ProviderProfile)
            .Include(l => l.Category)
            .Where(l => !l.IsDeleted)
            .AsQueryable();

        if (!string.IsNullOrWhiteSpace(ownerUserId))
        {
            q = q.Where(l => l.ProviderProfile.UserId == ownerUserId);
        }

        if (!string.IsNullOrWhiteSpace(query.Search))
        {
            var term = query.Search.Trim();
            q = q.Where(l => l.Title.Contains(term) ||
                             l.Code.Contains(term) ||
                             (l.Summary != null && l.Summary.Contains(term)));
        }

        if (query.CategoryId.HasValue) q = q.Where(l => l.CategoryId == query.CategoryId.Value);
        if (query.ProviderProfileId.HasValue) q = q.Where(l => l.ProviderProfileId == query.ProviderProfileId.Value);
        if (query.Status.HasValue) q = q.Where(l => l.Status == query.Status.Value);
        if (query.PricingModel.HasValue) q = q.Where(l => l.PricingModel == query.PricingModel.Value);
        if (query.MinAmount.HasValue) q = q.Where(l => l.BaseAmount != null && l.BaseAmount >= query.MinAmount.Value);
        if (query.MaxAmount.HasValue) q = q.Where(l => l.BaseAmount != null && l.BaseAmount <= query.MaxAmount.Value);
        if (!string.IsNullOrWhiteSpace(query.City)) q = q.Where(l => l.ProviderProfile.City == query.City);

        var totalCount = await q.CountAsync();

        var items = await q
            .OrderByDescending(l => l.CreatedAt)
            .Skip((pageNumber - 1) * pageSize)
            .Take(pageSize)
            .ToListAsync();

        return new PagedResponse<ServiceListingDto>
        {
            Items = items.Select(Map).ToList(),
            TotalCount = totalCount,
            PageNumber = pageNumber,
            PageSize = pageSize
        };
    }

    public async Task<ServiceListingDto?> GetByIdAsync(Guid id)
    {
        var listing = await LoadAsync(id);
        return listing == null ? null : Map(listing);
    }

    public async Task<List<ServiceListingDto>> GetMyListingsAsync(string userId)
    {
        var items = await _context.ServiceListings
            .AsNoTracking()
            .Include(l => l.ProviderProfile)
            .Include(l => l.Category)
            .Where(l => !l.IsDeleted && l.ProviderProfile.UserId == userId)
            .OrderByDescending(l => l.CreatedAt)
            .ToListAsync();

        return items.Select(Map).ToList();
    }

    public async Task<ServiceListingDto> CreateAsync(string userId, CreateServiceListingDto dto)
    {
        var provider = await GetProviderForUserAsync(userId);

        if (!await _context.MarketplaceCategories.AnyAsync(c => c.Id == dto.CategoryId))
        {
            throw new InvalidOperationException("دسته‌بندی انتخاب‌شده یافت نشد.");
        }

        if (dto.ServiceDefinitionId.HasValue &&
            !await _context.ServiceDefinitions.AnyAsync(s => s.Id == dto.ServiceDefinitionId.Value))
        {
            throw new InvalidOperationException("خدمت پایه انتخاب‌شده یافت نشد.");
        }

        var title = string.IsNullOrWhiteSpace(dto.Title) ? "خدمت بدون عنوان" : dto.Title.Trim();
        var code = await GenerateUniqueCodeAsync();
        var slug = await EnsureUniqueSlugAsync(MarketplaceHelpers.Slugify(title, "service"), null);

        var now = DateTime.UtcNow;
        var listing = new ServiceListing
        {
            Id = Guid.NewGuid(),
            Code = code,
            Slug = slug,
            Title = title,
            Summary = dto.Summary,
            Description = dto.Description ?? string.Empty,
            ProviderProfileId = provider.Id,
            CategoryId = dto.CategoryId,
            ServiceDefinitionId = dto.ServiceDefinitionId,
            Status = ServiceListingStatus.Draft,
            PricingModel = dto.PricingModel,
            BaseAmount = dto.BaseAmount,
            PriceUnit = dto.PriceUnit,
            StandardDurationMinutes = dto.StandardDurationMinutes,
            OvertimeRate = dto.OvertimeRate,
            TravelFee = dto.TravelFee,
            HolidayFee = dto.HolidayFee,
            MinBookingDurationMinutes = dto.MinBookingDurationMinutes,
            CancellationPolicy = dto.CancellationPolicy,
            TariffValidUntil = dto.TariffValidUntil,
            CoverageAreasJson = MarketplaceHelpers.SerializeStringList(dto.CoverageAreas),
            RequiredQualificationsJson = MarketplaceHelpers.SerializeStringList(dto.RequiredQualifications),
            CreatedAt = now,
            UpdatedAt = now
        };

        _context.ServiceListings.Add(listing);
        AddHistory("Listing", listing.Id, null, ServiceListingStatus.Draft.ToString(), userId, null);

        await _context.SaveChangesAsync();

        var created = await LoadAsync(listing.Id);
        return Map(created!);
    }

    public async Task<ServiceListingDto> UpdateAsync(string userId, Guid id, UpdateServiceListingDto dto)
    {
        var listing = await LoadAsync(id)
            ?? throw new KeyNotFoundException("خدمت یافت نشد.");

        await EnsureOwnershipAsync(userId, listing.ProviderProfileId);

        if (!await _context.MarketplaceCategories.AnyAsync(c => c.Id == dto.CategoryId))
        {
            throw new InvalidOperationException("دسته‌بندی انتخاب‌شده یافت نشد.");
        }

        listing.Title = string.IsNullOrWhiteSpace(dto.Title) ? listing.Title : dto.Title.Trim();
        listing.Summary = dto.Summary;
        listing.Description = dto.Description ?? string.Empty;
        listing.CategoryId = dto.CategoryId;
        listing.ServiceDefinitionId = dto.ServiceDefinitionId;
        listing.PricingModel = dto.PricingModel;
        listing.BaseAmount = dto.BaseAmount;
        listing.PriceUnit = dto.PriceUnit;
        listing.StandardDurationMinutes = dto.StandardDurationMinutes;
        listing.OvertimeRate = dto.OvertimeRate;
        listing.TravelFee = dto.TravelFee;
        listing.HolidayFee = dto.HolidayFee;
        listing.MinBookingDurationMinutes = dto.MinBookingDurationMinutes;
        listing.CancellationPolicy = dto.CancellationPolicy;
        listing.TariffValidUntil = dto.TariffValidUntil;
        listing.CoverageAreasJson = MarketplaceHelpers.SerializeStringList(dto.CoverageAreas);
        listing.RequiredQualificationsJson = MarketplaceHelpers.SerializeStringList(dto.RequiredQualifications);
        listing.UpdatedAt = DateTime.UtcNow;

        // ویرایش خدمت منتشرشده آن را به بازبینی برمی‌گرداند.
        if (listing.Status == ServiceListingStatus.Published)
        {
            listing.Status = ServiceListingStatus.PendingReview;
            listing.RejectionReason = null;
        }

        await _context.SaveChangesAsync();

        return Map(listing);
    }

    public async Task<ServiceListingDto> SubmitForReviewAsync(string userId, Guid id)
    {
        var listing = await LoadAsync(id)
            ?? throw new KeyNotFoundException("خدمت یافت نشد.");

        await EnsureOwnershipAsync(userId, listing.ProviderProfileId);

        if (listing.Status is ServiceListingStatus.PendingReview)
        {
            return Map(listing);
        }

        if (listing.Status is ServiceListingStatus.Published)
        {
            throw new InvalidOperationException("خدمت منتشرشده در حال حاضر در بازبینی نیست.");
        }

        var from = listing.Status;
        listing.Status = ServiceListingStatus.PendingReview;
        listing.RejectionReason = null;
        listing.UpdatedAt = DateTime.UtcNow;

        AddHistory("Listing", listing.Id, from.ToString(), ServiceListingStatus.PendingReview.ToString(), userId, null);

        await _context.SaveChangesAsync();

        return Map(listing);
    }

    public async Task<ServiceListingDto> ReviewAsync(Guid id, bool approve, string? reason, string actorUserId)
    {
        var listing = await LoadAsync(id)
            ?? throw new KeyNotFoundException("خدمت یافت نشد.");

        var from = listing.Status;
        var now = DateTime.UtcNow;

        if (approve)
        {
            listing.Status = ServiceListingStatus.Published;
            listing.PublishedAt ??= now;
            listing.RejectionReason = null;
        }
        else
        {
            listing.Status = ServiceListingStatus.Rejected;
            listing.RejectionReason = reason;
        }

        listing.ReviewedByUserId = actorUserId;
        listing.ReviewedAt = now;
        listing.UpdatedAt = now;

        AddHistory("Listing", listing.Id, from.ToString(), listing.Status.ToString(), actorUserId, reason);

        await _context.SaveChangesAsync();

        return Map(listing);
    }

    public async Task DeleteAsync(string userId, Guid id)
    {
        var listing = await _context.ServiceListings.FirstOrDefaultAsync(l => l.Id == id)
            ?? throw new KeyNotFoundException("خدمت یافت نشد.");

        await EnsureOwnershipAsync(userId, listing.ProviderProfileId);

        listing.IsDeleted = true;
        listing.UpdatedAt = DateTime.UtcNow;

        AddHistory("Listing", listing.Id, listing.Status.ToString(), "Deleted", userId, "حذف توسط ارائه‌دهنده");

        await _context.SaveChangesAsync();
    }

    // ================= Helpers =================

    private Task<ServiceListing?> LoadAsync(Guid id) =>
        _context.ServiceListings
            .Include(l => l.ProviderProfile)
            .Include(l => l.Category)
            .FirstOrDefaultAsync(l => l.Id == id);

    private async Task<MarketplaceProviderProfile> GetProviderForUserAsync(string userId)
    {
        return await _context.MarketplaceProviderProfiles
            .FirstOrDefaultAsync(p => p.UserId == userId)
            ?? throw new InvalidOperationException("برای ثبت خدمت، ابتدا باید پروفایل ارائه‌دهنده را تکمیل کنید.");
    }

    private async Task EnsureOwnershipAsync(string userId, Guid providerProfileId)
    {
        var owns = await _context.MarketplaceProviderProfiles
            .AnyAsync(p => p.Id == providerProfileId && p.UserId == userId);

        if (!owns)
        {
            throw new UnauthorizedAccessException("شما مجاز به تغییر این خدمت نیستید.");
        }
    }

    private async Task<string> GenerateUniqueCodeAsync()
    {
        for (var attempt = 0; attempt < 20; attempt++)
        {
            var candidate = MarketplaceHelpers.GenerateCode("SVC");
            if (!await _context.ServiceListings.AnyAsync(l => l.Code == candidate))
            {
                return candidate;
            }
        }

        return DateTime.UtcNow.Ticks.ToString();
    }

    private async Task<string> EnsureUniqueSlugAsync(string baseSlug, Guid? excludeId)
    {
        var slug = baseSlug;
        var suffix = 1;

        while (await _context.ServiceListings.AnyAsync(l =>
                   l.Slug == slug && (!excludeId.HasValue || l.Id != excludeId.Value)))
        {
            suffix++;
            slug = $"{baseSlug}-{suffix}";
        }

        return slug;
    }

    private void AddHistory(string entityType, Guid entityId, string? from, string to, string? actorUserId, string? reason)
    {
        var history = new MarketplaceStatusHistory
        {
            Id = Guid.NewGuid(),
            EntityType = entityType,
            EntityId = entityId,
            FromStatus = from,
            ToStatus = to,
            ActorUserId = actorUserId,
            Reason = reason,
            CreatedAt = DateTime.UtcNow
        };

        _context.Add(history);
    }

    private static ServiceListingDto Map(ServiceListing l)
    {
        return new ServiceListingDto
        {
            Id = l.Id,
            Code = l.Code,
            Slug = l.Slug,
            Title = l.Title,
            Summary = l.Summary,
            Description = l.Description,
            ProviderProfileId = l.ProviderProfileId,
            ProviderDisplayName = l.ProviderProfile?.DisplayName ?? string.Empty,
            ProviderKind = l.ProviderProfile?.Kind ?? MarketplaceProviderKind.Individual,
            ProviderVerified = l.ProviderProfile?.Status == MarketplaceProviderStatus.Verified,
            CategoryId = l.CategoryId,
            CategoryTitle = l.Category?.Title ?? string.Empty,
            ServiceDefinitionId = l.ServiceDefinitionId,
            Status = l.Status,
            PricingModel = l.PricingModel,
            BaseAmount = l.BaseAmount,
            PriceUnit = l.PriceUnit,
            StandardDurationMinutes = l.StandardDurationMinutes,
            OvertimeRate = l.OvertimeRate,
            TravelFee = l.TravelFee,
            HolidayFee = l.HolidayFee,
            MinBookingDurationMinutes = l.MinBookingDurationMinutes,
            CancellationPolicy = l.CancellationPolicy,
            TariffValidUntil = l.TariffValidUntil,
            CoverageAreas = MarketplaceHelpers.DeserializeStringList(l.CoverageAreasJson),
            RequiredQualifications = MarketplaceHelpers.DeserializeStringList(l.RequiredQualificationsJson),
            IsFeatured = l.IsFeatured,
            ViewCount = l.ViewCount,
            RejectionReason = l.RejectionReason,
            PublishedAt = l.PublishedAt,
            CreatedAt = l.CreatedAt
        };
    }
}
