using Salmandyar.Domain.Enums;

namespace Salmandyar.Domain.Entities.Marketplace;

/// <summary>اشتراک فعال/غیرفعال یک ارائه‌دهنده در پلن SaaS بازار.</summary>
public class MarketplaceProviderSubscription
{
    public int Id { get; set; }

    public Guid ProviderProfileId { get; set; }
    public virtual MarketplaceProviderProfile ProviderProfile { get; set; } = null!;

    public int PlanId { get; set; }
    public virtual MarketplaceProviderPlan Plan { get; set; } = null!;

    public SubscriptionStatus Status { get; set; } = SubscriptionStatus.Trial;

    public DateTime StartDate { get; set; } = DateTime.UtcNow;
    public DateTime? EndDate { get; set; }
    public DateTime? TrialEndDate { get; set; }
    public DateTime? GraceEndDate { get; set; }

    public bool AutoRenew { get; set; }

    public decimal DiscountPercent { get; set; }
    public decimal? PriceOverride { get; set; }

    public DateTime? CancelledAt { get; set; }
    public string? CancellationReason { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
}
