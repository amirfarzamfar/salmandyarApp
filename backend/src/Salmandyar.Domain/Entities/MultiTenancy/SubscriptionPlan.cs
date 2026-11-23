using Salmandyar.Domain.Enums;

namespace Salmandyar.Domain.Entities.MultiTenancy;

/// <summary>پلن اشتراک SaaS قابل تعریف توسط Super Admin.</summary>
public class SubscriptionPlan
{
    public int Id { get; set; }

    public string Name { get; set; } = string.Empty;
    public string Code { get; set; } = string.Empty;
    public string? Description { get; set; }

    /// <summary>قیمت پایه به تومان.</summary>
    public decimal Price { get; set; }

    public BillingPeriod BillingPeriod { get; set; } = BillingPeriod.Monthly;

    public int MaxPatients { get; set; }
    public int MaxEmployees { get; set; }
    public int MaxManagers { get; set; }

    /// <summary>حداکثر فضای ذخیره‌سازی به مگابایت.</summary>
    public int MaxStorageMb { get; set; }

    public int TrialDays { get; set; }

    /// <summary>مهلت تمدید پس از انقضا به روز.</summary>
    public int RenewalGraceDays { get; set; } = 7;

    /// <summary>پلن کاملاً سفارشی برای سازمان‌های بزرگ.</summary>
    public bool IsCustom { get; set; }

    public bool IsActive { get; set; } = true;

    public string? SupportTier { get; set; }
    public string? FeatureHighlights { get; set; }

    public int SortOrder { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;

    public virtual ICollection<SubscriptionPlanModule> Modules { get; set; } = new List<SubscriptionPlanModule>();
    public virtual ICollection<OrganizationSubscription> Subscriptions { get; set; } = new List<OrganizationSubscription>();
}
