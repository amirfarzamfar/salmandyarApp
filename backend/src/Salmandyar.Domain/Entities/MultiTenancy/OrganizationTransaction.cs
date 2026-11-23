using Salmandyar.Domain.Enums;

namespace Salmandyar.Domain.Entities.MultiTenancy;

/// <summary>
/// تراکنش مالی سازمان (درآمد اشتراک، ماژول اضافه، ظرفیت اضافه، کمیسیون و ...).
/// ثبت تغییرناپذیر (append-only) — رکوردها ویرایش نمی‌شوند و فقط رکورد معکوس ثبت می‌گردد.
/// </summary>
public class OrganizationTransaction
{
    public long Id { get; set; }

    public int OrganizationId { get; set; }
    public virtual Organization Organization { get; set; } = null!;

    public OrganizationTransactionType Type { get; set; }

    public TransactionDirection Direction { get; set; }

    /// <summary>مبلغ تراکنش (مثبت).</summary>
    public decimal Amount { get; set; }

    public string Currency { get; set; } = "IRT";

    /// <summary>وصف تراکنش.</summary>
    public string? Description { get; set; }

    /// <summary>ارجاع به پرداخت اشتراک (در صورت مرتبط بودن).</summary>
    public long? SubscriptionPaymentId { get; set; }

    /// <summary>کلید یکتای جلوگیری از ثبت تکراری.</summary>
    public string? IdempotencyKey { get; set; }

    /// <summary>رکورد معکوس‌کننده این تراکنش (در صورت برگشت).</summary>
    public long? ReversalOfTransactionId { get; set; }

    public string? RecordedByUserId { get; set; }

    public DateTime OccurredAt { get; set; } = DateTime.UtcNow;
}
