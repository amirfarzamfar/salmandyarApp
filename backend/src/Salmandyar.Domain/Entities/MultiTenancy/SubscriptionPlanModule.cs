namespace Salmandyar.Domain.Entities.MultiTenancy;

/// <summary>اتصال ماژول به پلن اشتراک.</summary>
public class SubscriptionPlanModule
{
    public int Id { get; set; }

    public int SubscriptionPlanId { get; set; }
    public virtual SubscriptionPlan SubscriptionPlan { get; set; } = null!;

    /// <summary>کلید ماژول (آیتم سایدبار) از SidebarItems.</summary>
    public string ModuleKey { get; set; } = string.Empty;

    public bool IsIncluded { get; set; } = true;

    /// <summary>سقف مصرف اختصاصی این ماژول در این پلن (اختیاری، JSON).</summary>
    public string? LimitJson { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}
