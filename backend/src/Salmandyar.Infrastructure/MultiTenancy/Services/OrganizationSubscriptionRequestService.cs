using Microsoft.EntityFrameworkCore;
using Salmandyar.Application.Common.Interfaces;
using Salmandyar.Application.DTOs.Common;
using Salmandyar.Application.DTOs.MultiTenancy;
using Salmandyar.Application.Services.MultiTenancy;
using Salmandyar.Domain.Entities.MultiTenancy;
using Salmandyar.Domain.Enums;
using Salmandyar.Infrastructure.Persistence;

namespace Salmandyar.Infrastructure.MultiTenancy.Services;

/// <summary>
/// درخواست اشتراک سازمان‌ها. سازمان‌ها فقط می‌توانند پلن‌های فعال را مشاهده و درخواست ثبت/لغو کنند؛
/// بررسی و تأیید/رد درخواست‌ها در اختیار Super Admin است.
/// </summary>
public sealed class OrganizationSubscriptionRequestService : IOrganizationSubscriptionRequestService
{
    private readonly ApplicationDbContext _db;
    private readonly IOrganizationAccessGuard _guard;
    private readonly IOrganizationAuditService _audit;
    private readonly IOrganizationSubscriptionService _subscriptions;
    private readonly ISubscriptionPlanService _plans;
    private readonly ITenantContext _tenant;

    public OrganizationSubscriptionRequestService(
        ApplicationDbContext db,
        IOrganizationAccessGuard guard,
        IOrganizationAuditService audit,
        IOrganizationSubscriptionService subscriptions,
        ISubscriptionPlanService plans,
        ITenantContext tenant)
    {
        _db = db;
        _guard = guard;
        _audit = audit;
        _subscriptions = subscriptions;
        _plans = plans;
        _tenant = tenant;
    }

    public Task<IReadOnlyList<SubscriptionPlanDto>> GetRequestablePlansAsync() => _plans.GetActivePlansAsync();

    public async Task<PagedResponse<SubscriptionRequestDto>> GetRequestsAsync(SubscriptionRequestQueryFilter filter)
    {
        var pageNumber = filter.PageNumber < 1 ? 1 : filter.PageNumber;
        var pageSize = filter.PageSize is < 1 or > 200 ? 20 : filter.PageSize;

        var query = _db.OrganizationSubscriptionRequests.AsNoTracking().AsQueryable();

        if (filter.OrganizationId.HasValue)
        {
            await _guard.EnsureAccessAsync(filter.OrganizationId.Value);
            query = query.Where(r => r.OrganizationId == filter.OrganizationId.Value);
        }
        else if (!_tenant.IsSuperAdmin)
        {
            throw new OrganizationAccessDeniedException("مشاهده همه درخواست‌های اشتراک فقط برای مدیر ارشد سامانه مجاز است.");
        }

        if (filter.Status.HasValue)
        {
            query = query.Where(r => r.Status == filter.Status.Value);
        }

        var totalCount = await query.CountAsync();

        var items = await query
            .OrderByDescending(r => r.CreatedAt)
            .Skip((pageNumber - 1) * pageSize)
            .Take(pageSize)
            .Select(r => new SubscriptionRequestDto
            {
                Id = r.Id,
                OrganizationId = r.OrganizationId,
                OrganizationName = r.Organization.Name,
                SubscriptionPlanId = r.SubscriptionPlanId,
                PlanName = r.SubscriptionPlan.Name,
                Status = r.Status,
                RequestedByUserId = r.RequestedByUserId,
                RequestedByName = _db.Users
                    .Where(u => u.Id == r.RequestedByUserId)
                    .Select(u => (u.FirstName + " " + u.LastName).Trim())
                    .FirstOrDefault(),
                Note = r.Note,
                ReviewNote = r.ReviewNote,
                ReviewedAt = r.ReviewedAt,
                CreatedAt = r.CreatedAt
            })
            .ToListAsync();

        foreach (var item in items)
        {
            item.StatusTitle = MultiTenancyMappings.SubscriptionRequestStatusTitle(item.Status);
            item.RequestedByName = string.IsNullOrWhiteSpace(item.RequestedByName) ? null : item.RequestedByName.Trim();
        }

        return new PagedResponse<SubscriptionRequestDto>
        {
            Items = items,
            TotalCount = totalCount,
            PageNumber = pageNumber,
            PageSize = pageSize
        };
    }

    public async Task<SubscriptionRequestDto> CreateAsync(int organizationId, CreateSubscriptionRequestDto dto, string actorUserId)
    {
        await _guard.EnsureManageAccessAsync(organizationId);

        var requestedBy = !string.IsNullOrWhiteSpace(actorUserId)
            ? actorUserId
            : (_tenant.UserId ?? string.Empty);

        if (string.IsNullOrWhiteSpace(requestedBy))
        {
            throw new OrganizationAccessDeniedException("شناسه کاربر درخواست‌کننده معتبر نیست.");
        }

        var plan = await _db.SubscriptionPlans.FirstOrDefaultAsync(p => p.Id == dto.SubscriptionPlanId)
                   ?? throw new KeyNotFoundException("پلن اشتراک یافت نشد.");

        if (!plan.IsActive)
        {
            throw new InvalidOperationException("پلن انتخابی غیرفعال است.");
        }

        var alreadyPending = await _db.OrganizationSubscriptionRequests
            .AnyAsync(r => r.OrganizationId == organizationId
                           && r.SubscriptionPlanId == dto.SubscriptionPlanId
                           && r.Status == SubscriptionRequestStatus.Pending);

        if (alreadyPending)
        {
            throw new InvalidOperationException("درخواستی برای این پلن در انتظار بررسی است.");
        }

        var now = DateTime.UtcNow;
        var request = new OrganizationSubscriptionRequest
        {
            OrganizationId = organizationId,
            SubscriptionPlanId = dto.SubscriptionPlanId,
            Status = SubscriptionRequestStatus.Pending,
            RequestedByUserId = requestedBy,
            Note = string.IsNullOrWhiteSpace(dto.Note) ? null : dto.Note!.Trim(),
            CreatedAt = now,
            UpdatedAt = now
        };

        _db.OrganizationSubscriptionRequests.Add(request);
        await _db.SaveChangesAsync();

        await _audit.LogAsync(organizationId, "CreateSubscriptionRequest", "OrganizationSubscriptionRequest", request.Id.ToString(),
            $"ثبت درخواست اشتراک «{plan.Name}»", userId: requestedBy);

        return (await GetRequestAsync(request.Id))!;
    }

    public async Task<SubscriptionRequestDto> CancelAsync(int organizationId, int requestId, string actorUserId)
    {
        await _guard.EnsureManageAccessAsync(organizationId);

        var request = await _db.OrganizationSubscriptionRequests
                          .FirstOrDefaultAsync(r => r.Id == requestId && r.OrganizationId == organizationId)
                      ?? throw new KeyNotFoundException("درخواست اشتراک یافت نشد.");

        if (request.Status != SubscriptionRequestStatus.Pending)
        {
            throw new InvalidOperationException("فقط درخواست‌های در انتظار بررسی قابل لغو هستند.");
        }

        request.Status = SubscriptionRequestStatus.Cancelled;
        request.UpdatedAt = DateTime.UtcNow;
        await _db.SaveChangesAsync();

        await _audit.LogAsync(organizationId, "CancelSubscriptionRequest", "OrganizationSubscriptionRequest", request.Id.ToString(),
            "لغو درخواست اشتراک توسط سازمان", userId: actorUserId);

        return (await GetRequestAsync(request.Id))!;
    }

    public async Task<SubscriptionRequestDto> ApproveAsync(int requestId, ReviewSubscriptionRequestDto dto, string actorUserId)
    {
        RequireSuperAdmin("بررسی درخواست اشتراک فقط برای مدیر ارشد سامانه مجاز است.");

        var request = await _db.OrganizationSubscriptionRequests
                          .FirstOrDefaultAsync(r => r.Id == requestId)
                      ?? throw new KeyNotFoundException("درخواست اشتراک یافت نشد.");

        if (request.Status != SubscriptionRequestStatus.Pending)
        {
            throw new InvalidOperationException("این درخواست قبلاً بررسی شده است.");
        }

        if (dto.ActivateSubscription)
        {
            await _subscriptions.CreateOrActivateAsync(request.OrganizationId, new CreateOrganizationSubscriptionDto
            {
                SubscriptionPlanId = request.SubscriptionPlanId,
                StartWithTrial = dto.StartWithTrial
            }, actorUserId);
        }

        request.Status = SubscriptionRequestStatus.Approved;
        request.ReviewNote = string.IsNullOrWhiteSpace(dto.ReviewNote) ? null : dto.ReviewNote!.Trim();
        request.ReviewedByUserId = actorUserId;
        request.ReviewedAt = DateTime.UtcNow;
        request.UpdatedAt = DateTime.UtcNow;
        await _db.SaveChangesAsync();

        await _audit.LogAsync(request.OrganizationId, "ApproveSubscriptionRequest", "OrganizationSubscriptionRequest", request.Id.ToString(),
            $"تأیید درخواست اشتراک{(dto.ActivateSubscription ? " و فعال‌سازی اشتراک" : string.Empty)}", userId: actorUserId);

        return (await GetRequestAsync(request.Id))!;
    }

    public async Task<SubscriptionRequestDto> RejectAsync(int requestId, ReviewSubscriptionRequestDto dto, string actorUserId)
    {
        RequireSuperAdmin("بررسی درخواست اشتراک فقط برای مدیر ارشد سامانه مجاز است.");

        var request = await _db.OrganizationSubscriptionRequests
                          .FirstOrDefaultAsync(r => r.Id == requestId)
                      ?? throw new KeyNotFoundException("درخواست اشتراک یافت نشد.");

        if (request.Status != SubscriptionRequestStatus.Pending)
        {
            throw new InvalidOperationException("این درخواست قبلاً بررسی شده است.");
        }

        request.Status = SubscriptionRequestStatus.Rejected;
        request.ReviewNote = string.IsNullOrWhiteSpace(dto.ReviewNote) ? null : dto.ReviewNote!.Trim();
        request.ReviewedByUserId = actorUserId;
        request.ReviewedAt = DateTime.UtcNow;
        request.UpdatedAt = DateTime.UtcNow;
        await _db.SaveChangesAsync();

        await _audit.LogAsync(request.OrganizationId, "RejectSubscriptionRequest", "OrganizationSubscriptionRequest", request.Id.ToString(),
            "رد درخواست اشتراک", userId: actorUserId);

        return (await GetRequestAsync(request.Id))!;
    }

    private async Task<SubscriptionRequestDto?> GetRequestAsync(int requestId)
    {
        var dto = await _db.OrganizationSubscriptionRequests
            .AsNoTracking()
            .Where(r => r.Id == requestId)
            .Select(r => new SubscriptionRequestDto
            {
                Id = r.Id,
                OrganizationId = r.OrganizationId,
                OrganizationName = r.Organization.Name,
                SubscriptionPlanId = r.SubscriptionPlanId,
                PlanName = r.SubscriptionPlan.Name,
                Status = r.Status,
                RequestedByUserId = r.RequestedByUserId,
                RequestedByName = _db.Users
                    .Where(u => u.Id == r.RequestedByUserId)
                    .Select(u => (u.FirstName + " " + u.LastName).Trim())
                    .FirstOrDefault(),
                Note = r.Note,
                ReviewNote = r.ReviewNote,
                ReviewedAt = r.ReviewedAt,
                CreatedAt = r.CreatedAt
            })
            .FirstOrDefaultAsync();

        if (dto == null)
        {
            return null;
        }

        dto.StatusTitle = MultiTenancyMappings.SubscriptionRequestStatusTitle(dto.Status);
        dto.RequestedByName = string.IsNullOrWhiteSpace(dto.RequestedByName) ? null : dto.RequestedByName.Trim();
        return dto;
    }

    private void RequireSuperAdmin(string message)
    {
        if (!_tenant.IsSuperAdmin)
        {
            throw new OrganizationAccessDeniedException(message);
        }
    }
}
