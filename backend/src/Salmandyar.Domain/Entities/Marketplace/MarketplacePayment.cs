using Salmandyar.Domain.Enums;

namespace Salmandyar.Domain.Entities.Marketplace;

/// <summary>
/// پرداخت مالی یک رزرو بازار از متقاضی به ارائه‌دهنده.
/// بخش کمیسیون پلتفرم از مبلغ ناخالص جدا نگه داشته می‌شود.
/// </summary>
public class MarketplacePayment
{
    public Guid Id { get; set; } = Guid.NewGuid();

    public string Code { get; set; } = string.Empty;

    public Guid BookingId { get; set; }
    public virtual ServiceBooking Booking { get; set; } = null!;

    public Guid ProviderProfileId { get; set; }
    public virtual MarketplaceProviderProfile ProviderProfile { get; set; } = null!;

    public string PayerUserId { get; set; } = string.Empty;
    public virtual User PayerUser { get; set; } = null!;

    /// <summary>مبلغ ناخالص پرداخت‌شده (مبلغ توافق‌شدهٔ رزرو).</summary>
    public decimal Amount { get; set; }

    /// <summary>کمیسیون پلتفرم کسرشده از این پرداخت.</summary>
    public decimal CommissionAmount { get; set; }

    /// <summary>مبلغ خالص قابل تسویه برای ارائه‌دهنده.</summary>
    public decimal NetProviderAmount { get; set; }

    public string Currency { get; set; } = "IRT";

    public MarketplacePaymentMethod Method { get; set; } = MarketplacePaymentMethod.Online;

    public MarketplacePaymentStatus Status { get; set; } = MarketplacePaymentStatus.Pending;

    /// <summary>شمارهٔ پیگیری/مرجع پرداخت (اختیاری).</summary>
    public string? Reference { get; set; }

    public decimal RefundedAmount { get; set; }

    public DateTime? PaidAt { get; set; }
    public DateTime? RefundedAt { get; set; }

    /// <summary>کلید جلوگیری از ثبت تکراری پرداخت برای یک رزرو.</summary>
    public string? IdempotencyKey { get; set; }

    public string? RecordedByUserId { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;

    public virtual MarketplaceSettlementLedgerEntry? SettlementLedger { get; set; }
}
