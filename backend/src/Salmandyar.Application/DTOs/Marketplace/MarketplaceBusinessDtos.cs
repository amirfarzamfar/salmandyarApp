using System.ComponentModel.DataAnnotations;
using Salmandyar.Domain.Enums;

namespace Salmandyar.Application.DTOs.Marketplace;

// ==================== Commission Rules (قواعد کمیسیون) ====================

/// <summary>نمایش قاعدهٔ کمیسیون پلتفرم.</summary>
public class MarketplaceCommissionRuleDto
{
    public int Id { get; set; }
    public string Title { get; set; } = string.Empty;
    public MarketplaceCommissionScope Scope { get; set; }
    public string ScopeTitle { get; set; } = string.Empty;
    public int? CategoryId { get; set; }
    public string? CategoryTitle { get; set; }
    public Guid? ProviderProfileId { get; set; }
    public string? ProviderDisplayName { get; set; }
    public decimal CommissionPercent { get; set; }
    public decimal FixedAmount { get; set; }
    public int Priority { get; set; }
    public bool IsActive { get; set; }
    public DateTime StartDate { get; set; }
    public DateTime? EndDate { get; set; }
    public string? Notes { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }
}

public class UpsertMarketplaceCommissionRuleDto
{
    [Required]
    [MaxLength(256)]
    public string Title { get; set; } = string.Empty;

    public MarketplaceCommissionScope Scope { get; set; } = MarketplaceCommissionScope.Global;

    public int? CategoryId { get; set; }
    public Guid? ProviderProfileId { get; set; }

    [Range(0, 100)]
    public decimal CommissionPercent { get; set; }

    [Range(0, 1_000_000_000)]
    public decimal FixedAmount { get; set; }

    [Range(0, 1000)]
    public int Priority { get; set; }

    public bool IsActive { get; set; } = true;
    public DateTime? StartDate { get; set; }
    public DateTime? EndDate { get; set; }

    [MaxLength(1024)]
    public string? Notes { get; set; }
}

public class MarketplaceCommissionRuleQueryDto
{
    public MarketplaceCommissionScope? Scope { get; set; }
    public bool? IsActive { get; set; }
    public int PageNumber { get; set; } = 1;
    public int PageSize { get; set; } = 20;
}

// ==================== Payments (پرداخت) ====================

public class MarketplacePaymentDto
{
    public Guid Id { get; set; }
    public string Code { get; set; } = string.Empty;
    public Guid BookingId { get; set; }
    public string BookingCode { get; set; } = string.Empty;
    public string BookingTitle { get; set; } = string.Empty;
    public Guid ProviderProfileId { get; set; }
    public string ProviderDisplayName { get; set; } = string.Empty;
    public string PayerUserId { get; set; } = string.Empty;
    public string? PayerName { get; set; }
    public decimal Amount { get; set; }
    public decimal CommissionAmount { get; set; }
    public decimal NetProviderAmount { get; set; }
    public string Currency { get; set; } = "IRT";
    public MarketplacePaymentMethod Method { get; set; }
    public string MethodTitle { get; set; } = string.Empty;
    public MarketplacePaymentStatus Status { get; set; }
    public string StatusTitle { get; set; } = string.Empty;
    public string? Reference { get; set; }
    public decimal RefundedAmount { get; set; }
    public DateTime? PaidAt { get; set; }
    public DateTime? RefundedAt { get; set; }
    public DateTime CreatedAt { get; set; }
}

/// <summary>ثبت پرداخت یک رزرو. مبلغ از مبلغ توافق‌شدهٔ رزرو محاسبه می‌شود.</summary>
public class RecordMarketplacePaymentDto
{
    [Required]
    public Guid BookingId { get; set; }

    public MarketplacePaymentMethod Method { get; set; } = MarketplacePaymentMethod.Online;

    [MaxLength(256)]
    public string? Reference { get; set; }

    [MaxLength(128)]
    public string? IdempotencyKey { get; set; }

    /// <summary>در صورت true، کمیسیون بر اساس قواعد محاسبه و مبلغ خالص به دفتر تسویه اضافه می‌شود.</summary>
    public bool MarkAsPaid { get; set; } = true;
}

public class RefundMarketplacePaymentDto
{
    [Range(0.01, 1_000_000_000)]
    public decimal Amount { get; set; }

    [MaxLength(1024)]
    public string? Reason { get; set; }
}

public class MarketplacePaymentQueryDto
{
    public string? Search { get; set; }
    public MarketplacePaymentStatus? Status { get; set; }
    public Guid? ProviderProfileId { get; set; }
    public DateTime? FromDate { get; set; }
    public DateTime? ToDate { get; set; }
    public int PageNumber { get; set; } = 1;
    public int PageSize { get; set; } = 20;
}

/// <summary>خلاصهٔ درآمد یک ارائه‌دهنده بر اساس پرداخت‌های واقعی.</summary>
public class ProviderEarningsDto
{
    public Guid ProviderProfileId { get; set; }
    public string ProviderDisplayName { get; set; } = string.Empty;
    public decimal GrossEarned { get; set; }
    public decimal CommissionPaid { get; set; }
    public decimal NetEarned { get; set; }
    public decimal SettledAmount { get; set; }
    public decimal UnsettledBalance { get; set; }
    public int PaidBookingsCount { get; set; }
    public decimal EffectiveCommissionPercent { get; set; }
}

// ==================== Provider Settlements (تسویه) ====================

public class MarketplaceSettlementDto
{
    public Guid Id { get; set; }
    public string Code { get; set; } = string.Empty;
    public Guid ProviderProfileId { get; set; }
    public string ProviderDisplayName { get; set; } = string.Empty;
    public decimal Amount { get; set; }
    public string Currency { get; set; } = "IRT";
    public MarketplaceSettlementStatus Status { get; set; }
    public string StatusTitle { get; set; } = string.Empty;
    public MarketplacePaymentMethod? Method { get; set; }
    public string? Reference { get; set; }
    public string? Note { get; set; }
    public DateTime? PeriodStart { get; set; }
    public DateTime? PeriodEnd { get; set; }
    public int LedgerEntryCount { get; set; }
    public DateTime RequestedAt { get; set; }
    public DateTime? ProcessedAt { get; set; }
}

public class RequestSettlementDto
{
    [MaxLength(1024)]
    public string? Note { get; set; }

    public DateTime? PeriodStart { get; set; }
    public DateTime? PeriodEnd { get; set; }
}

public class ProcessSettlementDto
{
    public bool Approve { get; set; }
    public MarketplacePaymentMethod? Method { get; set; }

    [MaxLength(256)]
    public string? Reference { get; set; }

    [MaxLength(1024)]
    public string? Note { get; set; }
}

public class MarketplaceSettlementQueryDto
{
    public string? Search { get; set; }
    public MarketplaceSettlementStatus? Status { get; set; }
    public Guid? ProviderProfileId { get; set; }
    public int PageNumber { get; set; } = 1;
    public int PageSize { get; set; } = 20;
}

// ==================== Provider Plans & Subscriptions (اشتراک Provider) ====================

public class MarketplaceProviderPlanDto
{
    public int Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public string Code { get; set; } = string.Empty;
    public string? Description { get; set; }
    public decimal Price { get; set; }
    public BillingPeriod BillingPeriod { get; set; }
    public string BillingPeriodTitle { get; set; } = string.Empty;
    public decimal CommissionDiscountPercent { get; set; }
    public int TrialDays { get; set; }
    public string? FeatureHighlights { get; set; }
    public int SortOrder { get; set; }
    public bool IsActive { get; set; }
    public bool IsFeatured { get; set; }
    public int ActiveSubscriptionsCount { get; set; }
}

public class UpsertMarketplaceProviderPlanDto
{
    [Required]
    [MaxLength(256)]
    public string Name { get; set; } = string.Empty;

    [MaxLength(64)]
    public string? Code { get; set; }

    [MaxLength(1024)]
    public string? Description { get; set; }

    [Range(0, 1_000_000_000)]
    public decimal Price { get; set; }

    public BillingPeriod BillingPeriod { get; set; } = BillingPeriod.Monthly;

    [Range(0, 100)]
    public decimal CommissionDiscountPercent { get; set; }

    [Range(0, 365)]
    public int TrialDays { get; set; }

    [MaxLength(2000)]
    public string? FeatureHighlights { get; set; }

    public int SortOrder { get; set; }
    public bool IsActive { get; set; } = true;
    public bool IsFeatured { get; set; }
}

public class MarketplaceProviderSubscriptionDto
{
    public int Id { get; set; }
    public Guid ProviderProfileId { get; set; }
    public string ProviderDisplayName { get; set; } = string.Empty;
    public int PlanId { get; set; }
    public string PlanName { get; set; } = string.Empty;
    public SubscriptionStatus Status { get; set; }
    public string StatusTitle { get; set; } = string.Empty;
    public DateTime StartDate { get; set; }
    public DateTime? EndDate { get; set; }
    public DateTime? TrialEndDate { get; set; }
    public DateTime? GraceEndDate { get; set; }
    public bool AutoRenew { get; set; }
    public decimal DiscountPercent { get; set; }
    public decimal? PriceOverride { get; set; }
    public decimal EffectivePrice { get; set; }
    public DateTime? CancelledAt { get; set; }
    public string? CancellationReason { get; set; }
}

public class SubscribeProviderDto
{
    [Required]
    public int PlanId { get; set; }

    [Range(0, 100)]
    public decimal DiscountPercent { get; set; }

    [Range(0, 1_000_000_000)]
    public decimal? PriceOverride { get; set; }

    /// <summary>در صورت true و داشتن دورهٔ آزمایشی، اشتراک در حالت Trial ایجاد می‌شود.</summary>
    public bool UseTrial { get; set; }

    public bool AutoRenew { get; set; } = true;
}

public class ChangeProviderPlanDto
{
    [Required]
    public int PlanId { get; set; }
}

public class MarketplaceProviderSubscriptionQueryDto
{
    public string? Search { get; set; }
    public SubscriptionStatus? Status { get; set; }
    public int? PlanId { get; set; }
    public int PageNumber { get; set; } = 1;
    public int PageSize { get; set; } = 20;
}

// ==================== Contracts (قرارداد) ====================

public class MarketplaceContractDto
{
    public Guid Id { get; set; }
    public string Code { get; set; } = string.Empty;
    public Guid BookingId { get; set; }
    public string BookingCode { get; set; } = string.Empty;
    public Guid ProviderProfileId { get; set; }
    public string ProviderDisplayName { get; set; } = string.Empty;
    public string SeekerUserId { get; set; } = string.Empty;
    public string? SeekerName { get; set; }
    public string Title { get; set; } = string.Empty;
    public string Terms { get; set; } = string.Empty;
    public decimal Amount { get; set; }
    public string Currency { get; set; } = "IRT";
    public MarketplaceContractStatus Status { get; set; }
    public string StatusTitle { get; set; } = string.Empty;
    public DateTime? SeekerSignedAt { get; set; }
    public string? SeekerSignatureName { get; set; }
    public DateTime? ProviderSignedAt { get; set; }
    public string? ProviderSignatureName { get; set; }
    public DateTime? CancelledAt { get; set; }
    public string? CancelReason { get; set; }
    public DateTime CreatedAt { get; set; }
}

public class UpsertMarketplaceContractDto
{
    [Required]
    public Guid BookingId { get; set; }

    [Required]
    [MaxLength(256)]
    public string Title { get; set; } = string.Empty;

    [Required]
    [MaxLength(8000)]
    public string Terms { get; set; } = string.Empty;

    [Range(0, 1_000_000_000)]
    public decimal? Amount { get; set; }
}

public class SignMarketplaceContractDto
{
    [Required]
    [MaxLength(256)]
    public string SignatureName { get; set; } = string.Empty;
}

public class CancelMarketplaceContractDto
{
    [Required]
    [MaxLength(1024)]
    public string Reason { get; set; } = string.Empty;
}

public class MarketplaceContractQueryDto
{
    public string? Search { get; set; }
    public MarketplaceContractStatus? Status { get; set; }
    public Guid? ProviderProfileId { get; set; }
    public Guid? BookingId { get; set; }
    public int PageNumber { get; set; } = 1;
    public int PageSize { get; set; } = 20;
}

// ==================== Business Reports (گزارش تجاری) ====================

public class MarketplaceBusinessSummaryDto
{
    public decimal TotalGrossRevenue { get; set; }
    public decimal TotalCommissionRevenue { get; set; }
    public decimal TotalProviderNet { get; set; }
    public decimal TotalRefunded { get; set; }
    public int PaidPaymentsCount { get; set; }
    public int PendingPaymentsCount { get; set; }
    public int TotalContracts { get; set; }
    public int ActiveContracts { get; set; }
    public decimal OutstandingSettlement { get; set; }
    public decimal SettledAmount { get; set; }
    public int ActiveProviderSubscriptions { get; set; }
    public decimal MonthlyRecurringRevenue { get; set; }
    public DateTime GeneratedAt { get; set; }
}

public class MarketplaceRevenueBreakdownDto
{
    public MarketplaceBusinessSummaryDto Summary { get; set; } = new();
    public List<RevenueByCategoryDto> ByCategory { get; set; } = new();
    public List<RevenueByProviderDto> ByProvider { get; set; } = new();
    public List<MonthlyRevenueDto> Monthly { get; set; } = new();
}

public class RevenueByCategoryDto
{
    public int CategoryId { get; set; }
    public string CategoryTitle { get; set; } = string.Empty;
    public decimal Gross { get; set; }
    public decimal Commission { get; set; }
    public decimal Net { get; set; }
    public int Bookings { get; set; }
}

public class RevenueByProviderDto
{
    public Guid ProviderProfileId { get; set; }
    public string ProviderDisplayName { get; set; } = string.Empty;
    public decimal Gross { get; set; }
    public decimal Commission { get; set; }
    public decimal Net { get; set; }
    public int Bookings { get; set; }
    public decimal Unsettled { get; set; }
}

public class MonthlyRevenueDto
{
    public int Year { get; set; }
    public int Month { get; set; }
    public decimal Gross { get; set; }
    public decimal Commission { get; set; }
    public decimal Net { get; set; }
    public int Bookings { get; set; }
}

/// <summary>فیلتر بازهٔ زمانی گزارش تجاری.</summary>
public class MarketplaceBusinessReportQueryDto
{
    public DateTime? FromDate { get; set; }
    public DateTime? ToDate { get; set; }
    public int TopProviders { get; set; } = 10;
}
