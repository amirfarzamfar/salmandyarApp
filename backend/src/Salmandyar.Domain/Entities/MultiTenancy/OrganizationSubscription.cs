using Salmandyar.Domain.Enums;

namespace Salmandyar.Domain.Entities.MultiTenancy;

/// <summary>اشتراک فعال/غیرفعال یک سازمان.</summary>
public class OrganizationSubscription
{
    public int Id { get; set; }

    public int OrganizationId { get; set; }
    public virtual Organization Organization { get; set; } = null!;

    public int SubscriptionPlanId { get; set; }
    public virtual SubscriptionPlan SubscriptionPlan { get; set; } = null!;

    public SubscriptionStatus Status { get; set; } = SubscriptionStatus.Trial;

    public DateTime StartDate { get; set; } = DateTime.UtcNow;
    public DateTime? EndDate { get; set; }
    public DateTime? TrialEndDate { get; set; }

    /// <summary>مهلت تمدید = EndDate + RenewalGraceDays.</summary>
    public DateTime? GraceEndDate { get; set; }

    public bool AutoRenew { get; set; }

    /// <summary>درصد تخفیف اعمال‌شده روی این اشتراک.</summary>
    public decimal DiscountPercent { get; set; }

    public string? CouponCode { get; set; }

    /// <summary>قیمت بازنویسی‌شده برای پلن سفارشی (اختیاری).</summary>
    public decimal? PriceOverride { get; set; }

    /// <summary>ظرفیت خریداری‌شده اضافه (سازمان‌های بزرگ).</summary>
    public int ExtraPatientCapacity { get; set; }
    public int ExtraEmployeeCapacity { get; set; }

    public DateTime? CancelledAt { get; set; }
    public string? CancellationReason { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;

    public virtual ICollection<SubscriptionPayment> Payments { get; set; } = new List<SubscriptionPayment>();
}
