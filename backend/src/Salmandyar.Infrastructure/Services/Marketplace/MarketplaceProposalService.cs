using Microsoft.EntityFrameworkCore;
using Salmandyar.Application.DTOs.Common;
using Salmandyar.Application.DTOs.Marketplace;
using Salmandyar.Application.Services.Marketplace;
using Salmandyar.Application.Services.Notifications;
using Salmandyar.Domain.Entities.Marketplace;
using Salmandyar.Domain.Enums;
using Salmandyar.Infrastructure.Persistence;

namespace Salmandyar.Infrastructure.Services.Marketplace;

/// <summary>مدیریت پیشنهاد قیمت ارائه‌دهندگان برای درخواست‌های خدمت.</summary>
public class MarketplaceProposalService : IMarketplaceProposalService
{
    private readonly ApplicationDbContext _context;
    private readonly IUserNotificationService _notifications;

    public MarketplaceProposalService(ApplicationDbContext context, IUserNotificationService notifications)
    {
        _context = context;
        _notifications = notifications;
    }

    public async Task<PagedResponse<ServiceProposalDto>> GetPagedAsync(ServiceProposalQueryDto query)
    {
        var pageNumber = query.PageNumber < 1 ? 1 : query.PageNumber;
        var pageSize = query.PageSize is < 1 or > 100 ? 20 : query.PageSize;

        var q = _context.MarketplaceProposals.AsNoTracking().Where(p => !p.IsDeleted);
        if (query.ServiceRequestId.HasValue) q = q.Where(p => p.ServiceRequestId == query.ServiceRequestId.Value);
        if (query.ProviderProfileId.HasValue) q = q.Where(p => p.ProviderProfileId == query.ProviderProfileId.Value);
        if (query.Status.HasValue) q = q.Where(p => p.Status == query.Status.Value);

        var total = await q.CountAsync();
        var ids = await q.OrderByDescending(p => p.CreatedAt)
            .Skip((pageNumber - 1) * pageSize).Take(pageSize)
            .Select(p => p.Id).ToListAsync();

        var items = await LoadManyAsync(ids);

        return new PagedResponse<ServiceProposalDto>
        {
            Items = items.Select(Map).ToList(),
            TotalCount = total,
            PageNumber = pageNumber,
            PageSize = pageSize
        };
    }

    public async Task<ServiceProposalDto?> GetByIdAsync(Guid id)
    {
        var entity = await LoadAsync(id);
        return entity == null ? null : Map(entity);
    }

    public async Task<List<ServiceProposalDto>> GetForRequestAsync(Guid requestId)
    {
        var ids = await _context.MarketplaceProposals.AsNoTracking()
            .Where(p => !p.IsDeleted && p.ServiceRequestId == requestId)
            .OrderByDescending(p => p.CreatedAt)
            .Select(p => p.Id).ToListAsync();
        var items = await LoadManyAsync(ids);
        return items.Select(Map).ToList();
    }

    public async Task<List<ServiceProposalDto>> GetMyProposalsAsync(string userId)
    {
        var profileIds = await GetMyProfileIdsAsync(userId);
        var ids = await _context.MarketplaceProposals.AsNoTracking()
            .Where(p => !p.IsDeleted && (p.ProviderUserId == userId || profileIds.Contains(p.ProviderProfileId)))
            .OrderByDescending(p => p.CreatedAt)
            .Select(p => p.Id).ToListAsync();
        var items = await LoadManyAsync(ids);
        return items.Select(Map).ToList();
    }

    public async Task<List<ServiceProposalDto>> GetProposalsForMyRequestAsync(string userId, Guid requestId)
    {
        var request = await _context.MarketplaceServiceRequests.AsNoTracking()
            .FirstOrDefaultAsync(r => r.Id == requestId)
            ?? throw new KeyNotFoundException("درخواست خدمت یافت نشد.");

        if (!string.Equals(request.ServiceSeekerUserId, userId, StringComparison.Ordinal))
        {
            throw new UnauthorizedAccessException("شما مجاز به مشاهدهٔ پیشنهادهای این درخواست نیستید.");
        }

        return await GetForRequestAsync(requestId);
    }

    public async Task<ServiceProposalDto> CreateAsync(string userId, CreateServiceProposalDto dto)
    {
        var request = await _context.MarketplaceServiceRequests.FirstOrDefaultAsync(r => r.Id == dto.ServiceRequestId)
            ?? throw new KeyNotFoundException("درخواست خدمت یافت نشد.");

        if (request.Status is MarketplaceRequestStatus.Cancelled or MarketplaceRequestStatus.Closed
            or MarketplaceRequestStatus.Draft)
        {
            throw new InvalidOperationException("این درخواست در وضعیت قابل پیشنهاد نیست.");
        }

        if (await _context.MarketplaceProposals.AnyAsync(p =>
                p.ServiceRequestId == request.Id && p.Status == MarketplaceProposalStatus.Accepted))
        {
            throw new InvalidOperationException("برای این درخواست پیشنهاد پذیرفته‌شده وجود دارد.");
        }

        var provider = await ResolveProviderAsync(userId, dto.ProviderProfileId);
        if (provider.Status != MarketplaceProviderStatus.Verified)
        {
            throw new InvalidOperationException("تنها ارائه‌دهندگان تأییدشده می‌توانند پیشنهاد ارسال کنند.");
        }

        if (dto.ServiceListingId.HasValue &&
            !await _context.ServiceListings.AnyAsync(l => l.Id == dto.ServiceListingId.Value && l.ProviderProfileId == provider.Id))
        {
            throw new InvalidOperationException("خدمت انتخاب‌شده متعلق به این ارائه‌دهنده نیست.");
        }

        var now = DateTime.UtcNow;
        var from = request.Status;

        var proposal = new ServiceProposal
        {
            Id = Guid.NewGuid(),
            Code = await GenerateUniqueCodeAsync(),
            ServiceRequestId = request.Id,
            ServiceListingId = dto.ServiceListingId,
            ProviderProfileId = provider.Id,
            ProviderUserId = userId,
            Amount = dto.Amount,
            Currency = "IRT",
            DurationMinutes = dto.DurationMinutes,
            ProposedStartAt = dto.ProposedStartAt,
            Terms = dto.Terms,
            Description = dto.Description,
            IncludedServicesJson = MarketplaceHelpers.SerializeStringList(dto.IncludedServices),
            AdditionalFees = dto.AdditionalFees,
            ExpiresAt = dto.ExpiresAt,
            Status = MarketplaceProposalStatus.Submitted,
            CreatedAt = now,
            UpdatedAt = now
        };

        _context.MarketplaceProposals.Add(proposal);

        if (request.Status is MarketplaceRequestStatus.Submitted or MarketplaceRequestStatus.UnderReview
            or MarketplaceRequestStatus.Approved or MarketplaceRequestStatus.Matching
            or MarketplaceRequestStatus.WaitingForProvider)
        {
            request.Status = MarketplaceRequestStatus.ProposalReceived;
            request.UpdatedAt = now;
            AddHistory("Request", request.Id, from.ToString(), request.Status.ToString(), userId, "دریافت پیشنهاد قیمت");
        }

        AddHistory("Proposal", proposal.Id, null, proposal.Status.ToString(), userId, null);
        await _context.SaveChangesAsync();

        await MarketplaceNotifier.SendAsync(_notifications, request.ServiceSeekerUserId,
            "پیشنهاد جدید دریافت شد",
            $"برای درخواست «{request.Title}» یک پیشنهاد جدید ثبت شد.",
            proposal.Id.ToString());

        var created = await LoadAsync(proposal.Id);
        return Map(created!);
    }

    public async Task<ServiceProposalDto> UpdateAsync(string userId, Guid id, UpdateServiceProposalDto dto)
    {
        var proposal = await _context.MarketplaceProposals.FirstOrDefaultAsync(p => p.Id == id)
            ?? throw new KeyNotFoundException("پیشنهاد یافت نشد.");

        EnsureProviderOwnership(userId, proposal);

        if (proposal.Status is not MarketplaceProposalStatus.Submitted and not MarketplaceProposalStatus.UnderReview)
        {
            throw new InvalidOperationException("در این وضعیت امکان ویرایش پیشنهاد وجود ندارد.");
        }

        proposal.Amount = dto.Amount;
        proposal.DurationMinutes = dto.DurationMinutes;
        proposal.ProposedStartAt = dto.ProposedStartAt;
        proposal.Terms = dto.Terms;
        proposal.Description = dto.Description;
        proposal.IncludedServicesJson = MarketplaceHelpers.SerializeStringList(dto.IncludedServices);
        proposal.AdditionalFees = dto.AdditionalFees;
        proposal.ExpiresAt = dto.ExpiresAt;
        proposal.UpdatedAt = DateTime.UtcNow;

        await _context.SaveChangesAsync();
        var updated = await LoadAsync(proposal.Id);
        return Map(updated!);
    }

    public async Task<ServiceProposalDto> WithdrawAsync(string userId, Guid id)
    {
        var proposal = await _context.MarketplaceProposals.FirstOrDefaultAsync(p => p.Id == id)
            ?? throw new KeyNotFoundException("پیشنهاد یافت نشد.");

        EnsureProviderOwnership(userId, proposal);

        if (proposal.Status is MarketplaceProposalStatus.Accepted or MarketplaceProposalStatus.Rejected
            or MarketplaceProposalStatus.Withdrawn or MarketplaceProposalStatus.Expired)
        {
            throw new InvalidOperationException("امکان انصراف از این پیشنهاد وجود ندارد.");
        }

        var from = proposal.Status;
        proposal.Status = MarketplaceProposalStatus.Withdrawn;
        proposal.UpdatedAt = DateTime.UtcNow;
        AddHistory("Proposal", proposal.Id, from.ToString(), proposal.Status.ToString(), userId, null);

        await _context.SaveChangesAsync();
        var updated = await LoadAsync(proposal.Id);
        return Map(updated!);
    }

    public async Task<ServiceProposalDto> DecideAsync(string userId, Guid id, ProposalDecisionDto dto)
    {
        var proposal = await _context.MarketplaceProposals.FirstOrDefaultAsync(p => p.Id == id)
            ?? throw new KeyNotFoundException("پیشنهاد یافت نشد.");

        var request = await _context.MarketplaceServiceRequests.FirstOrDefaultAsync(r => r.Id == proposal.ServiceRequestId)
            ?? throw new KeyNotFoundException("درخواست خدمت یافت نشد.");

        if (!string.Equals(request.ServiceSeekerUserId, userId, StringComparison.Ordinal))
        {
            throw new UnauthorizedAccessException("شما مجاز به تصمیم‌گیری روی این پیشنهاد نیستید.");
        }

        if (proposal.Status == MarketplaceProposalStatus.Accepted && dto.Accept)
        {
            var existing = await LoadAsync(proposal.Id);
            return Map(existing!);
        }

        if (proposal.Status is not MarketplaceProposalStatus.Submitted and not MarketplaceProposalStatus.UnderReview)
        {
            throw new InvalidOperationException("این پیشنهاد در وضعیت قابل تصمیم‌گیری نیست.");
        }

        if (proposal.ExpiresAt.HasValue && proposal.ExpiresAt.Value < DateTime.UtcNow && dto.Accept)
        {
            throw new InvalidOperationException("مهلت این پیشنهاد به پایان رسیده است.");
        }

        var from = proposal.Status;
        proposal.Status = dto.Accept ? MarketplaceProposalStatus.Accepted : MarketplaceProposalStatus.Rejected;
        proposal.RejectionReason = dto.Accept ? null : dto.Reason;
        proposal.DecidedAt = DateTime.UtcNow;
        proposal.UpdatedAt = DateTime.UtcNow;
        AddHistory("Proposal", proposal.Id, from.ToString(), proposal.Status.ToString(), userId, dto.Reason);

        if (dto.Accept)
        {
            // سایر پیشنهادهای همان درخواست رد می‌شوند.
            var others = await _context.MarketplaceProposals
                .Where(p => p.ServiceRequestId == proposal.ServiceRequestId && p.Id != proposal.Id
                    && p.Status != MarketplaceProposalStatus.Rejected
                    && p.Status != MarketplaceProposalStatus.Withdrawn)
                .ToListAsync();
            foreach (var other in others)
            {
                AddHistory("Proposal", other.Id, other.Status.ToString(), MarketplaceProposalStatus.Rejected.ToString(), userId, "پذیرش پیشنهاد دیگر");
                other.Status = MarketplaceProposalStatus.Rejected;
                other.RejectionReason = "پیشنهاد دیگری پذیرفته شد.";
                other.DecidedAt = DateTime.UtcNow;
                other.UpdatedAt = DateTime.UtcNow;
            }
        }

        await _context.SaveChangesAsync();

        var notifyTargets = await _context.MarketplaceProposals.AsNoTracking()
            .Where(p => p.ServiceRequestId == proposal.ServiceRequestId && p.Id == proposal.Id)
            .Select(p => p.ProviderUserId)
            .FirstOrDefaultAsync();

        if (!string.IsNullOrWhiteSpace(notifyTargets))
        {
            await MarketplaceNotifier.SendAsync(_notifications, notifyTargets,
                dto.Accept ? "پیشنهاد شما پذیرفته شد" : "پیشنهاد شما رد شد",
                $"وضعیت پیشنهاد شما برای درخواست «{request.Title}» به‌روزرسانی شد.",
                proposal.Id.ToString());
        }

        var updated = await LoadAsync(proposal.Id);
        return Map(updated!);
    }

    public async Task<int> ExpireStaleAsync()
    {
        var now = DateTime.UtcNow;
        var stale = await _context.MarketplaceProposals
            .Where(p => p.ExpiresAt != null && p.ExpiresAt < now
                && (p.Status == MarketplaceProposalStatus.Submitted || p.Status == MarketplaceProposalStatus.UnderReview))
            .ToListAsync();

        foreach (var proposal in stale)
        {
            AddHistory("Proposal", proposal.Id, proposal.Status.ToString(), MarketplaceProposalStatus.Expired.ToString(), null, "انقضای خودکار");
            proposal.Status = MarketplaceProposalStatus.Expired;
            proposal.UpdatedAt = now;
        }

        if (stale.Count > 0)
        {
            await _context.SaveChangesAsync();
        }

        return stale.Count;
    }

    // ================= Helpers =================

    private Task<ServiceProposal?> LoadAsync(Guid id) =>
        _context.MarketplaceProposals
            .Include(p => p.ServiceRequest)
            .Include(p => p.ServiceListing)
            .Include(p => p.ProviderProfile)
            .FirstOrDefaultAsync(p => p.Id == id);

    private async Task<List<ServiceProposal>> LoadManyAsync(List<Guid> ids)
    {
        if (ids.Count == 0) return new List<ServiceProposal>();
        return await _context.MarketplaceProposals
            .AsNoTracking()
            .Include(p => p.ServiceRequest)
            .Include(p => p.ServiceListing)
            .Include(p => p.ProviderProfile)
            .Where(p => ids.Contains(p.Id))
            .OrderByDescending(p => p.CreatedAt)
            .ToListAsync();
    }

    private async Task<List<Guid>> GetMyProfileIdsAsync(string userId) =>
        await _context.MarketplaceProviderProfiles.AsNoTracking()
            .Where(p => p.UserId == userId)
            .Select(p => p.Id)
            .ToListAsync();

    private async Task<MarketplaceProviderProfile> ResolveProviderAsync(string userId, Guid? providerProfileId)
    {
        if (providerProfileId.HasValue)
        {
            var profile = await _context.MarketplaceProviderProfiles
                .FirstOrDefaultAsync(p => p.Id == providerProfileId.Value)
                ?? throw new KeyNotFoundException("پروفایل ارائه‌دهنده یافت نشد.");
            return profile;
        }

        return await _context.MarketplaceProviderProfiles
            .FirstOrDefaultAsync(p => p.UserId == userId)
            ?? throw new InvalidOperationException("ابتدا پروفایل ارائه‌دهندهٔ خود را تکمیل کنید.");
    }

    private static void EnsureProviderOwnership(string userId, ServiceProposal proposal)
    {
        if (!string.Equals(proposal.ProviderUserId, userId, StringComparison.Ordinal))
        {
            throw new UnauthorizedAccessException("شما مجاز به تغییر این پیشنهاد نیستید.");
        }
    }

    private async Task<string> GenerateUniqueCodeAsync()
    {
        for (var attempt = 0; attempt < 20; attempt++)
        {
            var candidate = MarketplaceHelpers.GenerateCode("PRP");
            if (!await _context.MarketplaceProposals.AnyAsync(p => p.Code == candidate))
            {
                return candidate;
            }
        }
        return DateTime.UtcNow.Ticks.ToString();
    }

    private void AddHistory(string entityType, Guid entityId, string? from, string to, string? actorUserId, string? reason)
    {
        _context.Add(new MarketplaceStatusHistory
        {
            Id = Guid.NewGuid(),
            EntityType = entityType,
            EntityId = entityId,
            FromStatus = from,
            ToStatus = to,
            ActorUserId = actorUserId,
            Reason = reason,
            CreatedAt = DateTime.UtcNow
        });
    }

    private static ServiceProposalDto Map(ServiceProposal p) => new()
    {
        Id = p.Id,
        Code = p.Code,
        ServiceRequestId = p.ServiceRequestId,
        RequestCode = p.ServiceRequest?.Code ?? string.Empty,
        RequestTitle = p.ServiceRequest?.Title ?? string.Empty,
        ServiceListingId = p.ServiceListingId,
        ListingTitle = p.ServiceListing?.Title,
        ProviderProfileId = p.ProviderProfileId,
        ProviderDisplayName = p.ProviderProfile?.DisplayName ?? string.Empty,
        ProviderVerified = p.ProviderProfile?.Status == MarketplaceProviderStatus.Verified,
        ProviderRatingAverage = p.ProviderProfile?.RatingAverage ?? 0,
        ProviderUserId = p.ProviderUserId,
        Amount = p.Amount,
        Currency = p.Currency,
        DurationMinutes = p.DurationMinutes,
        ProposedStartAt = p.ProposedStartAt,
        Terms = p.Terms,
        Description = p.Description,
        IncludedServices = MarketplaceHelpers.DeserializeStringList(p.IncludedServicesJson),
        AdditionalFees = p.AdditionalFees,
        ExpiresAt = p.ExpiresAt,
        Status = p.Status,
        RejectionReason = p.RejectionReason,
        DecidedAt = p.DecidedAt,
        CreatedAt = p.CreatedAt
    };
}
