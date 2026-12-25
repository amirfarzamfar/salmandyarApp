using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Salmandyar.Application.DTOs.Ads;
using Salmandyar.Application.DTOs.Common;
using Salmandyar.Application.Services.Ads;
using Salmandyar.Application.Services.Users;
using Salmandyar.Domain.Entities.Ads;
using Salmandyar.Domain.Enums;
using Salmandyar.Infrastructure.Persistence;

namespace Salmandyar.Infrastructure.Services.Ads;

/// <summary>
/// سرویس نظارت سوپرادمین روی تمام مکالمه‌های آگهی.
/// هر دسترسی با مجوز اختصاصی در <c>AuditLog</c> ثبت می‌شود.
/// </summary>
public class AdMarketplaceMonitorService : IAdMarketplaceMonitorService
{
    private readonly ApplicationDbContext _context;
    private readonly IAuditLogService _auditLogService;

    public AdMarketplaceMonitorService(ApplicationDbContext context, IAuditLogService auditLogService)
    {
        _context = context;
        _auditLogService = auditLogService;
    }

    public async Task<PagedResponse<AdMarketplaceConversationDto>> GetConversationsAsync(AdMarketplaceMonitorQueryDto query, string actorUserId, string? ipAddress)
    {
        var pageNumber = query.PageNumber < 1 ? 1 : query.PageNumber;
        var pageSize = query.PageSize is < 1 or > 100 ? 20 : query.PageSize;

        var q = _context.AdMarketplaceConversations.AsNoTracking().AsQueryable();

        if (query.ConversationStatus.HasValue)
        {
            q = q.Where(c => c.Status == query.ConversationStatus.Value);
        }

        if (query.OnlyReported)
        {
            q = q.Where(c => c.Reports.Any());
        }

        if (!string.IsNullOrWhiteSpace(query.Search))
        {
            var term = query.Search.Trim();
            q = q.Where(c => c.Request.Code.Contains(term) || c.Request.AdListing.Title.Contains(term));
        }

        var totalCount = await q.CountAsync();

        var conversations = await q
            .OrderByDescending(c => c.LastMessageAt ?? c.UpdatedAt)
            .Skip((pageNumber - 1) * pageSize)
            .Take(pageSize)
            .Include(c => c.Request).ThenInclude(r => r.AdListing)
            .Include(c => c.Participants).ThenInclude(p => p.User)
            .ToListAsync();

        var items = conversations.Select(c => new AdMarketplaceConversationDto
        {
            Id = c.Id,
            RequestId = c.RequestId,
            RequestCode = c.Request?.Code ?? string.Empty,
            Status = c.Status,
            AdListingId = c.Request?.AdListingId ?? Guid.Empty,
            AdTitle = c.Request?.AdListing?.Title ?? string.Empty,
            LastMessageAt = c.LastMessageAt,
            UnreadCount = 0,
            CreatedAt = c.CreatedAt,
            UpdatedAt = c.UpdatedAt,
            Participants = c.Participants.Select(p => new AdMarketplaceConversationParticipantDto
            {
                UserId = p.UserId,
                DisplayName = AdMarketplaceMapping.BuildDisplayName(p.User),
                RoleLabel = p.RoleLabel,
                LastReadAt = p.LastReadAt,
                IsOnline = false
            }).ToList()
        }).ToList();

        await WriteAuditAsync(actorUserId, "AdMarketplace.Monitor.Conversations", "AdMarketplaceConversation", null,
            new { PageNumber = pageNumber, PageSize = pageSize, Count = items.Count, query.Search, query.OnlyReported }, ipAddress);

        return new PagedResponse<AdMarketplaceConversationDto>
        {
            Items = items,
            TotalCount = totalCount,
            PageNumber = pageNumber,
            PageSize = pageSize
        };
    }

    public async Task<List<AdMarketplaceMessageDto>?> GetConversationMessagesAsync(Guid conversationId, string actorUserId, string? ipAddress)
    {
        var conversationExists = await _context.AdMarketplaceConversations.AnyAsync(c => c.Id == conversationId);
        if (!conversationExists)
        {
            return null;
        }

        var messages = await _context.AdMarketplaceMessages
            .AsNoTracking()
            .Where(m => m.ConversationId == conversationId)
            .OrderBy(m => m.SentAt)
            .Include(m => m.SenderUser)
            .Include(m => m.Attachments)
            .ToListAsync();

        var roleMap = (await _context.AdMarketplaceConversationParticipants
                .Where(p => p.ConversationId == conversationId)
                .Select(p => new { p.UserId, p.RoleLabel })
                .ToListAsync())
            .ToDictionary(r => r.UserId, r => r.RoleLabel);

        await WriteAuditAsync(actorUserId, "AdMarketplace.Monitor.Messages", "AdMarketplaceConversation", conversationId.ToString(),
            new { MessageCount = messages.Count }, ipAddress);

        return messages.Select(m => AdMarketplaceMapping.MapMessage(
            m,
            actorUserId,
            m.SenderUserId != null ? roleMap.GetValueOrDefault(m.SenderUserId) : null,
            canReply: false)).ToList();
    }

    public async Task<PagedResponse<AdMarketplaceReportDto>> GetReportsAsync(AdMarketplaceRequestQueryDto query)
    {
        var pageNumber = query.PageNumber < 1 ? 1 : query.PageNumber;
        var pageSize = query.PageSize is < 1 or > 100 ? 20 : query.PageSize;

        var q = _context.AdMarketplaceReports.AsNoTracking().AsQueryable();

        var totalCount = await q.CountAsync();

        var items = await q
            .OrderByDescending(r => r.CreatedAt)
            .Skip((pageNumber - 1) * pageSize)
            .Take(pageSize)
            .Select(r => new AdMarketplaceReportDto
            {
                Id = r.Id,
                ConversationId = r.ConversationId,
                RequestId = r.Conversation.RequestId,
                RequestCode = r.Conversation.Request.Code,
                AdTitle = r.Conversation.Request.AdListing.Title,
                ReporterUserId = r.ReporterUserId,
                ReporterName = (r.ReporterUser.FirstName + " " + r.ReporterUser.LastName).Trim(),
                Reason = r.Reason,
                Description = r.Description,
                Status = r.Status,
                ReviewedByName = r.ReviewedByUser == null
                    ? null
                    : (r.ReviewedByUser.FirstName + " " + r.ReviewedByUser.LastName).Trim(),
                ReviewedAt = r.ReviewedAt,
                CreatedAt = r.CreatedAt
            })
            .ToListAsync();

        return new PagedResponse<AdMarketplaceReportDto>
        {
            Items = items,
            TotalCount = totalCount,
            PageNumber = pageNumber,
            PageSize = pageSize
        };
    }

    public async Task<AdMarketplaceReportDto> ReviewReportAsync(Guid reportId, ReviewAdMarketplaceReportDto dto, string actorUserId, string? ipAddress)
    {
        var report = await _context.AdMarketplaceReports
            .Include(r => r.Conversation).ThenInclude(c => c.Request).ThenInclude(req => req.AdListing)
            .Include(r => r.ReporterUser)
            .FirstOrDefaultAsync(r => r.Id == reportId)
            ?? throw new KeyNotFoundException("گزارش یافت نشد.");

        if (dto.Status == AdConversationReportStatus.Open)
        {
            throw new InvalidOperationException("وضعیت بررسی گزارش نامعتبر است.");
        }

        var now = DateTime.UtcNow;
        report.Status = dto.Status;
        report.ReviewedByUserId = actorUserId;
        report.ReviewedAt = now;

        _context.AdMarketplaceTimelineEvents.Add(new AdMarketplaceTimelineEvent
        {
            RequestId = report.Conversation.RequestId,
            EventType = AdMarketplaceTimelineEventType.ReportReviewed,
            Title = dto.Status == AdConversationReportStatus.Reviewed ? "تأیید گزارش تخلف" : "رد گزارش تخلف",
            Description = string.IsNullOrWhiteSpace(dto.Note) ? null : dto.Note!.Trim(),
            ActorUserId = actorUserId,
            OccurredAt = now
        });

        await _context.SaveChangesAsync();

        var reviewer = await _context.Users.FirstOrDefaultAsync(u => u.Id == actorUserId);

        await WriteAuditAsync(actorUserId, "AdMarketplace.Monitor.ReviewReport", "AdMarketplaceReport", reportId.ToString(),
            new { Status = dto.Status.ToString(), dto.Note }, ipAddress);

        return new AdMarketplaceReportDto
        {
            Id = report.Id,
            ConversationId = report.ConversationId,
            RequestId = report.Conversation.RequestId,
            RequestCode = report.Conversation.Request?.Code ?? string.Empty,
            AdTitle = report.Conversation.Request?.AdListing?.Title ?? string.Empty,
            ReporterUserId = report.ReporterUserId,
            ReporterName = AdMarketplaceMapping.BuildDisplayName(report.ReporterUser),
            Reason = report.Reason,
            Description = report.Description,
            Status = report.Status,
            ReviewedByName = AdMarketplaceMapping.BuildDisplayName(reviewer),
            ReviewedAt = report.ReviewedAt,
            CreatedAt = report.CreatedAt
        };
    }

    private async Task WriteAuditAsync(string actorUserId, string action, string entityName, string? entityId, object details, string? ipAddress)
    {
        var payload = details == null ? null : JsonSerializer.Serialize(details);
        await _auditLogService.LogAsync(actorUserId, action, entityName, entityId, payload, ipAddress);
    }
}
