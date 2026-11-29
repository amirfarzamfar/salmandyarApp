using Salmandyar.Domain.Enums;

namespace Salmandyar.Domain.Entities.MultiTenancy;

/// <summary>
/// درخواست اشتراک ثبت‌شده توسط سازمان برای یک پلن مشخص.
/// سازمان‌ها فقط می‌توانند درخواست ثبت کنند؛ تعریف/ویرایش پلن در اختیار Super Admin است.
/// </summary>
public class OrganizationSubscriptionRequest
{
    public int Id { get; set; }

    public int OrganizationId { get; set; }
    public virtual Organization Organization { get; set; } = null!;

    /// <summary>پلن درخواستی سازمان (پلن‌های غیرفعال قابل درخواست نیستند).</summary>
    public int SubscriptionPlanId { get; set; }
    public virtual SubscriptionPlan SubscriptionPlan { get; set; } = null!;

    public SubscriptionRequestStatus Status { get; set; } = SubscriptionRequestStatus.Pending;

    /// <summary>کاربری که درخواست را ثبت کرده است.</summary>
    public string RequestedByUserId { get; set; } = string.Empty;

    /// <summary>یادداشت/توضیح درخواست‌کننده.</summary>
    public string? Note { get; set; }

    /// <summary>یادداشت بررسی‌کننده (Super Admin) هنگام تأیید/رد.</summary>
    public string? ReviewNote { get; set; }

    public string? ReviewedByUserId { get; set; }
    public DateTime? ReviewedAt { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
}
