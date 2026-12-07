using Microsoft.EntityFrameworkCore;
using Salmandyar.Application.DTOs.Common;
using Salmandyar.Application.DTOs.Marketplace;
using Salmandyar.Application.Services.Marketplace;
using Salmandyar.Application.Services.Notifications;
using Salmandyar.Domain.Entities.Marketplace;
using Salmandyar.Domain.Enums;
using Salmandyar.Infrastructure.Persistence;

namespace Salmandyar.Infrastructure.Services.Marketplace;

/// <summary>مدیریت شکایت‌ها و اختلافات یار بازار.</summary>
public class MarketplaceComplaintService : IMarketplaceComplaintService
{
    private readonly ApplicationDbContext _context;
    private readonly IUserNotificationService _notifications;

    public MarketplaceComplaintService(ApplicationDbContext context, IUserNotificationService notifications)
    {
        _context = context;
        _notifications = notifications;
    }

    public async Task<PagedResponse<MarketplaceComplaintDto>> GetPagedAsync(ComplaintQueryDto query)
    {
        var pageNumber = query.PageNumber < 1 ? 1 : query.PageNumber;
        var pageSize = query.PageSize is < 1 or > 100 ? 20 : query.PageSize;

        var q = _context.MarketplaceComplaints.AsNoTracking().Where(c => !c.IsDeleted);
        if (!string.IsNullOrWhiteSpace(query.Search))
        {
            var term = query.Search.Trim();
            q = q.Where(c => c.Title.Contains(term) || c.Code.Contains(term));
        }
        if (query.Status.HasValue) q = q.Where(c => c.Status == query.Status.Value);
        if (query.Type.HasValue) q = q.Where(c => c.Type == query.Type.Value);
        if (query.AgainstProviderProfileId.HasValue) q = q.Where(c => c.AgainstProviderProfileId == query.AgainstProviderProfileId.Value);

        var total = await q.CountAsync();
        var ids = await q.OrderByDescending(c => c.CreatedAt)
            .Skip((pageNumber - 1) * pageSize).Take(pageSize)
            .Select(c => c.Id).ToListAsync();

        var items = await LoadManyAsync(ids);
        return new PagedResponse<MarketplaceComplaintDto>
        {
            Items = items.Select(Map).ToList(),
            TotalCount = total,
            PageNumber = pageNumber,
            PageSize = pageSize
        };
    }

    public async Task<List<MarketplaceComplaintDto>> GetMineAsync(string userId)
    {
        var ids = await _context.MarketplaceComplaints.AsNoTracking()
            .Where(c => !c.IsDeleted && c.ComplainantUserId == userId)
            .OrderByDescending(c => c.CreatedAt)
            .Select(c => c.Id).ToListAsync();
        var items = await LoadManyAsync(ids);
        return items.Select(Map).ToList();
    }

    public async Task<MarketplaceComplaintDto?> GetByIdAsync(Guid id)
    {
        var entity = await LoadAsync(id);
        return entity == null ? null : Map(entity);
    }

    public async Task<MarketplaceComplaintDto> CreateAsync(string userId, CreateComplaintDto dto)
    {
        if (dto.BookingId.HasValue)
        {
            var booking = await _context.MarketplaceBookings.AsNoTracking().FirstOrDefaultAsync(b => b.Id == dto.BookingId.Value);
            if (booking == null) throw new KeyNotFoundException("رزرو یافت نشد.");
            var isParty = booking.ServiceSeekerUserId == userId
                || booking.ProviderUserId == userId
                || await _context.MarketplaceProviderProfiles.AnyAsync(p => p.Id == booking.ProviderProfileId && p.UserId == userId);
            if (!isParty) throw new UnauthorizedAccessException("شما طرف این رزرو نیستید.");
        }

        var now = DateTime.UtcNow;
        var complaint = new MarketplaceComplaint
        {
            Id = Guid.NewGuid(),
            Code = await GenerateUniqueCodeAsync(),
            ComplainantUserId = userId,
            BookingId = dto.BookingId,
            ServiceRequestId = dto.ServiceRequestId,
            AgainstProviderProfileId = dto.AgainstProviderProfileId,
            Type = dto.Type,
            Title = dto.Title.Trim(),
            Description = dto.Description,
            AttachmentPathsJson = MarketplaceHelpers.SerializeStringList(dto.AttachmentPaths),
            Status = MarketplaceComplaintStatus.Open,
            CreatedAt = now,
            UpdatedAt = now
        };

        _context.MarketplaceComplaints.Add(complaint);
        AddHistory(complaint.Id, null, complaint.Status.ToString(), userId, "ثبت شکایت");
        await _context.SaveChangesAsync();

        var created = await LoadAsync(complaint.Id);
        return Map(created!);
    }

    public async Task<MarketplaceComplaintDto> ProviderRespondAsync(string userId, Guid id, ProviderComplaintResponseDto dto)
    {
        var complaint = await _context.MarketplaceComplaints.FirstOrDefaultAsync(c => c.Id == id)
            ?? throw new KeyNotFoundException("شکایت یافت نشد.");

        var isProvider = complaint.AgainstProviderProfileId.HasValue
            && await _context.MarketplaceProviderProfiles.AnyAsync(p => p.Id == complaint.AgainstProviderProfileId.Value && p.UserId == userId);
        if (!isProvider)
        {
            throw new UnauthorizedAccessException("تنها ارائه‌دهندهٔ مرتبط می‌تواند پاسخ دهد.");
        }

        var from = complaint.Status;
        complaint.ProviderResponse = dto.Response;
        complaint.ProviderRespondedAt = DateTime.UtcNow;
        if (complaint.Status == MarketplaceComplaintStatus.AwaitingProvider)
        {
            complaint.Status = MarketplaceComplaintStatus.UnderReview;
        }
        complaint.UpdatedAt = DateTime.UtcNow;
        AddHistory(complaint.Id, from.ToString(), complaint.Status.ToString(), userId, "پاسخ ارائه‌دهنده");

        await _context.SaveChangesAsync();

        await MarketplaceNotifier.SendAsync(_notifications, complaint.ComplainantUserId,
            "پاسخ ارائه‌دهنده به شکایت",
            $"ارائه‌دهنده به شکایت «{complaint.Title}» پاسخ داد.",
            complaint.Id.ToString());

        var updated = await LoadAsync(complaint.Id);
        return Map(updated!);
    }

    public async Task<MarketplaceComplaintDto> ResolveAsync(Guid id, ResolveComplaintDto dto, string actorUserId)
    {
        var complaint = await _context.MarketplaceComplaints.FirstOrDefaultAsync(c => c.Id == id)
            ?? throw new KeyNotFoundException("شکایت یافت نشد.");

        var from = complaint.Status;
        complaint.Status = dto.Status;
        complaint.ResolutionNote = dto.ResolutionNote;
        complaint.ResolvedByUserId = actorUserId;
        complaint.ResolvedAt = DateTime.UtcNow;
        complaint.UpdatedAt = DateTime.UtcNow;
        AddHistory(complaint.Id, from.ToString(), complaint.Status.ToString(), actorUserId, dto.ResolutionNote);

        await _context.SaveChangesAsync();

        await MarketplaceNotifier.SendAsync(_notifications, complaint.ComplainantUserId,
            "به‌روزرسانی وضعیت شکایت",
            $"وضعیت شکایت «{complaint.Title}» به‌روزرسانی شد.",
            complaint.Id.ToString(),
            dto.Status == MarketplaceComplaintStatus.Resolved ? NotificationType.System : NotificationType.Alert);

        var updated = await LoadAsync(complaint.Id);
        return Map(updated!);
    }

    public async Task DeleteAsync(string userId, Guid id)
    {
        var complaint = await _context.MarketplaceComplaints.FirstOrDefaultAsync(c => c.Id == id)
            ?? throw new KeyNotFoundException("شکایت یافت نشد.");

        if (!string.Equals(complaint.ComplainantUserId, userId, StringComparison.Ordinal))
        {
            throw new UnauthorizedAccessException("شما مجاز به حذف این شکایت نیستید.");
        }

        complaint.IsDeleted = true;
        complaint.UpdatedAt = DateTime.UtcNow;
        await _context.SaveChangesAsync();
    }

    // ================= Helpers =================

    private Task<MarketplaceComplaint?> LoadAsync(Guid id) =>
        _context.MarketplaceComplaints
            .Include(c => c.Booking)
            .Include(c => c.AgainstProviderProfile)
            .FirstOrDefaultAsync(c => c.Id == id);

    private async Task<List<MarketplaceComplaint>> LoadManyAsync(List<Guid> ids)
    {
        if (ids.Count == 0) return new List<MarketplaceComplaint>();
        return await _context.MarketplaceComplaints
            .AsNoTracking()
            .Include(c => c.Booking)
            .Include(c => c.AgainstProviderProfile)
            .Where(c => ids.Contains(c.Id))
            .OrderByDescending(c => c.CreatedAt)
            .ToListAsync();
    }

    private async Task<string> GenerateUniqueCodeAsync()
    {
        for (var attempt = 0; attempt < 20; attempt++)
        {
            var candidate = MarketplaceHelpers.GenerateCode("CMP");
            if (!await _context.MarketplaceComplaints.AnyAsync(c => c.Code == candidate))
            {
                return candidate;
            }
        }
        return DateTime.UtcNow.Ticks.ToString();
    }

    private void AddHistory(Guid entityId, string? from, string to, string? actorUserId, string? reason)
    {
        _context.Add(new MarketplaceStatusHistory
        {
            Id = Guid.NewGuid(),
            EntityType = "Complaint",
            EntityId = entityId,
            FromStatus = from,
            ToStatus = to,
            ActorUserId = actorUserId,
            Reason = reason,
            CreatedAt = DateTime.UtcNow
        });
    }

    private static MarketplaceComplaintDto Map(MarketplaceComplaint c) => new()
    {
        Id = c.Id,
        Code = c.Code,
        ComplainantUserId = c.ComplainantUserId,
        ComplainantName = c.ComplainantName,
        BookingId = c.BookingId,
        BookingCode = c.Booking?.Code,
        ServiceRequestId = c.ServiceRequestId,
        AgainstProviderProfileId = c.AgainstProviderProfileId,
        AgainstProviderDisplayName = c.AgainstProviderProfile?.DisplayName,
        Type = c.Type,
        Title = c.Title,
        Description = c.Description,
        Attachments = MarketplaceHelpers.DeserializeStringList(c.AttachmentPathsJson),
        Status = c.Status,
        ProviderResponse = c.ProviderResponse,
        ProviderRespondedAt = c.ProviderRespondedAt,
        ResolutionNote = c.ResolutionNote,
        ResolvedByUserId = c.ResolvedByUserId,
        ResolvedAt = c.ResolvedAt,
        CreatedAt = c.CreatedAt,
        UpdatedAt = c.UpdatedAt
    };
}
