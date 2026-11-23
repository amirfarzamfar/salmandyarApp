using Salmandyar.Domain.Enums;

namespace Salmandyar.Domain.Entities.MultiTenancy;

/// <summary>
/// قرارداد کمیسیون سالمندیار روی خدمات یک سازمان.
/// درآمد اشتراک و کارمزد خدمات از یکدیگر جدا نگه داشته می‌شوند.
/// </summary>
public class OrganizationCommission
{
    public int Id { get; set; }

    public int OrganizationId { get; set; }
    public virtual Organization Organization { get; set; } = null!;

    public string Title { get; set; } = string.Empty;

    /// <summary>درصد کارمزد سالمندیار (0..100).</summary>
    public decimal CommissionPercent { get; set; }

    /// <summary>مبنای محاسبه کارمزد (مثلاً مبلغ فاکتور خدمات).</summary>
    public string CalculationBase { get; set; } = "ServiceAmount";

    /// <summary>انواع خدمات مشمول کارمزد (CSV کلید خدمات). خالی = همه خدمات.</summary>
    public string? ApplicableServiceKeysCsv { get; set; }

    public DateTime StartDate { get; set; } = DateTime.UtcNow;
    public DateTime? EndDate { get; set; }

    public bool IsActive { get; set; } = true;

    public CommissionSettlementStatus SettlementStatus { get; set; } = CommissionSettlementStatus.Unsettled;

    /// <summary>مبلغ کل محاسبه‌شده.</summary>
    public decimal AccruedAmount { get; set; }

    /// <summary>مبلغ تسویه‌شده.</summary>
    public decimal SettledAmount { get; set; }

    public string? Notes { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
}
