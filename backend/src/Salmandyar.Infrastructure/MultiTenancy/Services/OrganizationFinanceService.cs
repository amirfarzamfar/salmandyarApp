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
/// مدیریت مالی سازمان‌ها: درآمد اشتراک، ظرفیت/ماژول اضافه، کمیسیون خدمات سالمندیار.
/// درآمد اشتراک و کارمزد خدمات از یکدیگر جدا نگه داشته می‌شوند و
/// تراکنش‌ها به‌صورت تغییرناپذیر (append-only) ثبت می‌گردند.
/// </summary>
public sealed class OrganizationFinanceService : IOrganizationFinanceService
{
    private readonly ApplicationDbContext _db;
    private readonly IOrganizationAccessGuard _guard;
    private readonly IOrganizationAuditService _audit;
    private readonly ITenantContext _tenant;

    public OrganizationFinanceService(
        ApplicationDbContext db,
        IOrganizationAccessGuard guard,
        IOrganizationAuditService audit,
        ITenantContext tenant)
    {
        _db = db;
        _guard = guard;
        _audit = audit;
        _tenant = tenant;
    }

    public async Task<PagedResponse<OrganizationTransactionDto>> GetTransactionsAsync(OrganizationTransactionQueryFilter filter)
    {
        var pageNumber = filter.PageNumber < 1 ? 1 : filter.PageNumber;
        var pageSize = filter.PageSize is < 1 or > 200 ? 20 : filter.PageSize;

        var query = _db.OrganizationTransactions.AsNoTracking().AsQueryable();

        if (filter.OrganizationId.HasValue)
        {
            await _guard.EnsureAccessAsync(filter.OrganizationId.Value);
            query = query.Where(t => t.OrganizationId == filter.OrganizationId.Value);
        }
        else
        {
            // مشاهده تراکنش‌های همه سازمان‌ها فقط برای Super Admin.
            if (!_tenant.IsSuperAdmin)
            {
                throw new OrganizationAccessDeniedException("مشاهده تراکنش‌های همه سازمان‌ها فقط برای مدیر ارشد سامانه مجاز است.");
            }
        }

        if (filter.Type.HasValue)
        {
            query = query.Where(t => t.Type == filter.Type.Value);
        }

        if (filter.From.HasValue)
        {
            query = query.Where(t => t.OccurredAt >= filter.From.Value);
        }

        if (filter.To.HasValue)
        {
            query = query.Where(t => t.OccurredAt <= filter.To.Value);
        }

        var totalCount = await query.CountAsync();

        var rows = await query
            .OrderByDescending(t => t.OccurredAt)
            .Skip((pageNumber - 1) * pageSize)
            .Take(pageSize)
            .Select(t => new
            {
                t.Id,
                t.OrganizationId,
                OrganizationName = t.Organization.Name,
                t.Type,
                t.Direction,
                t.Amount,
                t.Currency,
                t.Description,
                t.OccurredAt
            })
            .ToListAsync();

        var items = rows.Select(t => new OrganizationTransactionDto
        {
            Id = t.Id,
            OrganizationId = t.OrganizationId,
            OrganizationName = t.OrganizationName,
            Type = t.Type,
            TypeTitle = MultiTenancyMappings.TransactionTypeTitle(t.Type),
            Direction = t.Direction,
            Amount = t.Amount,
            Currency = t.Currency,
            Description = t.Description,
            OccurredAt = t.OccurredAt
        }).ToList();

        return new PagedResponse<OrganizationTransactionDto>
        {
            Items = items,
            TotalCount = totalCount,
            PageNumber = pageNumber,
            PageSize = pageSize
        };
    }

    public async Task<OrganizationFinancialSummaryDto> GetSummaryAsync(int organizationId)
    {
        await _guard.EnsureAccessAsync(organizationId);

        var organizationName = await _db.Organizations
            .AsNoTracking()
            .Where(o => o.Id == organizationId)
            .Select(o => o.Name)
            .FirstOrDefaultAsync() ?? string.Empty;

        return await BuildSummaryAsync(organizationId, organizationName);
    }

    public async Task<IReadOnlyList<OrganizationFinancialSummaryDto>> GetAllSummariesAsync()
    {
        if (!_tenant.IsSuperAdmin)
        {
            throw new OrganizationAccessDeniedException("مشاهده خلاصه مالی همه سازمان‌ها فقط برای مدیر ارشد سامانه مجاز است.");
        }

        var organizations = await _db.Organizations
            .AsNoTracking()
            .OrderBy(o => o.Name)
            .Select(o => new { o.Id, o.Name })
            .ToListAsync();

        var result = new List<OrganizationFinancialSummaryDto>(organizations.Count);
        foreach (var organization in organizations)
        {
            result.Add(await BuildSummaryAsync(organization.Id, organization.Name));
        }

        return result;
    }

    public async Task<IReadOnlyList<OrganizationCommissionDto>> GetCommissionsAsync(int organizationId)
    {
        await _guard.EnsureAccessAsync(organizationId);

        var organizationName = await _db.Organizations
            .AsNoTracking()
            .Where(o => o.Id == organizationId)
            .Select(o => o.Name)
            .FirstOrDefaultAsync() ?? string.Empty;

        var commissions = await _db.OrganizationCommissions
            .AsNoTracking()
            .Where(c => c.OrganizationId == organizationId)
            .OrderByDescending(c => c.IsActive)
            .ThenByDescending(c => c.StartDate)
            .ToListAsync();

        return commissions.Select(c => MapCommission(c, organizationName)).ToList();
    }

    public async Task<OrganizationCommissionDto> UpsertCommissionAsync(int organizationId, int? commissionId, UpsertOrganizationCommissionDto dto, string actorUserId)
    {
        await _guard.EnsureManageAccessAsync(organizationId);

        if (dto.CommissionPercent < 0 || dto.CommissionPercent > 100)
        {
            throw new InvalidOperationException("درصد کارمزد باید بین ۰ تا ۱۰۰ باشد.");
        }

        var organizationName = await _db.Organizations
            .AsNoTracking()
            .Where(o => o.Id == organizationId)
            .Select(o => o.Name)
            .FirstOrDefaultAsync() ?? string.Empty;

        OrganizationCommission commission;

        if (commissionId.HasValue)
        {
            commission = await _db.OrganizationCommissions
                .FirstOrDefaultAsync(c => c.Id == commissionId.Value && c.OrganizationId == organizationId)
                ?? throw new KeyNotFoundException("قرارداد کمیسیون یافت نشد.");
        }
        else
        {
            commission = new OrganizationCommission
            {
                OrganizationId = organizationId,
                CreatedAt = DateTime.UtcNow
            };
            _db.OrganizationCommissions.Add(commission);
        }

        commission.Title = string.IsNullOrWhiteSpace(dto.Title) ? "قرارداد کارمزد خدمات" : dto.Title.Trim();
        commission.CommissionPercent = dto.CommissionPercent;
        commission.CalculationBase = string.IsNullOrWhiteSpace(dto.CalculationBase) ? "ServiceAmount" : dto.CalculationBase.Trim();
        commission.ApplicableServiceKeysCsv = string.IsNullOrWhiteSpace(dto.ApplicableServiceKeysCsv) ? null : dto.ApplicableServiceKeysCsv.Trim();
        commission.StartDate = dto.StartDate?.Date
            ?? (commission.StartDate == default ? DateTime.UtcNow : commission.StartDate);
        commission.EndDate = dto.EndDate?.Date;
        commission.IsActive = dto.IsActive;
        commission.Notes = dto.Notes;
        commission.UpdatedAt = DateTime.UtcNow;

        await _db.SaveChangesAsync();

        await _audit.LogAsync(organizationId, commissionId.HasValue ? "UpdateCommission" : "CreateCommission",
            "OrganizationCommission", commission.Id.ToString(),
            $"{(commissionId.HasValue ? "ویرایش" : "ایجاد")} قرارداد کارمزد «{commission.Title}» با {commission.CommissionPercent}%",
            userId: actorUserId);

        return MapCommission(commission, organizationName);
    }

    public async Task<OrganizationCommissionDto> SettleCommissionAsync(int organizationId, int commissionId, decimal amount, string actorUserId)
    {
        await _guard.EnsureManageAccessAsync(organizationId);

        if (amount <= 0)
        {
            throw new InvalidOperationException("مبلغ تسویه باید بزرگ‌تر از صفر باشد.");
        }

        var commission = await _db.OrganizationCommissions
            .FirstOrDefaultAsync(c => c.Id == commissionId && c.OrganizationId == organizationId)
            ?? throw new KeyNotFoundException("قرارداد کمیسیون یافت نشد.");

        var outstanding = commission.AccruedAmount - commission.SettledAmount;
        if (amount > outstanding)
        {
            throw new InvalidOperationException($"مبلغ تسویه از بدهی باقی‌مانده ({outstanding:N0}) بیشتر است.");
        }

        commission.SettledAmount += amount;
        commission.SettlementStatus = commission.SettledAmount >= commission.AccruedAmount
            ? CommissionSettlementStatus.Settled
            : CommissionSettlementStatus.PartiallySettled;
        commission.UpdatedAt = DateTime.UtcNow;

        await _db.SaveChangesAsync();

        await _audit.LogAsync(organizationId, "SettleCommission", "OrganizationCommission", commission.Id.ToString(),
            $"تسویه کارمزد به مبلغ {amount:N0}", userId: actorUserId);

        var organizationName = await _db.Organizations
            .AsNoTracking()
            .Where(o => o.Id == organizationId)
            .Select(o => o.Name)
            .FirstOrDefaultAsync() ?? string.Empty;

        return MapCommission(commission, organizationName);
    }

    public async Task RecordTransactionAsync(int organizationId, OrganizationTransactionType type, TransactionDirection direction,
        decimal amount, string? description, string? idempotencyKey, string? actorUserId = null, long? subscriptionPaymentId = null)
    {
        if (amount <= 0)
        {
            throw new InvalidOperationException("مبلغ تراکنش باید بزرگ‌تر از صفر باشد.");
        }

        var normalizedKey = string.IsNullOrWhiteSpace(idempotencyKey) ? null : idempotencyKey.Trim();

        if (normalizedKey != null)
        {
            var duplicate = await _db.OrganizationTransactions
                .AsNoTracking()
                .AnyAsync(t => t.IdempotencyKey == normalizedKey);

            if (duplicate)
            {
                // جلوگیری از ثبت تکراری؛ تراکنش قبلی معتبر است.
                return;
            }
        }

        var transaction = new OrganizationTransaction
        {
            OrganizationId = organizationId,
            Type = type,
            Direction = direction,
            Amount = amount,
            Currency = "IRT",
            Description = description,
            SubscriptionPaymentId = subscriptionPaymentId,
            IdempotencyKey = normalizedKey,
            RecordedByUserId = actorUserId,
            OccurredAt = DateTime.UtcNow
        };

        _db.OrganizationTransactions.Add(transaction);
        await _db.SaveChangesAsync();
    }

    private async Task<OrganizationFinancialSummaryDto> BuildSummaryAsync(int organizationId, string organizationName)
    {
        var subscriptionRevenue = await _db.OrganizationTransactions
            .AsNoTracking()
            .Where(t => t.OrganizationId == organizationId
                        && t.Type == OrganizationTransactionType.SubscriptionPayment
                        && t.Direction == TransactionDirection.Credit)
            .SumAsync(t => (decimal?)t.Amount) ?? 0m;

        var commissions = await _db.OrganizationCommissions
            .AsNoTracking()
            .Where(c => c.OrganizationId == organizationId)
            .Select(c => new { c.AccruedAmount, c.SettledAmount })
            .ToListAsync();

        var accrued = commissions.Sum(c => c.AccruedAmount);
        var settled = commissions.Sum(c => c.SettledAmount);

        var payments = await _db.SubscriptionPayments
            .AsNoTracking()
            .Where(p => p.OrganizationId == organizationId && p.Status == SubscriptionPaymentStatus.Paid)
            .Select(p => new { p.NetAmount, p.PaymentDate })
            .ToListAsync();

        return new OrganizationFinancialSummaryDto
        {
            OrganizationId = organizationId,
            OrganizationName = organizationName,
            TotalSubscriptionRevenue = subscriptionRevenue,
            TotalCommissionAccrued = accrued,
            TotalCommissionSettled = settled,
            OutstandingCommission = accrued - settled,
            OutstandingDebt = accrued - settled,
            PaymentCount = payments.Count,
            LastPaymentDate = payments.Count == 0 ? null : payments.Max(p => p.PaymentDate)
        };
    }

    private static OrganizationCommissionDto MapCommission(OrganizationCommission c, string organizationName) => new()
    {
        Id = c.Id,
        OrganizationId = c.OrganizationId,
        OrganizationName = organizationName,
        Title = c.Title,
        CommissionPercent = c.CommissionPercent,
        CalculationBase = c.CalculationBase,
        ApplicableServiceKeysCsv = c.ApplicableServiceKeysCsv,
        StartDate = c.StartDate,
        EndDate = c.EndDate,
        IsActive = c.IsActive,
        SettlementStatus = c.SettlementStatus,
        SettlementStatusTitle = MultiTenancyMappings.SettlementStatusTitle(c.SettlementStatus),
        AccruedAmount = c.AccruedAmount,
        SettledAmount = c.SettledAmount,
        OutstandingAmount = c.AccruedAmount - c.SettledAmount,
        Notes = c.Notes
    };
}
