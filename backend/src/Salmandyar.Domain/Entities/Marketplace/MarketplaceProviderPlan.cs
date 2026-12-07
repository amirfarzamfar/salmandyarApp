using Salmandyar.Domain.Enums;

namespace Salmandyar.Domain.Entities.Marketplace;

/// <summary>پلن اشتراک SaaS ارائه‌دهندگان بازار (معمولاً سازمان‌ها/مؤسسات).</summary>
public class MarketplaceProviderPlan
{
    public int Id { get; set; }

    public string Name { get; set; } = string.Empty;
    public string Code { get; set; } = string.Empty;
    public string? Description { get; set; }

    public decimal Price { get; set; }
    public BillingPeriod BillingPeriod { get; set; } = BillingPeriod.Monthly;

    /// <summary>میزان کاهش کمیسیون پلتفرم برای مشترکان این پلن (درصد).</summary>
    public decimal CommissionDiscountPercent { get; set; }

    public int TrialDays { get; set; }

    public string? FeatureHighlights { get; set; }

    public int SortOrder { get; set; }
    public bool IsActive { get; set; } = true;
    public bool IsFeatured { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;

    public virtual ICollection<MarketplaceProviderSubscription> Subscriptions { get; set; } = new List<MarketplaceProviderSubscription>();
}
