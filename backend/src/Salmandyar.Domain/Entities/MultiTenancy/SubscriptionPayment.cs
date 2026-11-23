using Salmandyar.Domain.Enums;

namespace Salmandyar.Domain.Entities.MultiTenancy;

/// <summary>پرداخت اشتراک سازمان (ثبت تغییرناپذیر).</summary>
public class SubscriptionPayment
{
    public int Id { get; set; }

    public int OrganizationId { get; set; }
    public virtual Organization Organization { get; set; } = null!;

    public int? OrganizationSubscriptionId { get; set; }
    public virtual OrganizationSubscription? OrganizationSubscription { get; set; }

    public decimal Amount { get; set; }
    public decimal DiscountAmount { get; set; }
    public decimal NetAmount { get; set; }
    public string Currency { get; set; } = "IRT";

    public SubscriptionPaymentStatus Status { get; set; } = SubscriptionPaymentStatus.Pending;

    /// <summary>روش پرداخت: cash, card, gateway, manual.</summary>
    public string Method { get; set; } = "manual";

    public string? ReferenceNumber { get; set; }
    public string? CouponCode { get; set; }

    public DateTime PeriodStart { get; set; }
    public DateTime PeriodEnd { get; set; }

    public DateTime PaymentDate { get; set; } = DateTime.UtcNow;

    public string? RecordedByUserId { get; set; }
    public string? Notes { get; set; }

    /// <summary>کلید یکتا برای جلوگیری از ثبت تکراری پرداخت.</summary>
    public string IdempotencyKey { get; set; } = Guid.NewGuid().ToString("N");

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}
