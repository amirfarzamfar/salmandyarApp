using Microsoft.EntityFrameworkCore;
using Salmandyar.Application.DTOs.Common;
using Salmandyar.Application.DTOs.Marketplace;
using Salmandyar.Application.Services.Marketplace;
using Salmandyar.Application.Services.Notifications;
using Salmandyar.Domain.Entities.Marketplace;
using Salmandyar.Domain.Enums;
using Salmandyar.Infrastructure.Persistence;

namespace Salmandyar.Infrastructure.Services.Marketplace;

/// <summary>مدیریت جایگزینی نیرو برای رزروها با بررسی صلاحیت و ظرفیت.</summary>
public class ProviderReplacementService : IProviderReplacementService
{
    private readonly ApplicationDbContext _context;
    private readonly IUserNotificationService _notifications;

    public ProviderReplacementService(ApplicationDbContext context, IUserNotificationService notifications)
    {
        _context = context;
        _notifications = notifications;
    }

    public async Task<PagedResponse<ProviderReplacementRequestDto>> GetPagedAsync(ReplacementQueryDto query)
    {
        var pageNumber = query.PageNumber < 1 ? 1 : query.PageNumber;
        var pageSize = query.PageSize is < 1 or > 100 ? 20 : query.PageSize;

        var q = _context.MarketplaceReplacementRequests.AsNoTracking().AsQueryable();
        if (query.BookingId.HasValue) q = q.Where(r => r.BookingId == query.BookingId.Value);
        if (query.Status.HasValue) q = q.Where(r => r.Status == query.Status.Value);

        var total = await q.CountAsync();
        var ids = await q.OrderByDescending(r => r.CreatedAt)
            .Skip((pageNumber - 1) * pageSize).Take(pageSize)
            .Select(r => r.Id).ToListAsync();

        var items = await LoadManyAsync(ids);
        var result = new List<ProviderReplacementRequestDto>();
        foreach (var item in items)
        {
            result.Add(await MapAsync(item, includeCandidates: false));
        }

        return new PagedResponse<ProviderReplacementRequestDto>
        {
            Items = result,
            TotalCount = total,
            PageNumber = pageNumber,
            PageSize = pageSize
        };
    }

    public async Task<ProviderReplacementRequestDto?> GetByBookingAsync(Guid bookingId)
    {
        var entity = await _context.MarketplaceReplacementRequests
            .Include(r => r.Booking)
            .Include(r => r.ProposedProviderProfile)
            .Where(r => r.BookingId == bookingId)
            .OrderByDescending(r => r.CreatedAt)
            .FirstOrDefaultAsync();

        return entity == null ? null : await MapAsync(entity, includeCandidates: true);
    }

    public async Task<ProviderReplacementRequestDto?> GetByIdAsync(Guid id)
    {
        var entity = await _context.MarketplaceReplacementRequests
            .Include(r => r.Booking)
            .Include(r => r.ProposedProviderProfile)
            .FirstOrDefaultAsync(r => r.Id == id);

        return entity == null ? null : await MapAsync(entity, includeCandidates: true);
    }

    public async Task<ProviderReplacementRequestDto> CreateAsync(string userId, CreateReplacementRequestDto dto)
    {
        var booking = await _context.MarketplaceBookings.FirstOrDefaultAsync(b => b.Id == dto.BookingId)
            ?? throw new KeyNotFoundException("رزرو یافت نشد.");

        var isParty = string.Equals(booking.ServiceSeekerUserId, userId, StringComparison.Ordinal)
            || string.Equals(booking.ProviderUserId, userId, StringComparison.Ordinal)
            || await _context.MarketplaceProviderProfiles.AnyAsync(p => p.Id == booking.ProviderProfileId && p.UserId == userId);

        if (!isParty)
        {
            throw new UnauthorizedAccessException("شما طرف این رزرو نیستید.");
        }

        if (booking.Status is MarketplaceBookingStatus.Completed or MarketplaceBookingStatus.Cancelled)
        {
            throw new InvalidOperationException("برای این رزرو امکان درخواست جایگزینی وجود ندارد.");
        }

        if (await _context.MarketplaceReplacementRequests.AnyAsync(r =>
                r.BookingId == booking.Id && (r.Status == MarketplaceReplacementStatus.Requested
                    || r.Status == MarketplaceReplacementStatus.Searching
                    || r.Status == MarketplaceReplacementStatus.Proposed)))
        {
            throw new InvalidOperationException("برای این رزرو درخواست جایگزینی فعال وجود دارد.");
        }

        var now = DateTime.UtcNow;
        var entity = new ProviderReplacementRequest
        {
            Id = Guid.NewGuid(),
            BookingId = booking.Id,
            RequestedByUserId = userId,
            Reason = dto.Reason,
            Status = MarketplaceReplacementStatus.Requested,
            CreatedAt = now,
            UpdatedAt = now
        };

        _context.MarketplaceReplacementRequests.Add(entity);
        AddHistory(booking.Id, null, entity.Status.ToString(), userId, "درخواست جایگزینی نیرو");
        await _context.SaveChangesAsync();

        await MarketplaceNotifier.SendAsync(_notifications, booking.ServiceSeekerUserId,
            "درخواست جایگزینی نیرو",
            $"برای رزرو «{booking.Title}» درخواست جایگزینی نیرو ثبت شد.",
            booking.Id.ToString(),
            NotificationType.Alert);

        var loaded = await _context.MarketplaceReplacementRequests
            .Include(r => r.Booking)
            .FirstAsync(r => r.Id == entity.Id);
        return await MapAsync(loaded, includeCandidates: true);
    }

    public async Task<ProviderReplacementRequestDto> ResolveAsync(Guid id, ResolveReplacementDto dto, string actorUserId)
    {
        var entity = await _context.MarketplaceReplacementRequests
            .Include(r => r.Booking)
            .FirstOrDefaultAsync(r => r.Id == id)
            ?? throw new KeyNotFoundException("درخواست جایگزینی یافت نشد.");

        if (entity.Status is MarketplaceReplacementStatus.Approved or MarketplaceReplacementStatus.Rejected
            or MarketplaceReplacementStatus.Cancelled)
        {
            throw new InvalidOperationException("این درخواست قبلاً تعیین تکلیف شده است.");
        }

        var booking = entity.Booking ?? await _context.MarketplaceBookings.FirstAsync(b => b.Id == entity.BookingId);
        var now = DateTime.UtcNow;

        if (dto.Approve)
        {
            if (!dto.ProposedProviderProfileId.HasValue)
            {
                throw new InvalidOperationException("انتخاب ارائه‌دهندهٔ جایگزین الزامی است.");
            }

            var candidate = await _context.MarketplaceProviderProfiles
                .FirstOrDefaultAsync(p => p.Id == dto.ProposedProviderProfileId.Value)
                ?? throw new KeyNotFoundException("ارائه‌دهندهٔ جایگزین یافت نشد.");

            if (candidate.Status != MarketplaceProviderStatus.Verified)
            {
                throw new InvalidOperationException("ارائه‌دهندهٔ جایگزین باید تأییدشده باشد.");
            }

            entity.ProposedProviderProfileId = candidate.Id;
            entity.Status = MarketplaceReplacementStatus.Approved;

            booking.ProviderProfileId = candidate.Id;
            booking.ProviderUserId = candidate.UserId;
            booking.Status = MarketplaceBookingStatus.PendingConfirmation;
            booking.ConfirmedAt = null;
            booking.UpdatedAt = now;

            AddHistory(booking.Id, MarketplaceBookingStatus.Confirmed.ToString(), booking.Status.ToString(), actorUserId,
                "جایگزینی ارائه‌دهنده");
        }
        else
        {
            entity.Status = MarketplaceReplacementStatus.Rejected;
        }

        entity.DecisionNote = dto.Note;
        entity.DecidedByUserId = actorUserId;
        entity.DecidedAt = now;
        entity.UpdatedAt = now;

        await _context.SaveChangesAsync();

        await MarketplaceNotifier.SendAsync(_notifications, booking.ServiceSeekerUserId,
            dto.Approve ? "جایگزینی نیرو تأیید شد" : "درخواست جایگزینی رد شد",
            $"نتیجهٔ درخواست جایگزینی برای رزرو «{booking.Title}» ثبت شد.",
            booking.Id.ToString());

        var loaded = await _context.MarketplaceReplacementRequests
            .Include(r => r.Booking)
            .Include(r => r.ProposedProviderProfile)
            .FirstAsync(r => r.Id == entity.Id);
        return await MapAsync(loaded, includeCandidates: true);
    }

    // ================= Helpers =================

    private async Task<List<ProviderReplacementRequest>> LoadManyAsync(List<Guid> ids)
    {
        if (ids.Count == 0) return new List<ProviderReplacementRequest>();
        return await _context.MarketplaceReplacementRequests
            .AsNoTracking()
            .Include(r => r.Booking)
            .Include(r => r.ProposedProviderProfile)
            .Where(r => ids.Contains(r.Id))
            .OrderByDescending(r => r.CreatedAt)
            .ToListAsync();
    }

    private async Task<List<ProviderReplacementCandidateDto>> FindCandidatesAsync(Guid bookingId)
    {
        var booking = await _context.MarketplaceBookings.AsNoTracking().FirstOrDefaultAsync(b => b.Id == bookingId);
        if (booking == null) return new List<ProviderReplacementCandidateDto>();

        var rows = await _context.ServiceListings.AsNoTracking()
            .Where(l => l.CategoryId == booking.CategoryId
                && l.Status == ServiceListingStatus.Published
                && !l.IsDeleted
                && l.ProviderProfileId != booking.ProviderProfileId)
            .Select(l => new
            {
                l.ProviderProfileId,
                ProviderName = l.ProviderProfile.DisplayName,
                ProviderStatus = l.ProviderProfile.Status,
                l.ProviderProfile.RatingAverage
            })
            .Distinct()
            .ToListAsync();

        return rows.Select(r => new ProviderReplacementCandidateDto
        {
            ProviderProfileId = r.ProviderProfileId,
            DisplayName = r.ProviderName,
            Verified = r.ProviderStatus == MarketplaceProviderStatus.Verified,
            RatingAverage = r.RatingAverage,
            Available = r.ProviderStatus == MarketplaceProviderStatus.Verified,
            Reason = r.ProviderStatus == MarketplaceProviderStatus.Verified ? null : "ارائه‌دهنده تأییدشده نیست."
        })
        .Where(c => c.Verified)
        .OrderByDescending(c => c.RatingAverage)
        .Take(20)
        .ToList();
    }

    private async Task<ProviderReplacementRequestDto> MapAsync(ProviderReplacementRequest r, bool includeCandidates)
    {
        var dto = new ProviderReplacementRequestDto
        {
            Id = r.Id,
            BookingId = r.BookingId,
            BookingCode = r.Booking?.Code ?? string.Empty,
            RequestedByUserId = r.RequestedByUserId,
            Reason = r.Reason,
            Status = r.Status,
            ProposedProviderProfileId = r.ProposedProviderProfileId,
            ProposedProviderDisplayName = r.ProposedProviderProfile?.DisplayName,
            DecisionNote = r.DecisionNote,
            DecidedByUserId = r.DecidedByUserId,
            DecidedAt = r.DecidedAt,
            CreatedAt = r.CreatedAt
        };

        if (includeCandidates)
        {
            dto.Candidates = await FindCandidatesAsync(r.BookingId);
        }

        return dto;
    }

    private void AddHistory(Guid entityId, string? from, string to, string? actorUserId, string? reason)
    {
        _context.Add(new MarketplaceStatusHistory
        {
            Id = Guid.NewGuid(),
            EntityType = "Replacement",
            EntityId = entityId,
            FromStatus = from,
            ToStatus = to,
            ActorUserId = actorUserId,
            Reason = reason,
            CreatedAt = DateTime.UtcNow
        });
    }
}
