using Microsoft.EntityFrameworkCore;
using Salmandyar.Application.DTOs.Common;
using Salmandyar.Application.DTOs.Marketplace;
using Salmandyar.Application.Services.Marketplace;
using Salmandyar.Application.Services.Notifications;
using Salmandyar.Domain.Entities.Marketplace;
using Salmandyar.Domain.Enums;
using Salmandyar.Infrastructure.Persistence;

namespace Salmandyar.Infrastructure.Services.Marketplace;

/// <summary>مرکز ارتباط با مشتری و تیکت‌های پشتیبانی بازار.</summary>
public class MarketplaceSupportService : IMarketplaceSupportService
{
    private readonly ApplicationDbContext _context;
    private readonly IUserNotificationService _notifications;

    public MarketplaceSupportService(ApplicationDbContext context, IUserNotificationService notifications)
    {
        _context = context;
        _notifications = notifications;
    }

    public async Task<PagedResponse<SupportTicketDto>> GetPagedAsync(SupportTicketQueryDto query, string? requesterUserId)
    {
        var pageNumber = query.PageNumber < 1 ? 1 : query.PageNumber;
        var pageSize = query.PageSize is < 1 or > 100 ? 20 : query.PageSize;

        var q = _context.MarketplaceSupportTickets.AsNoTracking().Where(t => !t.IsDeleted);
        if (!string.IsNullOrWhiteSpace(requesterUserId))
        {
            q = q.Where(t => t.CreatedByUserId == requesterUserId);
        }
        else if (query.MineOnly == true)
        {
            q = q.Where(t => false);
        }

        if (!string.IsNullOrWhiteSpace(query.Search))
        {
            var term = query.Search.Trim();
            q = q.Where(t => t.Subject.Contains(term) || t.Code.Contains(term));
        }
        if (query.Status.HasValue) q = q.Where(t => t.Status == query.Status.Value);
        if (query.Category.HasValue) q = q.Where(t => t.Category == query.Category.Value);
        if (query.Priority.HasValue) q = q.Where(t => t.Priority == query.Priority.Value);
        if (!string.IsNullOrWhiteSpace(query.AssignedToUserId)) q = q.Where(t => t.AssignedToUserId == query.AssignedToUserId);

        var total = await q.CountAsync();
        var ids = await q.OrderByDescending(t => t.UpdatedAt)
            .Skip((pageNumber - 1) * pageSize).Take(pageSize)
            .Select(t => t.Id).ToListAsync();

        var items = await LoadManyAsync(ids, includeMessages: false);
        return new PagedResponse<SupportTicketDto>
        {
            Items = items.Select(t => Map(t)).ToList(),
            TotalCount = total,
            PageNumber = pageNumber,
            PageSize = pageSize
        };
    }

    public async Task<List<SupportTicketDto>> GetMineAsync(string userId)
    {
        var ids = await _context.MarketplaceSupportTickets.AsNoTracking()
            .Where(t => !t.IsDeleted && t.CreatedByUserId == userId)
            .OrderByDescending(t => t.UpdatedAt)
            .Select(t => t.Id).ToListAsync();
        var items = await LoadManyAsync(ids, includeMessages: false);
        return items.Select(t => Map(t)).ToList();
    }

    public async Task<SupportTicketDto?> GetByIdAsync(Guid id, string? requesterUserId, bool staffView)
    {
        var ticket = await _context.MarketplaceSupportTickets
            .Include(t => t.Messages)
            .FirstOrDefaultAsync(t => t.Id == id);

        if (ticket == null) return null;

        if (!staffView && !string.IsNullOrWhiteSpace(requesterUserId)
            && !string.Equals(ticket.CreatedByUserId, requesterUserId, StringComparison.Ordinal))
        {
            throw new UnauthorizedAccessException("شما مجاز به مشاهدهٔ این تیکت نیستید.");
        }

        return Map(ticket);
    }

    public async Task<SupportTicketDto> CreateAsync(string userId, CreateSupportTicketDto dto)
    {
        var now = DateTime.UtcNow;
        var name = await GetUserNameAsync(userId);

        var ticket = new MarketplaceSupportTicket
        {
            Id = Guid.NewGuid(),
            Code = await GenerateUniqueCodeAsync(),
            CreatedByUserId = userId,
            CreatedByName = name,
            BookingId = dto.BookingId,
            ServiceRequestId = dto.ServiceRequestId,
            Category = dto.Category,
            Status = MarketplaceSupportStatus.Open,
            Priority = dto.Priority,
            Subject = dto.Subject.Trim(),
            CreatedAt = now,
            UpdatedAt = now
        };

        _context.MarketplaceSupportTickets.Add(ticket);

        if (!string.IsNullOrWhiteSpace(dto.FirstMessage))
        {
            _context.MarketplaceSupportMessages.Add(new MarketplaceSupportMessage
            {
                Id = Guid.NewGuid(),
                TicketId = ticket.Id,
                AuthorUserId = userId,
                AuthorName = name,
                IsStaff = false,
                Body = dto.FirstMessage!,
                CreatedAt = now
            });
        }

        AddHistory(ticket.Id, null, ticket.Status.ToString(), userId, "ثبت تیکت");
        await _context.SaveChangesAsync();

        var created = await _context.MarketplaceSupportTickets
            .Include(t => t.Messages)
            .FirstAsync(t => t.Id == ticket.Id);
        return Map(created);
    }

    public async Task<SupportTicketDto> AddMessageAsync(string userId, Guid id, AddSupportMessageDto dto, bool isStaff)
    {
        var ticket = await _context.MarketplaceSupportTickets
            .Include(t => t.Messages)
            .FirstOrDefaultAsync(t => t.Id == id && !t.IsDeleted)
            ?? throw new KeyNotFoundException("تیکت یافت نشد.");

        if (!isStaff && !string.Equals(ticket.CreatedByUserId, userId, StringComparison.Ordinal))
        {
            throw new UnauthorizedAccessException("شما مجاز به ارسال پیام در این تیکت نیستید.");
        }

        var now = DateTime.UtcNow;
        var name = await GetUserNameAsync(userId);

        _context.MarketplaceSupportMessages.Add(new MarketplaceSupportMessage
        {
            Id = Guid.NewGuid(),
            TicketId = ticket.Id,
            AuthorUserId = userId,
            AuthorName = name,
            IsStaff = isStaff,
            Body = dto.Body,
            AttachmentPathsJson = MarketplaceHelpers.SerializeStringList(dto.AttachmentPaths),
            CreatedAt = now
        });

        var from = ticket.Status;
        if (isStaff)
        {
            ticket.FirstRespondedAt ??= now;
            if (ticket.Status == MarketplaceSupportStatus.Open)
            {
                ticket.Status = MarketplaceSupportStatus.WaitingForCustomer;
            }
        }
        else if (ticket.Status is MarketplaceSupportStatus.WaitingForCustomer or MarketplaceSupportStatus.Resolved)
        {
            ticket.Status = MarketplaceSupportStatus.WaitingForSupport;
        }

        ticket.UpdatedAt = now;
        if (from != ticket.Status)
        {
            AddHistory(ticket.Id, from.ToString(), ticket.Status.ToString(), userId, "پیام جدید");
        }

        await _context.SaveChangesAsync();

        var notifyTarget = isStaff ? ticket.CreatedByUserId : ticket.AssignedToUserId;
        await MarketplaceNotifier.SendAsync(_notifications, notifyTarget,
            "پیام جدید پشتیبانی",
            $"تیکت «{ticket.Subject}» پیام جدیدی دریافت کرد.",
            ticket.Id.ToString());

        var updated = await _context.MarketplaceSupportTickets
            .Include(t => t.Messages)
            .FirstAsync(t => t.Id == ticket.Id);
        return Map(updated);
    }

    public async Task<SupportTicketDto> UpdateAsync(Guid id, UpdateSupportTicketDto dto, string actorUserId, bool isStaff)
    {
        if (!isStaff)
        {
            throw new UnauthorizedAccessException("این عملیات تنها برای تیم پشتیبانی مجاز است.");
        }

        var ticket = await _context.MarketplaceSupportTickets
            .Include(t => t.Messages)
            .FirstOrDefaultAsync(t => t.Id == id && !t.IsDeleted)
            ?? throw new KeyNotFoundException("تیکت یافت نشد.");

        var from = ticket.Status;
        var now = DateTime.UtcNow;

        if (dto.Priority.HasValue) ticket.Priority = dto.Priority.Value;
        if (dto.AssignedToUserId != null)
        {
            ticket.AssignedToUserId = string.IsNullOrWhiteSpace(dto.AssignedToUserId) ? null : dto.AssignedToUserId;
        }
        if (dto.ResolutionNote != null) ticket.ResolutionNote = dto.ResolutionNote;
        if (dto.Status.HasValue)
        {
            ticket.Status = dto.Status.Value;
            if (ticket.Status == MarketplaceSupportStatus.Resolved) ticket.ResolvedAt = now;
            if (ticket.Status == MarketplaceSupportStatus.Closed)
            {
                ticket.ResolvedAt ??= now;
                ticket.ClosedAt = now;
            }
        }

        ticket.UpdatedAt = now;
        if (from != ticket.Status)
        {
            AddHistory(ticket.Id, from.ToString(), ticket.Status.ToString(), actorUserId, dto.ResolutionNote);
        }

        await _context.SaveChangesAsync();

        await MarketplaceNotifier.SendAsync(_notifications, ticket.CreatedByUserId,
            "به‌روزرسانی تیکت پشتیبانی",
            $"وضعیت تیکت «{ticket.Subject}» به‌روزرسانی شد.",
            ticket.Id.ToString());

        var updated = await _context.MarketplaceSupportTickets
            .Include(t => t.Messages)
            .FirstAsync(t => t.Id == ticket.Id);
        return Map(updated);
    }

    public async Task<SupportTicketDto> RateAsync(string userId, Guid id, RateSupportTicketDto dto)
    {
        var ticket = await _context.MarketplaceSupportTickets
            .Include(t => t.Messages)
            .FirstOrDefaultAsync(t => t.Id == id && !t.IsDeleted)
            ?? throw new KeyNotFoundException("تیکت یافت نشد.");

        if (!string.Equals(ticket.CreatedByUserId, userId, StringComparison.Ordinal))
        {
            throw new UnauthorizedAccessException("شما مجاز به امتیازدهی این تیکت نیستید.");
        }

        ticket.SatisfactionRating = dto.SatisfactionRating;
        ticket.UpdatedAt = DateTime.UtcNow;
        await _context.SaveChangesAsync();

        return Map(ticket);
    }

    public async Task DeleteAsync(string userId, Guid id)
    {
        var ticket = await _context.MarketplaceSupportTickets.FirstOrDefaultAsync(t => t.Id == id)
            ?? throw new KeyNotFoundException("تیکت یافت نشد.");

        if (!string.Equals(ticket.CreatedByUserId, userId, StringComparison.Ordinal))
        {
            throw new UnauthorizedAccessException("شما مجاز به حذف این تیکت نیستید.");
        }

        ticket.IsDeleted = true;
        ticket.UpdatedAt = DateTime.UtcNow;
        await _context.SaveChangesAsync();
    }

    // ================= Helpers =================

    private async Task<List<MarketplaceSupportTicket>> LoadManyAsync(List<Guid> ids, bool includeMessages)
    {
        if (ids.Count == 0) return new List<MarketplaceSupportTicket>();
        IQueryable<MarketplaceSupportTicket> q = _context.MarketplaceSupportTickets.AsNoTracking();
        if (includeMessages) q = q.Include(t => t.Messages);
        return await q.Where(t => ids.Contains(t.Id)).OrderByDescending(t => t.UpdatedAt).ToListAsync();
    }

    private async Task<string?> GetUserNameAsync(string userId)
    {
        var user = await _context.Users.AsNoTracking().FirstOrDefaultAsync(u => u.Id == userId);
        if (user == null) return null;
        var name = string.Join(" ", new[] { user.FirstName, user.LastName }.Where(x => !string.IsNullOrWhiteSpace(x)));
        return string.IsNullOrWhiteSpace(name) ? null : name;
    }

    private async Task<string> GenerateUniqueCodeAsync()
    {
        for (var attempt = 0; attempt < 20; attempt++)
        {
            var candidate = MarketplaceHelpers.GenerateCode("TKT");
            if (!await _context.MarketplaceSupportTickets.AnyAsync(t => t.Code == candidate))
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
            EntityType = "SupportTicket",
            EntityId = entityId,
            FromStatus = from,
            ToStatus = to,
            ActorUserId = actorUserId,
            Reason = reason,
            CreatedAt = DateTime.UtcNow
        });
    }

    private static SupportTicketDto Map(MarketplaceSupportTicket t) => new()
    {
        Id = t.Id,
        Code = t.Code,
        CreatedByUserId = t.CreatedByUserId,
        CreatedByName = t.CreatedByName,
        BookingId = t.BookingId,
        ServiceRequestId = t.ServiceRequestId,
        Category = t.Category,
        Status = t.Status,
        Priority = t.Priority,
        Subject = t.Subject,
        AssignedToUserId = t.AssignedToUserId,
        ResolutionNote = t.ResolutionNote,
        FirstRespondedAt = t.FirstRespondedAt,
        ResolvedAt = t.ResolvedAt,
        ClosedAt = t.ClosedAt,
        SatisfactionRating = t.SatisfactionRating,
        MessageCount = t.Messages?.Count ?? 0,
        CreatedAt = t.CreatedAt,
        UpdatedAt = t.UpdatedAt,
        Messages = t.Messages?
            .OrderBy(m => m.CreatedAt)
            .Select(m => new SupportMessageDto
            {
                Id = m.Id,
                AuthorUserId = m.AuthorUserId,
                AuthorName = m.AuthorName,
                IsStaff = m.IsStaff,
                Body = m.Body,
                Attachments = MarketplaceHelpers.DeserializeStringList(m.AttachmentPathsJson),
                CreatedAt = m.CreatedAt
            }).ToList() ?? new List<SupportMessageDto>()
    };
}
