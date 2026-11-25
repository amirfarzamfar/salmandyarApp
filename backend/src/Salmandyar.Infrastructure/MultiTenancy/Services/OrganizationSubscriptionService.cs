using Microsoft.EntityFrameworkCore;
using Salmandyar.Application.Common.Interfaces;
using Salmandyar.Application.DTOs.MultiTenancy;
using Salmandyar.Application.Services.MultiTenancy;
using Salmandyar.Domain.Entities.MultiTenancy;
using Salmandyar.Domain.Enums;
using Salmandyar.Infrastructure.Persistence;

namespace Salmandyar.Infrastructure.MultiTenancy.Services;

/// <summary>مدیریت اشتراک سازمان، ظرفیت، پرداخت و کمیسیون.</summary>
public sealed class OrganizationSubscriptionService : IOrganizationSubscriptionService
{
    private readonly ApplicationDbContext _db;
    private readonly IOrganizationAccessGuard _guard;
    private readonly IOrganizationAuditService _audit;
    private readonly ISidebarEntitlementService _sidebar;
    private readonly IOrganizationFinanceService _finance;
    private readonly ITenantContext _tenant;
    private readonly OrganizationUsageCalculator _usageCalculator;

    public OrganizationSubscriptionService(
        ApplicationDbContext db,
        IOrganizationAccessGuard guard,
        IOrganizationAuditService audit,
        ISidebarEntitlementService sidebar,
        IOrganizationFinanceService finance,
        ITenantContext tenant,
        OrganizationUsageCalculator usageCalculator)
    {
        _db = db;
        _guard = guard;
        _audit = audit;
        _sidebar = sidebar;
        _finance = finance;
        _tenant = tenant;
        _usageCalculator = usageCalculator;
    }

    public async Task<OrganizationSubscriptionDto?> GetCurrentAsync(int organizationId)
    {
        await _guard.EnsureAccessAsync(organizationId);

        var subscription = await LoadLatestSubscriptionAsync(organizationId, includePayments: true);
        if (subscription == null)
        {
            return null;
        }

        var org = await _db.Organizations.AsNoTracking().FirstAsync(o => o.Id == organizationId);

        var dto = MapSubscription(subscription);
        dto.OrganizationId = organizationId;
        dto.OrganizationName = org.Name;
        dto.Payments = subscription.Payments
            .OrderByDescending(p => p.PaymentDate)
            .Select(MapPayment)
            .ToList();

        return dto;
    }

    public async Task<OrganizationSubscriptionDto> CreateOrActivateAsync(int organizationId, CreateOrganizationSubscriptionDto dto, string actorUserId)
    {
        await EnsureManageSubscriptionAsync(organizationId);

        var plan = await _db.SubscriptionPlans.FirstOrDefaultAsync(p => p.Id == dto.SubscriptionPlanId)
                   ?? throw new KeyNotFoundException("پلن اشتراک یافت نشد.");

        if (!plan.IsActive)
        {
            throw new InvalidOperationException("پلن انتخابی غیرفعال است.");
        }

        var now = DateTime.UtcNow;
        var startDate = dto.StartDate?.Date ?? now;
        var useTrial = dto.StartWithTrial && plan.TrialDays > 0;

        var months = MultiTenancyMappings.AddBillingPeriod(startDate, plan.BillingPeriod);
        var endDate = useTrial ? startDate.AddDays(plan.TrialDays) : startDate.AddMonths(months);

        var subscription = await _db.OrganizationSubscriptions
            .Where(s => s.OrganizationId == organizationId)
            .OrderByDescending(s => s.Id)
            .FirstOrDefaultAsync();

        if (subscription == null)
        {
            subscription = new OrganizationSubscription
            {
                OrganizationId = organizationId,
                CreatedAt = now
            };
            _db.OrganizationSubscriptions.Add(subscription);
        }

        subscription.SubscriptionPlanId = plan.Id;
        subscription.Status = useTrial ? SubscriptionStatus.Trial : SubscriptionStatus.Active;
        subscription.StartDate = startDate;
        subscription.EndDate = endDate;
        subscription.TrialEndDate = useTrial ? endDate : null;
        subscription.GraceEndDate = endDate.AddDays(plan.RenewalGraceDays);
        subscription.AutoRenew = dto.AutoRenew;
        subscription.DiscountPercent = dto.DiscountPercent;
        subscription.CouponCode = dto.CouponCode;
        subscription.PriceOverride = dto.PriceOverride;
        subscription.CancelledAt = null;
        subscription.CancellationReason = null;
        subscription.UpdatedAt = now;

        await _db.SaveChangesAsync();
        await _sidebar.InvalidateCacheAsync(organizationId);

        await _audit.LogAsync(organizationId, "ActivateSubscription", "OrganizationSubscription", subscription.Id.ToString(),
            $"فعال‌سازی اشتراک «{plan.Name}»", userId: actorUserId);

        return (await GetCurrentAsync(organizationId))!;
    }

    public async Task<OrganizationSubscriptionDto> RenewAsync(int organizationId, RenewSubscriptionDto dto, string actorUserId)
    {
        await EnsureManageSubscriptionAsync(organizationId);

        var subscription = await LoadLatestSubscriptionAsync(organizationId, includePayments: false)
                           ?? throw new InvalidOperationException("برای این سازمان اشتراکی ثبت نشده است.");

        var plan = await _db.SubscriptionPlans.FirstAsync(p => p.Id == subscription.SubscriptionPlanId);

        var now = DateTime.UtcNow;
        var baseDate = subscription.EndDate.HasValue && subscription.EndDate.Value > now
            ? subscription.EndDate.Value
            : now;

        var period = dto.BillingPeriod.HasValue
            ? (BillingPeriod)dto.BillingPeriod.Value
            : plan.BillingPeriod;

        var extentStart = baseDate;
        var extentEnd = baseDate.AddMonths(MultiTenancyMappings.AddBillingPeriod(baseDate, period));

        var price = subscription.PriceOverride ?? plan.Price;
        var discountPercent = dto.DiscountPercent > 0 ? dto.DiscountPercent : subscription.DiscountPercent;
        var amount = dto.AmountOverride ?? price;
        var discountAmount = amount * discountPercent / 100m;

        var payment = new SubscriptionPayment
        {
            OrganizationId = organizationId,
            OrganizationSubscriptionId = subscription.Id,
            Amount = amount,
            DiscountAmount = discountAmount,
            NetAmount = amount - discountAmount,
            Currency = "IRT",
            Status = SubscriptionPaymentStatus.Paid,
            Method = "renewal",
            CouponCode = dto.CouponCode,
            PeriodStart = extentStart,
            PeriodEnd = extentEnd,
            PaymentDate = now,
            RecordedByUserId = actorUserId,
            Notes = dto.Notes,
            IdempotencyKey = Guid.NewGuid().ToString("N"),
            CreatedAt = now
        };

        _db.SubscriptionPayments.Add(payment);
        await _db.SaveChangesAsync();

        subscription.Status = SubscriptionStatus.Active;
        subscription.StartDate = subscription.StartDate == default ? now : subscription.StartDate;
        subscription.EndDate = extentEnd;
        subscription.TrialEndDate = null;
        subscription.GraceEndDate = extentEnd.AddDays(plan.RenewalGraceDays);
        subscription.UpdatedAt = now;

        await _db.SaveChangesAsync();
        await _sidebar.InvalidateCacheAsync(organizationId);

        await _finance.RecordTransactionAsync(organizationId, OrganizationTransactionType.SubscriptionPayment,
            TransactionDirection.Credit, payment.NetAmount,
            $"تمدید اشتراک — {plan.Name}", payment.IdempotencyKey, actorUserId, payment.Id);

        await _audit.LogAsync(organizationId, "RenewSubscription", "OrganizationSubscription", subscription.Id.ToString(),
            $"تمدید اشتراک تا {extentEnd:yyyy/MM/dd}", userId: actorUserId);

        return (await GetCurrentAsync(organizationId))!;
    }

    public async Task<OrganizationSubscriptionDto> ChangePlanAsync(int organizationId, ChangeSubscriptionPlanDto dto, string actorUserId)
    {
        await EnsureManageSubscriptionAsync(organizationId);

        var subscription = await LoadLatestSubscriptionAsync(organizationId, includePayments: false)
                           ?? throw new InvalidOperationException("برای این سازمان اشتراکی ثبت نشده است.");

        var plan = await _db.SubscriptionPlans.FirstOrDefaultAsync(p => p.Id == dto.NewPlanId)
                   ?? throw new KeyNotFoundException("پلن اشتراک یافت نشد.");

        subscription.SubscriptionPlanId = plan.Id;
        subscription.DiscountPercent = dto.DiscountPercent > 0 ? dto.DiscountPercent : subscription.DiscountPercent;
        subscription.UpdatedAt = DateTime.UtcNow;

        await _db.SaveChangesAsync();
        await _sidebar.InvalidateCacheAsync(organizationId);

        await _audit.LogAsync(organizationId, "ChangePlan", "OrganizationSubscription", subscription.Id.ToString(),
            $"تغییر پلن به «{plan.Name}»{(string.IsNullOrWhiteSpace(dto.Reason) ? string.Empty : $" — {dto.Reason}")}", userId: actorUserId);

        return (await GetCurrentAsync(organizationId))!;
    }

    public async Task<OrganizationSubscriptionDto> SuspendAsync(int organizationId, string reason, string actorUserId)
    {
        await EnsureManageSubscriptionAsync(organizationId);

        var subscription = await LoadLatestSubscriptionAsync(organizationId, includePayments: false)
                           ?? throw new InvalidOperationException("برای این سازمان اشتراکی ثبت نشده است.");

        subscription.Status = SubscriptionStatus.Suspended;
        subscription.UpdatedAt = DateTime.UtcNow;
        await _db.SaveChangesAsync();
        await _sidebar.InvalidateCacheAsync(organizationId);

        await _audit.LogAsync(organizationId, "SuspendSubscription", "OrganizationSubscription", subscription.Id.ToString(),
            $"تعلیق اشتراک — {reason}", userId: actorUserId);

        return (await GetCurrentAsync(organizationId))!;
    }

    public async Task<OrganizationSubscriptionDto> CancelAsync(int organizationId, string reason, string actorUserId)
    {
        await EnsureManageSubscriptionAsync(organizationId);

        var subscription = await LoadLatestSubscriptionAsync(organizationId, includePayments: false)
                           ?? throw new InvalidOperationException("برای این سازمان اشتراکی ثبت نشده است.");

        subscription.Status = SubscriptionStatus.Cancelled;
        subscription.CancelledAt = DateTime.UtcNow;
        subscription.CancellationReason = reason;
        subscription.UpdatedAt = DateTime.UtcNow;
        await _db.SaveChangesAsync();
        await _sidebar.InvalidateCacheAsync(organizationId);

        await _audit.LogAsync(organizationId, "CancelSubscription", "OrganizationSubscription", subscription.Id.ToString(),
            $"لغو اشتراک — {reason}", userId: actorUserId);

        return (await GetCurrentAsync(organizationId))!;
    }

    public async Task<OrganizationSubscriptionDto> AddCapacityAsync(int organizationId, AddCapacityDto dto, string actorUserId)
    {
        await EnsureManageSubscriptionAsync(organizationId);

        var subscription = await LoadLatestSubscriptionAsync(organizationId, includePayments: false)
                           ?? throw new InvalidOperationException("برای این سازمان اشتراکی ثبت نشده است.");

        subscription.ExtraPatientCapacity += Math.Max(0, dto.ExtraPatientCapacity);
        subscription.ExtraEmployeeCapacity += Math.Max(0, dto.ExtraEmployeeCapacity);
        subscription.UpdatedAt = DateTime.UtcNow;
        await _db.SaveChangesAsync();

        if (dto.ChargedAmount is > 0)
        {
            await _finance.RecordTransactionAsync(organizationId, OrganizationTransactionType.CapacityAddOn,
                TransactionDirection.Credit, dto.ChargedAmount.Value,
                $"خرید ظرفیت اضافه{(string.IsNullOrWhiteSpace(dto.Notes) ? string.Empty : $" — {dto.Notes}")}",
                $"cap-{organizationId}-{Guid.NewGuid():N}", actorUserId);
        }

        await _audit.LogAsync(organizationId, "AddCapacity", "OrganizationSubscription", subscription.Id.ToString(),
            $"افزایش ظرفیت: بیمار +{dto.ExtraPatientCapacity} / پرسنل +{dto.ExtraEmployeeCapacity}", userId: actorUserId);

        return (await GetCurrentAsync(organizationId))!;
    }

    public async Task<SubscriptionPaymentDto> RecordPaymentAsync(int organizationId, RecordSubscriptionPaymentDto dto, string actorUserId)
    {
        await EnsureManageSubscriptionAsync(organizationId);

        if (dto.Amount <= 0)
        {
            throw new InvalidOperationException("مبلغ پرداخت باید بزرگ‌تر از صفر باشد.");
        }

        var idempotencyKey = string.IsNullOrWhiteSpace(dto.IdempotencyKey)
            ? Guid.NewGuid().ToString("N")
            : dto.IdempotencyKey!.Trim();

        // ثبت تغییرناپذیر و جلوگیری از ثبت تکراری پرداخت.
        var existing = await _db.SubscriptionPayments
            .AsNoTracking()
            .FirstOrDefaultAsync(p => p.IdempotencyKey == idempotencyKey);

        if (existing != null)
        {
            return MapPayment(existing);
        }

        var subscription = await LoadLatestSubscriptionAsync(organizationId, includePayments: false);

        var now = DateTime.UtcNow;
        var payment = new SubscriptionPayment
        {
            OrganizationId = organizationId,
            OrganizationSubscriptionId = subscription?.Id,
            Amount = dto.Amount,
            DiscountAmount = dto.DiscountAmount,
            NetAmount = dto.Amount - dto.DiscountAmount,
            Currency = string.IsNullOrWhiteSpace(dto.Currency) ? "IRT" : dto.Currency,
            Status = SubscriptionPaymentStatus.Paid,
            Method = string.IsNullOrWhiteSpace(dto.Method) ? "manual" : dto.Method,
            ReferenceNumber = dto.ReferenceNumber,
            CouponCode = dto.CouponCode,
            PeriodStart = subscription?.StartDate ?? now,
            PeriodEnd = subscription?.EndDate ?? now,
            PaymentDate = dto.PaymentDate ?? now,
            RecordedByUserId = actorUserId,
            Notes = dto.Notes,
            IdempotencyKey = idempotencyKey,
            CreatedAt = now
        };

        _db.SubscriptionPayments.Add(payment);

        if (subscription != null && subscription.Status == SubscriptionStatus.PendingPayment)
        {
            subscription.Status = SubscriptionStatus.Active;
            subscription.UpdatedAt = now;
        }

        await _db.SaveChangesAsync();

        await _finance.RecordTransactionAsync(organizationId, OrganizationTransactionType.SubscriptionPayment,
            TransactionDirection.Credit, payment.NetAmount, dto.Notes ?? "پرداخت اشتراک", idempotencyKey, actorUserId, payment.Id);

        await _audit.LogAsync(organizationId, "RecordPayment", "SubscriptionPayment", payment.Id.ToString(),
            $"ثبت پرداخت اشتراک به مبلغ {payment.NetAmount:N0}", userId: actorUserId);

        return MapPayment(payment);
    }

    public async Task<CapacityCheckResultDto> CheckCapacityAsync(int organizationId, string metricKey, int additional = 1)
    {
        await _guard.EnsureAccessAsync(organizationId);

        var normalized = (metricKey ?? string.Empty).Trim().ToLowerInvariant();
        var usable = await HasUsableSubscriptionAsync(organizationId);

        var (current, limit) = await _usageCalculator.GetMetricAsync(organizationId, normalized);

        var result = new CapacityCheckResultDto
        {
            MetricKey = normalized,
            Current = current,
            Limit = limit,
            CanPurchaseMore = true
        };

        if (!usable)
        {
            result.Allowed = false;
            result.Remaining = 0;
            result.Message = "اشتراک فعالی برای این سازمان وجود ندارد. برای افزودن موارد جدید، اشتراک را فعال یا تمدید کنید.";
            return result;
        }

        if (limit <= 0)
        {
            // محدودیت صفر به معنای نامحدود در پلن است.
            result.Allowed = true;
            result.Remaining = int.MaxValue;
            result.Message = "ظرفیت نامحدود است.";
            return result;
        }

        var remaining = limit - current;
        result.Remaining = remaining < 0 ? 0 : remaining;
        result.Allowed = current + Math.Max(0, additional) <= limit;
        result.Message = result.Allowed
            ? "ظرفیت کافی است."
            : $"ظرفیت مجاز این بخش تکمیل شده است (مصرف {current} از {limit}). می‌توانید ظرفیت بیشتری خریداری کنید.";

        return result;
    }

    public async Task EnsureCapacityAsync(int organizationId, string metricKey, int additional = 1)
    {
        var result = await CheckCapacityAsync(organizationId, metricKey, additional);
        if (!result.Allowed)
        {
            throw new SubscriptionCapacityExceededException(metricKey, result.Message);
        }
    }

    public async Task<OrganizationUsageSummaryDto> GetUsageAsync(int organizationId)
    {
        await _guard.EnsureAccessAsync(organizationId);

        var limits = await _usageCalculator.GetLimitsAsync(organizationId);
        return new OrganizationUsageSummaryDto
        {
            PatientCount = limits.Patients,
            MaxPatients = limits.MaxPatients,
            EmployeeCount = limits.Employees,
            MaxEmployees = limits.MaxEmployees,
            ManagerCount = limits.Managers,
            MaxManagers = limits.MaxManagers,
            StorageUsedBytes = limits.StorageBytes,
            MaxStorageMb = limits.MaxStorageMb
        };
    }

    public async Task<int> ProcessExpirationsAsync(CancellationToken cancellationToken = default)
    {
        var now = DateTime.UtcNow;

        var expired = await _db.OrganizationSubscriptions
            .Where(s => (s.Status == SubscriptionStatus.Active || s.Status == SubscriptionStatus.Trial)
                        && s.EndDate != null
                        && s.EndDate < now)
            .ToListAsync(cancellationToken);

        if (expired.Count == 0)
        {
            return 0;
        }

        var affectedOrganizations = new List<int>();

        foreach (var subscription in expired)
        {
            subscription.Status = SubscriptionStatus.Expired;
            subscription.GraceEndDate ??= (subscription.EndDate ?? now).AddDays(7);
            subscription.UpdatedAt = now;
            affectedOrganizations.Add(subscription.OrganizationId);

            await _audit.LogAsync(subscription.OrganizationId, "SubscriptionExpired", "OrganizationSubscription",
                subscription.Id.ToString(),
                $"انقضای اشتراک در {subscription.EndDate:yyyy/MM/dd} — ورود به مهلت تمدید",
                userId: null, userDisplayName: "سیستم");
        }

        // پس از پایان مهلت تمدید، اشتراک معلق می‌شود (اطلاعات بیماران حفظ می‌گردد).
        var graceOver = await _db.OrganizationSubscriptions
            .Where(s => s.Status == SubscriptionStatus.Expired
                        && s.GraceEndDate != null
                        && s.GraceEndDate < now)
            .ToListAsync(cancellationToken);

        foreach (var subscription in graceOver)
        {
            subscription.Status = SubscriptionStatus.Suspended;
            subscription.UpdatedAt = now;
            affectedOrganizations.Add(subscription.OrganizationId);
        }

        await _db.SaveChangesAsync(cancellationToken);

        foreach (var organizationId in affectedOrganizations.Distinct())
        {
            await _sidebar.InvalidateCacheAsync(organizationId);
        }

        return expired.Count;
    }

    private async Task<OrganizationSubscription?> LoadLatestSubscriptionAsync(int organizationId, bool includePayments)
    {
        var query = _db.OrganizationSubscriptions
            .AsNoTracking()
            .Include(s => s.SubscriptionPlan)
            .AsQueryable();

        if (includePayments)
        {
            query = query.Include(s => s.Payments);
        }

        return await query
            .Where(s => s.OrganizationId == organizationId)
            .OrderByDescending(s => s.Id)
            .FirstOrDefaultAsync();
    }

    private async Task<bool> HasUsableSubscriptionAsync(int organizationId)
    {
        var subscription = await _db.OrganizationSubscriptions
            .AsNoTracking()
            .Where(s => s.OrganizationId == organizationId)
            .OrderByDescending(s => s.Id)
            .Select(s => new { s.Status, s.EndDate, s.GraceEndDate })
            .FirstOrDefaultAsync();

        if (subscription == null)
        {
            return false;
        }

        var now = DateTime.UtcNow;
        return subscription.Status is SubscriptionStatus.Active or SubscriptionStatus.Trial
               || (subscription.Status == SubscriptionStatus.Expired
                   && subscription.GraceEndDate.HasValue
                   && subscription.GraceEndDate.Value >= now);
    }

    private async Task EnsureManageSubscriptionAsync(int organizationId)
    {
        await _guard.EnsureManageAccessAsync(organizationId);
    }

    private static OrganizationSubscriptionDto MapSubscription(OrganizationSubscription s)
    {
        var now = DateTime.UtcNow;
        var price = s.PriceOverride ?? s.SubscriptionPlan?.Price ?? 0m;
        var effective = price - (price * s.DiscountPercent / 100m);
        var inGrace = s.Status == SubscriptionStatus.Expired
                      && s.GraceEndDate.HasValue
                      && s.GraceEndDate.Value >= now;

        return new OrganizationSubscriptionDto
        {
            Id = s.Id,
            OrganizationId = s.OrganizationId,
            SubscriptionPlanId = s.SubscriptionPlanId,
            PlanName = s.SubscriptionPlan?.Name,
            Status = s.Status,
            StatusTitle = MultiTenancyMappings.SubscriptionStatusTitle(s.Status),
            StartDate = s.StartDate,
            EndDate = s.EndDate,
            TrialEndDate = s.TrialEndDate,
            GraceEndDate = s.GraceEndDate,
            AutoRenew = s.AutoRenew,
            DiscountPercent = s.DiscountPercent,
            CouponCode = s.CouponCode,
            PriceOverride = s.PriceOverride,
            EffectivePrice = effective,
            ExtraPatientCapacity = s.ExtraPatientCapacity,
            ExtraEmployeeCapacity = s.ExtraEmployeeCapacity,
            DaysRemaining = s.EndDate.HasValue ? (int)Math.Ceiling((s.EndDate.Value - now).TotalDays) : 0,
            IsExpired = s.EndDate.HasValue && s.EndDate.Value < now,
            InGracePeriod = inGrace
        };
    }

    private static SubscriptionPaymentDto MapPayment(SubscriptionPayment p) => new()
    {
        Id = p.Id,
        Amount = p.Amount,
        DiscountAmount = p.DiscountAmount,
        NetAmount = p.NetAmount,
        Currency = p.Currency,
        Status = p.Status,
        StatusTitle = MultiTenancyMappings.PaymentStatusTitle(p.Status),
        Method = p.Method,
        ReferenceNumber = p.ReferenceNumber,
        PeriodStart = p.PeriodStart,
        PeriodEnd = p.PeriodEnd,
        PaymentDate = p.PaymentDate,
        Notes = p.Notes
    };
}
