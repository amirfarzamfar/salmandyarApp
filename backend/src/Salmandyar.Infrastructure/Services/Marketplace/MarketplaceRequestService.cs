using Microsoft.EntityFrameworkCore;
using Salmandyar.Application.DTOs.Common;
using Salmandyar.Application.DTOs.Marketplace;
using Salmandyar.Application.Services.Marketplace;
using Salmandyar.Domain.Entities.Marketplace;
using Salmandyar.Domain.Enums;
using Salmandyar.Infrastructure.Persistence;

namespace Salmandyar.Infrastructure.Services.Marketplace;

/// <summary>مدیریت درخواست‌های خدمت ثبت‌شده توسط متقاضیان (خانواده/بیمار/سازمان).</summary>
public class MarketplaceRequestService : IMarketplaceRequestService
{
    private readonly ApplicationDbContext _context;

    public MarketplaceRequestService(ApplicationDbContext context)
    {
        _context = context;
    }

    public async Task<PagedResponse<ServiceRequestDto>> GetPagedAsync(ServiceRequestQueryDto query)
    {
        var pageNumber = query.PageNumber < 1 ? 1 : query.PageNumber;
        var pageSize = query.PageSize is < 1 or > 100 ? 20 : query.PageSize;

        var q = _context.MarketplaceServiceRequests
            .AsNoTracking()
            .Where(r => !r.IsDeleted)
            .AsQueryable();

        if (!string.IsNullOrWhiteSpace(query.Search))
        {
            var term = query.Search.Trim();
            q = q.Where(r => r.Title.Contains(term) || r.Code.Contains(term));
        }

        if (query.Status.HasValue) q = q.Where(r => r.Status == query.Status.Value);
        if (query.CategoryId.HasValue) q = q.Where(r => r.CategoryId == query.CategoryId.Value);
        if (!string.IsNullOrWhiteSpace(query.City)) q = q.Where(r => r.City == query.City);

        var totalCount = await q.CountAsync();

        var ids = await q
            .OrderByDescending(r => r.CreatedAt)
            .Skip((pageNumber - 1) * pageSize)
            .Take(pageSize)
            .Select(r => r.Id)
            .ToListAsync();

        var items = await LoadManyAsync(ids);

        return new PagedResponse<ServiceRequestDto>
        {
            Items = items.Select(Map).ToList(),
            TotalCount = totalCount,
            PageNumber = pageNumber,
            PageSize = pageSize
        };
    }

    public async Task<ServiceRequestDto?> GetByIdAsync(Guid id)
    {
        var request = await LoadAsync(id);
        return request == null ? null : Map(request);
    }

    public async Task<List<ServiceRequestDto>> GetMyRequestsAsync(string userId)
    {
        var ids = await _context.MarketplaceServiceRequests
            .AsNoTracking()
            .Where(r => !r.IsDeleted && r.ServiceSeekerUserId == userId)
            .OrderByDescending(r => r.CreatedAt)
            .Select(r => r.Id)
            .ToListAsync();

        var items = await LoadManyAsync(ids);
        return items.Select(Map).ToList();
    }

    public async Task<ServiceRequestDto> CreateAsync(string userId, CreateServiceRequestDto dto)
    {
        if (!await _context.MarketplaceCategories.AnyAsync(c => c.Id == dto.CategoryId))
        {
            throw new InvalidOperationException("دسته‌بندی انتخاب‌شده یافت نشد.");
        }

        if (dto.ServiceListingId.HasValue &&
            !await _context.ServiceListings.AnyAsync(l => l.Id == dto.ServiceListingId.Value))
        {
            throw new InvalidOperationException("خدمت انتخاب‌شده یافت نشد.");
        }

        if (dto.CareRecipientId.HasValue &&
            !await _context.CareRecipients.AnyAsync(c => c.Id == dto.CareRecipientId.Value))
        {
            throw new InvalidOperationException("پروندهٔ بیمار انتخاب‌شده یافت نشد.");
        }

        var now = DateTime.UtcNow;
        var code = await GenerateUniqueCodeAsync();

        var request = new MarketplaceServiceRequest
        {
            Id = Guid.NewGuid(),
            Code = code,
            ServiceSeekerUserId = userId,
            CareRecipientId = dto.CareRecipientId,
            CategoryId = dto.CategoryId,
            ServiceListingId = dto.ServiceListingId,
            Title = string.IsNullOrWhiteSpace(dto.Title) ? "درخواست خدمت" : dto.Title.Trim(),
            Description = dto.Description,
            Province = dto.Province,
            City = dto.City,
            Area = dto.Area,
            Address = dto.Address,
            PreferredStartAt = dto.PreferredStartAt,
            DurationMinutes = dto.DurationMinutes,
            Frequency = dto.Frequency,
            BudgetAmount = dto.BudgetAmount,
            Status = dto.Submit ? MarketplaceRequestStatus.Submitted : MarketplaceRequestStatus.Draft,
            SubmittedAt = dto.Submit ? now : null,
            CreatedAt = now,
            UpdatedAt = now
        };

        _context.MarketplaceServiceRequests.Add(request);
        AddHistory("Request", request.Id, null, request.Status.ToString(), userId, null);

        await _context.SaveChangesAsync();

        var created = await LoadAsync(request.Id);
        return Map(created!);
    }

    public async Task<ServiceRequestDto> UpdateAsync(string userId, Guid id, UpdateServiceRequestDto dto)
    {
        var request = await _context.MarketplaceServiceRequests.FirstOrDefaultAsync(r => r.Id == id)
            ?? throw new KeyNotFoundException("درخواست خدمت یافت نشد.");

        EnsureOwnership(userId, request);

        if (request.Status is not MarketplaceRequestStatus.Draft and not MarketplaceRequestStatus.Submitted)
        {
            throw new InvalidOperationException("در این وضعیت امکان ویرایش درخواست وجود ندارد.");
        }

        if (!await _context.MarketplaceCategories.AnyAsync(c => c.Id == dto.CategoryId))
        {
            throw new InvalidOperationException("دسته‌بندی انتخاب‌شده یافت نشد.");
        }

        if (dto.CareRecipientId.HasValue &&
            !await _context.CareRecipients.AnyAsync(c => c.Id == dto.CareRecipientId.Value))
        {
            throw new InvalidOperationException("پروندهٔ بیمار انتخاب‌شده یافت نشد.");
        }

        request.CategoryId = dto.CategoryId;
        request.CareRecipientId = dto.CareRecipientId;
        request.Title = string.IsNullOrWhiteSpace(dto.Title) ? request.Title : dto.Title.Trim();
        request.Description = dto.Description;
        request.Province = dto.Province;
        request.City = dto.City;
        request.Area = dto.Area;
        request.Address = dto.Address;
        request.PreferredStartAt = dto.PreferredStartAt;
        request.DurationMinutes = dto.DurationMinutes;
        request.Frequency = dto.Frequency;
        request.BudgetAmount = dto.BudgetAmount;
        request.UpdatedAt = DateTime.UtcNow;

        await _context.SaveChangesAsync();

        var updated = await LoadAsync(request.Id);
        return Map(updated!);
    }

    public async Task<ServiceRequestDto> SubmitAsync(string userId, Guid id)
    {
        var request = await _context.MarketplaceServiceRequests.FirstOrDefaultAsync(r => r.Id == id)
            ?? throw new KeyNotFoundException("درخواست خدمت یافت نشد.");

        EnsureOwnership(userId, request);

        if (request.Status == MarketplaceRequestStatus.Submitted)
        {
            var existing = await LoadAsync(request.Id);
            return Map(existing!);
        }

        if (request.Status != MarketplaceRequestStatus.Draft)
        {
            throw new InvalidOperationException("تنها درخواست پیش‌نویس قابل ارسال است.");
        }

        AddHistory("Request", request.Id, request.Status.ToString(), MarketplaceRequestStatus.Submitted.ToString(), userId, null);

        request.Status = MarketplaceRequestStatus.Submitted;
        request.SubmittedAt = DateTime.UtcNow;
        request.UpdatedAt = DateTime.UtcNow;

        await _context.SaveChangesAsync();

        var submitted = await LoadAsync(request.Id);
        return Map(submitted!);
    }

    public async Task<ServiceRequestDto> CancelAsync(string userId, Guid id)
    {
        var request = await _context.MarketplaceServiceRequests.FirstOrDefaultAsync(r => r.Id == id)
            ?? throw new KeyNotFoundException("درخواست خدمت یافت نشد.");

        EnsureOwnership(userId, request);

        if (request.Status is MarketplaceRequestStatus.Cancelled or MarketplaceRequestStatus.Closed)
        {
            throw new InvalidOperationException("این درخواست قبلاً بسته یا لغو شده است.");
        }

        AddHistory("Request", request.Id, request.Status.ToString(), MarketplaceRequestStatus.Cancelled.ToString(), userId, null);

        request.Status = MarketplaceRequestStatus.Cancelled;
        request.ClosedAt = DateTime.UtcNow;
        request.UpdatedAt = DateTime.UtcNow;

        await _context.SaveChangesAsync();

        var cancelled = await LoadAsync(request.Id);
        return Map(cancelled!);
    }

    public async Task<ServiceRequestDto> UpdateStatusAsync(Guid id, UpdateServiceRequestStatusDto dto, string actorUserId)
    {
        var request = await _context.MarketplaceServiceRequests.FirstOrDefaultAsync(r => r.Id == id)
            ?? throw new KeyNotFoundException("درخواست خدمت یافت نشد.");

        var from = request.Status;
        var now = DateTime.UtcNow;

        request.Status = dto.Status;
        request.ReviewedByUserId = actorUserId;
        request.ReviewedAt = now;
        request.UpdatedAt = now;

        if (dto.Status == MarketplaceRequestStatus.NoProviderFound)
        {
            request.RejectionReason = dto.Note;
        }

        if (dto.Status is MarketplaceRequestStatus.Cancelled or MarketplaceRequestStatus.Closed)
        {
            request.ClosedAt = now;
        }

        AddHistory("Request", request.Id, from.ToString(), dto.Status.ToString(), actorUserId, dto.Note);

        await _context.SaveChangesAsync();

        var updated = await LoadAsync(request.Id);
        return Map(updated!);
    }

    // ================= Helpers =================

    private Task<MarketplaceServiceRequest?> LoadAsync(Guid id) =>
        _context.MarketplaceServiceRequests
            .Include(r => r.ServiceSeekerUser)
            .Include(r => r.CareRecipient)
            .Include(r => r.Category)
            .FirstOrDefaultAsync(r => r.Id == id);

    private async Task<List<MarketplaceServiceRequest>> LoadManyAsync(List<Guid> ids)
    {
        if (ids.Count == 0)
        {
            return new List<MarketplaceServiceRequest>();
        }

        return await _context.MarketplaceServiceRequests
            .AsNoTracking()
            .Include(r => r.ServiceSeekerUser)
            .Include(r => r.CareRecipient)
            .Include(r => r.Category)
            .Where(r => ids.Contains(r.Id))
            .OrderByDescending(r => r.CreatedAt)
            .ToListAsync();
    }

    private static void EnsureOwnership(string userId, MarketplaceServiceRequest request)
    {
        if (!string.Equals(request.ServiceSeekerUserId, userId, StringComparison.Ordinal))
        {
            throw new UnauthorizedAccessException("شما مجاز به تغییر این درخواست نیستید.");
        }
    }

    private async Task<string> GenerateUniqueCodeAsync()
    {
        for (var attempt = 0; attempt < 20; attempt++)
        {
            var candidate = MarketplaceHelpers.GenerateCode("REQ");
            if (!await _context.MarketplaceServiceRequests.AnyAsync(r => r.Code == candidate))
            {
                return candidate;
            }
        }

        return DateTime.UtcNow.Ticks.ToString();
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

    private static ServiceRequestDto Map(MarketplaceServiceRequest r)
    {
        return new ServiceRequestDto
        {
            Id = r.Id,
            Code = r.Code,
            ServiceSeekerUserId = r.ServiceSeekerUserId,
            ServiceSeekerName = r.ServiceSeekerUser == null
                ? null
                : string.Join(" ", new[] { r.ServiceSeekerUser.FirstName, r.ServiceSeekerUser.LastName }
                    .Where(x => !string.IsNullOrWhiteSpace(x))),
            CareRecipientId = r.CareRecipientId,
            CareRecipientName = r.CareRecipient == null
                ? null
                : $"{r.CareRecipient.FirstName} {r.CareRecipient.LastName}".Trim(),
            CategoryId = r.CategoryId,
            CategoryTitle = r.Category?.Title ?? string.Empty,
            ServiceListingId = r.ServiceListingId,
            Title = r.Title,
            Description = r.Description,
            Province = r.Province,
            City = r.City,
            Area = r.Area,
            Address = r.Address,
            PreferredStartAt = r.PreferredStartAt,
            DurationMinutes = r.DurationMinutes,
            Frequency = r.Frequency,
            BudgetAmount = r.BudgetAmount,
            Status = r.Status,
            RejectionReason = r.RejectionReason,
            SubmittedAt = r.SubmittedAt,
            ClosedAt = r.ClosedAt,
            CreatedAt = r.CreatedAt
        };
    }
}
