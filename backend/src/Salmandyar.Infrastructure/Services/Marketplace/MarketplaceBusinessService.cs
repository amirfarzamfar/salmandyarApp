using Microsoft.EntityFrameworkCore;
using Salmandyar.Application.DTOs.Common;
using Salmandyar.Application.DTOs.Marketplace;
using Salmandyar.Application.Services.Marketplace;
using Salmandyar.Application.Services.Notifications;
using Salmandyar.Domain.Entities.Marketplace;
using Salmandyar.Domain.Enums;
using Salmandyar.Infrastructure.Persistence;

namespace Salmandyar.Infrastructure.Services.Marketplace;

/// <summary>
/// پیاده‌سازی خدمات تجاری بازار (فاز ۴): کمیسیون، پرداخت، تسویه، اشتراک ارائه‌دهنده، قرارداد و گزارش‌های مالی.
/// تمام محاسبات روی داده‌های واقعی رزرو/پرداخت انجام می‌شود؛ هیچ دادهٔ نمایشی یا ساختگی وجود ندارد.
/// </summary>
public class MarketplaceBusinessService : IMarketplaceBusinessService
{
    private readonly ApplicationDbContext _context;
    private readonly IUserNotificationService _notifications;

    public MarketplaceBusinessService(ApplicationDbContext context, IUserNotificationService notifications)
    {
        _context = context;
        _notifications = notifications;
    }

    // ==================== Commission Rules ====================

    public async Task<PagedResponse<MarketplaceCommissionRuleDto>> GetCommissionRulesAsync(MarketplaceCommissionRuleQueryDto query)
    {
        var pageNumber = query.PageNumber < 1 ? 1 : query.PageNumber;
        var pageSize = query.PageSize is < 1 or > 100 ? 20 : query.PageSize;

        var q = _context.MarketplaceCommissionRules.AsNoTracking().AsQueryable();
        if (query.Scope.HasValue) q = q.Where(r => r.Scope == query.Scope.Value);
        if (query.IsActive.HasValue) q = q.Where(r => r.IsActive == query.IsActive.Value);

        var total = await q.CountAsync();
        var rows = await q
            .OrderByDescending(r => r.Priority)
            .ThenByDescending(r => r.CreatedAt)
            .Skip((pageNumber - 1) * pageSize).Take(pageSize)
            .Include(r => r.Category)
            .Include(r => r.ProviderProfile)
            .ToListAsync();

        return new PagedResponse<MarketplaceCommissionRuleDto>
        {
            Items = rows.Select(MapCommissionRule).ToList(),
            TotalCount = total,
            PageNumber = pageNumber,
            PageSize = pageSize
        };
    }

    public async Task<MarketplaceCommissionRuleDto?> GetCommissionRuleAsync(int id)
    {
        var rule = await _context.MarketplaceCommissionRules.AsNoTracking()
            .Include(r => r.Category)
            .Include(r => r.ProviderProfile)
            .FirstOrDefaultAsync(r => r.Id == id);
        return rule == null ? null : MapCommissionRule(rule);
    }

    public async Task<MarketplaceCommissionRuleDto> UpsertCommissionRuleAsync(int? id, UpsertMarketplaceCommissionRuleDto dto, string actorUserId)
    {
        if (dto.CommissionPercent < 0 || dto.CommissionPercent > 100)
        {
            throw new InvalidOperationException("درصد کمیسیون باید بین ۰ تا ۱۰۰ باشد.");
        }

        MarketplaceCommissionRule rule;
        if (id.HasValue)
        {
            rule = await _context.MarketplaceCommissionRules.FirstOrDefaultAsync(r => r.Id == id.Value)
                ?? throw new KeyNotFoundException("قاعدهٔ کمیسیون یافت نشد.");
        }
        else
        {
            rule = new MarketplaceCommissionRule { CreatedAt = DateTime.UtcNow };
            _context.MarketplaceCommissionRules.Add(rule);
        }

        if (dto.Scope == MarketplaceCommissionScope.Category && dto.CategoryId.HasValue)
        {
            if (!await _context.MarketplaceCategories.AnyAsync(c => c.Id == dto.CategoryId.Value))
            {
                throw new KeyNotFoundException("دستهٔ خدمت انتخاب‌شده یافت نشد.");
            }
        }
        if (dto.Scope == MarketplaceCommissionScope.Provider && dto.ProviderProfileId.HasValue)
        {
            if (!await _context.MarketplaceProviderProfiles.AnyAsync(p => p.Id == dto.ProviderProfileId.Value))
            {
                throw new KeyNotFoundException("ارائه‌دهندهٔ انتخاب‌شده یافت نشد.");
            }
        }

        rule.Title = dto.Title.Trim();
        rule.Scope = dto.Scope;
        rule.CategoryId = dto.Scope == MarketplaceCommissionScope.Category ? dto.CategoryId : null;
        rule.ProviderProfileId = dto.Scope == MarketplaceCommissionScope.Provider ? dto.ProviderProfileId : null;
        rule.CommissionPercent = dto.CommissionPercent;
        rule.FixedAmount = dto.FixedAmount;
        rule.Priority = dto.Priority;
        rule.IsActive = dto.IsActive;
        rule.StartDate = dto.StartDate?.ToUniversalTime() ?? DateTime.UtcNow;
        rule.EndDate = dto.EndDate?.ToUniversalTime();
        rule.Notes = dto.Notes;
        rule.UpdatedAt = DateTime.UtcNow;

        await _context.SaveChangesAsync();

        await LoadRuleNavAsync(rule);
        return MapCommissionRule(rule);
    }

    public async Task DeleteCommissionRuleAsync(int id, string actorUserId)
    {
        var rule = await _context.MarketplaceCommissionRules.FirstOrDefaultAsync(r => r.Id == id)
            ?? throw new KeyNotFoundException("قاعدهٔ کمیسیون یافت نشد.");
        _context.MarketplaceCommissionRules.Remove(rule);
        await _context.SaveChangesAsync();
    }

    // ==================== Payments ====================

    public async Task<PagedResponse<MarketplacePaymentDto>> GetPaymentsAsync(MarketplacePaymentQueryDto query)
    {
        var pageNumber = query.PageNumber < 1 ? 1 : query.PageNumber;
        var pageSize = query.PageSize is < 1 or > 100 ? 20 : query.PageSize;

        var q = _context.MarketplacePayments.AsNoTracking().AsQueryable();
        if (!string.IsNullOrWhiteSpace(query.Search))
        {
            var term = query.Search.Trim();
            q = q.Where(p => p.Code.Contains(term) || p.Booking.Title.Contains(term));
        }
        if (query.Status.HasValue) q = q.Where(p => p.Status == query.Status.Value);
        if (query.ProviderProfileId.HasValue) q = q.Where(p => p.ProviderProfileId == query.ProviderProfileId.Value);
        if (query.FromDate.HasValue) q = q.Where(p => p.CreatedAt >= query.FromDate.Value);
        if (query.ToDate.HasValue) q = q.Where(p => p.CreatedAt <= query.ToDate.Value);

        var total = await q.CountAsync();
        var ids = await q.OrderByDescending(p => p.CreatedAt)
            .Skip((pageNumber - 1) * pageSize).Take(pageSize)
            .Select(p => p.Id).ToListAsync();

        var items = await LoadPaymentsAsync(ids);
        return new PagedResponse<MarketplacePaymentDto>
        {
            Items = items.Select(MapPayment).ToList(),
            TotalCount = total,
            PageNumber = pageNumber,
            PageSize = pageSize
        };
    }

    public async Task<MarketplacePaymentDto?> GetPaymentAsync(Guid id)
    {
        var payment = await _context.MarketplacePayments.AsNoTracking()
            .Include(p => p.Booking)
            .Include(p => p.ProviderProfile)
            .Include(p => p.PayerUser)
            .FirstOrDefaultAsync(p => p.Id == id);
        return payment == null ? null : MapPayment(payment);
    }

    public async Task<MarketplacePaymentDto?> GetPaymentByBookingAsync(Guid bookingId)
    {
        var payment = await _context.MarketplacePayments.AsNoTracking()
            .Include(p => p.Booking)
            .Include(p => p.ProviderProfile)
            .Include(p => p.PayerUser)
            .Where(p => p.BookingId == bookingId)
            .OrderByDescending(p => p.CreatedAt)
            .FirstOrDefaultAsync();
        return payment == null ? null : MapPayment(payment);
    }

    public async Task<List<MarketplacePaymentDto>> GetMyPaymentsAsync(string userId)
    {
        var ids = await _context.MarketplacePayments.AsNoTracking()
            .Where(p => p.PayerUserId == userId)
            .OrderByDescending(p => p.CreatedAt)
            .Select(p => p.Id).ToListAsync();
        return (await LoadPaymentsAsync(ids)).Select(MapPayment).ToList();
    }

    public async Task<List<MarketplacePaymentDto>> GetProviderPaymentsAsync(string userId)
    {
        var profileIds = await _context.MarketplaceProviderProfiles.AsNoTracking()
            .Where(p => p.UserId == userId).Select(p => p.Id).ToListAsync();

        var ids = await _context.MarketplacePayments.AsNoTracking()
            .Where(p => profileIds.Contains(p.ProviderProfileId))
            .OrderByDescending(p => p.CreatedAt)
            .Select(p => p.Id).ToListAsync();
        return (await LoadPaymentsAsync(ids)).Select(MapPayment).ToList();
    }

    public async Task<MarketplacePaymentDto> RecordPaymentAsync(string userId, RecordMarketplacePaymentDto dto)
    {
        var booking = await _context.MarketplaceBookings.FirstOrDefaultAsync(b => b.Id == dto.BookingId && !b.IsDeleted)
            ?? throw new KeyNotFoundException("رزرو یافت نشد.");

        if (!string.Equals(booking.ServiceSeekerUserId, userId, StringComparison.Ordinal))
        {
            var isProviderOwner = !string.IsNullOrWhiteSpace(booking.ProviderUserId)
                ? string.Equals(booking.ProviderUserId, userId, StringComparison.Ordinal)
                : await _context.MarketplaceProviderProfiles.AnyAsync(p => p.Id == booking.ProviderProfileId && p.UserId == userId);
            if (!isProviderOwner)
            {
                throw new UnauthorizedAccessException("شما مجاز به ثبت پرداخت برای این رزرو نیستید.");
            }
        }

        if (booking.AgreedAmount is null or <= 0)
        {
            throw new InvalidOperationException("برای این رزرو مبلغ توافق‌شده‌ای ثبت نشده است.");
        }

        if (booking.Status is MarketplaceBookingStatus.Cancelled or MarketplaceBookingStatus.NoShow)
        {
            throw new InvalidOperationException("ثبت پرداخت برای رزرو لغو‌شده یا عدم‌حضور مجاز نیست.");
        }

        var normalizedKey = string.IsNullOrWhiteSpace(dto.IdempotencyKey) ? null : dto.IdempotencyKey.Trim();
        if (normalizedKey != null)
        {
            var existing = await _context.MarketplacePayments.AsNoTracking()
                .Include(p => p.Booking).Include(p => p.ProviderProfile).Include(p => p.PayerUser)
                .FirstOrDefaultAsync(p => p.IdempotencyKey == normalizedKey);
            if (existing != null)
            {
                return MapPayment(existing);
            }
        }

        var gross = booking.AgreedAmount.Value;
        var (percent, fixedAmount) = await ResolveCommissionAsync(booking.CategoryId, booking.ProviderProfileId, gross);
        var commission = Math.Round(gross * percent / 100m, 2) + fixedAmount;
        if (commission > gross) commission = gross;
        var net = gross - commission;

        var now = DateTime.UtcNow;
        var payment = new MarketplacePayment
        {
            Id = Guid.NewGuid(),
            Code = await GenerateUniquePaymentCodeAsync(),
            BookingId = booking.Id,
            ProviderProfileId = booking.ProviderProfileId,
            PayerUserId = booking.ServiceSeekerUserId,
            Amount = gross,
            CommissionAmount = commission,
            NetProviderAmount = net,
            Currency = booking.Currency,
            Method = dto.Method,
            Status = dto.MarkAsPaid ? MarketplacePaymentStatus.Paid : MarketplacePaymentStatus.Pending,
            Reference = dto.Reference,
            IdempotencyKey = normalizedKey,
            RecordedByUserId = userId,
            PaidAt = dto.MarkAsPaid ? now : null,
            CreatedAt = now,
            UpdatedAt = now
        };

        _context.MarketplacePayments.Add(payment);

        if (dto.MarkAsPaid)
        {
            _context.MarketplaceSettlementLedgerEntries.Add(new MarketplaceSettlementLedgerEntry
            {
                Id = Guid.NewGuid(),
                ProviderProfileId = booking.ProviderProfileId,
                PaymentId = payment.Id,
                BookingId = booking.Id,
                NetAmount = net,
                Currency = payment.Currency,
                IsSettled = false,
                CreatedAt = now
            });
        }

        AddHistory("Payment", payment.Id, null, payment.Status.ToString(), userId, $"ثبت پرداخت رزرو «{booking.Code}»");
        await _context.SaveChangesAsync();

        await MarketplaceNotifier.SendAsync(_notifications, booking.ProviderUserId,
            "پرداخت ثبت شد",
            $"پرداخت رزرو «{booking.Title}» به مبلغ {gross:N0} {payment.Currency} ثبت شد.",
            booking.Id.ToString());

        var created = await GetPaymentAsync(payment.Id);
        return created!;
    }

    public async Task<MarketplacePaymentDto> MarkPaymentPaidAsync(Guid id, string actorUserId)
    {
        var payment = await _context.MarketplacePayments.FirstOrDefaultAsync(p => p.Id == id)
            ?? throw new KeyNotFoundException("پرداخت یافت نشد.");

        if (payment.Status == MarketplacePaymentStatus.Paid)
        {
            return (await GetPaymentAsync(id))!;
        }

        if (payment.Status is MarketplacePaymentStatus.Refunded)
        {
            throw new InvalidOperationException("این پرداخت بازگشت داده شده و قابل تأیید نیست.");
        }

        var from = payment.Status;
        payment.Status = MarketplacePaymentStatus.Paid;
        payment.PaidAt ??= DateTime.UtcNow;
        payment.UpdatedAt = DateTime.UtcNow;

        if (!await _context.MarketplaceSettlementLedgerEntries.AnyAsync(l => l.PaymentId == payment.Id))
        {
            _context.MarketplaceSettlementLedgerEntries.Add(new MarketplaceSettlementLedgerEntry
            {
                Id = Guid.NewGuid(),
                ProviderProfileId = payment.ProviderProfileId,
                PaymentId = payment.Id,
                BookingId = payment.BookingId,
                NetAmount = payment.NetProviderAmount,
                Currency = payment.Currency,
                IsSettled = false,
                CreatedAt = DateTime.UtcNow
            });
        }

        AddHistory("Payment", payment.Id, from.ToString(), payment.Status.ToString(), actorUserId, "تأیید پرداخت");
        await _context.SaveChangesAsync();
        return (await GetPaymentAsync(id))!;
    }

    public async Task<MarketplacePaymentDto> RefundPaymentAsync(Guid id, RefundMarketplacePaymentDto dto, string actorUserId)
    {
        var payment = await _context.MarketplacePayments.FirstOrDefaultAsync(p => p.Id == id)
            ?? throw new KeyNotFoundException("پرداخت یافت نشد.");

        if (payment.Status is MarketplacePaymentStatus.Pending or MarketplacePaymentStatus.Failed)
        {
            throw new InvalidOperationException("تنها پرداخت‌های موفق قابل بازگشت هستند.");
        }

        var remainingRefundable = payment.Amount - payment.RefundedAmount;
        if (dto.Amount <= 0 || dto.Amount > remainingRefundable)
        {
            throw new InvalidOperationException($"مبلغ بازگشت باید بین ۰ و {remainingRefundable:N0} باشد.");
        }

        var from = payment.Status;
        payment.RefundedAmount += dto.Amount;
        payment.RefundedAt = DateTime.UtcNow;
        payment.Status = payment.RefundedAmount >= payment.Amount
            ? MarketplacePaymentStatus.Refunded
            : MarketplacePaymentStatus.PartiallyRefunded;
        payment.UpdatedAt = DateTime.UtcNow;

        // کاهش سهم خالص ارائه‌دهنده به نسبت بازگشت (در صورت تسویه‌نشده بودن).
        var ledger = await _context.MarketplaceSettlementLedgerEntries.FirstOrDefaultAsync(l => l.PaymentId == payment.Id);
        if (ledger != null)
        {
            if (ledger.IsSettled)
            {
                throw new InvalidOperationException("سهم این پرداخت تسویه شده است و بازگشت وجه ممکن نیست.");
            }
            var refundRatio = payment.Amount == 0 ? 0 : dto.Amount / payment.Amount;
            ledger.NetAmount = Math.Max(0, ledger.NetAmount - Math.Round(payment.NetProviderAmount * refundRatio, 2));
        }

        AddHistory("Payment", payment.Id, from.ToString(), payment.Status.ToString(), actorUserId,
            $"بازگشت وجه {dto.Amount:N0} — {dto.Reason}".Trim());
        await _context.SaveChangesAsync();

        await MarketplaceNotifier.SendAsync(_notifications, payment.PayerUserId,
            "بازگشت وجه پرداخت",
            $"مبلغ {dto.Amount:N0} از پرداخت شما بازگشت داده شد.",
            payment.BookingId.ToString(), NotificationType.Alert);

        return (await GetPaymentAsync(id))!;
    }

    public async Task<ProviderEarningsDto> GetProviderEarningsAsync(Guid providerProfileId)
    {
        var name = await _context.MarketplaceProviderProfiles.AsNoTracking()
            .Where(p => p.Id == providerProfileId).Select(p => p.DisplayName).FirstOrDefaultAsync() ?? string.Empty;

        var payments = await _context.MarketplacePayments.AsNoTracking()
            .Where(p => p.ProviderProfileId == providerProfileId
                && (p.Status == MarketplacePaymentStatus.Paid || p.Status == MarketplacePaymentStatus.PartiallyRefunded))
            .Select(p => new { p.Amount, p.CommissionAmount, p.NetProviderAmount })
            .ToListAsync();

        var ledger = await _context.MarketplaceSettlementLedgerEntries.AsNoTracking()
            .Where(l => l.ProviderProfileId == providerProfileId)
            .Select(l => new { l.NetAmount, l.IsSettled })
            .ToListAsync();

        var gross = payments.Sum(p => p.Amount);
        var commission = payments.Sum(p => p.CommissionAmount);
        var net = payments.Sum(p => p.NetProviderAmount);

        return new ProviderEarningsDto
        {
            ProviderProfileId = providerProfileId,
            ProviderDisplayName = name,
            GrossEarned = gross,
            CommissionPaid = commission,
            NetEarned = net,
            SettledAmount = ledger.Where(l => l.IsSettled).Sum(l => l.NetAmount),
            UnsettledBalance = ledger.Where(l => !l.IsSettled).Sum(l => l.NetAmount),
            PaidBookingsCount = payments.Count,
            EffectiveCommissionPercent = gross > 0 ? Math.Round(commission / gross * 100m, 2) : 0
        };
    }

    public async Task<ProviderEarningsDto> GetMyProviderEarningsAsync(string userId)
    {
        var provider = await _context.MarketplaceProviderProfiles.AsNoTracking()
            .FirstOrDefaultAsync(p => p.UserId == userId)
            ?? throw new KeyNotFoundException("پروفایل ارائه‌دهنده برای این کاربر یافت نشد.");
        return await GetProviderEarningsAsync(provider.Id);
    }

    // ==================== Settlements ====================

    public async Task<PagedResponse<MarketplaceSettlementDto>> GetSettlementsAsync(MarketplaceSettlementQueryDto query)
    {
        var pageNumber = query.PageNumber < 1 ? 1 : query.PageNumber;
        var pageSize = query.PageSize is < 1 or > 100 ? 20 : query.PageSize;

        var q = _context.MarketplaceProviderSettlements.AsNoTracking().AsQueryable();
        if (!string.IsNullOrWhiteSpace(query.Search))
        {
            var term = query.Search.Trim();
            q = q.Where(s => s.Code.Contains(term) || s.ProviderProfile.DisplayName.Contains(term));
        }
        if (query.Status.HasValue) q = q.Where(s => s.Status == query.Status.Value);
        if (query.ProviderProfileId.HasValue) q = q.Where(s => s.ProviderProfileId == query.ProviderProfileId.Value);

        var total = await q.CountAsync();
        var rows = await q.OrderByDescending(s => s.RequestedAt)
            .Skip((pageNumber - 1) * pageSize).Take(pageSize)
            .Include(s => s.ProviderProfile)
            .Include(s => s.LedgerEntries)
            .ToListAsync();

        return new PagedResponse<MarketplaceSettlementDto>
        {
            Items = rows.Select(MapSettlement).ToList(),
            TotalCount = total,
            PageNumber = pageNumber,
            PageSize = pageSize
        };
    }

    public async Task<MarketplaceSettlementDto?> GetSettlementAsync(Guid id)
    {
        var s = await _context.MarketplaceProviderSettlements.AsNoTracking()
            .Include(x => x.ProviderProfile)
            .Include(x => x.LedgerEntries)
            .FirstOrDefaultAsync(x => x.Id == id);
        return s == null ? null : MapSettlement(s);
    }

    public async Task<List<MarketplaceSettlementDto>> GetMySettlementsAsync(string userId)
    {
        var profileIds = await _context.MarketplaceProviderProfiles.AsNoTracking()
            .Where(p => p.UserId == userId).Select(p => p.Id).ToListAsync();

        var rows = await _context.MarketplaceProviderSettlements.AsNoTracking()
            .Where(s => profileIds.Contains(s.ProviderProfileId))
            .OrderByDescending(s => s.RequestedAt)
            .Include(s => s.ProviderProfile)
            .Include(s => s.LedgerEntries)
            .ToListAsync();
        return rows.Select(MapSettlement).ToList();
    }

    public async Task<MarketplaceSettlementDto> RequestSettlementAsync(string userId, RequestSettlementDto dto)
    {
        var provider = await _context.MarketplaceProviderProfiles.FirstOrDefaultAsync(p => p.UserId == userId)
            ?? throw new KeyNotFoundException("پروفایل ارائه‌دهنده برای این کاربر یافت نشد.");

        var ledgerEntries = await _context.MarketplaceSettlementLedgerEntries
            .Where(l => l.ProviderProfileId == provider.Id && !l.IsSettled && l.SettlementId == null)
            .ToListAsync();

        if (ledgerEntries.Count == 0)
        {
            throw new InvalidOperationException("مبلغ تسویه‌نشده‌ای برای درخواست وجود ندارد.");
        }

        var amount = ledgerEntries.Sum(l => l.NetAmount);
        var now = DateTime.UtcNow;

        var settlement = new MarketplaceProviderSettlement
        {
            Id = Guid.NewGuid(),
            Code = await GenerateUniqueSettlementCodeAsync(),
            ProviderProfileId = provider.Id,
            Amount = amount,
            Currency = ledgerEntries[0].Currency,
            Status = MarketplaceSettlementStatus.Requested,
            Note = dto.Note,
            PeriodStart = dto.PeriodStart,
            PeriodEnd = dto.PeriodEnd,
            RequestedByUserId = userId,
            RequestedAt = now,
            CreatedAt = now,
            UpdatedAt = now
        };
        _context.MarketplaceProviderSettlements.Add(settlement);

        foreach (var entry in ledgerEntries)
        {
            entry.SettlementId = settlement.Id;
        }

        AddHistory("Settlement", settlement.Id, null, settlement.Status.ToString(), userId, $"درخواست تسویه {amount:N0}");
        await _context.SaveChangesAsync();

        var created = await GetSettlementAsync(settlement.Id);
        return created!;
    }

    public async Task<MarketplaceSettlementDto> ProcessSettlementAsync(Guid id, ProcessSettlementDto dto, string actorUserId)
    {
        var settlement = await _context.MarketplaceProviderSettlements
            .Include(s => s.LedgerEntries)
            .FirstOrDefaultAsync(s => s.Id == id)
            ?? throw new KeyNotFoundException("تسویه یافت نشد.");

        if (settlement.Status is MarketplaceSettlementStatus.Paid or MarketplaceSettlementStatus.Cancelled)
        {
            throw new InvalidOperationException("این تسویه قبلاً تعیین تکلیف شده است.");
        }

        var from = settlement.Status;
        settlement.ProcessedByUserId = actorUserId;
        settlement.ProcessedAt = DateTime.UtcNow;
        settlement.UpdatedAt = DateTime.UtcNow;
        settlement.Method = dto.Method;
        if (!string.IsNullOrWhiteSpace(dto.Reference)) settlement.Reference = dto.Reference;
        if (!string.IsNullOrWhiteSpace(dto.Note)) settlement.Note = dto.Note;

        if (dto.Approve)
        {
            settlement.Status = MarketplaceSettlementStatus.Paid;
            foreach (var entry in settlement.LedgerEntries)
            {
                entry.IsSettled = true;
                entry.SettledAt = DateTime.UtcNow;
            }
        }
        else
        {
            settlement.Status = MarketplaceSettlementStatus.Rejected;
            foreach (var entry in settlement.LedgerEntries)
            {
                entry.SettlementId = null;
            }
        }

        AddHistory("Settlement", settlement.Id, from.ToString(), settlement.Status.ToString(), actorUserId,
            dto.Approve ? "تأیید و پرداخت تسویه" : "رد تسویه");
        await _context.SaveChangesAsync();

        await MarketplaceNotifier.SendAsync(_notifications, settlement.RequestedByUserId,
            dto.Approve ? "تسویه پرداخت شد" : "تسویه رد شد",
            dto.Approve
                ? $"تسویه {settlement.Code} به مبلغ {settlement.Amount:N0} پرداخت شد."
                : $"تسویه {settlement.Code} رد شد. {dto.Note}",
            settlement.Id.ToString(), dto.Approve ? NotificationType.System : NotificationType.Alert);

        return (await GetSettlementAsync(id))!;
    }

    public async Task<MarketplaceSettlementDto> CancelSettlementAsync(Guid id, string actorUserId)
    {
        var settlement = await _context.MarketplaceProviderSettlements
            .Include(s => s.LedgerEntries)
            .FirstOrDefaultAsync(s => s.Id == id)
            ?? throw new KeyNotFoundException("تسویه یافت نشد.");

        if (settlement.Status is MarketplaceSettlementStatus.Paid or MarketplaceSettlementStatus.Cancelled)
        {
            throw new InvalidOperationException("این تسویه قابل لغو نیست.");
        }

        var from = settlement.Status;
        settlement.Status = MarketplaceSettlementStatus.Cancelled;
        settlement.UpdatedAt = DateTime.UtcNow;
        foreach (var entry in settlement.LedgerEntries)
        {
            entry.SettlementId = null;
        }

        AddHistory("Settlement", settlement.Id, from.ToString(), settlement.Status.ToString(), actorUserId, "لغو تسویه");
        await _context.SaveChangesAsync();
        return (await GetSettlementAsync(id))!;
    }

    // ==================== Provider Plans & Subscriptions ====================

    public async Task<List<MarketplaceProviderPlanDto>> GetProviderPlansAsync(bool includeInactive)
    {
        var q = _context.MarketplaceProviderPlans.AsNoTracking().AsQueryable();
        if (!includeInactive) q = q.Where(p => p.IsActive);

        var plans = await q.OrderBy(p => p.SortOrder).ThenBy(p => p.Price).ToListAsync();
        var counts = await _context.MarketplaceProviderSubscriptions.AsNoTracking()
            .Where(s => s.Status == SubscriptionStatus.Active || s.Status == SubscriptionStatus.Trial)
            .GroupBy(s => s.PlanId)
            .Select(g => new { PlanId = g.Key, Count = g.Count() })
            .ToListAsync();

        return plans.Select(p => MapProviderPlan(p, counts.FirstOrDefault(c => c.PlanId == p.Id)?.Count ?? 0)).ToList();
    }

    public async Task<MarketplaceProviderPlanDto> UpsertProviderPlanAsync(int? id, UpsertMarketplaceProviderPlanDto dto)
    {
        if (dto.CommissionDiscountPercent < 0 || dto.CommissionDiscountPercent > 100)
        {
            throw new InvalidOperationException("درصد تخفیف کمیسیون باید بین ۰ تا ۱۰۰ باشد.");
        }

        MarketplaceProviderPlan plan;
        if (id.HasValue)
        {
            plan = await _context.MarketplaceProviderPlans.FirstOrDefaultAsync(p => p.Id == id.Value)
                ?? throw new KeyNotFoundException("پلن یافت نشد.");
        }
        else
        {
            plan = new MarketplaceProviderPlan { CreatedAt = DateTime.UtcNow };
            _context.MarketplaceProviderPlans.Add(plan);
        }

        plan.Name = dto.Name.Trim();
        plan.Code = string.IsNullOrWhiteSpace(dto.Code)
            ? (string.IsNullOrWhiteSpace(plan.Code) ? MarketplaceHelpers.Slugify(dto.Name, "plan") : plan.Code)
            : MarketplaceHelpers.Slugify(dto.Code, "plan");
        plan.Description = dto.Description;
        plan.Price = dto.Price;
        plan.BillingPeriod = dto.BillingPeriod;
        plan.CommissionDiscountPercent = dto.CommissionDiscountPercent;
        plan.TrialDays = dto.TrialDays;
        plan.FeatureHighlights = dto.FeatureHighlights;
        plan.SortOrder = dto.SortOrder;
        plan.IsActive = dto.IsActive;
        plan.IsFeatured = dto.IsFeatured;
        plan.UpdatedAt = DateTime.UtcNow;

        await _context.SaveChangesAsync();
        return MapProviderPlan(plan, 0);
    }

    public async Task DeleteProviderPlanAsync(int id)
    {
        var plan = await _context.MarketplaceProviderPlans.FirstOrDefaultAsync(p => p.Id == id)
            ?? throw new KeyNotFoundException("پلن یافت نشد.");

        if (await _context.MarketplaceProviderSubscriptions.AnyAsync(s => s.PlanId == id))
        {
            throw new InvalidOperationException("این پلن دارای اشتراک فعال است و قابل حذف نیست. آن را غیرفعال کنید.");
        }

        _context.MarketplaceProviderPlans.Remove(plan);
        await _context.SaveChangesAsync();
    }

    public async Task<MarketplaceProviderSubscriptionDto?> GetMyProviderSubscriptionAsync(string userId)
    {
        var provider = await _context.MarketplaceProviderProfiles.AsNoTracking()
            .FirstOrDefaultAsync(p => p.UserId == userId);
        return provider == null ? null : await GetProviderSubscriptionAsync(provider.Id);
    }

    public async Task<MarketplaceProviderSubscriptionDto?> GetProviderSubscriptionAsync(Guid providerProfileId)
    {
        var sub = await _context.MarketplaceProviderSubscriptions.AsNoTracking()
            .Include(s => s.ProviderProfile)
            .Include(s => s.Plan)
            .Where(s => s.ProviderProfileId == providerProfileId)
            .OrderByDescending(s => s.CreatedAt)
            .FirstOrDefaultAsync();
        return sub == null ? null : MapProviderSubscription(sub);
    }

    public async Task<PagedResponse<MarketplaceProviderSubscriptionDto>> GetProviderSubscriptionsAsync(MarketplaceProviderSubscriptionQueryDto query)
    {
        var pageNumber = query.PageNumber < 1 ? 1 : query.PageNumber;
        var pageSize = query.PageSize is < 1 or > 100 ? 20 : query.PageSize;

        var q = _context.MarketplaceProviderSubscriptions.AsNoTracking().AsQueryable();
        if (!string.IsNullOrWhiteSpace(query.Search))
        {
            var term = query.Search.Trim();
            q = q.Where(s => s.ProviderProfile.DisplayName.Contains(term));
        }
        if (query.Status.HasValue) q = q.Where(s => s.Status == query.Status.Value);
        if (query.PlanId.HasValue) q = q.Where(s => s.PlanId == query.PlanId.Value);

        var total = await q.CountAsync();
        var rows = await q.OrderByDescending(s => s.CreatedAt)
            .Skip((pageNumber - 1) * pageSize).Take(pageSize)
            .Include(s => s.ProviderProfile)
            .Include(s => s.Plan)
            .ToListAsync();

        return new PagedResponse<MarketplaceProviderSubscriptionDto>
        {
            Items = rows.Select(MapProviderSubscription).ToList(),
            TotalCount = total,
            PageNumber = pageNumber,
            PageSize = pageSize
        };
    }

    public async Task<MarketplaceProviderSubscriptionDto> SubscribeMyProviderAsync(string userId, SubscribeProviderDto dto)
    {
        var provider = await _context.MarketplaceProviderProfiles.FirstOrDefaultAsync(p => p.UserId == userId)
            ?? throw new KeyNotFoundException("پروفایل ارائه‌دهنده برای این کاربر یافت نشد.");

        var plan = await _context.MarketplaceProviderPlans.FirstOrDefaultAsync(p => p.Id == dto.PlanId && p.IsActive)
            ?? throw new KeyNotFoundException("پلن انتخاب‌شده یافت نشد یا غیرفعال است.");

        var existing = await _context.MarketplaceProviderSubscriptions
            .Where(s => s.ProviderProfileId == provider.Id
                && (s.Status == SubscriptionStatus.Active || s.Status == SubscriptionStatus.Trial))
            .ToListAsync();

        var now = DateTime.UtcNow;
        foreach (var old in existing)
        {
            old.Status = SubscriptionStatus.Cancelled;
            old.CancelledAt = now;
            old.CancellationReason = "جایگزینی با اشتراک جدید";
            old.UpdatedAt = now;
        }

        var useTrial = dto.UseTrial && plan.TrialDays > 0;
        var subscription = new MarketplaceProviderSubscription
        {
            ProviderProfileId = provider.Id,
            PlanId = plan.Id,
            Status = useTrial ? SubscriptionStatus.Trial : SubscriptionStatus.Active,
            StartDate = now,
            TrialEndDate = useTrial ? now.AddDays(plan.TrialDays) : null,
            EndDate = useTrial ? now.AddDays(plan.TrialDays) : ComputePeriodEnd(now, plan.BillingPeriod),
            GraceEndDate = useTrial ? now.AddDays(plan.TrialDays) : ComputePeriodEnd(now, plan.BillingPeriod).AddDays(7),
            AutoRenew = dto.AutoRenew,
            DiscountPercent = dto.DiscountPercent,
            PriceOverride = dto.PriceOverride,
            CreatedAt = now,
            UpdatedAt = now
        };
        _context.MarketplaceProviderSubscriptions.Add(subscription);

        AddHistory("ProviderSubscription", Guid.Empty, null, subscription.Status.ToString(), userId,
            $"اشتراک پلن «{plan.Name}» برای ارائه‌دهنده «{provider.DisplayName}»");
        await _context.SaveChangesAsync();

        await MarketplaceNotifier.SendAsync(_notifications, userId,
            useTrial ? "دورهٔ آزمایشی فعال شد" : "اشتراک فعال شد",
            $"اشتراک پلن «{plan.Name}» برای پروفایل «{provider.DisplayName}» فعال شد.",
            subscription.Id.ToString());

        await LoadProviderSubscriptionNavAsync(subscription);
        return MapProviderSubscription(subscription);
    }

    public async Task<MarketplaceProviderSubscriptionDto> ChangeProviderPlanAsync(string userId, ChangeProviderPlanDto dto)
    {
        var sub = await SubscribeMyProviderAsync(userId, new SubscribeProviderDto
        {
            PlanId = dto.PlanId,
            AutoRenew = true,
            UseTrial = false
        });
        return sub;
    }

    public async Task<MarketplaceProviderSubscriptionDto> CancelMyProviderSubscriptionAsync(string userId, string? reason)
    {
        var provider = await _context.MarketplaceProviderProfiles.AsNoTracking()
            .FirstOrDefaultAsync(p => p.UserId == userId)
            ?? throw new KeyNotFoundException("پروفایل ارائه‌دهنده برای این کاربر یافت نشد.");

        var sub = await _context.MarketplaceProviderSubscriptions
            .Include(s => s.ProviderProfile).Include(s => s.Plan)
            .Where(s => s.ProviderProfileId == provider.Id
                && (s.Status == SubscriptionStatus.Active || s.Status == SubscriptionStatus.Trial))
            .OrderByDescending(s => s.CreatedAt)
            .FirstOrDefaultAsync()
            ?? throw new InvalidOperationException("اشتراک فعالی برای لغو وجود ندارد.");

        var from = sub.Status;
        sub.Status = SubscriptionStatus.Cancelled;
        sub.AutoRenew = false;
        sub.CancelledAt = DateTime.UtcNow;
        sub.CancellationReason = reason;
        sub.UpdatedAt = DateTime.UtcNow;

        AddHistory("ProviderSubscription", Guid.Empty, from.ToString(), sub.Status.ToString(), userId, reason ?? "لغو اشتراک");
        await _context.SaveChangesAsync();

        await LoadProviderSubscriptionNavAsync(sub);
        return MapProviderSubscription(sub);
    }

    public async Task<MarketplaceProviderSubscriptionDto> AdminSetSubscriptionStatusAsync(int subscriptionId, SubscriptionStatus status, string actorUserId)
    {
        var sub = await _context.MarketplaceProviderSubscriptions
            .Include(s => s.ProviderProfile).Include(s => s.Plan)
            .FirstOrDefaultAsync(s => s.Id == subscriptionId)
            ?? throw new KeyNotFoundException("اشتراک یافت نشد.");

        var from = sub.Status;
        sub.Status = status;
        sub.UpdatedAt = DateTime.UtcNow;
        if (status == SubscriptionStatus.Cancelled) sub.CancelledAt = DateTime.UtcNow;

        AddHistory("ProviderSubscription", Guid.Empty, from.ToString(), status.ToString(), actorUserId, "تغییر وضعیت اشتراک توسط مدیر");
        await _context.SaveChangesAsync();
        return MapProviderSubscription(sub);
    }

    // ==================== Contracts ====================

    public async Task<PagedResponse<MarketplaceContractDto>> GetContractsAsync(MarketplaceContractQueryDto query)
    {
        var pageNumber = query.PageNumber < 1 ? 1 : query.PageNumber;
        var pageSize = query.PageSize is < 1 or > 100 ? 20 : query.PageSize;

        var q = _context.MarketplaceContracts.AsNoTracking().AsQueryable();
        if (!string.IsNullOrWhiteSpace(query.Search))
        {
            var term = query.Search.Trim();
            q = q.Where(c => c.Code.Contains(term) || c.Title.Contains(term) || c.Booking.Code.Contains(term));
        }
        if (query.Status.HasValue) q = q.Where(c => c.Status == query.Status.Value);
        if (query.ProviderProfileId.HasValue) q = q.Where(c => c.ProviderProfileId == query.ProviderProfileId.Value);
        if (query.BookingId.HasValue) q = q.Where(c => c.BookingId == query.BookingId.Value);

        var total = await q.CountAsync();
        var ids = await q.OrderByDescending(c => c.CreatedAt)
            .Skip((pageNumber - 1) * pageSize).Take(pageSize)
            .Select(c => c.Id).ToListAsync();

        var items = await LoadContractsAsync(ids);
        return new PagedResponse<MarketplaceContractDto>
        {
            Items = items.Select(MapContract).ToList(),
            TotalCount = total,
            PageNumber = pageNumber,
            PageSize = pageSize
        };
    }

    public async Task<MarketplaceContractDto?> GetContractAsync(Guid id)
    {
        var contract = await _context.MarketplaceContracts.AsNoTracking()
            .Include(c => c.Booking)
            .Include(c => c.ProviderProfile)
            .FirstOrDefaultAsync(c => c.Id == id);
        return contract == null ? null : MapContract(contract);
    }

    public async Task<MarketplaceContractDto?> GetContractByBookingAsync(Guid bookingId)
    {
        var contract = await _context.MarketplaceContracts.AsNoTracking()
            .Include(c => c.Booking)
            .Include(c => c.ProviderProfile)
            .FirstOrDefaultAsync(c => c.BookingId == bookingId);
        return contract == null ? null : MapContract(contract);
    }

    public async Task<List<MarketplaceContractDto>> GetMyContractsAsync(string userId)
    {
        var profileIds = await _context.MarketplaceProviderProfiles.AsNoTracking()
            .Where(p => p.UserId == userId).Select(p => p.Id).ToListAsync();

        var rows = await _context.MarketplaceContracts.AsNoTracking()
            .Where(c => c.SeekerUserId == userId || profileIds.Contains(c.ProviderProfileId))
            .OrderByDescending(c => c.CreatedAt)
            .Include(c => c.Booking)
            .Include(c => c.ProviderProfile)
            .ToListAsync();
        return rows.Select(MapContract).ToList();
    }

    public async Task<MarketplaceContractDto> CreateOrUpdateContractAsync(string userId, UpsertMarketplaceContractDto dto)
    {
        var booking = await _context.MarketplaceBookings.FirstOrDefaultAsync(b => b.Id == dto.BookingId && !b.IsDeleted)
            ?? throw new KeyNotFoundException("رزرو یافت نشد.");

        var provider = await _context.MarketplaceProviderProfiles.AsNoTracking()
            .FirstOrDefaultAsync(p => p.Id == booking.ProviderProfileId);

        var isSeeker = string.Equals(booking.ServiceSeekerUserId, userId, StringComparison.Ordinal);
        var isProviderOwner = (provider != null && string.Equals(provider.UserId, userId, StringComparison.Ordinal))
            || (!string.IsNullOrWhiteSpace(booking.ProviderUserId) && string.Equals(booking.ProviderUserId, userId, StringComparison.Ordinal));

        if (!isSeeker && !isProviderOwner)
        {
            throw new UnauthorizedAccessException("شما مجاز به تنظیم قرارداد این رزرو نیستید.");
        }

        var now = DateTime.UtcNow;
        var contract = await _context.MarketplaceContracts.FirstOrDefaultAsync(c => c.BookingId == booking.Id);
        if (contract == null)
        {
            contract = new MarketplaceContract
            {
                Id = Guid.NewGuid(),
                Code = await GenerateUniqueContractCodeAsync(),
                BookingId = booking.Id,
                ProviderProfileId = booking.ProviderProfileId,
                SeekerUserId = booking.ServiceSeekerUserId,
                CreatedByUserId = userId,
                CreatedAt = now
            };
            _context.MarketplaceContracts.Add(contract);
        }

        if (contract.Status is MarketplaceContractStatus.Active or MarketplaceContractStatus.Completed)
        {
            throw new InvalidOperationException("قرارداد فعال یا تکمیل‌شده قابل ویرایش نیست.");
        }

        contract.Title = dto.Title.Trim();
        contract.Terms = dto.Terms.Trim();
        contract.Amount = dto.Amount ?? booking.AgreedAmount ?? 0;
        contract.Currency = booking.Currency;
        contract.Status = MarketplaceContractStatus.AwaitingSeekerSignature;
        contract.SeekerSignedAt = null;
        contract.SeekerSignatureName = null;
        contract.ProviderSignedAt = null;
        contract.ProviderSignatureName = null;
        contract.UpdatedAt = now;

        AddHistory("Contract", contract.Id, null, contract.Status.ToString(), userId, "ایجاد/ویرایش قرارداد");
        await _context.SaveChangesAsync();

        if (isProviderOwner)
        {
            await MarketplaceNotifier.SendAsync(_notifications, booking.ServiceSeekerUserId,
                "قرارداد در انتظار امضای شما",
                $"قرارداد «{contract.Title}» برای رزرو «{booking.Title}» آمادهٔ امضا است.",
                booking.Id.ToString());
        }
        else
        {
            await MarketplaceNotifier.SendAsync(_notifications, booking.ProviderUserId,
                "قرارداد در انتظار امضای شما",
                $"متقاضی قرارداد «{contract.Title}» را تنظیم کرد؛ در انتظار امضای شماست.",
                booking.Id.ToString());
        }

        return (await GetContractAsync(contract.Id))!;
    }

    public async Task<MarketplaceContractDto> SignContractAsync(string userId, Guid id, SignMarketplaceContractDto dto)
    {
        var contract = await _context.MarketplaceContracts.FirstOrDefaultAsync(c => c.Id == id)
            ?? throw new KeyNotFoundException("قرارداد یافت نشد.");

        if (contract.Status is MarketplaceContractStatus.Cancelled or MarketplaceContractStatus.Completed)
        {
            throw new InvalidOperationException("این قرارداد قابل امضا نیست.");
        }

        var provider = await _context.MarketplaceProviderProfiles.AsNoTracking()
            .FirstOrDefaultAsync(p => p.Id == contract.ProviderProfileId);
        var isProviderOwner = provider != null && string.Equals(provider.UserId, userId, StringComparison.Ordinal);
        var isSeeker = string.Equals(contract.SeekerUserId, userId, StringComparison.Ordinal);

        if (!isProviderOwner && !isSeeker)
        {
            throw new UnauthorizedAccessException("شما طرف این قرارداد نیستید.");
        }

        var now = DateTime.UtcNow;
        if (isSeeker)
        {
            contract.SeekerSignedAt = now;
            contract.SeekerSignatureName = dto.SignatureName.Trim();
        }
        if (isProviderOwner)
        {
            contract.ProviderSignedAt = now;
            contract.ProviderSignatureName = dto.SignatureName.Trim();
        }

        var from = contract.Status;
        contract.Status = contract.SeekerSignedAt.HasValue && contract.ProviderSignedAt.HasValue
            ? MarketplaceContractStatus.Active
            : (contract.SeekerSignedAt.HasValue
                ? MarketplaceContractStatus.AwaitingProviderSignature
                : MarketplaceContractStatus.AwaitingSeekerSignature);
        contract.UpdatedAt = now;

        AddHistory("Contract", contract.Id, from.ToString(), contract.Status.ToString(), userId, "امضای قرارداد");
        await _context.SaveChangesAsync();

        var counterUserId = isSeeker ? provider?.UserId : contract.SeekerUserId;
        if (counterUserId != null)
        {
            await MarketplaceNotifier.SendAsync(_notifications, counterUserId,
                contract.Status == MarketplaceContractStatus.Active ? "قرارداد نهایی شد" : "امضای قرارداد ثبت شد",
                $"امضای شما روی قرارداد «{contract.Title}» ثبت شد.",
                contract.BookingId.ToString());
        }

        return (await GetContractAsync(contract.Id))!;
    }

    public async Task<MarketplaceContractDto> CancelContractAsync(string userId, Guid id, CancelMarketplaceContractDto dto)
    {
        var contract = await _context.MarketplaceContracts.FirstOrDefaultAsync(c => c.Id == id)
            ?? throw new KeyNotFoundException("قرارداد یافت نشد.");

        var provider = await _context.MarketplaceProviderProfiles.AsNoTracking()
            .FirstOrDefaultAsync(p => p.Id == contract.ProviderProfileId);
        var isProviderOwner = provider != null && string.Equals(provider.UserId, userId, StringComparison.Ordinal);
        var isSeeker = string.Equals(contract.SeekerUserId, userId, StringComparison.Ordinal);

        if (!isProviderOwner && !isSeeker)
        {
            throw new UnauthorizedAccessException("شما طرف این قرارداد نیستید.");
        }

        if (contract.Status == MarketplaceContractStatus.Cancelled)
        {
            throw new InvalidOperationException("این قرارداد قبلاً لغو شده است.");
        }

        var from = contract.Status;
        contract.Status = MarketplaceContractStatus.Cancelled;
        contract.CancelledAt = DateTime.UtcNow;
        contract.CancelReason = dto.Reason.Trim();
        contract.UpdatedAt = DateTime.UtcNow;

        AddHistory("Contract", contract.Id, from.ToString(), contract.Status.ToString(), userId, dto.Reason);
        await _context.SaveChangesAsync();
        return (await GetContractAsync(contract.Id))!;
    }

    // ==================== Business Reports ====================

    public async Task<MarketplaceBusinessSummaryDto> GetBusinessSummaryAsync(MarketplaceBusinessReportQueryDto query)
    {
        var (from, to) = NormalizeRange(query);
        var payments = await _context.MarketplacePayments.AsNoTracking()
            .Where(p => p.CreatedAt >= from && p.CreatedAt <= to)
            .Select(p => new { p.Amount, p.CommissionAmount, p.NetProviderAmount, p.RefundedAmount, p.Status })
            .ToListAsync();

        var ledger = await _context.MarketplaceSettlementLedgerEntries.AsNoTracking()
            .Select(l => new { l.NetAmount, l.IsSettled })
            .ToListAsync();

        var contracts = await _context.MarketplaceContracts.AsNoTracking()
            .Where(c => c.CreatedAt >= from && c.CreatedAt <= to)
            .Select(c => c.Status)
            .ToListAsync();

        var mrr = await ComputeMonthlyRecurringRevenueAsync();

        var paid = payments.Where(p => p.Status is MarketplacePaymentStatus.Paid or MarketplacePaymentStatus.PartiallyRefunded).ToList();

        return new MarketplaceBusinessSummaryDto
        {
            TotalGrossRevenue = paid.Sum(p => p.Amount),
            TotalCommissionRevenue = paid.Sum(p => p.CommissionAmount),
            TotalProviderNet = paid.Sum(p => p.NetProviderAmount),
            TotalRefunded = payments.Sum(p => p.RefundedAmount),
            PaidPaymentsCount = paid.Count,
            PendingPaymentsCount = payments.Count(p => p.Status == MarketplacePaymentStatus.Pending),
            TotalContracts = contracts.Count,
            ActiveContracts = contracts.Count(c => c == MarketplaceContractStatus.Active),
            OutstandingSettlement = ledger.Where(l => !l.IsSettled).Sum(l => l.NetAmount),
            SettledAmount = ledger.Where(l => l.IsSettled).Sum(l => l.NetAmount),
            ActiveProviderSubscriptions = await _context.MarketplaceProviderSubscriptions.AsNoTracking()
                .CountAsync(s => s.Status == SubscriptionStatus.Active || s.Status == SubscriptionStatus.Trial),
            MonthlyRecurringRevenue = mrr,
            GeneratedAt = DateTime.UtcNow
        };
    }

    public async Task<MarketplaceRevenueBreakdownDto> GetRevenueBreakdownAsync(MarketplaceBusinessReportQueryDto query)
    {
        var (from, to) = NormalizeRange(query);
        var summary = await GetBusinessSummaryAsync(query);

        var paidPayments = await _context.MarketplacePayments.AsNoTracking()
            .Where(p => p.CreatedAt >= from && p.CreatedAt <= to
                && (p.Status == MarketplacePaymentStatus.Paid || p.Status == MarketplacePaymentStatus.PartiallyRefunded))
            .Select(p => new
            {
                p.BookingId,
                p.ProviderProfileId,
                p.Amount,
                p.CommissionAmount,
                p.NetProviderAmount,
                p.CreatedAt,
                CategoryId = p.Booking.CategoryId,
                CategoryTitle = p.Booking.ServiceRequest.Category.Title,
                ProviderName = p.ProviderProfile.DisplayName
            })
            .ToListAsync();

        var byCategory = paidPayments
            .GroupBy(p => new { p.CategoryId, p.CategoryTitle })
            .Select(g => new RevenueByCategoryDto
            {
                CategoryId = g.Key.CategoryId,
                CategoryTitle = g.Key.CategoryTitle ?? string.Empty,
                Gross = g.Sum(x => x.Amount),
                Commission = g.Sum(x => x.CommissionAmount),
                Net = g.Sum(x => x.NetProviderAmount),
                Bookings = g.Count()
            })
            .OrderByDescending(x => x.Gross)
            .ToList();

        var unsettledByProvider = (await _context.MarketplaceSettlementLedgerEntries.AsNoTracking()
            .Where(l => !l.IsSettled)
            .GroupBy(l => l.ProviderProfileId)
            .Select(g => new { ProviderProfileId = g.Key, Amount = g.Sum(x => x.NetAmount) })
            .ToListAsync()).ToDictionary(x => x.ProviderProfileId, x => x.Amount);

        var byProvider = paidPayments
            .GroupBy(p => new { p.ProviderProfileId, p.ProviderName })
            .Select(g => new RevenueByProviderDto
            {
                ProviderProfileId = g.Key.ProviderProfileId,
                ProviderDisplayName = g.Key.ProviderName ?? string.Empty,
                Gross = g.Sum(x => x.Amount),
                Commission = g.Sum(x => x.CommissionAmount),
                Net = g.Sum(x => x.NetProviderAmount),
                Bookings = g.Count(),
                Unsettled = unsettledByProvider.TryGetValue(g.Key.ProviderProfileId, out var u) ? u : 0
            })
            .OrderByDescending(x => x.Gross)
            .Take(query.TopProviders < 1 ? 10 : query.TopProviders)
            .ToList();

        var monthly = paidPayments
            .GroupBy(p => new { p.CreatedAt.Year, p.CreatedAt.Month })
            .Select(g => new MonthlyRevenueDto
            {
                Year = g.Key.Year,
                Month = g.Key.Month,
                Gross = g.Sum(x => x.Amount),
                Commission = g.Sum(x => x.CommissionAmount),
                Net = g.Sum(x => x.NetProviderAmount),
                Bookings = g.Count()
            })
            .OrderBy(x => x.Year).ThenBy(x => x.Month)
            .ToList();

        return new MarketplaceRevenueBreakdownDto
        {
            Summary = summary,
            ByCategory = byCategory,
            ByProvider = byProvider,
            Monthly = monthly
        };
    }

    // ==================== Helpers ====================

    private async Task<(decimal percent, decimal fixedAmount)> ResolveCommissionAsync(int categoryId, Guid providerProfileId, decimal gross)
    {
        var now = DateTime.UtcNow;
        var rules = await _context.MarketplaceCommissionRules.AsNoTracking()
            .Where(r => r.IsActive
                && r.StartDate <= now
                && (r.EndDate == null || r.EndDate >= now)
                && (r.Scope == MarketplaceCommissionScope.Global
                    || (r.Scope == MarketplaceCommissionScope.Category && r.CategoryId == categoryId)
                    || (r.Scope == MarketplaceCommissionScope.Provider && r.ProviderProfileId == providerProfileId)))
            .ToListAsync();

        var rule = rules
            .OrderByDescending(r => r.Scope == MarketplaceCommissionScope.Provider ? 3
                : r.Scope == MarketplaceCommissionScope.Category ? 2 : 1)
            .ThenByDescending(r => r.Priority)
            .ThenByDescending(r => r.StartDate)
            .FirstOrDefault();

        var percent = rule?.CommissionPercent ?? 0m;
        var fixedAmount = rule?.FixedAmount ?? 0m;

        // اعمال تخفیف کمیسیون بر اساس اشتراک فعال ارائه‌دهنده.
        var subscription = await _context.MarketplaceProviderSubscriptions.AsNoTracking()
            .Include(s => s.Plan)
            .Where(s => s.ProviderProfileId == providerProfileId
                && (s.Status == SubscriptionStatus.Active || s.Status == SubscriptionStatus.Trial)
                && (s.EndDate == null || s.EndDate >= now || (s.GraceEndDate != null && s.GraceEndDate >= now)))
            .OrderByDescending(s => s.CreatedAt)
            .FirstOrDefaultAsync();

        if (subscription?.Plan != null && subscription.Plan.CommissionDiscountPercent > 0)
        {
            percent = Math.Max(0, percent - subscription.Plan.CommissionDiscountPercent);
        }

        return (percent, fixedAmount);
    }

    private async Task<decimal> ComputeMonthlyRecurringRevenueAsync()
    {
        var subs = await _context.MarketplaceProviderSubscriptions.AsNoTracking()
            .Where(s => s.Status == SubscriptionStatus.Active || s.Status == SubscriptionStatus.Trial)
            .Select(s => new { s.PriceOverride, s.DiscountPercent, s.Plan.Price, s.Plan.BillingPeriod })
            .ToListAsync();

        decimal mrr = 0;
        foreach (var s in subs)
        {
            var basePrice = s.PriceOverride ?? s.Price;
            var net = basePrice * (1 - s.DiscountPercent / 100m);
            mrr += s.BillingPeriod switch
            {
                BillingPeriod.Annual => net / 12m,
                BillingPeriod.SemiAnnual => net / 6m,
                BillingPeriod.Quarterly => net / 3m,
                BillingPeriod.Custom => net,
                _ => net
            };
        }
        return Math.Round(mrr, 2);
    }

    private static DateTime ComputePeriodEnd(DateTime start, BillingPeriod period) => period switch
    {
        BillingPeriod.Monthly => start.AddMonths(1),
        BillingPeriod.Quarterly => start.AddMonths(3),
        BillingPeriod.SemiAnnual => start.AddMonths(6),
        BillingPeriod.Annual => start.AddYears(1),
        BillingPeriod.Custom => start.AddMonths(1),
        _ => start.AddMonths(1)
    };

    private static (DateTime from, DateTime to) NormalizeRange(MarketplaceBusinessReportQueryDto query)
    {
        var from = query.FromDate?.ToUniversalTime() ?? new DateTime(DateTime.UtcNow.Year, 1, 1, 0, 0, 0, DateTimeKind.Utc);
        var to = query.ToDate?.ToUniversalTime() ?? DateTime.UtcNow.AddDays(1);
        return (from, to);
    }

    private async Task LoadRuleNavAsync(MarketplaceCommissionRule rule)
    {
        if (rule.CategoryId.HasValue)
        {
            rule.Category = await _context.MarketplaceCategories.AsNoTracking().FirstOrDefaultAsync(c => c.Id == rule.CategoryId.Value);
        }
        if (rule.ProviderProfileId.HasValue)
        {
            rule.ProviderProfile = await _context.MarketplaceProviderProfiles.AsNoTracking().FirstOrDefaultAsync(p => p.Id == rule.ProviderProfileId.Value);
        }
    }

    private Task<List<MarketplacePayment>> LoadPaymentsAsync(List<Guid> ids)
    {
        if (ids.Count == 0) return Task.FromResult(new List<MarketplacePayment>());
        return _context.MarketplacePayments.AsNoTracking()
            .Include(p => p.Booking)
            .Include(p => p.ProviderProfile)
            .Include(p => p.PayerUser)
            .Where(p => ids.Contains(p.Id))
            .OrderByDescending(p => p.CreatedAt)
            .ToListAsync();
    }

    private Task<List<MarketplaceContract>> LoadContractsAsync(List<Guid> ids)
    {
        if (ids.Count == 0) return Task.FromResult(new List<MarketplaceContract>());
        return _context.MarketplaceContracts.AsNoTracking()
            .Include(c => c.Booking)
            .Include(c => c.ProviderProfile)
            .Where(c => ids.Contains(c.Id))
            .OrderByDescending(c => c.CreatedAt)
            .ToListAsync();
    }

    private async Task LoadProviderSubscriptionNavAsync(MarketplaceProviderSubscription sub)
    {
        if (sub.ProviderProfile == null)
            sub.ProviderProfile = await _context.MarketplaceProviderProfiles.AsNoTracking().FirstAsync(p => p.Id == sub.ProviderProfileId);
        if (sub.Plan == null)
            sub.Plan = await _context.MarketplaceProviderPlans.AsNoTracking().FirstAsync(p => p.Id == sub.PlanId);
    }

    private async Task<string> GenerateUniquePaymentCodeAsync()
    {
        for (var attempt = 0; attempt < 20; attempt++)
        {
            var candidate = MarketplaceHelpers.GenerateCode("PAY");
            if (!await _context.MarketplacePayments.AnyAsync(p => p.Code == candidate)) return candidate;
        }
        return DateTime.UtcNow.Ticks.ToString();
    }

    private async Task<string> GenerateUniqueSettlementCodeAsync()
    {
        for (var attempt = 0; attempt < 20; attempt++)
        {
            var candidate = MarketplaceHelpers.GenerateCode("STL");
            if (!await _context.MarketplaceProviderSettlements.AnyAsync(s => s.Code == candidate)) return candidate;
        }
        return DateTime.UtcNow.Ticks.ToString();
    }

    private async Task<string> GenerateUniqueContractCodeAsync()
    {
        for (var attempt = 0; attempt < 20; attempt++)
        {
            var candidate = MarketplaceHelpers.GenerateCode("CTR");
            if (!await _context.MarketplaceContracts.AnyAsync(c => c.Code == candidate)) return candidate;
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

    private static MarketplaceCommissionRuleDto MapCommissionRule(MarketplaceCommissionRule r) => new()
    {
        Id = r.Id,
        Title = r.Title,
        Scope = r.Scope,
        ScopeTitle = MarketplaceMappings.CommissionScopeTitle(r.Scope),
        CategoryId = r.CategoryId,
        CategoryTitle = r.Category?.Title,
        ProviderProfileId = r.ProviderProfileId,
        ProviderDisplayName = r.ProviderProfile?.DisplayName,
        CommissionPercent = r.CommissionPercent,
        FixedAmount = r.FixedAmount,
        Priority = r.Priority,
        IsActive = r.IsActive,
        StartDate = r.StartDate,
        EndDate = r.EndDate,
        Notes = r.Notes,
        CreatedAt = r.CreatedAt,
        UpdatedAt = r.UpdatedAt
    };

    private static MarketplacePaymentDto MapPayment(MarketplacePayment p) => new()
    {
        Id = p.Id,
        Code = p.Code,
        BookingId = p.BookingId,
        BookingCode = p.Booking?.Code ?? string.Empty,
        BookingTitle = p.Booking?.Title ?? string.Empty,
        ProviderProfileId = p.ProviderProfileId,
        ProviderDisplayName = p.ProviderProfile?.DisplayName ?? string.Empty,
        PayerUserId = p.PayerUserId,
        PayerName = p.PayerUser == null ? null : string.Join(" ", new[] { p.PayerUser.FirstName, p.PayerUser.LastName }.Where(x => !string.IsNullOrWhiteSpace(x))),
        Amount = p.Amount,
        CommissionAmount = p.CommissionAmount,
        NetProviderAmount = p.NetProviderAmount,
        Currency = p.Currency,
        Method = p.Method,
        MethodTitle = MarketplaceMappings.PaymentMethodTitle(p.Method),
        Status = p.Status,
        StatusTitle = MarketplaceMappings.PaymentStatusTitle(p.Status),
        Reference = p.Reference,
        RefundedAmount = p.RefundedAmount,
        PaidAt = p.PaidAt,
        RefundedAt = p.RefundedAt,
        CreatedAt = p.CreatedAt
    };

    private static MarketplaceSettlementDto MapSettlement(MarketplaceProviderSettlement s) => new()
    {
        Id = s.Id,
        Code = s.Code,
        ProviderProfileId = s.ProviderProfileId,
        ProviderDisplayName = s.ProviderProfile?.DisplayName ?? string.Empty,
        Amount = s.Amount,
        Currency = s.Currency,
        Status = s.Status,
        StatusTitle = MarketplaceMappings.SettlementStatusTitle(s.Status),
        Method = s.Method,
        Reference = s.Reference,
        Note = s.Note,
        PeriodStart = s.PeriodStart,
        PeriodEnd = s.PeriodEnd,
        LedgerEntryCount = s.LedgerEntries?.Count ?? 0,
        RequestedAt = s.RequestedAt,
        ProcessedAt = s.ProcessedAt
    };

    private static MarketplaceProviderPlanDto MapProviderPlan(MarketplaceProviderPlan p, int activeCount) => new()
    {
        Id = p.Id,
        Name = p.Name,
        Code = p.Code,
        Description = p.Description,
        Price = p.Price,
        BillingPeriod = p.BillingPeriod,
        BillingPeriodTitle = MarketplaceMappings.BillingPeriodTitle(p.BillingPeriod),
        CommissionDiscountPercent = p.CommissionDiscountPercent,
        TrialDays = p.TrialDays,
        FeatureHighlights = p.FeatureHighlights,
        SortOrder = p.SortOrder,
        IsActive = p.IsActive,
        IsFeatured = p.IsFeatured,
        ActiveSubscriptionsCount = activeCount
    };

    private static MarketplaceProviderSubscriptionDto MapProviderSubscription(MarketplaceProviderSubscription s)
    {
        var basePrice = s.PriceOverride ?? s.Plan?.Price ?? 0;
        var effective = Math.Round(basePrice * (1 - s.DiscountPercent / 100m), 2);
        return new MarketplaceProviderSubscriptionDto
        {
            Id = s.Id,
            ProviderProfileId = s.ProviderProfileId,
            ProviderDisplayName = s.ProviderProfile?.DisplayName ?? string.Empty,
            PlanId = s.PlanId,
            PlanName = s.Plan?.Name ?? string.Empty,
            Status = s.Status,
            StatusTitle = MarketplaceMappings.SubscriptionStatusTitle(s.Status),
            StartDate = s.StartDate,
            EndDate = s.EndDate,
            TrialEndDate = s.TrialEndDate,
            GraceEndDate = s.GraceEndDate,
            AutoRenew = s.AutoRenew,
            DiscountPercent = s.DiscountPercent,
            PriceOverride = s.PriceOverride,
            EffectivePrice = effective,
            CancelledAt = s.CancelledAt,
            CancellationReason = s.CancellationReason
        };
    }

    private static MarketplaceContractDto MapContract(MarketplaceContract c) => new()
    {
        Id = c.Id,
        Code = c.Code,
        BookingId = c.BookingId,
        BookingCode = c.Booking?.Code ?? string.Empty,
        ProviderProfileId = c.ProviderProfileId,
        ProviderDisplayName = c.ProviderProfile?.DisplayName ?? string.Empty,
        SeekerUserId = c.SeekerUserId,
        SeekerName = null,
        Title = c.Title,
        Terms = c.Terms,
        Amount = c.Amount,
        Currency = c.Currency,
        Status = c.Status,
        StatusTitle = MarketplaceMappings.ContractStatusTitle(c.Status),
        SeekerSignedAt = c.SeekerSignedAt,
        SeekerSignatureName = c.SeekerSignatureName,
        ProviderSignedAt = c.ProviderSignedAt,
        ProviderSignatureName = c.ProviderSignatureName,
        CancelledAt = c.CancelledAt,
        CancelReason = c.CancelReason,
        CreatedAt = c.CreatedAt
    };
}
